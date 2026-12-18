/**
 * A small neural network, written out by hand.
 *
 * Every input is a list of [position, strength] pairs, because text switches on
 * only a handful of inputs at a time. Behind that sit one or two layers of
 * neurons and one output per possible result.
 */
import { random } from "./random.js";

const B1 = 0.9;
const B2 = 0.999;

/** One block of weights together with its Adam memory. */
class Block {
  constructor(rows, cols, spread, r) {
    this.rows = rows;
    this.cols = cols;
    this.w = new Float32Array(rows * cols);
    if (spread) for (let i = 0; i < this.w.length; i++) this.w[i] = (r.next() * 2 - 1) * spread;
    this.g = new Float32Array(this.w.length);
    this.m = new Float32Array(this.w.length);
    this.v = new Float32Array(this.w.length);
  }
  /** Moves one row downhill and clears its gradient. */
  step(row, rate, t, decay) {
    const fix1 = 1 - B1 ** t;
    const fix2 = 1 - B2 ** t;
    const { w, g, m, v, cols } = this;
    for (let i = row * cols, end = i + cols; i < end; i++) {
      m[i] = B1 * m[i] + (1 - B1) * g[i];
      v[i] = B2 * v[i] + (1 - B2) * g[i] * g[i];
      w[i] -= rate * (m[i] / fix1 / (Math.sqrt(v[i] / fix2) + 1e-8) + decay * w[i]);
      g[i] = 0;
    }
  }
}

export class Net {
  /** @param {{inputs:number, hidden:number[], outputs:number, seed?:number}} shape */
  constructor({ inputs, hidden, outputs, seed = 7 }) {
    this.shape = { inputs, hidden, outputs };
    this.r = random(seed);
    const sizes = [...hidden, outputs];
    this.first = new Block(inputs, hidden[0], 0.12, this.r);
    this.layers = sizes.slice(1).map((size, i) => new Block(size, sizes[i], Math.sqrt(3 / sizes[i]), this.r));
    this.bias = sizes.map((size) => new Block(1, size, 0, this.r));
    this.act = sizes.map((size) => new Float32Array(size));
    this.err = sizes.map((size) => new Float32Array(size));
    this.touched = new Set();
    this.seen = new Set();
    this.t = 0;
  }

  /** Runs an input through. Returns the last layer as it is, before any softmax (a copy). */
  embed(ids, values, drop = 0) {
    return this.forward(ids, values, drop).slice();
  }

  /** The forward pass. Returns the live last layer; `act` keeps the activity. */
  forward(ids, values, drop = 0) {
    const { first, layers, bias, act, r } = this;
    const h = act[0];
    h.set(bias[0].w);
    const n = h.length;
    for (let k = 0; k < ids.length; k++) {
      const at = ids[k] * n;
      const x = values ? values[k] : 1;
      if (x !== 0) for (let i = 0; i < n; i++) h[i] += first.w[at + i] * x;
    }
    for (let l = 0; l < act.length - 1; l++) {
      const a = act[l];
      for (let i = 0; i < a.length; i++) {
        if (a[i] < 0) a[i] = 0;
        // Some neurons skip a turn, so the net cannot just memorise.
        else if (drop) a[i] = r.next() < drop ? 0 : a[i] / (1 - drop);
      }
      const { w } = layers[l];
      const b = bias[l + 1].w;
      const out = act[l + 1];
      for (let o = 0, at = 0; o < out.length; o++, at += a.length) {
        let sum = b[o];
        for (let i = 0; i < a.length; i++) sum += w[at + i] * a[i];
        out[o] = sum;
      }
    }
    return act[act.length - 1];
  }

  /** Runs an input through. Returns the probabilities; `act` keeps the activity. */
  run(ids, values, drop = 0) {
    const out = this.forward(ids, values, drop);
    let max = -Infinity;
    for (const v of out) if (v > max) max = v;
    let total = 0;
    for (let i = 0; i < out.length; i++) total += out[i] = Math.exp(out[i] - max);
    for (let i = 0; i < out.length; i++) out[i] /= total;
    return out;
  }

