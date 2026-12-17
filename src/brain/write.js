/** Learns which letter comes next from the letters before it. */
export const REACH = 18;

/** Plain characters only, so a small net is not drowned in rare symbols. */
export const tidy = (text) =>
  text
    .replace(/\r\n?/g, "\n")
    .replace(/[„“”«»]/g, '"')
    .replace(/[‚‘’]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** The letters the text uses; anything seen only once or twice is left out. */
export function alphabet(text) {
  const count = new Map();
  for (const c of text) count.set(c, (count.get(c) ?? 0) + 1);
  const least = text.length > 2000 ? 3 : 1;
  const letters = [...count].filter(([, n]) => n >= least).sort((a, b) => b[1] - a[1]).slice(0, 95).map(([c]) => c);
  for (const c of ["\n", " "]) if (!letters.includes(c)) letters.push(c);
  return letters.sort();
}

export function encode(codes, at, size) {
  const ids = new Array(REACH);
  for (let k = 0; k < REACH; k++) ids[k] = k * size + (at - 1 - k >= 0 ? codes[at - 1 - k] : 0);
  return { ids, values: null };
}

/** Writes on from `start`. `fantasy` 0 always takes the likeliest letter. */
export function write(net, letters, start, { length = 220, fantasy = 0.6, next = Math.random } = {}) {
  const index = new Map(letters.map((c, i) => [c, i]));
  const codes = [...`\n${start}`].filter((c) => index.has(c)).map((c) => index.get(c));
  const before = codes.length;
  const out = [];
  while (out.length < length * 1.6) {
    const { ids } = encode(codes, codes.length, letters.length);
    const p = net.run(ids, null);
    let best = 0;
    for (let i = 1; i < p.length; i++) if (p[i] > p[best]) best = i;
    if (fantasy > 0.02) {
      let total = 0;
      const q = Float64Array.from(p, (v) => v ** (1 / fantasy));
      for (const v of q) total += v;
      let left = next() * total;
      for (let i = 0; i < q.length; i++) if ((left -= q[i]) <= 0) { best = i; break; }
    }
    codes.push(best);
    out.push(letters[best]);
    // Stop at the end of a sentence rather than in the middle of a word.
    if (out.length >= length && /[.!?\n]/.test(letters[best])) break;
  }
  return codes.slice(before).map((c) => letters[c]).join("");
}
