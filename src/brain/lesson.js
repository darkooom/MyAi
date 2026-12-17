/**
 * One lesson: takes what a person has taught and turns it into a trained net.
 * The same code runs in the background worker, in the tests and in the README
 * numbers.
 */
import { Net } from "./net.js";
import { random } from "./random.js";
import * as see from "./see.js";
import * as talk from "./talk.js";
import * as writing from "./write.js";

/** Below these a lesson would not teach anything. */
export const LEAST = { topics: 2, phrases: 3, things: 2, pictures: 5, letters: 400 };

/** Keeps a few examples back for the exam, but never thins out a small topic. */
function split(groups, r, most = 0.2) {
  const learn = [];
  const exam = [];
  groups.forEach((items, label) => {
    const rest = items.map((item) => ({ item, label }));
    const held = items.length >= 5 ? Math.max(1, Math.round(items.length * most)) : 0;
    for (let i = 0; i < held; i++) exam.push(...rest.splice(r.int(rest.length), 1));
    learn.push(rest);
  });
  return { learn, exam };
}

function sorting({ groups, inputs, hidden, encode, vary, other, seed, steps }) {
  const r = random(seed);
  const { learn, exam } = split(groups, r);
  const outputs = groups.length + (other ? 1 : 0);
  if (other) learn.push(other.map((item) => ({ item, label: groups.length })));
  const net = new Net({ inputs, hidden: [hidden], outputs, seed });
  const known = learn.slice(0, groups.length).flat();
  const right = ({ item, label }) => {
    const p = net.run(...encode(item));
    return p.indexOf(Math.max(...p)) === label;
  };
  let result = null;
  const look = random(seed + 1);
  return {
    net,
    steps,
    step(i) {
      // For the last stretch the exam questions join in: nothing taught is wasted.
      if (exam.length && !result && i >= steps * 0.85) {
        result = { right: exam.filter(right).length, of: exam.length };
        for (const e of exam) learn[e.label].push(e);
      }
      let loss = 0;
      for (let k = 0; k < 16; k++) {
        const group = r.pick(learn);
        const { item, label } = r.pick(group);
        loss += net.learn(...encode(vary(item, r)), label, { drop: 0.15, smooth: 0.04 });
      }
      net.update(0.004 * (1 - (0.9 * i) / steps), 0.002);
      return loss / 16;
    },
    /**
     * How much of the taught material sits right now: answered correctly, with
     * confidence, and in a slightly changed form. Lucky guesses do not count.
     */
    score() {
      const n = Math.min(60, known.length * 3);
      let sits = 0;
      for (let i = 0; i < n; i++) {
        const { item, label } = known[i % known.length];
        if (net.run(...encode(vary(item, look)))[label] > 0.6) sits += 1;
      }
      return sits / n;
    },
    /** What the half-trained AI makes of one of the examples. */
    probe() {
      const example = r.pick(known);
      const p = net.run(...encode(example.item));
      const guess = p.indexOf(Math.max(...p));
      return { item: example.item, label: example.label, guess, sure: p[guess] };
    },
    result: () => result,
  };
}

function writer({ text, seed, steps }) {
  const r = random(seed);
  const clean = writing.tidy(text);
  const letters = writing.alphabet(clean);
  const index = new Map(letters.map((c, i) => [c, i]));
  const codes = [...`\n${clean}`].filter((c) => index.has(c)).map((c) => index.get(c));
  const net = new Net({ inputs: writing.REACH * letters.length, hidden: [128, 64], outputs: letters.length, seed });
  let hits = 0.02;
  return {
    net,
    steps,
    letters,
    step(i) {
      let loss = 0;
      for (let k = 0; k < 32; k++) {
        const at = 1 + r.int(codes.length - 1);
        const { ids } = writing.encode(codes, at, letters.length);
        const one = net.learn(ids, null, codes[at], { drop: 0.05 });
        hits += ((Math.exp(-one) > 0.5 ? 1 : 0) - hits) * 0.002;
        loss += one;
      }
      net.update(0.0035 * (1 - (0.93 * i) / steps), 0.0005);
      return loss / 32;
    },
    score: () => hits,
    probe() {
      const starts = clean.split(/(?<=[.!?\n])\s+/).filter((s) => s.length > 12);
      const start = (starts.length ? r.pick(starts) : clean).split(" ")[0];
      return { item: start, text: start + writing.write(net, letters, start, { length: 60, fantasy: 0.45, next: r.next }) };
    },
    result: () => null,
  };
}

export function lesson(ai, { seed = 7 } = {}) {
  if (ai.kind === "write") return writer({ text: ai.text, seed, steps: 3000 });
  if (ai.kind === "see")
    return sorting({
      groups: ai.things.map((t) => t.pictures),
      inputs: see.INPUTS,
      hidden: 64,
      encode: (rgb) => { const { ids, values } = see.encode(rgb, ai.drawing); return [ids, values]; },
      vary: (rgb, r) => see.vary(rgb, r, ai.drawing),
      seed,
      steps: 420,
    });
  // The title of a topic is an example too, as long as it is not one already.
  const own = ai.topics.map((t) => [...new Set([...t.phrases, ...(t.title.trim() ? [t.title.trim()] : [])])]);
  // An everyday sentence that the person has taught themselves is no longer "other".
  const taught = new Set(own.flat().flatMap(talk.words).filter((w) => w.length > 4));
  return sorting({
    groups: own,
    inputs: talk.INPUTS,
    hidden: 64,
    encode: (item) => { const { ids, values } = Array.isArray(item) ? talk.encode("", item) : talk.encode(item); return [ids, values]; },
    vary: talk.vary,
    other: talk.OTHER.filter((s) => !talk.words(s).some((w) => taught.has(w))),
    seed,
    steps: 700,
  });
}
