/** Turns a sentence into inputs for the net: whole words plus three-letter pieces. */
export const INPUTS = 4096;

const FOLD = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" };
export const SMALL = new Set(
  ("der die das den dem des ein eine einen einem einer und oder aber ich du er sie es wir ihr mir mich dir dich uns euch " +
    "ist sind bin bist seid war hat habe haben hast habt kann koennen kannst koennt man mal denn da so auch noch nur doch " +
    "zu zum zur im in an am auf fuer mit von vom bei bitte ja nein wie was wo gibt gibts " +
    "the a an and or but i you he she it we they me my your our is are am was be been do does did have has had can could " +
    "would will to of in on at for with from this that there please yes no so just what how where").split(" "),
);

export const words = (text) =>
  text
    .toLowerCase()
    .replace(/[äöüß]/g, (c) => FOLD[c])
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .match(/[\p{L}\p{N}]+/gu) ?? [];

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) % INPUTS;
}

/** @returns {{ids:number[], values:number[]}} */
export function encode(text, list = words(text)) {
  const on = new Map();
  const add = (key, v) => on.set(hash(key), (on.get(hash(key)) ?? 0) + v);
  list.forEach((word, i) => {
    const weight = SMALL.has(word) ? 0.25 : 1;
    add(`w:${word}`, weight);
    if (i > 0) add(`p:${list[i - 1]} ${word}`, 0.35);
    // Pieces survive typos and endings: "Öffnungszeit" still resembles "Öffnungszeiten".
    const padded = `<${word}>`;
    const pieces = Math.max(1, padded.length - 2);
    if (word.length > 2)
      for (let k = 0; k < pieces; k++) add(`t:${padded.slice(k, k + 3)}`, (weight * 1.3) / Math.sqrt(pieces));
  });
  let norm = 0;
  for (const v of on.values()) norm += v * v;
  norm = Math.sqrt(norm) || 1;
  return { ids: [...on.keys()], values: [...on.values()].map((v) => (2.2 * v) / norm) };
}

/** The way people really type: a letter missing, two swapped, a word left out. */
export function vary(text, r) {
  let list = words(text);
  if (list.length > 2 && r.chance(0.35)) list = list.filter((w) => !r.chance(SMALL.has(w) ? 0.5 : 0.12));
  if (list.length === 0) list = words(text);
  return list.map((word) => {
    if (word.length < 4 || !r.chance(0.12)) return word;
    const at = 1 + r.int(word.length - 2);
    return r.chance(0.5)
      ? word.slice(0, at) + word.slice(at + 1)
      : word.slice(0, at) + word[at + 1] + word[at] + word.slice(at + 2);
  });
}

/**
 * Everyday sentences that belong to no topic. Without them a net always picks
 * one of the things it knows, however absurd the question is.
 */
export const OTHER = (
  "wie wird das wetter morgen|erzaehl mir einen witz|wer hat das spiel gewonnen|ich bin muede|mein hund ist krank|" +
  "wie hoch ist der eiffelturm|was ist der sinn des lebens|kannst du fliegen|spiel musik|mir ist langweilig|blabla|asdf jkl|" +
  "wie alt ist die erde|ich habe hunger|schreib mir ein gedicht|was denkst du ueber politik|wie lerne ich spanisch|" +
  "mein auto springt nicht an|der himmel ist blau|wo ist mein schluessel|rechne sieben mal acht|zug nach berlin|" +
  "ich mag katzen|gestern war ich im kino|warum ist wasser nass|was laeuft im fernsehen|meine oma hat geburtstag|" +
  "what is the weather tomorrow|tell me a joke|who won the game|i am tired|my dog is sick|how tall is the eiffel tower|" +
  "what is the meaning of life|can you fly|play some music|i am bored|how old is the earth|write me a poem|" +
  "what do you think about politics|how do i learn spanish|my car does not start|the sky is blue|where are my keys|" +
  "what is seven times eight|train to london|i like cats|i went to the movies yesterday|why is water wet|lorem ipsum dolor|" +
  "what is on tv tonight|it is my grandmothers birthday"
).split("|");
