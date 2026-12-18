/** "How does an AI work?": seven short scenes, each with the figure in a fitting form. */
import { Net } from "../brain/net.js";
import { wiring } from "../brain/wiring.js";

/** The figure for each scene, in the order of the texts in lang `explain.scenes`. */
const FIGURE = [
  { form: "dust", chaos: 0.05, heat: 0.2, voice: 0, show: 0 },
  { form: "brain", chaos: 0.02, heat: 0.55, voice: 0, show: 0.9, threads: true },
  { form: "brain", chaos: 0.7, heat: 0.15, voice: 0, show: 0.9, threads: true },
  { form: "brain", chaos: 0.04, heat: 0.9, voice: 0, show: 0.75, threads: true },
  { form: "voice", chaos: 0.02, heat: 0.75, voice: 0, show: 0 },
  { form: "script", chaos: 0.02, heat: 0.6, voice: 0, show: 0 },
  { form: "eye", chaos: 0.02, heat: 0.75, voice: 0, show: 0 },
];
const ENDS = 4;

/** @param ctx { t, h, say, being, show, home } */
export function explain(ctx, at = 0) {
  const { t, h, say, being, show, home } = ctx;
  const scenes = t("explain.scenes");
  const n = Math.max(0, Math.min(at, scenes.length - 1));
  const { title, text } = scenes[n];
  const go = (to) => explain(ctx, to);
  const heading = h("h1", { tabindex: "-1" }, title);
  const panel = h("div", { class: "panel" },
    h("div", { class: "scroll" }, heading, h("p", {}, text)),
    h("footer", {},
      n < scenes.length - 1
        ? h("button", { class: "main", onclick: () => go(n + 1) }, t("explain.next"))
        : h("button", { class: "main", onclick: home }, t("explain.done")),
      n > 0 ? h("button", { class: "second", onclick: () => go(n - 1) }, t("explain.prev")) : null,
      n < scenes.length - 1 ? h("button", { class: "quiet", onclick: home }, t("home")) : null));
  show("side", () => explain(ctx, n), panel);
  queueMicrotask(() => heading.focus({ preventScroll: true }));
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) panel.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });

  // Esc leads home. The listener goes away with the scene, wherever the focus is.
  const key = (e) => {
    if (!panel.isConnected) { removeEventListener("keydown", key); return; }
    if (e.key === "Escape" && !document.querySelector("dialog[open]")) { removeEventListener("keydown", key); home(); }
  };
  addEventListener("keydown", key);

  const f = FIGURE[n];
  being?.rest();
  if (f.threads) {
    // A real net, freshly made: its weights are still pure chance, and that is what the threads show.
    being?.results(ENDS);
    being?.wiring(wiring(new Net({ inputs: 64, hidden: [64], outputs: ENDS, seed: 3 }), ENDS));
  }
  being?.become(f.form);
  being?.set({ chaos: f.chaos, heat: f.heat, voice: f.voice, show: f.show });
  say(t("explain.step", { n: n + 1, of: scenes.length }));
}
