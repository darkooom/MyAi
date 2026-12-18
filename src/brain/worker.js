/** Trains in the background, so the picture on screen never stutters. */
import { lesson } from "./lesson.js";
import { coverage } from "./recall.js";
import { wiring } from "./wiring.js";

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
let hurry = false;

self.onmessage = async ({ data }) => {
  if (data.type === "hurry") { hurry = true; return; }
  try {
    const { ai, seconds } = data;
    hurry = !seconds;
    const l = lesson(ai);
    const results = ai.kind === "write" || ai.kind === "me" ? 24 : (ai.topics ?? ai.things).length;
    // Most of the learning happens in the first moments. The film runs those in
    // slow motion and speeds up later; the number of steps stays the same.
    const due = (t) => Math.min(l.steps, 1 + Math.floor(l.steps * Math.min(1, t) ** 3));
    let start = performance.now();
    let film = 0;
    let shown = 0;
    let asked = 0;
    let loss = 0;
    const tell = (i) => self.postMessage({ type: "step", done: i / l.steps, steps: i, loss, score: l.score(), wiring: wiring(l.net, results) });
    tell(0);
    for (let i = 0; i < l.steps; ) {
      const now = performance.now();
      film += (now - start) / 1000;
      start = now;
      const goal = hurry ? l.steps : due(film / seconds);
      const until = now + 40;
      while (i < goal && performance.now() < until) loss = loss ? loss * 0.9 + l.step(i++) * 0.1 : l.step(i++);
      if (performance.now() - shown > 120) { tell(i); shown = performance.now(); }
      if (!hurry && performance.now() - asked > 2300) {
        const p = l.probe();
        self.postMessage({ type: "probe", ...p, item: typeof p.item === "string" ? p.item : null, picture: typeof p.item === "string" ? null : p.item });
        asked = performance.now();
      }
      await wait(hurry ? 0 : 16);
    }
    tell(l.steps);
    // Measured here, so a large memory does not freeze the page after every lesson.
    // A failed measurement only skips the coverage; the trained net is still delivered.
    let covered = null;
    try { covered = ai.kind === "me" ? coverage(l.net, ai) : null; } catch { covered = null; }
    self.postMessage({ type: "done", net: l.net.pack(), letters: l.letters ?? null, result: l.result(), coverage: covered });
  } catch (error) {
    self.postMessage({ type: "failed", message: String(error?.message ?? error) });
  }
};
