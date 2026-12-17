/**
 * The forms the being takes. Each is a cloud of points with a surface direction
 * (for the light) and a brightness of its own.
 */
import { random } from "../brain/random.js";

const TAU = Math.PI * 2;
const unit = (v) => { const l = Math.hypot(...v) || 1e-6; return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Smooth noise between -1 and 1. */
function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const f = (t) => t * t * (3 - 2 * t);
  const u = f(x - X), v = f(y - Y), w = f(z - Z);
  const h = (i, j, k) => { let n = Math.imul(X + i, 374761393) + Math.imul(Y + j, 668265263) + Math.imul(Z + k, 2147483647 - 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1; };
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v), l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w);
}

/* ------------------------------------------------------------------ brain */
/** Folded like the real thing: winding ridges with narrow dark grooves. */
function folds([x, y, z]) {
  const a = noise(x * 2.1 + 9, y * 2.1, z * 2.1) * 1.1;
  const b = noise(x * 2.1, y * 2.1 + 7, z * 2.1 + 3) * 1.1;
  const n = noise(x * 3.7 + a, y * 3.7 + b, z * 3.7 - a) + 0.22 * noise(x * 7 + b, y * 7, z * 7 + a);
  return Math.min(1, Math.abs(n) * 5);
}
function half(dir, side) {
  const [x, y, z] = dir;
  const ridge = folds([x * side * 1.02 + side * 3, y, z]);
  const out = 1 - 0.11 * (1 - ridge) ** 1.4;
  let py = y * (y < 0 ? 0.5 : 0.7);
  const front = z > 0 ? 1 - 0.1 * z : 1;
  // The temporal lobe bulges out at the lower side.
  const lobe = Math.max(0, 1 - Math.hypot((z - 0.25) * 1.5, (y + 0.55) * 2.2)) * 0.2;
  py -= lobe * 0.75;
  return { p: [side * (0.035 + Math.max(0, x) * (0.63 + lobe * 0.6)) * out * front, (py + 0.12) * out, z * 0.96 * out], ridge };
}
export function surface(dir, side) {
  const e = 0.012;
  const [x, y, z] = dir;
  const t = unit(Math.abs(y) > 0.9 ? [1, 0, 0] : cross([0, 1, 0], dir));
  const b = cross(dir, t);
  const at = half(dir, side);
  const p1 = half(unit([x + t[0] * e, y + t[1] * e, z + t[2] * e]), side).p;
  const p2 = half(unit([x + b[0] * e, y + b[1] * e, z + b[2] * e]), side).p;
  let n = unit(cross(p1.map((v, i) => v - at.p[i]), p2.map((v, i) => v - at.p[i])));
  if (n[0] * at.p[0] + n[1] * (at.p[1] - 0.1) + n[2] * at.p[2] < 0) n = n.map((v) => -v);
  return { p: at.p, n, light: 0.02 + 0.98 * at.ridge ** 2 };
}
function brain(i, n, r) {
  const part = i / n;
  const a = r.next() * TAU;
  const u = r.next() * 2 - 1;
  const s = Math.sqrt(1 - u * u);
  const dir = [s * Math.cos(a), u, s * Math.sin(a)];
  if (part < 0.86) return surface([Math.abs(dir[0]), dir[1], dir[2]], r.chance(0.5) ? 1 : -1);
  if (part < 0.97) {
    const groove = Math.abs(Math.sin(dir[1] * 17 + noise(dir[0] * 2, dir[1] * 2, dir[2] * 2)));
    const k = 1 - 0.05 * (1 - groove);
    return { p: [dir[0] * 0.43 * k, -0.4 + dir[1] * 0.21 * k, -0.6 + dir[2] * 0.3 * k], n: unit([dir[0], dir[1] * 1.6, dir[2]]), light: 0.1 + 0.75 * groove };
  }
  const d = r.next();
  const w = 0.12 - d * 0.045;
  return { p: [Math.cos(a) * w, -0.32 - d * 0.52, -0.22 - d * 0.14 + Math.sin(a) * w], n: [Math.cos(a), 0, Math.sin(a)], light: 0.5 * (1 - d) };
}

/* ------------------------------------------------------------------- eye */
function eye(i, n, r) {
  const part = i / n;
  const a = r.next() * TAU;
  if (part < 0.8) {
    // The iris: fine threads running from the pupil outwards.
    const thread = r.int(260);
    const d = r.next();
    const angle = ((thread + 0.3 * noise(thread * 0.7, 2, 3)) / 260) * TAU + 0.05 * Math.sin(d * 7 + thread * 2.4);
    const strong = 0.5 + 0.5 * noise(thread * 0.9, 4, 1);
    const frill = 0.17 + 0.07 * noise(thread * 0.31, 1, 2);
    const q = 0.25 + d * 0.42;
    const light = 0.05 + 0.75 * strong ** 2 * (0.45 + 0.55 * noise(thread * 0.5, d * 4, 8)) + 0.55 * Math.exp(-(((d - frill) * 14) ** 2)) - 0.35 * d ** 5;
    return { p: [Math.cos(angle) * q, Math.sin(angle) * q, 0.46 - 0.1 * d + 0.035 * strong], n: [0, 0, 0], light: Math.max(0, light) };
  }
  if (part < 0.84) { const q = 0.69 + (r.next() - 0.5) * 0.02; return { p: [Math.cos(a) * q, Math.sin(a) * q, 0.36], n: [0, 0, 0], light: 0.35 }; }
  if (part < 0.855) { // the light in the eye
    const q = 0.05 * Math.sqrt(r.next());
    return { p: [-0.13 + Math.cos(a) * q, 0.15 + Math.sin(a) * q * 1.3, 0.62], n: [0, 0, 0], light: 1 };
  }
  // Lids: two arcs that close the form to an eye.
  const x = r.next() * 2 - 1;
  const up = r.chance(0.5);
  const arc = up ? 0.74 * (1 - Math.abs(x) ** 2.1) : -0.6 * (1 - Math.abs(x) ** 2.4);
  const layer = r.int(5) / 5;
  return { p: [x * (1.22 + layer * 0.1), (arc + (up ? 0.02 : -0.02)) * (1 + layer * 0.24), 0.36 - x * x * 0.42 - layer * 0.1], n: [0, 0, 0], light: 0.55 * (1 - layer * 0.8) * (1 - x ** 6) };
}

