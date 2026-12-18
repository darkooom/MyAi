import assert from "node:assert/strict";
import { test } from "node:test";

import { routes } from "../../helper/api.js";
import { normal, within } from "../../helper/crawl.js";
import { createFetcher } from "../../helper/fetch.js";
import { createJobs } from "../../helper/jobs.js";
import { createHelper } from "../../helper/server.js";
import { shell } from "../../src/shell.js";
import { call, site } from "./tools.js";

const words = (n) => `Seite ${n} erzählt etwas über Hunde, Katzen und Pferde. `.repeat(6);

/** Twelve pages in a row under /p/, each linking to the next two; page 7 is forbidden; page 3 links out. */
async function sites() {
  const away = await site({ "/": `<p>${words("fremd")}</p>` });
  const pages = { "/robots.txt": "User-agent: *\nDisallow: /p/7" };
  for (let n = 1; n <= 12; n++) pages[`/p/${n}`] = `<title>Seite ${n}</title><p>${words(n)}</p><a href="/p/${n + 1}#x">weiter</a> <a href="${n + 2}?utm_source=x">übernächste</a>${n === 3 ? `<a href="${away.url}/">raus</a><a href="/other/1">daneben</a>` : ""}`;
  pages["/other/1"] = `<p>${words("daneben")}</p>`;
  return { home: await site(pages), away };
}

async function helper(gap = 40) {
  const jobs = createJobs();
  const h = createHelper({ page: (k) => shell({ title: "MyAi", css: "", js: "", helper: k }), port: 0, routes: routes({ fetcher: createFetcher({ homeNet: true, gap }), jobs }) });
  const port = await h.listen(0);
  const ask = (method, path, body) => call(port, { method, path, headers: { "x-myai-key": h.key, ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body) });
  return { ask, close: async () => { jobs.close(); await h.close(); } };
}

async function until(ask, job, test = (r) => r.state !== "running") {
  for (let i = 0; i < 400; i++) {
    const r = (await ask("GET", `/api/crawl/${job}`)).data;
    if (test(r)) return r;
    await new Promise((done) => setTimeout(done, 25));
  }
  throw new Error("job did not finish");
}

test("addresses: one way of writing each, and what belongs to a site", () => {
  assert.equal(normal("https://Example.COM/a?utm_source=x&b=1#top"), "https://example.com/a?b=1");
  const inDocs = within("https://www.example.com/docs/intro.html");
  assert.ok(inDocs("https://example.com/docs/more"));
  assert.ok(!inDocs("https://example.com/blog/"));
  assert.ok(!inDocs("https://example.org/docs/"));
  assert.ok(within("https://example.com/")("https://example.com/anything"));
});

test("reads only this page, or a site up to a number of pages", async () => {
  const { home, away } = await sites();
  const h = await helper();
  try {
    const one = (await h.ask("POST", "/api/crawl", { url: `${home.url}/p/1`, whole: false })).data.job;
    const single = await until(h.ask, one);
    assert.equal(single.state, "done");
    assert.deepEqual(single.pages.map((p) => p.title), ["Seite 1"]);
    assert.match(single.pages[0].url, /\/p\/1$/);

    const before = home.log.length;
    const five = (await h.ask("POST", "/api/crawl", { url: `${home.url}/p/1`, whole: true, most: 8 })).data.job;
    const site8 = await until(h.ask, five);
    assert.equal(site8.state, "done");
    assert.equal(site8.pages.length, 8);
    assert.ok(site8.pages.every((p) => p.url.startsWith(`${home.url}/p/`)));
    assert.ok(!home.log.some((l) => l.path.startsWith("/p/7")), "robots.txt says no to page 7");
    assert.ok(!home.log.some((l) => l.path.startsWith("/other")), "stays below where it started");
    assert.equal(away.log.length, 0, "never leaves the site");
    const second = home.log.slice(before).map((l) => l.path.split("?")[0]);
    assert.equal(new Set(second).size, second.length, "no page twice");
  } finally { await h.close(); await home.close(); await away.close(); }
});

test("stops when asked, and keeps what it found", async () => {
  const { home, away } = await sites();
  const h = await helper(300);
  try {
    const job = (await h.ask("POST", "/api/crawl", { url: `${home.url}/p/1`, whole: true, most: 50 })).data.job;
    const two = await until(h.ask, job, (r) => r.count >= 2);
    assert.equal((await h.ask("DELETE", `/api/crawl/${job}`)).status, 200);
    const asked = home.log.length;
    const end = await until(h.ask, job);
    assert.equal(end.state, "stopped");
    await new Promise((done) => setTimeout(done, 700));
    assert.ok(home.log.length <= asked + 1, "at most the request that was under way");
    assert.ok(end.count >= two.count && end.count <= 3);
    // Only what is new since the last look.
    assert.equal((await h.ask("GET", `/api/crawl/${job}?after=${end.count}`)).data.pages.length, 0);
    assert.equal((await h.ask("GET", `/api/crawl/${job}?after=1`)).data.pages.length, end.count - 1);
  } finally { await h.close(); await home.close(); await away.close(); }
});

test("no more than three jobs at once, nothing without the key, nothing odd", async () => {
  const { home, away } = await sites();
  const h = await helper(2000);
  try {
    for (let i = 0; i < 3; i++) assert.equal((await h.ask("POST", "/api/crawl", { url: `${home.url}/p/${i + 1}`, whole: true })).status, 200);
    assert.equal((await h.ask("POST", "/api/crawl", { url: `${home.url}/p/5` })).status, 429);
    for (const bad of [{ url: "javascript:alert(1)" }, { url: `${home.url}/`, most: 501 }, { url: `${home.url}/`, most: 0 }, { url: 5 }, { url: `${home.url}/`, whole: "yes" }])
      assert.equal((await h.ask("POST", "/api/crawl", bad)).status, 400, JSON.stringify(bad));
    assert.equal((await h.ask("GET", "/api/crawl/0123456789abcdef")).status, 404);
  } finally { await h.close(); await home.close(); await away.close(); }
  const s = createHelper({ page: () => "", port: 0, routes: routes({}) });
  const port = await s.listen(0);
  try {
    assert.equal((await call(port, { method: "POST", path: "/api/crawl", headers: { "content-type": "application/json" }, body: "{}" })).status, 403);
  } finally { await s.close(); }
});
