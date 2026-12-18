/**
 * Talking to the helper. Only the page the helper served has its key; in the
 * file version there is no key, `connect()` gives null and nothing here runs.
 */
import { LEARN, queries } from "../brain/learn.js";

/** @returns null without a helper, else { get, post, del, follow } */
export function connect(doc = globalThis.document, send = globalThis.fetch?.bind(globalThis)) {
  const el = doc?.getElementById?.("helper");
  if (!el || !send) return null;
  let key;
  try { key = JSON.parse(el.textContent).key; } catch { return null; }
  if (typeof key !== "string" || !key) return null;

  /** @returns {{ ok: true, data } | { ok: false, status, why } | { offline: true }} */
  async function call(method, path, body, type = "application/json") {
    const headers = { "x-myai-key": key };
    if (body !== undefined) headers["content-type"] = type;
    let res;
    try { res = await send(path, { method, headers, body: body === undefined ? undefined : type === "application/json" ? JSON.stringify(body) : body, cache: "no-store" }); } catch { return { offline: true }; }
    let data = null;
    try { data = await res.json(); } catch { /* no body */ }
    return res.ok ? { ok: true, data } : { ok: false, status: res.status, why: data?.why ?? "" };
  }

  /**
   * Starts a job and follows it: `on(state, newPages)` after every look.
   * @returns {{ stop(): void, done: Promise<{ state, seen, skipped, count } | { offline: true } | { ok: false }> }}
   */
  function follow(kind, body, on = () => {}, every = 1000) {
    let job = null;
    let stopped = false;
    const done = (async () => {
      const started = await call("POST", `/api/${kind}`, body);
      if (!started.ok) return started;
      job = started.data.job;
      if (stopped) void call("DELETE", `/api/${kind}/${job}`);
      let count = 0;
      for (let misses = 0; ;) {
        const r = await call("GET", `/api/${kind}/${job}?after=${count}`);
        if (r.offline) { if (++misses >= 5) return r; } else if (!r.ok) return r;
        else {
          misses = 0;
          count += r.data.pages.length;
          on(r.data, r.data.pages);
          if (r.data.state !== "running") return { ...r.data, pages: undefined };
        }
        await new Promise((wake) => setTimeout(wake, every));
      }
    })();
    return { stop: () => { stopped = true; if (job) void call("DELETE", `/api/${kind}/${job}`); }, done };
  }

  return { get: (p) => call("GET", p), post: (p, b, t) => call("POST", p, b, t), del: (p) => call("DELETE", p), follow };
}

/**
 * One self-learning run for one memory: her questions and interests, looked
 * up on Wikipedia and on the sites she may read. Gives back the pages; what
 * is worth keeping decides learn.keep().
 * @returns {Promise<{ pages: object[], result }>} result as from follow()
 */
export async function lookUp(helper, ai, lang, on = () => {}, every = 1000) {
  const list = queries(ai);
  if (!helper || !ai.learn?.on || !list.length) return { pages: [], result: { state: "done", seen: 0 } };
  const pages = [];
  const run = helper.follow("learn", { queries: list, lang, sites: ai.learn.sites.slice(0, LEARN.sites), most: LEARN.pages }, (state, fresh) => { pages.push(...fresh); on(state); }, every);
  return { pages, result: await run.done };
}
