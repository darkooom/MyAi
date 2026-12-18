/** Everything the page may ask the helper, besides hello. */
import { CRAWL, crawl } from "./crawl.js";
import { createFetcher } from "./fetch.js";
import { createJobs } from "./jobs.js";
import { LEARN, learn, wikipedia } from "./learn.js";
import { PDF, readPdf } from "./pdf.js";
import { body, json, Refusal } from "./server.js";

const web = (v) => {
  if (typeof v !== "string" || v.length > 2000) return false;
  try { const u = new URL(v); return u.protocol === "http:" || u.protocol === "https:"; } catch { return false; }
};
export const check = { web };

/**
 * @param homeNet allow addresses in the home network (tests and development only)
 * @param fetcher, jobs, wiki: given by tests; one of each per helper, so all jobs share the pauses per host
 */
export function routes({ homeNet = false, fetcher = createFetcher({ homeNet }), jobs = createJobs(), wiki = wikipedia } = {}) {
  let reading = 0;
  const after = (url) => Number.parseInt(url.searchParams.get("after") ?? "0", 10) || 0;
  return [
    {
      method: "POST", path: /^\/api\/crawl$/, run: async ({ req }) => {
        const { url, whole = false, most = CRAWL.usual } = await json(req);
        if (!web(url) || typeof whole !== "boolean" || !Number.isInteger(most) || most < 1 || most > CRAWL.most) throw new Refusal(400, "input");
        return jobs.start(crawl(fetcher, { url, whole, most }));
      },
    },
    {
      method: "POST", path: /^\/api\/learn$/, run: async ({ req }) => {
        const { queries, lang, sites = [], most = LEARN.most } = await json(req);
        const text = (q) => typeof q === "string" && q.trim() && q.length <= 300;
        if (!Array.isArray(queries) || queries.length > LEARN.queries || !queries.every(text)) throw new Refusal(400, "input");
        if (lang !== "de" && lang !== "en") throw new Refusal(400, "input");
        if (!Array.isArray(sites) || sites.length > LEARN.sites || !sites.every(web)) throw new Refusal(400, "input");
        if (!Number.isInteger(most) || most < 1 || most > LEARN.most) throw new Refusal(400, "input");
        return jobs.start(learn(fetcher, { queries, lang, sites, most }, { wiki }));
      },
    },
    {
      method: "POST", path: /^\/api\/pdf$/, run: async ({ req }) => {
        if (!String(req.headers["content-type"] ?? "").startsWith("application/pdf")) throw new Refusal(415, "type");
        if (Number(req.headers["content-length"]) > PDF.bytes) throw new Refusal(413, "size");
        // At most two PDFs at once: each may be 50 MB in memory.
        if (reading >= 2) throw new Refusal(429, "busy");
        reading++;
        try { return await readPdf(await body(req, PDF.bytes)); } finally { reading--; }
      },
    },
    { method: "GET", path: /^\/api\/(?:crawl|learn)\/([0-9a-f]{16})$/, run: ({ match, url }) => jobs.look(match[1], after(url)) },
    { method: "DELETE", path: /^\/api\/(?:crawl|learn)\/([0-9a-f]{16})$/, run: ({ match }) => jobs.stop(match[1]) },
  ];
}
