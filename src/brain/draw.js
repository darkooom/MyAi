/** Turns pen strokes into the small picture the net looks at. */
import { SIDE } from "./see.js";

/** @param {[number, number][][]} strokes any scale; the drawing is centred and fitted */
export function raster(strokes) {
  const points = strokes.flat();
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const width = Math.max(...xs) - left;
  const height = Math.max(...ys) - top;
  const scale = 48 / Math.max(width, height, 1e-6);
  const fit = ([x, y]) => [(x - left - width / 2) * scale + SIDE / 2, (y - top - height / 2) * scale + SIDE / 2];
  const out = new Uint8Array(SIDE * SIDE * 3);
  const pen = 2;
  for (const stroke of strokes) {
    const line = stroke.map(fit);
    for (let i = 0; i < line.length; i++) {
      const [ax, ay] = line[Math.max(0, i - 1)];
      const [bx, by] = line[i];
      const dx = bx - ax;
      const dy = by - ay;
      const long = dx * dx + dy * dy || 1e-9;
      for (let y = Math.max(0, Math.floor(Math.min(ay, by) - 4)); y <= Math.min(SIDE - 1, Math.max(ay, by) + 4); y++)
        for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - 4)); x <= Math.min(SIDE - 1, Math.max(ax, bx) + 4); x++) {
          const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / long));
          const far = Math.hypot(x - ax - t * dx, y - ay - t * dy);
          const ink = Math.max(0, Math.min(1, pen + 0.7 - far)) * 255;
          const at = (y * SIDE + x) * 3;
          if (ink > out[at]) out[at] = out[at + 1] = out[at + 2] = ink;
        }
    }
  }
  return out;
}
