import assert from "node:assert/strict";
import { test } from "node:test";

import { accept, addPages, discard, due, keep, LEARN, queries, ready } from "../src/brain/learn.js";
import { samples } from "../src/samples.js";
import { connect, lookUp } from "../src/ui/helper.js";

const HOUR = 3600_000;
const person = () => ready({ ...samples("de").me, net: null, stale: false });
const page = (url, title, text, query) => ({ url, title, text, at: 1700000000000, query });
const bernhardiner = "Der Bernhardiner ist eine große Hunderasse aus der Schweiz. Bernhardiner wiegen oft mehr als 70 Kilogramm. " +
  "Die Hunde wurden im Hospiz am Großen Sankt Bernhard gezüchtet. Heute ist der Bernhardiner ein ruhiger Familienhund. " +
  "Ganz anders: Die Schweiz hat vier Landessprachen und viele Berge. Der Käse aus dem Emmental hat Löcher.";

test("pages from the web become entries, and the same address replaces the old one", () => {
  const ai = person();
  const n = ai.entries.length;
  ai.net = {};
  const r = addPages(ai, [page("https://a.de/1", "Eins", "Ein Text über Hunde. ".repeat(20)), page("https://a.de/2", "", "Zwei ".repeat(20))]);
  assert.deepEqual(r, { added: 2, replaced: 0, full: false });
  assert.equal(ai.entries.length, n + 2);
  assert.equal(ai.stale, true);
  const web = ai.entries.filter((e) => e.type === "web");
  assert.deepEqual(web.map((e) => [e.title, e.source]), [["Eins", "https://a.de/1"], ["https://a.de/2", "https://a.de/2"]]);
  ai.feedback.push({ q: "Hunde?", entry: web[0].id });
  addPages(ai, [page("https://a.de/1", "Eins neu", "Neu über Hunde. ".repeat(20))]);
  assert.equal(ai.entries.filter((e) => e.source === "https://a.de/1").length, 1);
  assert.equal(ai.entries.find((e) => e.source === "https://a.de/1").title, "Eins neu");
  assert.ok(!ai.feedback.some((f) => f.entry === web[0].id), "no correction points at a page that is gone");
  // A full memory takes what fits, and says so.
  const crowded = person();
  while (crowded.entries.length < 1999) crowded.entries.push({ id: `x${crowded.entries.length}`, type: "note", title: "", text: "x", source: "", added: 1 });
  assert.equal(addPages(crowded, [page("https://a.de/3", "Drei", "x ".repeat(30000)), page("https://a.de/4", "Vier", "y")]).full, true);
  assert.equal(crowded.entries.length, 2000);
});

test("she learns by herself only when it is switched on, and not too often", () => {
  const ai = person();
  const now = 1_800_000_000_000;
  assert.equal(due(ai, now, true), false, "off by default");
  ai.learn.on = true;
  assert.equal(due(ai, now, true), true, "never before");
  ai.learn.last = now - 2 * HOUR;
  assert.equal(due(ai, now, true), true, "opening, last run two hours ago");
  assert.equal(due(ai, now, false), false, "but the six hours are not over");
  ai.learn.last = now - 30 * 60_000;
  assert.equal(due(ai, now, true), false, "opened again after half an hour");
  ai.learn.last = now - 6 * HOUR;
  assert.equal(due(ai, now, false), true);
});

test("open questions come first, newest first, then interests; ten at most", () => {
  const ai = person();
  ai.open = ["Wie alt wird ein Hund?", "Was ist Espresso?"];
  ai.learn.interests = ["Hunde", "was ist espresso?", "Gärtnern"];
  assert.deepEqual(queries(ai), ["Was ist Espresso?", "Wie alt wird ein Hund?", "Hunde", "Gärtnern"]);
  ai.open = Array.from({ length: 15 }, (_, i) => `Frage ${i}`);
  assert.equal(queries(ai).length, LEARN.queries);
});

