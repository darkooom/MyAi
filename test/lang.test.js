import assert from "node:assert/strict";
import { test } from "node:test";

import de from "../src/lang/de.js";
import en from "../src/lang/en.js";

/** Every text with its path and the blanks it expects. */
const flat = (value, path = "") =>
  typeof value === "string"
    ? [`${path} ${(value.match(/\{\w+\}/g) ?? []).sort().join(" ")}`]
    : Object.entries(value).flatMap(([key, v]) => flat(v, `${path}.${key}`));

test("both languages have the same texts with the same blanks", () => {
  assert.deepEqual(flat(de).sort(), flat(en).sort());
});

test("the questions about you are fifteen in both languages", () => {
  assert.equal(de.me.about.questions.length, 15);
  assert.equal(en.me.about.questions.length, 15);
});

test("the chapter on how an AI works has seven scenes in both languages", () => {
  for (const lang of [de, en]) {
    assert.equal(lang.explain.scenes.length, 7);
    for (const scene of lang.explain.scenes) assert.ok(scene.title && scene.text);
  }
});
