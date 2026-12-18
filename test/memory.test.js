import assert from "node:assert/strict";
import { test } from "node:test";

import { index, passages, search } from "../src/brain/memory.js";

const entry = (id, title, text, added = 1, type = "note") => ({ id, type, title, text, source: "", added });

test("a passage never gets longer than 600 characters", () => {
  const list = passages({ entries: [entry("a", "Lang", "wort ".repeat(80000))] });
  assert.ok(list.length >= 600 && list.length <= 3000, `${list.length} passages`);
  for (const p of list) assert.ok(p.text.length <= 600);
});

test("search finds the passage with the words, also with a typo", () => {
  const list = passages({
    entries: [
      entry("1", "Kaffee", "Ich trinke meinen Kaffee schwarz.", 1),
      entry("2", "Haustier", "Mein Hund heißt Bello.", 2),
      entry("3", "Arbeit", "Ich arbeite bei Facetronic.", 3),
    ],
  });
  const found = search(index(list), "wie heist mein hund");
  assert.equal(list[found[0].at].entry, "2");
});

test("filler words alone find nothing", () => {
  const ix = index(passages({ entries: [entry("1", "Kaffee", "Ich trinke Kaffee.")] }));
  assert.deepEqual(search(ix, "und das ist es"), []);
  assert.deepEqual(search(ix, ""), []);
});

test("an about entry is one passage with its title in the index", () => {
  const list = passages({ entries: [entry("me", "Über mich", "Ich heiße Darko. Ich wohne in Wien.", 1, "about")] });
  assert.equal(list.length, 1);
  assert.equal(list[0].text, "Ich heiße Darko. Ich wohne in Wien.");
  assert.equal(list[0].index, "Über mich Ich heiße Darko. Ich wohne in Wien.");
});

test("the oldest entries are kept when there are too many passages", () => {
  const entries = [entry("new", "Neu", "Ein neuer Satz.", 9), entry("old", "Alt", "wort ".repeat(500000), 1)];
  const list = passages({ entries });
  assert.equal(list.length, 3000);
  assert.ok(list.every((p) => p.entry === "old"));
});
