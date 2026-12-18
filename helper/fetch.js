/**
 * The only way out of the helper. Every page is asked for politely: robots.txt
 * is read and obeyed, one host gets at most one request a second (across every
 * job at once), and nothing in the home network is ever asked, not even when a
 * web page redirects there or a name points there.
 */
import { lookup } from "node:dns/promises";
import { request as http } from "node:http";
import { request as https } from "node:https";
import { isIP } from "node:net";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";

import { allowed, everything, nothing, parse } from "./robots.js";
import { VERSION } from "./server.js";

export const AGENT = `MyAi/${VERSION} (+https://github.com/darkooom/MyAi)`;
export const LIMITS = { gap: 1000, timeout: 15_000, most: 2_000_000, hops: 5, delay: 30_000, robots: 500_000, keep: 3_600_000 };
const TEXT = ["text/html", "application/xhtml+xml", "text/plain"];

/** The 16 bytes of an IPv6 address, in any way it may be written. */
function bytes6(address) {
  let text = address.toLowerCase().replace(/%.*$/, "");
  const tail = text.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (tail) { const [a, b, c, d] = tail[1].split(".").map(Number); text = `${text.slice(0, -tail[1].length)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`; }
  const [head, rest = null] = text.split("::");
  const left = head ? head.split(":") : [];
  const right = rest === null ? [] : rest ? rest.split(":") : [];
  const groups = rest === null ? left : [...left, ...Array(8 - left.length - right.length).fill("0"), ...right];
  const out = [];
  for (const g of groups) { const n = parseInt(g || "0", 16); out.push(n >> 8, n & 255); }
  return out;
}

/** Addresses that lead into this computer or the home network, or nowhere useful. */
export function home(address) {
  if (isIP(address) === 4) {
    const [a, b] = address.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19));
  }
  if (isIP(address) !== 6) return true;
  const b = bytes6(address);
  if (b.length !== 16) return true;
  const v4 = (at) => b.slice(at, at + 4).join(".");
  const zero = (from, to) => b.slice(from, to).every((x) => x === 0);
  // IPv4 inside IPv6: mapped (::ffff:a.b.c.d), compatible (::a.b.c.d), NAT64 (64:ff9b::/96), 6to4 (2002::/16).
  if (zero(0, 10) && b[10] === 255 && b[11] === 255) return home(v4(12));
  if (zero(0, 12)) return true; // ::, ::1 and the old compatible form
  if (b[0] === 0 && b[1] === 0x64 && b[2] === 0xff && b[3] === 0x9b) return home(v4(12));
  if (b[0] === 0x20 && b[1] === 0x02) return home(v4(2));
  // Teredo (2001:0::/32) hides its target; only global unicast (2000::/3) is the open internet.
  if (b[0] === 0x20 && b[1] === 0x01 && b[2] === 0 && b[3] === 0) return true;
  return (b[0] & 0xe0) !== 0x20;
}

const sleep = (ms, signal) => new Promise((done, fail) => {
  if (signal?.aborted) { fail(signal.reason); return; }
  const timer = setTimeout(done, ms);
  signal?.addEventListener("abort", () => { clearTimeout(timer); fail(signal.reason); }, { once: true });
});

