/**
 * Answers a question from the memory of a "me" AI: finds the passage that fits
 * best, by keyword and by meaning, and says so when nothing fits well enough.
 */
import { index, most, passages, search, sentences } from "./memory.js";
import { near } from "./lexicon.js";
import { encode, SMALL, words } from "./talk.js";

/** Below this mix of keyword and meaning the AI says "I don't know" instead of guessing. */
export const KNOW = 0.3;
/** At least this share of the question must be about things the memory mentions at all. */
export const SHARE = 0.6;
const TOP = 20;
// The keyword side leads; the net settles what keywords alone cannot tell apart.
const MIX = 0.75;

/** The net's output scaled to length 1, so that a dot product is the cosine. */
export function unit(v) {
  let n = 0;
  for (const x of v) n += x * x;
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= n;
  return v;
}

export const meaning = (net, text) => { const { ids, values } = encode(text); return unit(net.embed(ids, values)); };

export function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

// A trained net never changes, so the passage vectors can be kept per net; the
// text is the key, which keeps them right when entries come and go.
const vectors = new WeakMap();
function vector(net, text) {
  if (!vectors.has(net)) vectors.set(net, new Map());
  const known = vectors.get(net);
  if (!known.has(text)) known.set(text, meaning(net, text));
  return known.get(text);
}

/** Everything ask() needs that does not depend on the question. */
function prepare(net, ai) {
  const list = passages(ai);
  const said = new Set(list.flatMap((p) => words(p.index)));
  // Corrections only count while their entry is still there.
  const fixes = (ai.feedback ?? [])
    .map((f) => ({ at: list.findIndex((p) => p.entry === f.entry), words: asked(f.q) }))
    .filter((f) => f.at >= 0 && f.words.length);
  return { net, list, ix: index(list), said, all: [...said], seen: new Map(), fixes, vecs: net ? list.map((p) => vector(net, p.index)) : null };
}

/**
 * Same stem: a shared start of four letters or more that is most of the longer
 * word ("looks", "look"), or one word ending the other ("nuts", "hazelnuts").
 */
function stem(a, b) {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  if (n >= 4 && n >= 0.6 * Math.max(a.length, b.length)) return true;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.length >= 4 && long.endsWith(short);
}

/**
 * How much of the question the memory talks about at all: a word counts when it,
 * a word with the same stem ("looks", "look") or one that means the same occurs.
 * Without this, a question about the Eiffel tower lands on whatever is nearest.
 */
function share(telling, ready) {
  const { said, all, seen: memo } = ready;
  const seen = (w) => {
    if (!memo.has(w)) memo.set(w, said.has(w) || (w.length >= 4 && all.some((s) => stem(w, s))));
    return memo.get(w);
  };
  return telling.length ? telling.filter((w) => seen(w) || near(w).some(seen)).length / telling.length : 0;
}

// Question words, the verbs around them and small linking words tell what kind of
// answer is wanted, not what it is about. One list for both languages, so nothing
// here may be a real word in the other one ("kind" is a child in German).
const FILLER = new Set(
  ("wer wen wem wann welche welcher welches welchen welchem warum wieso weshalb wohin woher womit wovor " +
    "als wird wurde wurden werden kannst weisst wissen findet finden viel viele sag erzaehl " +
    "nach ueber unter vor hinter neben zwischen durch gegen ohne aus bis seit " +
    "who whom whose when which why know find get got much many tell " +
    "about after before over under through into by near").split(" "),
);

/** The words of a question that say what it is about. */
const asked = (text) => words(text).filter((w) => w.length > 1 && !SMALL.has(w) && !FILLER.has(w));

/**
 * How much a question resembles a corrected one: shared words (same stem counts)
 * against the words of both (Dice). "Wetter morgen" and "Wetter am Wochenende"
 * share only half.
 */
function resembles(telling, fix) {
  const shared = telling.filter((w) => fix.words.some((o) => o === w || stem(w, o))).length;
  return (2 * shared) / (telling.length + fix.words.length);
}

/**
 * BM25 for the question's own words, plus half for words that mean the same,
 * measured against the most the question could score: 1 means a passage has
 * everything the question asks for, 0.2 that it shares a scrap of it.
 */
