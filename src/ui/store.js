/** Keeps AIs on this device and reads and writes the file people pass around. */
import { Net, fromBase64, toBase64 } from "../brain/net.js";
import { SIDE } from "../brain/see.js";
import { INPUTS } from "../brain/talk.js";

const open = () =>
  new Promise((done, fail) => {
    const ask = indexedDB.open("myai", 1);
    ask.onupgradeneeded = () => ask.result.createObjectStore("ais", { keyPath: "id" });
    ask.onsuccess = () => done(ask.result);
    ask.onerror = () => fail(ask.error);
  });
async function run(mode, act) {
  const db = await open();
  try {
    return await new Promise((done, fail) => {
      const t = db.transaction("ais", mode);
      const ask = act(t.objectStore("ais"));
      t.oncomplete = () => done(ask.result);
      t.onerror = t.onabort = () => fail(t.error);
    });
  } finally {
    db.close();
  }
}
export const save = (ai) => run("readwrite", (s) => s.put(structuredClone({ ...ai, changed: Date.now() })));
export const remove = (id) => run("readwrite", (s) => s.delete(id));
export const one = (id) => run("readonly", (s) => s.get(id));
export const all = async () => (await run("readonly", (s) => s.getAll())).sort((a, b) => b.changed - a.changed);

/** `memory` false leaves the lessons out: the AI still works, but the pictures stay home. */
export function toFile(ai, { memory = true } = {}) {
  const { id, changed, ...rest } = ai;
  if (rest.things) rest.things = rest.things.map((t) => ({ name: t.name, pictures: memory ? t.pictures.map(toBase64) : [] }));
  if (rest.text && !memory) rest.text = rest.text.slice(0, 600);
  return JSON.stringify({ format: "myai", version: 3, ai: rest });
}

/** All AIs in one file: what a person takes along when she moves to the helper. */
export const toBackup = (ais) => JSON.stringify({ format: "myai-backup", version: 1, at: Date.now(), ais: ais.map((ai) => JSON.parse(toFile(ai))) });

/** Each AI is checked on its own: a broken one is counted, never taken over halfway. */
export function fromBackup(content) {
  const { format, version, ais } = JSON.parse(content);
  if (format !== "myai-backup" || version !== 1 || !Array.isArray(ais) || ais.length > 500) throw new Error("not a MyAi backup");
  const out = [];
  let broken = 0;
  for (const file of ais) {
    try { out.push(fromFile(JSON.stringify(file))); } catch { broken++; }
  }
  return { ais: out, broken };
}

/** What a memory that never learnt by herself looks like: off, nothing found. */
export const quiet = () => ({ on: false, interests: [], sites: [], last: 0 });

const str = (v, max) => { if (typeof v !== "string") throw new Error("text expected"); return v.slice(0, max); };
const arr = (v, max) => { if (!Array.isArray(v)) throw new Error("list expected"); return v.slice(0, max); };

// A memory is held to its limits strictly: cutting a person's notes short would quietly change what she knows.
const whole = (v, max) => { if (typeof v !== "string" || v.length > max) throw new Error("text expected"); return v; };
const few = (v, max) => { if (!Array.isArray(v) || v.length > max) throw new Error("list expected"); return v; };
const count = (v) => { if (!Number.isInteger(v) || v < 0) throw new Error("count expected"); return v; };
const when = (v) => { if (!Number.isFinite(v)) throw new Error("time expected"); return v; };
/** A web address, and only one: http or https. */
export const web = (v, max = 2000) => {
  const s = whole(v, max);
  let u;
  try { u = new URL(s); } catch { throw new Error("address expected"); }
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("address expected");
  return s;
};

