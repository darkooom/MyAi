/** Turns the notes of a "me" AI into passages and finds them again by keyword (BM25). */
import { encode, SMALL, words } from "./talk.js";

export const PASSAGE = { most: 600, least: 40 };
const LIMIT = 3000;
const SENTENCE = 300;

/** Splits at . ! ? and line breaks; text without any of them is cut at word borders. */
export function sentences(text) {
  const out = [];
  for (const part of text.match(/[^.!?\n]+[.!?]*/g) ?? []) {
    let rest = part.trim();
    while (rest.length > SENTENCE) {
      let cut = rest.lastIndexOf(" ", SENTENCE);
      if (cut <= 0) cut = SENTENCE;
      out.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}

export function passages(ai) {
  // Oldest first, so the cap drops the newest notes, not the ones the user wrote first.
  const entries = [...ai.entries].sort((a, b) => a.added - b.added);
  const out = [];
  for (const e of entries) {
    if (out.length >= LIMIT) break;
    const add = (text) => out.push({ entry: e.id, title: e.title, text, index: `${e.title} ${text}` });
    if (e.type === "about") {
      out.push({ entry: e.id, title: e.title, text: e.text, index: `${e.title} ${e.text}` });
      continue;
    }
    let current = "";
    for (const s of sentences(e.text)) {
      if (current && current.length + 1 + s.length > PASSAGE.most) {
        add(current);
        current = "";
      }
      current = current ? `${current} ${s}` : s;
      if (current.length >= PASSAGE.least && current.length + 1 + SENTENCE > PASSAGE.most) {
        add(current);
        current = "";
      }
    }
    if (current) add(current);
  }
  return out.slice(0, LIMIT);
}

const K1 = 1.2;
const B = 0.75;

/** @returns an opaque index; only search() reads it. */
export function index(list) {
  const posting = new Map(); // feature id -> passages that have it
  const length = [];
  list.forEach((p, at) => {
    const ids = encode(p.index).ids;
    length.push(ids.length);
    for (const id of ids) {
      if (!posting.has(id)) posting.set(id, []);
      posting.get(id).push(at);
    }
  });
  const mean = length.reduce((a, b) => a + b, 0) / (length.length || 1);
  return { posting, length, mean, size: list.length };
}

const idf = (ix, id) => { const n = ix.posting.get(id)?.length ?? 0; return Math.log(1 + (ix.size - n + 0.5) / (n + 0.5)); };
const features = (question) => { const list = words(question).filter((w) => !SMALL.has(w)); return list.length ? encode(list.join(" "), list).ids : []; };

/**
 * What search() would give a passage of average length that has everything the
 * question asks for: the yardstick that makes a score mean something on its own.
 */
export const most = (ix, question) => features(question).reduce((sum, id) => sum + idf(ix, id), 0);

export function search(ix, question, top = 20) {
  const ids = features(question);
  if (!ids.length || !ix.size) return [];
  const score = new Map();
  for (const id of ids) {
    const hits = ix.posting.get(id);
    if (!hits) continue;
    const idf = Math.log(1 + (ix.size - hits.length + 0.5) / (hits.length + 0.5));
    for (const at of hits) {
      // encode() gives each feature once per passage, so term frequency is 1.
      const norm = 1 - B + (B * ix.length[at]) / ix.mean;
      score.set(at, (score.get(at) ?? 0) + (idf * (K1 + 1)) / (1 + K1 * norm));
    }
  }
  return [...score]
    .map(([at, s]) => ({ at, score: s }))
    .sort((a, b) => b.score - a.score || a.at - b.at)
    .slice(0, top);
}
