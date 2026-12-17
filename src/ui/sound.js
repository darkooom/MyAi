/** The score, made on the spot: a low hum that opens up as the AI understands more. */
let ctx = null, low = null, out = null;

export function startSound() {
  if (ctx) { void ctx.resume(); out.gain.setTargetAtTime(0.5, ctx.currentTime, 0.6); return; }
  ctx = new AudioContext();
  out = ctx.createGain();
  out.gain.value = 0;
  out.gain.setTargetAtTime(0.5, ctx.currentTime, 1.5);
  const room = ctx.createConvolver();
  const echo = ctx.createBuffer(2, ctx.sampleRate * 3.5, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = echo.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2; }
  room.buffer = echo;
  low = ctx.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 130;
  low.Q.value = 1.5;
  for (const [f, v] of [[55, 0.16], [55.3, 0.16], [82.5, 0.09], [110.2, 0.06], [164.8, 0.03]]) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sawtooth"; o.frequency.value = f; g.gain.value = v;
    o.connect(g).connect(low); o.start();
  }
  low.connect(out); low.connect(room); room.connect(out); out.connect(ctx.destination);
  out.room = room;
}
export const stopSound = () => { if (ctx) { out.gain.setTargetAtTime(0, ctx.currentTime, 0.3); setTimeout(() => ctx.state === "running" && out.gain.value < 0.02 && ctx.suspend(), 2500); } };
export const tension = (v) => ctx && low.frequency.setTargetAtTime(130 + v * 900, ctx.currentTime, 0.8);
const SCALE = [220, 261.6, 329.6, 392, 440, 523.3, 659.3];
export function note(i, { loud = 0.08, long = 1.2 } = {}) {
  if (!ctx || ctx.state !== "running") return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.frequency.value = SCALE[i % SCALE.length] * (i >= SCALE.length ? 2 : 1);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
  o.connect(g); g.connect(out); g.connect(out.room); o.start(t); o.stop(t + long);
}
export const chord = () => [0, 2, 4, 6].forEach((n, i) => setTimeout(() => note(n, { loud: 0.1, long: 4 }), i * 130));
