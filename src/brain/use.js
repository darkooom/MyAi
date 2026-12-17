/** Everything a trained net can be asked. */
import * as see from "./see.js";
import * as talk from "./talk.js";

/** Below this the AI says it does not know instead of guessing. */
export const SURE = 0.55;

export function reply(net, ai, text) {
  const list = talk.words(text);
  const { ids, values } = talk.encode(text, list);
  if (!list.length) return { topic: null, sure: 0 };
  const p = [...net.run(ids, values)];
  const none = ai.topics.length;
  const best = p.indexOf(Math.max(...p));
  // A question made only of unknown words must not land anywhere by accident.
  const taught = new Set(ai.topics.flatMap((t) => t.phrases).flatMap((s) => talk.words(s).flatMap(pieces)));
  // Filler words prove nothing: "do you have" fits every topic.
  const telling = list.filter((w) => !talk.SMALL.has(w));
  const parts = (telling.length ? telling : list).flatMap(pieces);
  const known = parts.filter((x) => taught.has(x)).length / parts.length;
  const sure = best === none ? 0 : p[best] * Math.min(1, known * 2.2);
  const ranked = p.slice(0, none).map((v, index) => ({ index, sure: v })).sort((a, b) => b.sure - a.sure);
  return { topic: best !== none && sure >= SURE ? best : null, sure, ranked };
}
const pieces = (word) => (word.length < 4 ? [word] : Array.from({ length: word.length - 3 }, (_, i) => word.slice(i, i + 4)));

/** Which words tipped the scales: leave each one out and see how much is lost. */
export function why(net, ai, text) {
  const { topic } = reply(net, ai, text);
  if (topic == null) return [];
  const list = talk.words(text);
  const shown = text.match(/[\p{L}\p{N}]+/gu) ?? list;
  const of = (words) => { const { ids, values } = talk.encode("", words); return words.length ? net.run(ids, values)[topic] : 0; };
  const full = of(list);
  return list
    .map((_, i) => ({ word: shown[i] ?? list[i], lost: full - of(list.filter((__, k) => k !== i)) }))
    .filter(({ lost }) => lost > 0.03)
    .sort((a, b) => b.lost - a.lost)
    .slice(0, 3);
}

export function recognise(net, ai, rgb) {
  const { ids, values } = see.encode(rgb, ai.drawing);
  return [...net.run(ids, values)].map((sure, index) => ({ index, sure })).sort((a, b) => b.sure - a.sure);
}
