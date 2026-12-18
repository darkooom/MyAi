import assert from "node:assert/strict";
import { test } from "node:test";

import { lesson } from "../src/brain/lesson.js";
import { Net } from "../src/brain/net.js";
import { samples } from "../src/samples.js";
import { shell } from "../src/shell.js";
import { fromBackup, fromFile, toBackup, toFile } from "../src/ui/store.js";

const trained = () => {
  const ai = { id: "1", net: null, letters: null, result: { right: 3, of: 5 }, stale: false, ...samples("en").talk };
  const net = new Net({ inputs: 4096, hidden: [64], outputs: ai.topics.length + 1 });
  net.learn([1, 7], [1, 1], 0);
  net.update(0.01);
  return { ...ai, net: net.pack() };
};

test("an AI survives the trip through a file", () => {
  const ai = trained();
  const back = fromFile(toFile(ai));
  assert.deepEqual(back.topics, ai.topics);
  assert.deepEqual(back.net, ai.net);
  assert.notEqual(back.id, ai.id);
  const pictures = fromFile(toFile({ id: "2", net: null, ...samples("en").see }));
  assert.equal(pictures.things[0].pictures[0].length, 64 * 64 * 3);
});

/** A person with a few corrections and a net that has seen a handful of steps. */
const remembered = (lang = "de") => {
  const ai = samples(lang).me;
  const l = lesson(ai);
  for (let i = 0; i < 3; i++) l.step(i);
  const { entries } = ai;
  return { id: "3", ...ai, net: l.net.pack(), letters: null, result: { right: 4, of: 5 }, stale: false, feedback: [{ q: "Wie heißt du?", entry: entries[0].id }], open: ["Wo wohnst du?"], asked: 7, history: [{ right: 4, of: 5, at: 1700000000000 }] };
};

test("a memory survives the trip through a file", () => {
  const ai = remembered();
  const file = JSON.parse(toFile(ai));
  assert.equal(file.version, 3);
  const back = fromFile(toFile(ai));
  assert.equal(back.kind, "me");
  assert.deepEqual(back.entries, ai.entries);
  assert.deepEqual(back.feedback, ai.feedback);
  assert.deepEqual(back.open, ai.open);
  assert.deepEqual(back.history, ai.history);
  assert.equal(back.asked, 7);
  assert.deepEqual(back.net, ai.net);
  assert.notEqual(back.id, ai.id);
  // Without the lessons it must still carry what she knows, or she could not answer.
  assert.deepEqual(fromFile(toFile(ai, { memory: false })).entries, ai.entries);
});

test("old files still open", () => {
  const file = JSON.parse(toFile(trained()));
  file.version = 1;
  assert.equal(fromFile(JSON.stringify(file)).kind, "talk");
  // A memory only exists since version 2.
  const old = JSON.parse(toFile(remembered()));
  old.version = 1;
  assert.throws(() => fromFile(JSON.stringify(old)));
});

test("taught markup stays text", () => {
  const ai = remembered();
  const markup = "<img src=x onerror=alert(1)>";
  ai.entries = [{ ...ai.entries[0], title: markup, text: markup, source: markup }, ...ai.entries.slice(1)];
  const back = fromFile(toFile(ai));
  assert.equal(back.entries[0].text, markup);
  assert.equal(back.entries[0].title, markup);
});

test("files that do not fit are refused", () => {
  const broken = (change) => { const file = JSON.parse(toFile(trained())); change(file); return JSON.stringify(file); };
  for (const file of [
    "{",
    "{}",
    broken((f) => (f.ai.kind = "other")),
    broken((f) => (f.ai.net.inputs = 1e9)),
    broken((f) => f.ai.net.rows.push(5)),
    broken((f) => (f.ai.net.rows[0] = 9999)),
    broken((f) => f.ai.topics.pop()),
    broken((f) => (f.ai.name = { toString: 1 })),
  ])
    assert.throws(() => fromFile(file));
});

