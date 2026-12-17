import assert from "node:assert/strict";
import { test } from "node:test";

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

test("a finished page cannot be broken by what someone taught", () => {
  const html = shell({ title: "</title><script>alert(1)</script>", css: "", js: "", carried: JSON.stringify("</script><script>alert(1)</script>") });
  assert.equal(html.match(/<script/g).length, 2);
  assert.match(html, /connect-src 'none'/);
});
