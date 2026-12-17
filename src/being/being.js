/** Draws the being with plain WebGL 2. Knows nothing about the pages around it. */
import { anatomy, cloud } from "./shapes.js";
import * as S from "./shaders.js";

const BEND = 14;
/** Fine drawings need finer points than a cloud of dust. */
const GRAIN = { dust: [1, 0.75], brain: [0.82, 1.25], eye: [0.62, 1.1], voice: [0.72, 1.5], script: [0.66, 0.85] };
const FIT = { eye: 0.84 };
const YAW = { dust: 0, brain: -1.02, eye: 0, voice: 0.3, script: -0.22 };
const ease = (now, goal, speed, dt) => now + (goal - now) * (1 - Math.exp(-speed * dt));

export function createBeing(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const small = Math.min(innerWidth, innerHeight) < 600;
  const COUNT = small ? 38000 : 96000;
  gl.getExtension("EXT_color_buffer_float");
  const half = gl.getExtension("EXT_color_buffer_half_float") || gl.getExtension("EXT_color_buffer_float");
  gl.getExtension("OES_texture_float_linear");

  const build = ({ vert, frag }) => {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    const at = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name); }
    return { p, at };
  };
  const prog = Object.fromEntries(["points", "threads", "cells", "down", "up", "print"].map((k) => [k, build(S[k])]));
  const buffer = (data, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); return b; };
  const attr = (b, list, stride) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [loc, size, off] of list) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, off * 4); } };

  const forms = {};
  const form = (name) => (forms[name] ??= buffer(cloud(name, COUNT)));
  const seeds = buffer(Float32Array.from({ length: COUNT * 4 }, Math.random));
  const empty = gl.createVertexArray();
  const flock = gl.createVertexArray();

  /* ------------------------------------------------ the film strip (targets) */
  let W = 0, H = 0, quality = 1, scene = null, chain = [];
  const target = (w, h) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  };
  function resize() {
    const d = Math.min(devicePixelRatio || 1, 2) * quality;
    const w = Math.max(2, Math.round(canvas.clientWidth * d)), h = Math.max(2, Math.round(canvas.clientHeight * d));
    if (w === W && h === H) return;
    W = canvas.width = w; H = canvas.height = h;
    for (const t of [scene, ...chain]) if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
    scene = target(W, H);
    chain = Array.from({ length: 6 }, (_, i) => target(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1))));
  }

  /* ------------------------------------------------------------ inner wiring */
  let body = anatomy(0), lines = { count: 0 }, dots = { count: 0 }, lastWiring = null, fired = [], chosen = null;
  const lineVao = gl.createVertexArray(), dotVao = gl.createVertexArray();
  const lineBuf = gl.createBuffer(), dotBuf = gl.createBuffer();
  function wire() {
    const { feel, mean } = lastWiring ?? { feel: [], mean: [] };
    const strands = [
      ...feel.map(([i, c, v]) => ({ a: body.feeler(i), b: body.cells[c], v: v * 0.6, f: fired[c] ?? 0, from: 0, to: 0.5 })),
      ...mean.filter(([o]) => body.ends[o]).map(([o, c, v]) => ({ a: body.cells[c], b: body.ends[o], v, f: (fired[c] ?? 0) * (chosen === o ? 1 : chosen == null ? 0 : 0.12), from: 0.5, to: 1 })),
    ];
    const data = new Float32Array(strands.length * BEND * 2 * 7);
    let k = 0;
    strands.forEach(({ a, b, v, f, from, to }, s) => {
      const m = a.map((x, i) => (x + b[i]) / 2 * 0.82 + [0, 0.05, 0][i] + Math.sin(s * 12.9 + i * 4) * 0.07);
      const at = (t) => a.map((x, i) => (1 - t) ** 2 * x + 2 * (1 - t) * t * m[i] + t * t * b[i]);
      for (let i = 0; i < BEND; i++) for (const t of [i / BEND, (i + 1) / BEND]) { data.set([...at(t), from + (to - from) * t, v, f, (s * 0.618) % 1], k); k += 7; }
    });
    gl.bindVertexArray(lineVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); attr(lineBuf, [[0, 3, 0], [1, 4, 3]], 7);
    lines.count = k / 7;
    const spots = [...body.cells.map((p, i) => [...p, fired[i] ?? 0, 0, 0]), ...body.ends.map((p, i) => [...p, chosen === i ? 1 : 0, 1, 0])].flat();
    gl.bindVertexArray(dotVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(spots), gl.DYNAMIC_DRAW); attr(dotBuf, [[0, 3, 0], [1, 3, 3]], 6);
    dots.count = spots.length / 6;
    gl.bindVertexArray(null);
  }

  /* ------------------------------------------------------------------ state */
  let from = "dust", to = "dust", morph = 1, yaw = 0, pitch = 0.12, turned = 0, tilted = 0;
  const now = { chaos: 0.25, heat: 0.08, voice: 0, show: 0, x: 0, y: 0, scale: 0.62, glow: 0.75, grain: 1, fade: 0 };
  const goal = { ...now, fade: 1 };
  let thought = 2, pointer = [0, 0], time = 0, before = 0, slow = 0, onFrame = null, running = true;

  function place(p) {
    const r = (v) => {
      const a = yaw + turned, b = pitch + tilted;
      const x = v[0] * Math.cos(a) + v[2] * Math.sin(a), z = -v[0] * Math.sin(a) + v[2] * Math.cos(a);
      return [x, v[1] * Math.cos(b) - z * Math.sin(b), v[1] * Math.sin(b) + z * Math.cos(b)];
    };
    const [x, y, z] = r(p);
    const k = 3.6 / (3.6 - z), s = k * now.scale * Math.min(W, H);
    return { x: ((x * s) / W + now.x + 1) / 2 * canvas.clientWidth, y: (1 - ((y * s) / H + now.y + 1) / 2) * canvas.clientHeight, front: z };
  }

  function camera(at) {
    gl.uniform2f(at.uView, W, H); gl.uniform2f(at.uShift, now.x, now.y); gl.uniform1f(at.uScale, now.scale);
    gl.uniform1f(at.uYaw, yaw + turned); gl.uniform1f(at.uPitch, pitch + tilted); gl.uniform1f(at.uTime, time);
  }
  const quad = (p, out, tex, set) => {
    gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, out?.fb ?? null); gl.viewport(0, 0, out?.w ?? W, out?.h ?? H);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(p.at.uTex, 0); set?.(p.at); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  function frame(stamp) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (stamp - before) / 1000 || 0.016);
    // Older machines get fewer pixels instead of a stuttering film.
    if (before && stamp - before > 34 && stamp - before < 400) slow += 1; else slow = Math.max(0, slow - 0.5);
    if (slow > 45 && quality > 0.5) { quality -= 0.2; slow = 0; }
    before = stamp;
    draw(dt);
  }
  function draw(dt) {
    time += calm.matches ? dt * 0.15 : dt;
    resize();
    morph = Math.min(1, morph + dt / (calm.matches ? 0.5 : 2.1));
    for (const k in now) now[k] = ease(now[k], k === "scale" ? goal[k] * (FIT[to] ?? 1) : goal[k], { x: 2.6, y: 2.6, scale: 2.2, voice: 5, heat: 1.6, chaos: 1.8 }[k] ?? 2.4, dt);
    thought += dt * 0.75;
    const sway = calm.matches ? 0 : to === "brain" ? Math.sin(time * 0.16) * 0.42 : to === "voice" || to === "dust" ? (time * 0.08) % (Math.PI * 2) : 0;
    const look = to === "eye" ? [pointer[0] * 0.55, pointer[1] * 0.35] : [pointer[0] * 0.06, pointer[1] * 0.04];
    let wanted = YAW[to] + sway + look[0];
    wanted += Math.round((yaw - wanted) / (Math.PI * 2)) * Math.PI * 2;
    yaw = ease(yaw, wanted, to === "eye" ? 6 : 2, dt);
    pitch = ease(pitch, (to === "eye" ? 0 : 0.1) + look[1], 4, dt);

    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fb); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const px = (Math.max(Math.min(W, H), 500) / 900) * (small ? 1.5 : 1);
    let p = prog.points;
    gl.useProgram(p.p); camera(p.at);
    gl.uniform1f(p.at.uMorph, morph); gl.uniform1f(p.at.uChaos, now.chaos); gl.uniform1f(p.at.uHeat, now.heat); gl.uniform1f(p.at.uVoice, now.voice);
    gl.uniform1f(p.at.uSize, 2.1 * now.grain * px * Math.sqrt(now.scale / 0.7)); gl.uniform1f(p.at.uGlow, now.glow * (small ? 0.9 : 0.6) * (1 - now.show * 0.45));
    gl.bindVertexArray(flock);
    attr(form(from), [[0, 4, 0], [1, 3, 4]], 7); attr(form(to), [[2, 4, 0], [3, 3, 4]], 7); attr(seeds, [[4, 4, 0]], 4);
    gl.drawArrays(gl.POINTS, 0, COUNT);
    if (now.show > 0.01) {
      p = prog.threads; gl.useProgram(p.p); camera(p.at); gl.uniform1f(p.at.uThought, thought); gl.uniform1f(p.at.uShow, now.show);
      gl.bindVertexArray(lineVao); gl.drawArrays(gl.LINES, 0, lines.count);
      p = prog.cells; gl.useProgram(p.p); camera(p.at); gl.uniform1f(p.at.uShow, now.show); gl.uniform1f(p.at.uSize, 5 * px);
      gl.bindVertexArray(dotVao); gl.drawArrays(gl.POINTS, 0, dots.count);
    }
    gl.disable(gl.BLEND); gl.bindVertexArray(empty);
    let source = scene;
    for (const t of chain) { quad(prog.down, t, source.tex, (at) => gl.uniform2f(at.uPx, 0.5 / source.w, 0.5 / source.h)); source = t; }
    // The small pictures hold the wide glow, the large ones the fine shine.
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = chain.length - 1; i > 2; i--) quad(prog.up, chain[i - 1], chain[i].tex, (at) => { gl.uniform2f(at.uPx, 0.5 / chain[i].w, 0.5 / chain[i].h); gl.uniform1f(at.uWide, 2.2); });
    quad(prog.up, chain[0], chain[1].tex, (at) => { gl.uniform2f(at.uPx, 0.5 / chain[1].w, 0.5 / chain[1].h); gl.uniform1f(at.uWide, 1); });
    gl.disable(gl.BLEND);
    quad(prog.print, null, scene.tex, (at) => {
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, chain[0].tex); gl.uniform1i(at.uBloom, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, chain[2].tex); gl.uniform1i(at.uFar, 2);
      gl.uniform2f(at.uView, W, H); gl.uniform2f(at.uCentre, (now.x + 1) / 2, (now.y + 1) / 2); gl.uniform1f(at.uTime, calm.matches ? 0 : time); gl.uniform1f(at.uHeat, now.heat); gl.uniform1f(at.uFade, now.fade);
    });
    gl.bindVertexArray(null);
    onFrame?.(body.ends.map(place));
  }

  addEventListener("pointermove", (e) => { pointer = [(e.clientX / innerWidth) * 2 - 1 - now.x, (e.clientY / innerHeight) * 2 - 1 + now.y]; }, { passive: true });
  let held = null;
  canvas.addEventListener("pointerdown", (e) => { held = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { if (!held) return; turned += (e.clientX - held[0]) * 0.006; tilted = Math.max(-1, Math.min(1, tilted + (e.clientY - held[1]) * 0.005)); held = [e.clientX, e.clientY]; });
  for (const end of ["pointerup", "pointercancel"]) canvas.addEventListener(end, () => (held = null));
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); running = false; });
  canvas.addEventListener("webglcontextrestored", () => location.reload());
  wire();
  requestAnimationFrame(frame);

  return {
    become(name) { if (name === to) return; [goal.grain, goal.glow] = GRAIN[name]; from = to; to = name; morph = 0; form(name); turned = 0; tilted = 0; },
    set: (values) => Object.assign(goal, values),
    results(count) { body = anatomy(count); wire(); },
    wiring(next) { lastWiring = next; wire(); },
    /** Lets one real thought run through: which cells fired, where it ended. */
    think(cells, result) { fired = cells; chosen = result; thought = -0.1; wire(); },
    rest() { fired = []; chosen = null; wire(); },
    onFrame: (f) => (onFrame = f),
    form: () => to,
    /** For screenshots and the README pictures. */
    advance(seconds) { for (let t = 0; t < seconds; t += 1 / 30) draw(1 / 30); },
  };
}
