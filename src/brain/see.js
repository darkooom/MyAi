/** Turns a small picture into inputs: rough colours plus the direction of edges. */
export const SIDE = 64;
const CELLS = 8;
const TURNS = 8;
const COARSE = 12;
export const INPUTS = COARSE * COARSE * 3 + CELLS * CELLS * TURNS;
const ALL = Array.from({ length: INPUTS }, (_, i) => i);

/** @param {Uint8Array|Float32Array} rgb SIDE × SIDE × 3 */
export function encode(rgb, drawing = false) {
  const values = new Float32Array(INPUTS);
  const step = SIDE / COARSE;
  const count = new Float32Array(COARSE * COARSE);
  const gray = new Float32Array(SIDE * SIDE);
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++) {
      const at = (y * SIDE + x) * 3;
      const cell = Math.floor(y / step) * COARSE + Math.floor(x / step);
      for (let c = 0; c < 3; c++) values[cell * 3 + c] += rgb[at + c] / 255;
      count[cell] += 1;
      gray[y * SIDE + x] = (rgb[at] * 0.3 + rgb[at + 1] * 0.59 + rgb[at + 2] * 0.11) / 255;
    }
  let mean = 0;
  const colours = COARSE * COARSE * 3;
  for (let i = 0; i < colours; i++) mean += (values[i] /= count[Math.floor(i / 3)]) / colours;
  let spread = 0;
  for (let i = 0; i < colours; i++) spread += (values[i] -= mean) ** 2;
  spread = Math.sqrt(spread) + 0.6;
  for (let i = 0; i < colours; i++) values[i] *= (drawing ? 2 : 3) / spread;
  const size = SIDE / CELLS;
  let total = 0;
  for (let y = 1; y < SIDE - 1; y++)
    for (let x = 1; x < SIDE - 1; x++) {
      const i = y * SIDE + x;
      const dx = gray[i + 1] - gray[i - 1];
      const dy = gray[i + SIDE] - gray[i - SIDE];
      const power = Math.sqrt(Math.hypot(dx, dy));
      if (power < 0.16) continue;
      const turn = Math.floor(((Math.atan2(dy, dx) / Math.PI + 1) % 1) * TURNS) % TURNS;
      values[colours + (Math.floor(y / size) * CELLS + Math.floor(x / size)) * TURNS + turn] += power;
    }
  for (let i = colours; i < INPUTS; i++) total += values[i] ** 2;
  total = Math.sqrt(total) + 1;
  for (let i = colours; i < INPUTS; i++) values[i] *= 4.5 / total;
  return { ids: ALL, values };
}

/** The same thing a little further left, closer, darker, mirrored or tilted. */
export function vary(rgb, r, drawing = false) {
  const out = new Uint8Array(rgb.length);
  const zoom = r.between(0.84, 1.18);
  const angle = r.between(-0.2, 0.2);
  const dx = r.between(-6, 6);
  const dy = r.between(-6, 6);
  const light = drawing ? 1 : r.between(0.72, 1.28);
  const flip = !drawing && r.chance(0.5);
  const cos = Math.cos(angle) * zoom;
  const sin = Math.sin(angle) * zoom;
  const half = SIDE / 2;
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++) {
      const u = (flip ? SIDE - 1 - x : x) - half;
      const v = y - half;
      let sx = Math.round(cos * u - sin * v + half + dx);
      let sy = Math.round(sin * u + cos * v + half + dy);
      const outside = sx < 0 || sy < 0 || sx >= SIDE || sy >= SIDE;
      const to = (y * SIDE + x) * 3;
      if (outside && drawing) continue;
      sx = Math.min(SIDE - 1, Math.max(0, sx));
      sy = Math.min(SIDE - 1, Math.max(0, sy));
      const from = (sy * SIDE + sx) * 3;
      for (let c = 0; c < 3; c++) out[to + c] = Math.min(255, rgb[from + c] * light);
    }
  return out;
}