/** What a person has taught the memory, checked field by field. */
function remember(ai, out) {
  const ids = new Set();
  out.entries = few(ai.entries, 2000).map((e) => {
    const id = whole(e.id, 64);
    if (!id || ids.has(id)) throw new Error("entry id");
    ids.add(id);
    if (!["about", "note", "file", "web"].includes(e.type)) throw new Error("entry type");
    return { id, type: e.type, title: whole(e.title, 200), text: whole(e.text, 20_000), source: e.type === "web" ? web(e.source) : whole(e.source, 300), added: when(e.added) };
  });
  out.feedback = few(ai.feedback, 2000).map((f) => ({ q: whole(f.q, 300), entry: whole(f.entry, 64) }));
  out.open = few(ai.open, 200).map((q) => whole(q, 300));
  out.asked = count(ai.asked);
  out.history = few(ai.history, 200).map((h) => ({ right: count(h.right), of: count(h.of), at: when(h.at) }));
  // Since version 3: learning by herself, and what she found but nobody looked at yet.
  const l = ai.learn ?? quiet();
  if (typeof l.on !== "boolean") throw new Error("learn");
  out.learn = { on: l.on, interests: few(l.interests, 30).map((x) => whole(x, 100)), sites: few(l.sites, 20).map((x) => web(x)), last: when(l.last) };
  const found = new Set();
  out.found = few(ai.found ?? [], 300).map((f) => {
    const id = whole(f.id, 64);
    if (!id || found.has(id)) throw new Error("found id");
    found.add(id);
    return { id, title: whole(f.title, 200), text: whole(f.text, 20_000), url: web(f.url), query: whole(f.query, 300), at: when(f.at) };
  });
}

/** Files come from other people, so every field is checked before it is used. */
export function fromFile(content) {
  const { format, version, ai } = JSON.parse(content);
  if (format !== "myai" || ![1, 2, 3].includes(version)) throw new Error("not a MyAi file");
  const out = { id: crypto.randomUUID(), kind: str(ai.kind, 9), name: str(ai.name, 40), net: null, letters: null, result: null, stale: false };
  if (out.kind === "talk") out.topics = arr(ai.topics, 60).map((t) => ({ title: str(t.title, 80), answer: str(t.answer, 2000), phrases: arr(t.phrases, 300).map((p) => str(p, 300)) }));
  else if (out.kind === "see") {
    out.drawing = ai.drawing === true;
    out.things = arr(ai.things, 30).map((t) => ({ name: str(t.name, 60), pictures: arr(t.pictures, 400).map((p) => { const b = fromBase64(str(p, 40_000)); if (b.length !== SIDE * SIDE * 3) throw new Error("picture size"); return b; }) }));
  } else if (out.kind === "write") out.text = str(ai.text, 400_000);
  else if (out.kind === "me" && version >= 2) remember(ai, out);
  else throw new Error("unknown kind");
  if (ai.net) {
    const size = (v, max) => { if (!Number.isInteger(v) || v < 1 || v > max) throw new Error("net size"); return v; };
    const net = { inputs: size(ai.net.inputs, 20_000), hidden: arr(ai.net.hidden, 3).map((n) => size(n, 512)), outputs: size(ai.net.outputs, 200), rows: arr(ai.net.rows, 20_000).map((n) => { if (!Number.isInteger(n)) throw new Error("rows"); return n; }), blocks: arr(ai.net.blocks, 9).map((b) => { if (!Number.isFinite(b.scale)) throw new Error("scale"); return { scale: b.scale, data: str(b.data, 12_000_000) }; }) };
    Net.unpack(net);
    out.net = net;
    if (out.kind === "write") { out.letters = arr(ai.letters, 100).map((c) => str(c, 4)); if (out.letters.length !== net.outputs) throw new Error("letters"); }
    if (out.kind === "see" && net.outputs !== out.things.length) throw new Error("things");
    if (out.kind === "me" && (net.inputs !== INPUTS || net.outputs !== 128 || net.hidden.length !== 2 || net.hidden[0] !== 256 || net.hidden[1] !== 64)) throw new Error("memory net");
    if (out.kind === "talk" && net.outputs !== out.topics.length + 1) throw new Error("topics");
  }
  if (Number.isInteger(ai.result?.right) && Number.isInteger(ai.result?.of)) out.result = { right: ai.result.right, of: ai.result.of };
  out.stale = ai.stale === true;
  return out;
}
