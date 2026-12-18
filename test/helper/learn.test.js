import assert from "node:assert/strict";
import { test } from "node:test";

import { routes } from "../../helper/api.js";
import { createFetcher } from "../../helper/fetch.js";
import { createJobs } from "../../helper/jobs.js";
import { keys } from "../../helper/learn.js";
import { createHelper } from "../../helper/server.js";
import { call, site } from "./tools.js";

const long = (s) => `${s} `.repeat(30);

/** A Wikipedia that knows two articles per question. */
const wiki = () => site({
  "/w/api.php": (u) => {
    const q = u.searchParams;
    if (q.get("list") === "search") {
      const s = q.get("srsearch");
      return { type: "application/json", body: JSON.stringify({ query: { search: [{ title: `${s} (Artikel)` }, { title: `${s} (Geschichte)` }] } }) };
    }
    const title = q.get("titles");
    return { type: "application/json", body: JSON.stringify({ query: { pages: [{ title, fullurl: `https://de.wikipedia.org/wiki/${encodeURIComponent(title)}`, extract: long(`Über ${title}.`) }] } }) };
  },
});

async function helper(w) {
  const jobs = createJobs();
  const h = createHelper({ page: () => "", port: 0, routes: routes({ fetcher: createFetcher({ homeNet: true, gap: 10 }), jobs, wiki: () => w.url }) });
  const port = await h.listen(0);
  const ask = (method, path, body) => call(port, { method, path, headers: { "x-myai-key": h.key, ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body) });
  const run = async (body) => {
    const r = await ask("POST", "/api/learn", body);
    assert.equal(r.status, 200, JSON.stringify(r.data));
    for (let i = 0; i < 400; i++) {
      const s = (await ask("GET", `/api/learn/${r.data.job}`)).data;
      if (s.state !== "running") return s;
      await new Promise((done) => setTimeout(done, 20));
    }
    throw new Error("still running");
  };
  return { ask, run, close: async () => { jobs.close(); await h.close(); } };
}

test("the words of a question that say something", () => {
  assert.deepEqual(keys("Wie alt wird ein Hund?"), ["alt", "wird", "hund"]);
});

test("looks things up on Wikipedia, with the question and the article's address", async () => {
  const w = await wiki();
  const h = await helper(w);
  try {
    const done = await h.run({ queries: ["Bernhardiner", "Kaffee"], lang: "de" });
    assert.equal(done.state, "done");
    assert.deepEqual(done.pages.map((p) => [p.query, p.title]), [["Bernhardiner", "Bernhardiner (Artikel)"], ["Bernhardiner", "Bernhardiner (Geschichte)"], ["Kaffee", "Kaffee (Artikel)"], ["Kaffee", "Kaffee (Geschichte)"]]);
    assert.equal(done.pages[0].url, "https://de.wikipedia.org/wiki/Bernhardiner%20(Artikel)");
    assert.match(done.pages[0].text, /^Über Bernhardiner \(Artikel\)\./);
    // Nothing asked for, nothing looked up.
    const before = w.log.length;
    assert.equal((await h.run({ queries: [], lang: "de" })).pages.length, 0);
    assert.equal(w.log.length, before);
  } finally { await h.close(); await w.close(); }
});

test("on an allowed site only the links that fit are followed, and never more pages than allowed", async () => {
  const w = await wiki();
  const pages = { "/": `<p>Start</p>${["hunde-pflege", "katzen", "garten", "auto", "hunde-futter", "hundeschule", "kochen", "reisen", "musik", "sport"].map((p) => `<a href="/${p}">${p.replace("-", " ")}</a>`).join(" ")}<a href="/x">Alles über Hunde</a>` };
  for (const p of ["hunde-pflege", "katzen", "garten", "auto", "hunde-futter", "hundeschule", "kochen", "reisen", "musik", "sport", "x"]) pages[`/${p}`] = `<title>${p}</title><p>${long(p)}</p>`;
  const s = await site(pages);
  const h = await helper(w);
  try {
    const done = await h.run({ queries: ["Was fressen Hunde?"], lang: "de", sites: [`${s.url}/`] });
    const fromSite = done.pages.filter((p) => p.url.startsWith(s.url));
    assert.equal(fromSite.length, 3);
    for (const p of fromSite) assert.match(p.url, /hunde|\/x$/);
    assert.ok(!s.log.some((l) => /katzen|garten|auto|kochen/.test(l.path)));
    const few = await h.run({ queries: ["Hunde", "Katzen"], lang: "en", sites: [`${s.url}/`], most: 4 });
    assert.ok(few.seen <= 4);
    assert.ok(few.pages.length <= 4);
  } finally { await h.close(); await w.close(); await s.close(); }
});

test("odd requests are refused", async () => {
  const w = await wiki();
  const h = await helper(w);
  try {
    for (const bad of [{ queries: ["x"], lang: "fr" }, { queries: "x", lang: "de" }, { queries: Array(11).fill("x"), lang: "de" }, { queries: ["x"], lang: "de", sites: ["file:///etc/passwd"] }, { queries: ["x"], lang: "de", most: 31 }, { queries: [""], lang: "de" }])
      assert.equal((await h.ask("POST", "/api/learn", bad)).status, 400, JSON.stringify(bad));
  } finally { await h.close(); await w.close(); }
});
