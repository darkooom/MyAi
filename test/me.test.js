import assert from "node:assert/strict";
import { test } from "node:test";

import { pieces } from "../src/screens/me.js";

test("a long file is cut into pieces that each fit one entry", () => {
  const para = "Ein Satz über mich. ".repeat(40).trim();
  const text = Array.from({ length: 600 }, () => para).join("\n\n").slice(0, 400_000);
  const list = pieces(text);
  assert.ok(list.length >= 20, `${list.length} pieces`);
  for (const p of list) assert.ok(p.length <= 20_000 && p.length > 10_000);
  // Cut at a paragraph: every piece ends with a whole sentence.
  for (const p of list.slice(0, -1)) assert.ok(p.endsWith("."), p.slice(-20));
  assert.equal(list.join(" ").replace(/\s+/g, ""), text.replace(/\s+/g, ""));
});

test("text without any break is still cut, and nothing is lost", () => {
  const text = "x".repeat(45_000);
  const list = pieces(text);
  assert.deepEqual(list.map((p) => p.length), [20_000, 20_000, 5_000]);
});

test("a short text stays one piece", () => {
  assert.deepEqual(pieces("  Hallo.\n\n\n\nWelt.  "), ["Hallo.\n\nWelt."]);
});
