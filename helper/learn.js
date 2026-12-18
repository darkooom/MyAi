/**
 * Looking things up for the self-learning mode: Wikipedia through its own
 * interface, and the sites a person allowed, where only links that mention
 * the question are followed. What is found goes back to the app, which lets
 * the person decide what she keeps.
 */
import { SMALL, words } from "../src/brain/talk.js";
import { normal, within } from "./crawl.js";
import { read } from "./extract.js";

export const LEARN = { queries: 10, sites: 20, most: 30, hits: 2, follow: 3, text: 20_000, least: 200 };

export const wikipedia = (lang) => `https://${lang}.wikipedia.org`;

/** The words of a question that say something. */
export const keys = (q) => [...new Set(words(q).filter((w) => w.length > 2 && !SMALL.has(w)))];

/** How well a link fits the question: words of the question on the link or in its address. */
function fit(link, label, wanted) {
  let path = "";
  try { path = decodeURIComponent(new URL(link).pathname); } catch { path = link; }
  const said = new Set([...words(label ?? ""), ...words(path.replace(/[-_/.]+/g, " "))]);
  return wanted.filter((w) => said.has(w) || [...said].some((s) => s.length > 4 && (s.startsWith(w) || w.startsWith(s)))).length;
}

/** @returns a job runner for jobs.start() */
export function learn(fetcher, { queries, lang, sites, most }, { wiki = wikipedia } = {}) {
  return async (job) => {
    const room = () => job.seen < most && !job.signal.aborted;
    const json = async (url) => {
      const res = await fetcher.get(url, { signal: job.signal, accept: ["application/json"], robots: false });
      if (res.skipped) { job.skipped++; return null; }
      try { return JSON.parse(res.text); } catch { job.skipped++; return null; }
    };
    const keep = (query, url, title, text) => { if (text.length >= LEARN.least) job.pages.push({ url, title: title.slice(0, 200), text: text.slice(0, LEARN.text), at: Date.now(), query }); };
    const starts = new Map(); // site -> its start page, read once per run
    const taken = new Set();

    for (const query of queries) {
      if (!room()) break;
      // Wikipedia: the two best articles for the question.
      const base = `${wiki(lang)}/w/api.php?format=json&formatversion=2&utf8=1`;
      job.current = `${wiki(lang)}/ (${query})`;
      const found = await json(`${base}&action=query&list=search&srlimit=${LEARN.hits}&srsearch=${encodeURIComponent(query)}`);
      for (const hit of found?.query?.search ?? []) {
        if (!room() || typeof hit?.title !== "string") break;
        const got = await json(`${base}&action=query&prop=extracts|info&inprop=url&explaintext=1&redirects=1&titles=${encodeURIComponent(hit.title)}`);
        job.seen++;
        const page = got?.query?.pages?.[0];
        if (typeof page?.extract !== "string") continue;
        const url = typeof page.fullurl === "string" && /^https?:\/\//.test(page.fullurl) ? page.fullurl : `${wiki(lang)}/wiki/${encodeURIComponent(hit.title.replace(/ /g, "_"))}`;
        if (taken.has(`${url} ${query}`)) continue;
        taken.add(`${url} ${query}`);
        keep(query, url, page.title ?? hit.title, page.extract);
      }
      // Allowed sites: the start page, then the links that mention the question.
      const wanted = keys(query);
      for (const site of sites) {
        if (!room() || !wanted.length) break;
        if (!starts.has(site)) {
          job.current = site;
          const res = await fetcher.get(site, { signal: job.signal });
          job.seen++;
          starts.set(site, res.skipped ? null : read(res));
          if (res.skipped) job.skipped++;
        }
        const start = starts.get(site);
        if (!start) continue;
        const belongs = within(normal(site));
        const links = start.links
          .filter((l) => belongs(l))
          .map((l) => ({ l, score: fit(l, start.labels[l], wanted) }))
          .filter((x) => x.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, LEARN.follow);
        for (const { l } of links) {
          if (!room()) break;
          if (taken.has(`${l} ${query}`)) continue;
          taken.add(`${l} ${query}`);
          job.current = l;
          const res = await fetcher.get(l, { signal: job.signal });
          job.seen++;
          if (res.skipped) { job.skipped++; continue; }
          const page = read(res);
          keep(query, res.url, page.title || new URL(res.url).hostname, page.text);
        }
      }
    }
  };
}