function keywords(ix, telling) {
  const own = telling.join(" ");
  const full = most(ix, own) || 1;
  const score = new Map();
  const add = (text, weight) => { for (const h of search(ix, text, ix.size)) score.set(h.at, (score.get(h.at) ?? 0) + (weight * h.score) / full); };
  add(own, 1);
  const more = [...new Set(telling.flatMap(near))].filter((w) => !telling.includes(w) && !SMALL.has(w));
  if (more.length) add(more.join(" "), 0.5);
  return [...score].map(([at, v]) => ({ at, score: Math.min(1, v) })).sort((a, b) => b.score - a.score || a.at - b.at).slice(0, TOP);
}

/** The 1–3 sentences that share most with the question, in their own order. */
function pick(text, question) {
  const asked = new Set(encode(question).ids);
  const all = sentences(text);
  const shared = all.map((s, at) => ({ at, n: encode(s).ids.filter((id) => asked.has(id)).length }));
  const best = shared.filter((s) => s.n > 0).sort((a, b) => b.n - a.n || a.at - b.at).slice(0, 3);
  if (!best.length) return all.slice(0, 1);
  return best.sort((a, b) => a.at - b.at).map((s) => all[s.at]);
}

/** Passages by how well they fit, best first, with the corrections the question resembles. */
function rank(telling, question, ready) {
  const { ix, vecs } = ready;
  const keyword = new Map(telling.length ? keywords(ix, telling).map((h) => [h.at, h.score]) : []);
  // A question like one the user corrected leads to the entry they chose, and
  // only that one: a correction is no general licence to answer.
  const like = new Map();
  for (const f of ready.fixes) {
    const r = resembles(telling, f);
    if (r >= SHARE && r > (like.get(f.at) ?? 0)) like.set(f.at, r);
  }
  for (const [at, r] of like) keyword.set(at, Math.max(keyword.get(at) ?? 0, r));
  let mix;
  if (ready.net) {
    const q = meaning(ready.net, question);
    const cos = vecs.map((v) => dot(q, v));
    const closest = cos.map((c, at) => at).sort((a, b) => cos[b] - cos[a]).slice(0, TOP);
    const candidates = new Set([...keyword.keys(), ...closest]);
    mix = [...candidates].map((at) => ({ at, v: MIX * (keyword.get(at) ?? 0) + (1 - MIX) * cos[at] }));
  } else {
    // Without a net there is only the keyword side to go by.
    mix = [...keyword].map(([at, v]) => ({ at, v }));
  }
  mix.sort((a, b) => b.v - a.v || a.at - b.at);
  return { mix, like };
}

/** One find per entry: three passages of the same note are not three sources. */
function finds(mix, list, question, top) {
  const best = [];
  for (const { at } of mix) {
    const p = list[at];
    if (best.some((b) => b.entry === p.entry)) continue;
    best.push({ entry: p.entry, title: p.title, sentences: pick(p.text, question) });
    if (best.length === top) break;
  }
  return best;
}

export function ask(net, ai, question, ready = prepare(net, ai)) {
  const { list } = ready;
  const none = { known: false, sure: 0, best: [] };
  // Filler words alone ask nothing, and an empty net output would still look like something.
  const telling = asked(question);
  if (!list.length || !telling.length) return none;
  let { mix, like } = rank(telling, question, ready);
  // Known from the memory itself, or else only as the entry of a corrected question like it.
  if (share(telling, ready) < SHARE) {
    const entries = new Set([...like.keys()].map((at) => list[at].entry));
    mix = mix.filter(({ at }) => entries.has(list[at].entry));
  }
  const sure = mix[0]?.v ?? 0;
  if (!mix.length || sure < KNOW) return { ...none, sure };
  return { known: true, sure, best: finds(mix, list, question, 3) };
}

/**
 * The entries nearest to a question, whether she knows the answer or not: the
 * places to pick from when the user shows her where the right answer is.
 */
export function nearest(net, ai, question, top = 5) {
  const ready = prepare(net, ai);
  if (!ready.list.length) return [];
  return finds(rank(asked(question), question, ready).mix, ready.list, question, top);
}

/** How many entries it can find again from their own check question. */
export function coverage(net, ai) {
  const ready = prepare(net, ai);
  let right = 0;
  for (const e of ai.entries) {
    const first = ready.list.find((p) => p.entry === e.id);
    let q = e.title;
    if (e.type !== "about") {
      const all = (first?.text ?? "").split(/\s+/).filter(Boolean);
      const from = Math.max(0, Math.floor((all.length - 6) / 2));
      q = all.slice(from, from + 6).join(" ");
    }
    const answer = ask(net, ai, q, ready);
    if (answer.known && answer.best[0]?.entry === e.id) right += 1;
  }
  return { right, of: ai.entries.length };
}
