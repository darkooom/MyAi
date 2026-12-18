/**
 * Reads one page, or a whole site up to a number of pages, breadth first.
 * Only pages of the same site (and below the address it started from) are
 * followed; every request goes through the polite fetcher.
 */
import { read } from "./extract.js";

export const CRAWL = { most: 500, usual: 50, least: 200, bytes: 40_000_000 };

const TRACKING = /^(utm_\w+|fbclid|gclid|mc_eid|sessionid|phpsessid|jsessionid|sid)$/i;

/** One way of writing each address: no anchor, no tracking, the host in small letters. */
export function normal(address) {
  const u = new URL(address);
  u.hash = "";
  for (const key of [...u.searchParams.keys()]) if (TRACKING.test(key)) u.searchParams.delete(key);
  u.hostname = u.hostname.toLowerCase();
  return u.href;
}

const host = (u) => u.hostname.replace(/^www\./, "");

/** Which addresses belong to the site that starts here. */
export function within(start) {
  const s = new URL(start);
  const prefix = s.pathname.slice(0, s.pathname.lastIndexOf("/") + 1) || "/";
  return (address) => {
    try { const u = new URL(address); return host(u) === host(s) && u.protocol === s.protocol && u.pathname.startsWith(prefix); } catch { return false; }
  };
}

/** @returns a job runner for jobs.start() */
export function crawl(fetcher, { url, whole, most }) {
  return async (job) => {
    const first = normal(url);
    const belongs = within(first);
    const queue = [first];
    const known = new Set(queue);
    const limit = whole ? most : 1;
    let tries = 0;
    while (queue.length && job.seen < limit && tries < limit * 4 && !job.signal.aborted) {
      const next = queue.shift();
      tries++;
      job.current = next;
      const res = await fetcher.get(next, { signal: job.signal });
      if (job.signal.aborted) break;
      if (res.skipped) {
        job.skipped++;
        // A refusal before asking does not use up a page; an answer that did not fit does.
        if (["status", "type", "size", "timeout", "error"].includes(res.skipped)) job.seen++;
        continue;
      }
      job.seen++;
      // A redirect may lead away from the site: then the page is not hers to keep.
      if (whole && !belongs(res.url) && res.url !== next) { job.skipped++; continue; }
      const page = read(res);
      if (page.text.length >= CRAWL.least) {
        // Held in memory until the page takes it: never more than 40 MB of text per job.
        job.bytes = (job.bytes ?? 0) + page.text.length * 2;
        if (job.bytes > CRAWL.bytes) break;
        job.pages.push({ url: res.url, title: page.title || new URL(res.url).hostname, text: page.text, at: Date.now() });
      }
      if (!whole) continue;
      for (const link of page.links) {
        let n;
        try { n = normal(link); } catch { continue; }
        if (!known.has(n) && belongs(n)) { known.add(n); queue.push(n); }
      }
    }
  };
}