test("memories that do not fit are refused", () => {
  const broken = (change) => { const file = JSON.parse(toFile(remembered())); change(file); return JSON.stringify(file); };
  const many = (n) => Array.from({ length: n }, (_, i) => ({ id: `e${i}`, type: "note", title: "t", text: "x", source: "", added: 1 }));
  for (const file of [
    broken((f) => (f.ai.entries[0].type = "weird")),
    broken((f) => Object.assign(f.ai.entries[0], { type: "web", source: "javascript:alert(1)" })),
    broken((f) => Object.assign(f.ai.entries[0], { type: "web", source: "" })),
    broken((f) => (f.ai.learn = { on: "yes", interests: [], sites: [], last: 0 })),
    broken((f) => (f.ai.learn = { on: true, interests: [], sites: Array(21).fill("https://a.de/"), last: 0 })),
    broken((f) => (f.ai.learn = { on: true, interests: ["x".repeat(101)], sites: [], last: 0 })),
    broken((f) => (f.ai.learn = { on: true, interests: [], sites: ["file:///etc/passwd"], last: 0 })),
    broken((f) => (f.ai.found = [{ id: "f", title: "t", text: "x", url: "javascript:alert(1)", query: "q", at: 1 }])),
    broken((f) => (f.ai.found = Array.from({ length: 301 }, (_, i) => ({ id: `f${i}`, title: "t", text: "x", url: "https://a.de/", query: "q", at: 1 })))),
    broken((f) => (f.ai.found = [{ id: "f", title: "t", text: "x", url: "https://a.de/", query: "q", at: 1 }, { id: "f", title: "t", text: "x", url: "https://a.de/", query: "q", at: 1 }])),
    broken((f) => (f.ai.entries[0].text = { toString: 1 })),
    broken((f) => (f.ai.entries[0].text = "x".repeat(20_001))),
    broken((f) => (f.ai.entries[0].added = "yesterday")),
    broken((f) => (f.ai.entries[1].id = f.ai.entries[0].id)),
    broken((f) => (f.ai.entries = many(2001))),
    broken((f) => (f.ai.feedback = Array.from({ length: 2001 }, () => ({ q: "q", entry: "a1" })))),
    broken((f) => (f.ai.feedback[0].entry = 5)),
    broken((f) => (f.ai.open = Array.from({ length: 201 }, () => "q"))),
    broken((f) => (f.ai.open[0] = "q".repeat(301))),
    broken((f) => (f.ai.asked = -1)),
    broken((f) => (f.ai.asked = 1.5)),
    broken((f) => (f.ai.history = Array.from({ length: 201 }, () => ({ right: 1, of: 2, at: 1 })))),
    broken((f) => (f.ai.history[0].right = "all")),
    broken((f) => (f.ai.history[0].at = null)),
    broken((f) => (f.ai.net = new Net({ inputs: 2048, hidden: [256, 64], outputs: 128 }).pack())),
    broken((f) => (f.ai.net.outputs = 64)),
    broken((f) => (f.ai.net.hidden = [256, 32])),
    broken((f) => (f.ai.net.hidden = [256])),
  ])
    assert.throws(() => fromFile(file));
  assert.equal(fromFile(broken((f) => (f.ai.entries = many(2000))))?.entries.length, 2000);
});

test("a finished page cannot be broken by what someone taught", () => {
  const html = shell({ title: "</title><script>alert(1)</script>", css: "", js: "", carried: JSON.stringify("</script><script>alert(1)</script>") });
  assert.equal(html.match(/<script/g).length, 2);
  assert.match(html, /connect-src 'none'/);
});

/** She read a page, wants to learn by herself, and found something nobody has looked at yet. */
const learning = () => {
  const ai = remembered();
  ai.entries = [...ai.entries, { id: "w1", type: "web", title: "Bernhardiner", text: "Der Bernhardiner ist eine Hunderasse.", source: "https://de.wikipedia.org/wiki/Bernhardiner?x=1&y=2", added: 1700000000000 }];
  ai.learn = { on: true, interests: ["Hunde", "Kaffee"], sites: ["https://www.hundeschule.de/"], last: 1700000000000 };
  ai.found = [{ id: "f1", title: "Kaffee", text: "Kaffee ist ein Getränk.", url: "https://de.wikipedia.org/wiki/Kaffee", query: "Wie trinke ich Kaffee?", at: 1700000000001 }];
  return ai;
};

test("a memory that reads the web survives the trip through a file", () => {
  const ai = learning();
  const back = fromFile(toFile(ai));
  assert.deepEqual(back.entries, ai.entries);
  assert.deepEqual(back.learn, ai.learn);
  assert.deepEqual(back.found, ai.found);
});

test("a memory from before she could read the web opens, and does not learn by herself", () => {
  const file = JSON.parse(toFile(remembered()));
  file.version = 2;
  delete file.ai.learn;
  delete file.ai.found;
  const back = fromFile(JSON.stringify(file));
  assert.deepEqual(back.learn, { on: false, interests: [], sites: [], last: 0 });
  assert.deepEqual(back.found, []);
});

test("a backup brings every AI along, and leaves a broken one out whole", () => {
  const ais = [learning(), trained(), { id: "2", net: null, letters: null, result: null, stale: false, ...samples("de").write }];
  const file = JSON.parse(toBackup(ais));
  assert.equal(file.format, "myai-backup");
  file.ais[1].ai.net.rows.push(5); // the talking one is damaged on the way
  const { ais: back, broken } = fromBackup(JSON.stringify(file));
  assert.equal(broken, 1);
  assert.deepEqual(back.map((a) => a.kind), ["me", "write"]);
  assert.deepEqual(back[0].found, ais[0].found);
  assert.ok(back.every((a, i) => a.id !== ais[i].id));
  for (const bad of ["{", "{}", JSON.stringify({ format: "myai", version: 3, ai: {} }), JSON.stringify({ format: "myai-backup", version: 1, ais: Array(501).fill({}) })])
    assert.throws(() => fromBackup(bad));
});