test("she keeps only what is about the question, and nothing twice", () => {
  const ai = person();
  const fresh = keep(ai, [page("https://de.wikipedia.org/wiki/Bernhardiner", "Bernhardiner", bernhardiner, "Wie schwer wird ein Bernhardiner?"), page("https://x.de/", "Nichts", "Hier steht nur etwas über Autos und Reifen und Motoren. ".repeat(5), "Wie schwer wird ein Bernhardiner?")]);
  assert.ok(fresh.length >= 1 && fresh.length <= LEARN.perPage);
  assert.ok(fresh.every((f) => f.url.includes("wikipedia") && /Bernhardiner/.test(f.text)));
  assert.ok(!fresh.some((f) => /Emmental/.test(f.text) && !/Bernhardiner/.test(f.text)));
  assert.equal(ai.found.length, fresh.length);
  assert.equal(keep(ai, [page("https://de.wikipedia.org/wiki/Bernhardiner", "Bernhardiner", bernhardiner, "Wie schwer wird ein Bernhardiner?")]).length, 0, "nothing twice");
  // Nothing goes into her memory by itself.
  assert.ok(!ai.entries.some((e) => e.type === "web"));
  // Never more than 300 finds: the oldest go.
  ai.found = Array.from({ length: 300 }, (_, i) => ({ id: `o${i}`, title: "t", text: `alt ${i}`, url: "https://a.de/", query: "q", at: 1 }));
  keep(ai, [page("https://de.wikipedia.org/wiki/Bernhardiner", "Bernhardiner", bernhardiner, "Bernhardiner Gewicht")]);
  assert.equal(ai.found.length, 300);
  assert.ok(!ai.found.some((f) => f.id === "o0"));
});

test("taking a find over closes the question it answers", () => {
  const ai = person();
  ai.open = ["Wie schwer wird ein Bernhardiner?"];
  ai.net = {};
  const [first, second] = keep(ai, [page("https://de.wikipedia.org/wiki/Bernhardiner", "Bernhardiner", bernhardiner, "Wie schwer wird ein Bernhardiner?"), page("https://de.wikipedia.org/wiki/Hospiz", "Hospiz", "Das Hospiz am Großen Sankt Bernhard ist alt. Dort lebten Bernhardiner. ".repeat(3), "Bernhardiner Hospiz")]);
  assert.ok(first && second);
  assert.equal(accept(ai, [first.id]), 1);
  const entry = ai.entries.at(-1);
  assert.deepEqual([entry.type, entry.source, entry.text], ["web", first.url, first.text]);
  assert.deepEqual(ai.open, []);
  assert.deepEqual(ai.feedback.at(-1), { q: "Wie schwer wird ein Bernhardiner?", entry: entry.id });
  assert.equal(ai.stale, true);
  discard(ai, [second.id]);
  assert.equal(ai.found.length, 0);
  assert.equal(ai.entries.filter((e) => e.type === "web").length, 1);
});

/** A helper that answers from a list, and counts what it was asked. */
function fakeHelper(answers) {
  const asked = [];
  const doc = { getElementById: (id) => (id === "helper" ? { textContent: JSON.stringify({ key: "k" }) } : null) };
  const send = async (path, init) => {
    asked.push({ path, method: init.method, key: init.headers["x-myai-key"], body: init.body });
    const a = answers.shift();
    if (!a) throw new TypeError("Failed to fetch");
    return { ok: a.status === 200, status: a.status, json: async () => a.data };
  };
  return { client: connect(doc, send), asked };
}

test("the client brings the key, and says when the helper is away", async () => {
  assert.equal(connect({ getElementById: () => null }, async () => {}), null, "the file version has no helper");
  const { client, asked } = fakeHelper([{ status: 200, data: { myai: true } }]);
  assert.deepEqual(await client.get("/api/hello"), { ok: true, data: { myai: true } });
  assert.equal(asked[0].key, "k");
  assert.deepEqual(await client.get("/api/hello"), { offline: true });
});

test("a self-learning run asks the helper only when it is switched on", async () => {
  const ai = person();
  ai.open = ["Wie schwer wird ein Bernhardiner?"];
  const off = fakeHelper([]);
  assert.deepEqual((await lookUp(off.client, ai, "de")).pages, []);
  assert.equal(off.asked.length, 0);
  ai.learn.on = true;
  ai.learn.sites = ["https://hunde.de/"];
  const p = page("https://de.wikipedia.org/wiki/Bernhardiner", "Bernhardiner", bernhardiner, "Wie schwer wird ein Bernhardiner?");
  const on = fakeHelper([{ status: 200, data: { job: "j" } }, { status: 200, data: { state: "running", pages: [p], count: 1 } }, { status: 200, data: { state: "done", pages: [], count: 1, seen: 3 } }]);
  const run = await lookUp(on.client, ai, "de", () => {}, 1);
  assert.equal(run.result.state, "done");
  assert.deepEqual(run.pages, [p]);
  assert.deepEqual(JSON.parse(on.asked[0].body), { queries: ["Wie schwer wird ein Bernhardiner?"], lang: "de", sites: ["https://hunde.de/"], most: 30 });
  assert.equal(on.asked[2].path, "/api/learn/j?after=1");
});
