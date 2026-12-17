/** The strongest real connections of a net, as the being on screen shows them. */
export const CELLS = 64;
export const FEELERS = 3;

/** @returns {{feel: number[][], mean: number[][]}} [input, cell, strength] and [result, cell, strength] */
export function wiring(net, results, each = 7) {
  const last = net.layers.at(-1);
  const before = net.layers.length > 1 ? net.layers[0] : null;
  const mean = [];
  for (let o = 0; o < Math.min(results, last.rows); o++) {
    const row = [...last.w.subarray(o * last.cols, (o + 1) * last.cols)].map((v, i) => [o, i, v]);
    mean.push(...row.sort((a, b) => Math.abs(b[2]) - Math.abs(a[2])).slice(0, each));
  }
  const feel = [];
  for (let c = 0; c < last.cols; c++) {
    const best = [];
    const size = before ? before.cols : net.first.rows;
    for (let i = 0; i < size; i++) {
      const v = before ? before.w[c * before.cols + i] : net.first.w[i * net.first.cols + c];
      if (best.length < FEELERS || Math.abs(v) > Math.abs(best[FEELERS - 1][2])) {
        best.push([i, c, v]);
        best.sort((a, b) => Math.abs(b[2]) - Math.abs(a[2]));
        best.length = Math.min(best.length, FEELERS);
      }
    }
    feel.push(...best);
  }
  const scale = (list) => {
    const max = Math.max(1e-6, ...list.map((l) => Math.abs(l[2])));
    return list.map(([a, b, v]) => [a, b, v / max]);
  };
  return { feel: scale(feel), mean: scale(mean) };
}

/** How strongly each cell fired during the last run. */
export const firing = (net) => {
  const a = net.act.at(-2);
  const max = Math.max(1e-6, ...a);
  return Array.from(a, (v) => Math.max(0, v) / max);
};