/* ----------------------------------------------------------------- voice */
/** A sound made visible: rings around a core, each swinging a little further out. */
function voice(i, n, r) {
  const rings = 46;
  const ring = i % rings;
  const t = (ring + 0.5) / rings;
  const a = r.next() * TAU;
  const y = 1 - 2 * t;
  const s = Math.sqrt(1 - y * y);
  const swing = Math.sin(a * 4 + ring * 0.3) * 0.5 + Math.sin(a * 7 - ring * 0.22) * 0.3;
  const k = 0.84 * (1 + 0.13 * swing * s);
  return { p: [s * Math.cos(a) * k, y * 0.84, s * Math.sin(a) * k], n: unit([s * Math.cos(a), y, s * Math.sin(a)]), light: 0.25 + 0.75 * Math.max(0, 0.5 + swing * 0.7) };
}

/* ------------------------------------------------------------ handwriting */
/** A page of joined-up writing: loops, tall letters, gaps between words. */
function script(i, n, r) {
  const lines = 9;
  const line = i % lines;
  const long = line === lines - 1 ? 0.5 : 0.9 + 0.1 * noise(line * 1.7, 3, 9);
  const x = r.next() * long;
  const t = x * 150 + line * 17;
  const letter = Math.floor(t / TAU);
  const q = random(letter * 131 + line * 7919);
  const gap = q.next() < 0.17;
  const tall = q.next();
  const high = tall > 0.78 ? 0.085 : tall < 0.12 ? -0.07 : 0.03 + q.next() * 0.012;
  const lean = 0.016 + q.next() * 0.01;
  const swing = 0.5 - 0.5 * Math.cos(t);
  const px = (x - 0.5) * 2.1 + (gap ? 0 : lean * Math.sin(t) + swing * high * 0.35);
  const py = 0.66 - line * 0.165 + (gap ? 0 : swing * high);
  return { p: [px, py, 0.1 - px * px * 0.22], n: [0, 0, 0], light: gap ? 0 : 0.42 + 0.3 * Math.abs(Math.sin(t)) };
}

/* ------------------------------------------------------------------ dust */
function dust(i, n, r) {
  const a = r.next() * TAU;
  const u = r.next() * 2 - 1;
  const s = Math.sqrt(1 - u * u);
  const d = 0.25 + 1.25 * r.next() ** 0.8;
  const dir = [s * Math.cos(a), u, s * Math.sin(a)];
  const clump = 0.5 + 0.5 * noise(dir[0] * 2.4 + d, dir[1] * 2.4, dir[2] * 2.4 - d);
  return { p: [dir[0] * d * 1.35, dir[1] * d * 0.72 + 0.1 * noise(dir[0] * 3, d * 2, 5), dir[2] * d], n: [0, 0, 0], light: 0.12 + 0.7 * clump ** 3 };
}

const FORMS = { dust, brain, eye, voice, script };

/** @returns {Float32Array} per point: x y z light, nx ny nz */
export function cloud(form, count) {
  const r = random(form.length * 31 + 5);
  const out = new Float32Array(count * 7);
  // Every form deals its points in the same shuffled order, so changing form
  // looks like a flock turning rather than a wipe.
  for (let i = 0; i < count; i++) {
    const { p, n, light } = FORMS[form]((i * 7919) % count, count, r);
    out.set([...p, light, ...n], i * 7);
  }
  return out;
}

/** Where the 64 cells, the results and the feelers sit. */
export function anatomy(results) {
  const r = random(4);
  const cells = [];
  while (cells.length < 64) {
    let best = null;
    let room = -1;
    for (let k = 0; k < 14; k++) {
      const side = cells.length % 2 ? 1 : -1;
      const p = [side * (0.1 + r.next() * 0.38), -0.18 + r.next() * 0.6, -0.68 + r.next() * 1.36];
      if ((p[0] / 0.54) ** 2 + ((p[1] - 0.12) / 0.52) ** 2 + (p[2] / 0.8) ** 2 > 1) continue;
      const near = Math.min(9, ...cells.map((c) => Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2])));
      if (near > room) { room = near; best = p; }
    }
    if (best) cells.push(best);
  }
  const golden = Math.PI * (3 - Math.sqrt(5));
  const ends = Array.from({ length: results }, (_, i) => {
    const y = 0.92 - ((i + 0.5) / results) * 1.15;
    const s = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * golden + 0.6;
    const side = Math.cos(a) >= 0 ? 1 : -1;
    return surface(unit([Math.abs(Math.cos(a)) * s, y, Math.sin(a) * s]), side).p.map((v) => v * 1.02);
  });
  const feeler = (id) => {
    const q = random(id * 977 + 13);
    const a = q.next() * TAU;
    const w = 0.07 * q.next();
    const up = q.next();
    // Everything the AI perceives enters from below, through the stem.
    return [Math.cos(a) * (w + up * 0.3), -0.84 + up * 0.5, -0.3 + Math.sin(a) * (w + up * 0.25) - up * 0.2];
  };
  return { cells, ends, feeler };
}
