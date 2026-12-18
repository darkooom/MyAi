/**
 * One lesson: takes what a person has taught and turns it into a trained net.
 * The same code runs in the background worker, in the tests and in the README
 * numbers.
 */
import { near } from "./lexicon.js";
import { passages, sentences } from "./memory.js";
import { Net } from "./net.js";
import { random } from "./random.js";
import { dot, unit } from "./recall.js";
import * as see from "./see.js";
import * as talk from "./talk.js";
import * as writing from "./write.js";

/** Below these a lesson would not teach anything. */
export const LEAST = { topics: 2, phrases: 3, things: 2, pictures: 5, letters: 400, passages: 3 };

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

/** How often a training question swaps a word for one that means the same. */
const SWAP = 0.5;

/**
 * Learns where in a space of meaning each passage lives: a question and the
 * passage it came from are pulled together, the other passages of the batch
 * pushed away (contrastive learning).
 */
function remembering({ ai, seed, steps }) {
  const r = random(seed);
  const list = passages(ai);
  const net = new Net({ inputs: talk.INPUTS, hidden: [256, 64], outputs: 128, seed });
  const coded = list.map((p) => talk.encode(p.index));
  const parts = list.map((p) => sentences(p.index));
  const tokens = list.map((p) => p.index.split(/\s+/).filter(Boolean));
  const told = new Map();
  for (const { q, entry } of ai.feedback ?? []) told.set(entry, [...(told.get(entry) ?? []), q]);
  // Every correction comes round again and again, however large the memory is.
  const corrected = (ai.feedback ?? [])
    .map(({ q, entry }) => ({ q, at: list.findIndex((p) => p.entry === entry) }))
    .filter((f) => f.at >= 0);

  /** A question as someone might ask it about passage `at`. */
  const query = (at, r) => {
    const own = told.get(list[at].entry);
    if (own && r.chance(0.5)) { const text = own[r.int(own.length)]; return { text, shown: text, ...talk.encode(text) }; }
    let text;
    if (r.chance(0.5)) text = r.pick(parts[at]);
    else {
      const all = tokens[at];
      const n = Math.min(all.length, 5 + r.int(8));
      const from = r.int(all.length - n + 1);
      text = all.slice(from, from + n).join(" ");
    }
    const changed = talk.vary(text, r);
    // Now and then a word becomes another one that means the same, so the net
    // learns that "job" points where "work" does.
    if (r.chance(SWAP)) {
      const can = changed.map((w, k) => k).filter((k) => near(changed[k]).length);
      for (let n = 1 + r.int(2); n > 0 && can.length; n--) {
        const k = can.splice(r.int(can.length), 1)[0];
        changed[k] = r.pick(near(changed[k]));
      }
    }
    return { text: changed.join(" "), shown: text, ...talk.encode("", changed) };
  };
  const vec = (c) => unit(net.embed(c.ids, c.values));
  /** Which passage of `pool` sits nearest to each question. */
  const nearest = (asks, pool) => {
    const vecs = pool.map((at) => vec(coded[at]));
    return asks.map(({ q }) => {
      const v = vec(q);
      let best = 0;
      let top = -Infinity;
      vecs.forEach((p, k) => { const s = dot(v, p); if (s > top) { top = s; best = k; } });
      return { at: pool[best], sure: top };
    });
  };
  const draw = (n, r) => {
    const picked = new Set();
    while (picked.size < n) picked.add(r.int(list.length));
    return [...picked];
  };

  // Fixed questions: some for the exam, some to watch the progress.
  const fixed = random(seed + 1);
  const exam = list.length >= 5 ? draw(Math.round(list.length * 0.2), fixed).map((at) => ({ at, q: query(at, fixed) })) : [];
  const watch = draw(Math.min(60, list.length), fixed).map((at) => ({ at, q: query(at, fixed) }));
  const pool = watch.map((w) => w.at);
  const all = list.map((_, at) => at);
  // The film asks at moments that depend on the machine; that must not change the training.
  const look = random(seed + 2);
  let result = null;
  return {
    net,
    steps,
    step(i) {
      if (exam.length && !result && i >= steps * 0.85)
        result = { right: nearest(exam, all).filter((n, k) => n.at === exam[k].at).length, of: exam.length };
      const B = Math.min(16, list.length);
      if (!B) return 0;
      const batch = draw(B, r);
      const asks = batch.map((at) => query(at, r));
      if (corrected.length) {
        const { q, at } = corrected[i % corrected.length];
        const k = Math.max(0, batch.indexOf(at));
        batch[k] = at;
        asks[k] = { text: q, ...talk.encode(q) };
      }
      const q = asks.map(vec);
      const p = batch.map((at) => vec(coded[at]));
      // s_ij = 10 · q_i·p_j; loss = mean over i of −log softmax_j(s_ij)[i]
      const gq = q.map(() => new Float32Array(128));
      const gp = p.map(() => new Float32Array(128));
      let loss = 0;
      for (let a = 0; a < B; a++) {
        const s = p.map((v) => 10 * dot(q[a], v));
        const top = Math.max(...s);
        const e = s.map((x) => Math.exp(x - top));
        const total = e.reduce((x, y) => x + y, 0);
        loss += Math.log(total) + top - s[a];
        for (let b = 0; b < B; b++) {
          const d = (10 * (e[b] / total - (a === b ? 1 : 0))) / B;
          for (let k = 0; k < 128; k++) { gq[a][k] += d * p[b][k]; gp[b][k] += d * q[a][k]; }
        }
      }
      // Back through the scaling to length 1, then into the net, one input at a time:
      // the net only remembers its last run.
      const back = (c, v, g) => {
        const raw = net.embed(c.ids, c.values);
        let n = 0;
        for (const x of raw) n += x * x;
        n = Math.sqrt(n) || 1;
        const along = dot(v, g);
        for (let k = 0; k < g.length; k++) g[k] = (g[k] - v[k] * along) / n;
        net.push(c.ids, c.values, g);
      };
      asks.forEach((c, a) => back(c, q[a], gq[a]));
      batch.forEach((at, b) => back(coded[at], p[b], gp[b]));
      net.update(0.003 * (1 - (0.9 * i) / steps), 0.0005);
      return loss / B;
    },
    /** Share of the watched questions whose own passage comes first. */
    score: () => watch.length ? nearest(watch, pool).filter((n, k) => n.at === watch[k].at).length / watch.length : 0,
    probe() {
      if (!pool.length) return { item: "", label: 0, guess: 0, sure: 0 };
      const at = look.pick(pool);
      const asked = query(at, look);
      const [found] = nearest([{ q: asked }], pool);
      // The film shows what was practised in the person's own words, not the
      // folded, typo'd form the net trained on, and never more than a line or two.
      const cut = asked.shown.slice(0, 80);
      const own = asked.shown.length > 80 ? `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 40)).trimEnd()}…` : asked.shown;
      return { item: own, label: at, guess: found.at, sure: found.sure };
    },
    result: () => result,
  };
}

export function lesson(ai, { seed = 7 } = {}) {
  if (ai.kind === "me") return remembering({ ai, seed, steps: 1500 });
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
