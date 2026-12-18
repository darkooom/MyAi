import assert from "node:assert/strict";
import { test } from "node:test";

import { lesson } from "../src/brain/lesson.js";
import { Net } from "../src/brain/net.js";
import { recognise, reply, why } from "../src/brain/use.js";
import { write } from "../src/brain/write.js";
import { random } from "../src/brain/random.js";
import { samples } from "../src/samples.js";

const train = (ai, seed) => {
  const l = lesson(ai, { seed });
  for (let i = 0; i < l.steps; i++) l.step(i);
  return l;
};

test("the gradient matches a measured slope", () => {
  const net = new Net({ inputs: 5, hidden: [6, 4], outputs: 3, seed: 3 });
  const ids = [0, 2, 4];
  const values = [1, -0.5, 2];
  net.learn(ids, values, 1);
  for (const block of net.blocks())
    for (let i = 0; i < block.w.length; i += 3) {
      const old = block.w[i];
      const loss = (v) => { block.w[i] = v; return -Math.log(net.run(ids, values)[1]); };
      const slope = (loss(old + 1e-3) - loss(old - 1e-3)) / 2e-3;
      block.w[i] = old;
      assert.ok(Math.abs(slope - block.g[i]) < 5e-3, `${slope} != ${block.g[i]}`);
    }
});

test("an outside gradient matches a measured slope", () => {
  const net = new Net({ inputs: 5, hidden: [6, 4], outputs: 3, seed: 5 });
  const ids = [0, 3]; const values = [1, 0.7]; const dir = Float32Array.from([0.3, -1, 0.5]);
  const loss = () => net.embed(ids, values).reduce((s, v, i) => s + v * dir[i], 0);
  loss(); net.push(ids, values, dir);
  for (const block of net.blocks())
    for (let i = 0; i < block.w.length; i += 3) {
      const old = block.w[i];
      block.w[i] = old + 1e-3; const up = loss(); block.w[i] = old - 1e-3; const down = loss(); block.w[i] = old;
      assert.ok(Math.abs((up - down) / 2e-3 - block.g[i]) < 5e-3);
    }
});

test("talking: answers what it was taught, also with typos, and admits the rest", () => {
  for (const lang of ["de", "en"]) {
    const ai = samples(lang).talk;
    const l = train(ai);
    assert.ok(l.score() > 0.97);
    const net = Net.unpack(l.net.pack());
    ai.topics.forEach((topic, i) => assert.equal(reply(net, ai, topic.phrases[0]).topic, i, topic.phrases[0]));
    const typo = lang === "de" ? "was kosett eine kugel" : "how mcuh is a scoop";
    assert.equal(reply(net, ai, typo).topic, 1);
    const odd = { de: ["xyzzy", "wie weit ist der mond weg", "habt ihr mango", "wer ist der chef"], en: ["xyzzy", "how far away is the moon", "do you have kiwi", "who is the boss"] };
    for (const q of odd[lang])
      assert.equal(reply(net, ai, q).topic, null, q);
    assert.ok(why(net, ai, ai.topics[1].phrases[0]).length > 0);
  }
});

test("seeing: tells drawings apart that it has never seen", () => {
  const ai = samples("de").see;
  const net = Net.unpack(train(ai).net.pack());
  const fresh = samples("de", 99).see;
  let right = 0;
  let of = 0;
  fresh.things.forEach((thing, i) => thing.pictures.forEach((p) => { of += 1; if (recognise(net, ai, p)[0].index === i) right += 1; }));
  assert.ok(right / of > 0.9, `${right} of ${of}`);
});

test("writing: ends up using real words from the text", () => {
  const ai = samples("de").write;
  const l = train(ai);
  const out = write(l.net, l.letters, "Widder", { length: 400, fantasy: 0.4, next: random(1).next });
  const known = new Set(ai.text.toLowerCase().match(/\p{L}+/gu));
  const found = out.toLowerCase().match(/\p{L}+/gu);
  const share = found.filter((w) => known.has(w)).length / found.length;
  assert.ok(share > 0.8, `${share}: ${out}`);
});