  /** Shows one example and collects what should change. Returns the error. */
  learn(ids, values, target, { drop = 0, smooth = 0 } = {}) {
    const out = this.run(ids, values, drop);
    const loss = -Math.log(out[target] + 1e-9);
    const grad = new Float32Array(out.length);
    for (let i = 0; i < out.length; i++) grad[i] = out[i] - (i === target ? 1 - smooth : 0) - smooth / out.length;
    this.push(ids, values, grad);
    return loss;
  }

  /**
   * Collects what should change for a gradient given from outside: how the
   * loss moves with each output of the last run on exactly this input.
   */
  push(ids, values, grad) {
    const { act, err, layers, bias, first } = this;
    const last = act.length - 1;
    err[last].set(grad);
    for (let l = last; l > 0; l--) {
      const a = act[l - 1];
      const below = err[l - 1].fill(0);
      const { w, g } = layers[l - 1];
      const e = err[l];
      const gb = bias[l].g;
      for (let o = 0, at = 0; o < e.length; o++, at += a.length) {
        const d = e[o];
        gb[o] += d;
        for (let i = 0; i < a.length; i++)
          if (a[i] > 0) {
            g[at + i] += d * a[i];
            below[i] += d * w[at + i];
          }
      }
    }
    const e = err[0];
    const n = e.length;
    for (let i = 0; i < n; i++) bias[0].g[i] += e[i];
    for (let k = 0; k < ids.length; k++) {
      const x = values ? values[k] : 1;
      if (x === 0) continue;
      this.touched.add(ids[k]);
      this.seen.add(ids[k]);
      const at = ids[k] * n;
      for (let i = 0; i < n; i++) first.g[at + i] += e[i] * x;
    }
  }

  /** Applies everything collected since the last call. */
  update(rate, decay = 0) {
    this.t += 1;
    for (const row of this.touched) this.first.step(row, rate, this.t, decay);
    this.touched.clear();
    for (const layer of this.layers) for (let r = 0; r < layer.rows; r++) layer.step(r, rate, this.t, decay);
    for (const b of this.bias) b.step(0, rate, this.t, 0);
  }

  blocks() {
    return [this.first, ...this.layers, ...this.bias];
  }

  /**
   * One byte per weight, and only the inputs that ever occurred: a finished AI
   * stays small enough to send around.
   */
  pack() {
    const rows = [...this.seen].sort((a, b) => a - b);
    const cols = this.first.cols;
    const w = new Float32Array(rows.length * cols);
    rows.forEach((row, i) => w.set(this.first.w.subarray(row * cols, (row + 1) * cols), i * cols));
    return {
      ...this.shape,
      rows,
      blocks: [{ w }, ...this.blocks().slice(1)].map(({ w }) => {
        let max = 1e-9;
        for (const v of w) max = Math.max(max, Math.abs(v));
        const bytes = new Uint8Array(w.length);
        for (let i = 0; i < w.length; i++) bytes[i] = Math.round((w[i] / max) * 127) + 128;
        return { scale: max / 127, data: toBase64(bytes) };
      }),
    };
  }

  static unpack({ inputs, hidden, outputs, rows, blocks }) {
    const net = Object.create(Net.prototype);
    const sizes = [...hidden, outputs];
    net.shape = { inputs, hidden, outputs };
    const read = (rows, cols, { scale, data }) => {
      const bytes = fromBase64(data);
      if (bytes.length !== rows * cols) throw new Error("weights do not match the shape");
      return { rows, cols, w: Float32Array.from(bytes, (b) => (b - 128) * scale) };
    };
    const rest = [...blocks];
    const small = read(rows.length, hidden[0], rest.shift());
    // What never occurred in any example stays silent instead of adding noise.
    net.first = { rows: inputs, cols: hidden[0], w: new Float32Array(inputs * hidden[0]) };
    rows.forEach((row, i) => {
      if (!(row >= 0 && row < inputs)) throw new Error("row out of range");
      net.first.w.set(small.w.subarray(i * small.cols, (i + 1) * small.cols), row * small.cols);
    });
    net.layers = sizes.slice(1).map((size, i) => read(size, sizes[i], rest.shift()));
    net.bias = sizes.map((size) => read(1, size, rest.shift()));
    net.act = sizes.map((size) => new Float32Array(size));
    return net;
  }
}

export function toBase64(bytes) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}
export const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