const decoder = (label) => { try { return new TextDecoder(label || "utf-8"); } catch { return new TextDecoder("utf-8"); } };
function decode(bytes, type) {
  let label = /charset="?([\w-]+)/i.exec(type)?.[1];
  if (!label && /html/.test(type)) label = /<meta[^>]+charset=["']?([\w-]+)/i.exec(bytes.subarray(0, 4096).toString("latin1"))?.[1];
  return decoder(label).decode(bytes);
}

/**
 * @param homeNet allow the home network (tests and development only)
 * @returns {{ get(url, { signal?, accept?, robots? }): Promise<{ url, type, text } | { skipped: string, url }> }}
 */
export function createFetcher({ homeNet = false, ...limits } = {}) {
  const L = { ...LIMITS, ...limits };
  const last = new Map(); // host -> when its last request really went out
  const queues = new Map(); // host -> the turn before the next one
  const robots = new Map(); // origin -> { rules, until } or a promise of it

  /**
   * Waits for this host's turn. Callers queue up per host, and each waits a
   * full pause after the moment the one before it really went out (plus a
   * little, so a late timer or a slow network never makes it shorter).
   */
  async function turn(host, gap, signal) {
    const before = queues.get(host) ?? Promise.resolve();
    let done;
    const mine = new Promise((r) => (done = r));
    const queue = before.then(() => mine);
    queues.set(host, queue);
    try {
      await before;
      const wait = (last.get(host) ?? -Infinity) + gap + (gap ? 25 : 0) - Date.now();
      if (wait > 0) await sleep(wait, signal);
      last.set(host, Date.now());
    } finally {
      done();
      if (queues.get(host) === queue) queues.delete(host);
    }
  }

  /** One request to an address that was checked before; no redirects followed here. */
  function once(url, address, signal, accept) {
    return new Promise((done) => {
      const send = url.protocol === "https:" ? https : http;
      const req = send(url, {
        method: "GET",
        headers: { "user-agent": AGENT, accept: accept.includes("text/html") ? "text/html,application/xhtml+xml,text/plain;q=0.8" : "*/*", "accept-encoding": "gzip, deflate, br" },
        // Connect to the address that was checked, not to whatever the name says a moment later.
        lookup: (_host, options, cb) => (options?.all ? cb(null, [address]) : cb(null, address.address, address.family)),
        signal,
      }, (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) { res.resume(); done({ to: res.headers.location }); return; }
        if (status < 200 || status >= 300) { res.resume(); done({ skipped: "status", status }); return; }
        const type = String(res.headers["content-type"] ?? "text/html").toLowerCase();
        if (!accept.some((t) => type.startsWith(t))) { res.destroy(); done({ skipped: "type" }); return; }
        if (Number(res.headers["content-length"]) > L.most * 4) { res.destroy(); done({ skipped: "size" }); return; }
        const coding = String(res.headers["content-encoding"] ?? "").trim();
        const unpack = coding === "gzip" ? createGunzip() : coding === "deflate" ? createInflate() : coding === "br" ? createBrotliDecompress() : null;
        const stream = unpack ? res.pipe(unpack) : res;
        const parts = [];
        let size = 0;
        stream.on("data", (c) => {
          size += c.length;
          if (size > L.most) { res.destroy(); stream.destroy(); done({ skipped: "size" }); return; }
          parts.push(c);
        });
        stream.on("end", () => done({ type, text: decode(Buffer.concat(parts), type) }));
        stream.on("error", () => done({ skipped: "error" }));
        res.on("error", () => done({ skipped: "error" }));
      });
      // A whole answer within the time limit: a page that drips one byte at a time does not hold a job.
      const deadline = setTimeout(() => { req.destroy(); done({ skipped: "timeout" }); }, L.timeout);
      deadline.unref?.();
      req.on("close", () => clearTimeout(deadline));
      req.on("error", (e) => done({ skipped: signal?.aborted ? "stopped" : e.code === "ECONNRESET" && req.destroyed ? "timeout" : "error" }));
      req.end();
    });
  }

  /** Where may this address be asked? Null when it may, else why not. */
  async function place(url) {
    if (url.protocol !== "http:" && url.protocol !== "https:") return { skipped: "scheme" };
    if (url.username || url.password) return { skipped: "scheme" };
    const host = url.hostname.replace(/^\[|\]$/g, "");
    let found;
    try { found = isIP(host) ? [{ address: host, family: isIP(host) }] : await lookup(host, { all: true, verbatim: true }); } catch { return { skipped: "error" }; }
    if (!found.length) return { skipped: "error" };
    if (!homeNet && found.some((a) => home(a.address))) return { skipped: "private" };
    return { address: found[0] };
  }

  async function rulesFor(url, signal) {
    const origin = url.origin;
    const known = robots.get(origin);
    if (known && (known.then || known.until > Date.now())) return (await known).rules;
    const asking = (async () => {
      const where = await place(url);
      let rules = nothing;
      if (where.address) {
        await turn(url.host, L.gap, signal);
        const res = await once(new URL("/robots.txt", origin), where.address, signal, ["text/", "application/octet-stream"]);
        // RFC 9309: a missing file allows everything, a broken server allows nothing.
        if (res.text !== undefined) rules = parse(res.text.slice(0, L.robots));
        else if (res.skipped === "status" && res.status >= 400 && res.status < 500) rules = everything;
        else if (res.to) rules = everything; // a robots.txt that moves away is treated as missing
      }
      const entry = { rules, until: Date.now() + L.keep };
      robots.set(origin, entry);
      return entry;
    })();
    robots.set(origin, asking);
    try { return (await asking).rules; } catch (e) { robots.delete(origin); throw e; }
  }

  async function get(address, { signal, accept = TEXT, robots: obey = true } = {}) {
    let url;
    try { url = new URL(address); } catch { return { skipped: "scheme", url: String(address) }; }
    try {
      for (let hop = 0; hop <= L.hops; hop++) {
        url.hash = "";
        const where = await place(url);
        if (!where.address) return { ...where, url: url.href };
        let gap = L.gap;
        if (obey) {
          const rules = await rulesFor(url, signal);
          if (!allowed(rules, url.pathname + url.search)) return { skipped: "robots", url: url.href };
          gap = Math.max(gap, Math.min(rules.delay * 1000, L.delay));
        }
        await turn(url.host, gap, signal);
        const res = await once(url, where.address, signal, accept);
        if (!res.to) return { ...res, url: url.href };
        try { url = new URL(res.to, url); } catch { return { skipped: "error", url: url.href }; }
      }
      return { skipped: "redirects", url: url.href };
    } catch (e) {
      if (signal?.aborted) return { skipped: "stopped", url: url.href };
      throw e;
    }
  }

  return { get };
}
