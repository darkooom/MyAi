import assert from "node:assert/strict";
import { test } from "node:test";

import { lesson } from "../src/brain/lesson.js";
import { Net } from "../src/brain/net.js";
import { samples } from "../src/samples.js";
import { shell } from "../src/shell.js";
import { fromFile, toFile } from "../src/ui/store.js";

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
  assert.equal(file.version, 2);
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
    broken((f) => (f.ai.entries[0].type = "web")),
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
