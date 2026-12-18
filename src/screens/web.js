/**
 * "Meine KI" and the web: reading pages through the helper, learning by
 * herself, and the list of finds a person checks before anything is kept.
 * Text from the web is only ever shown as text.
 */
import { accept, addPages, discard, LEARN } from "../brain/learn.js";
import { MOST } from "../brain/memory.js";

const MOST_PAGES = 500;
const address = (v) => { try { const u = new URL(v.trim()); return u.protocol === "http:" || u.protocol === "https:" ? u.href : null; } catch { return null; } };
/** A link to a page she read: opens apart from MyAi, tells that page nothing about where it came from. */
export const link = (h, url, text = url) => (address(url) ? h("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, text) : h("span", {}, text));
const short = (url) => { try { const u = new URL(url); return `${u.hostname}${u.pathname === "/" ? "" : u.pathname}`.slice(0, 80); } catch { return url.slice(0, 80); } };

/**
 * Reading pages. Without the helper: what it would bring, and the way there.
 * @param ctx { ai, t, h, say, number, helper, edit, move, leaving }
 */
export function webCard(ctx) {
  const { ai, t, h, number, helper } = ctx;
  const card = h("section", { class: "card" });
  if (!helper) {
    card.append(h("h2", {}, t("web.title")), h("p", { class: "dim" }, t("web.needs")), h("div", { class: "row" }, h("button", { class: "second", onclick: ctx.move }, t("move.button"))));
    return card;
  }
  let whole = false;
  let run = null;
  const input = h("input", { type: "url", inputmode: "url", placeholder: t("web.addressHint"), maxLength: 2000, autocomplete: "off", "aria-label": t("web.address") });
  const most = h("input", { type: "number", min: 1, max: MOST_PAGES, value: 50, inputmode: "numeric" });
  const mostField = h("label", { class: "field", hidden: true }, h("span", {}, t("web.most")), most);
  const kinds = h("div", { class: "segments", role: "group" });
  const drawKinds = () => kinds.replaceChildren(...[false, true].map((w) => h("button", { type: "button", "aria-pressed": String(whole === w), onclick: () => { whole = w; mostField.hidden = !w; drawKinds(); } }, t(w ? "web.site" : "web.one"))));
  drawKinds();
  const status = h("p", { class: "dim", role: "status" });
  const go = h("button", { class: "second" }, t("web.start"));
  const stop = h("button", { class: "quiet", type: "button", hidden: true, onclick: () => run?.stop() }, t("web.stop"));
  const list = h("div");

  function drawList() {
    const by = new Map();
    for (const e of ai.entries) if (e.type === "web") by.set(e.source, [...(by.get(e.source) ?? []), e]);
    list.replaceChildren(by.size ? h("div", { class: "stack" }, h("h3", {}, t("web.pages")), h("ul", { class: "files" }, [...by].map(([url, parts]) => h("li", {},
      h("span", {}, parts[0].title.replace(/ \(\d+\)$/, ""), h("br"), h("small", { class: "dim" }, link(h, url, short(url)))),
      h("span", { class: "dim" }, t("me.files.size", { n: number(parts.reduce((n, e) => n + e.text.length, 0)) })),
      h("button", { class: "quiet", type: "button", "aria-label": t("web.remove", { name: parts[0].title }), onclick: () => {
        if (!confirm(t("web.removeAsk", { name: parts[0].title }))) return;
        ai.entries = ai.entries.filter((e) => !parts.includes(e));
        ai.feedback = ai.feedback.filter((f) => !parts.some((e) => e.id === f.entry));
        ctx.edit();
        drawList();
      } }, t("remove")))))) : "");
  }

  async function read(e) {
    e.preventDefault();
    if (run) return;
    const url = address(input.value);
    if (!url) { status.textContent = t("web.bad"); status.className = "bad"; input.focus(); return; }
    const pages = Math.max(1, Math.min(MOST_PAGES, Math.round(Number(most.value)) || 50));
    status.className = "dim";
    status.textContent = t("web.asking", { url: short(url) });
    go.disabled = true;
    stop.hidden = false;
    let added = 0;
    let full = false;
    run = helper.follow("crawl", { url, whole, most: pages }, (state, fresh) => {
      if (fresh.length && !full) {
        const r = addPages(ai, fresh);
        added += r.added;
        full = r.full;
        ctx.edit();
        drawList();
      }
      if (state.state === "running") status.textContent = state.current ? t("web.reading", { n: number(state.seen), url: short(state.current) }) : t("web.asking", { url: short(url) });
    });
    ctx.leaving(() => run?.stop());
    const end = await run.done;
    run = null;
    go.disabled = false;
    stop.hidden = true;
    if (!card.isConnected) return;
    const lines = [];
    if (end.offline) lines.push(t("web.offline"));
    else if (end.ok === false) lines.push(t(end.status === 429 ? "web.busy" : end.status === 400 ? "web.bad" : "web.failed"));
    else {
      if (end.state === "stopped") lines.push(t("web.stopped", { added: number(added) }));
      else if (end.state === "failed") lines.push(t("web.failed"));
      else if (!end.count) lines.push(t("web.nothing", { url: short(url) }));
      else lines.push(t("web.done", { n: number(end.seen), added: number(added) }));
      if (end.skipped) lines.push(t("web.skipped", { n: number(end.skipped) }));
      if (full) lines.push(t("web.full"));
    }
    status.className = end.offline || end.ok === false || end.state === "failed" || full ? "bad" : "dim";
    status.textContent = lines.join(" ");
    if (end.state === "done" && end.count) input.value = "";
  }

  card.append(
    h("h2", {}, t("web.title")), h("p", { class: "dim" }, t("web.hint")),
    h("form", { class: "stack", onsubmit: read },
      h("label", { class: "field" }, h("span", {}, t("web.address")), input),
      kinds, mostField,
      h("div", { class: "row" }, go, stop)),
    status, list);
  drawList();
  return card;
}

/**
 * Learning by herself: the switch, what she may look for and where, and the
 * finds waiting for a person's word.
 * @param ctx { ai, t, h, say, number, lang, helper, edit, learnNow, lastRun }
 */
export function learnCards(ctx) {
  const { ai, t, h, number, lang } = ctx;
  if (!ctx.helper) return [];
  const settings = h("section", { class: "card" });
  const finds = h("section", { class: "card" });
  const status = h("p", { class: "dim", role: "status" });
  const day = (at) => new Date(at).toLocaleString(lang === "de" ? "de-DE" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
  const tell = () => {
    const last = ctx.lastRun(ai.id);
    status.className = "dim";
    // The number of finds is only known for a run while this page was open.
    status.textContent = !ai.learn.last ? t("learn.never") : last == null ? t("learn.lastPlain", { date: day(ai.learn.last) }) : t("learn.last", { date: day(ai.learn.last), n: number(last) });
  };

  /** A list of short texts with an input to add more: interests, or sites. */
  function chips(key, items, check, hint, limit, type = "text") {
    const box = h("div", { class: "field" });
    const input = h("input", { type, placeholder: hint, maxLength: key === "sites" ? 2000 : 100, "aria-label": t(`learn.${key}`) });
    const draw = () => box.replaceChildren(h("span", {}, t(`learn.${key}`)),
      h("ul", { class: "chips" }, items().map((x) => h("li", {}, h("span", {}, key === "sites" ? short(x) : x), h("button", { type: "button", "aria-label": t("learn.remove", { name: x }), onclick: () => { ai.learn[key] = items().filter((y) => y !== x); ctx.edit(); draw(); } }, "×")))),
      h("div", { class: "join" }, input, h("button", { class: "second", type: "button", onclick: add }, t("learn.add"))));
    function add() {
      const v = check(input.value);
      if (!v) { if (input.value.trim()) { status.className = "bad"; status.textContent = t("web.bad"); } input.focus(); return; }
      if (items().length >= limit) { status.className = "bad"; status.textContent = t("learn.most", { n: limit }); return; }
      if (!items().some((x) => x.toLowerCase() === v.toLowerCase())) ai.learn[key] = [...items(), v];
      input.value = "";
      ctx.edit();
      draw();
      box.querySelector("input").focus();
    }
    input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); add(); } });
    draw();
    return box;
  }

  const now = h("button", { class: "second", type: "button", onclick: async () => {
    if (!ai.open.length && !ai.learn.interests.length) { status.className = "bad"; status.textContent = t("learn.nothing"); return; }
    now.disabled = true;
    status.className = "dim";
    status.textContent = t("learn.running", { n: 0 });
    const r = await ctx.learnNow(ai, (state) => { if (now.isConnected) status.textContent = t("learn.running", { n: number(state.seen) }); });
    now.disabled = false;
    if (!now.isConnected) return;
    if (r?.offline) { status.className = "bad"; status.textContent = t("web.offline"); return; }
    if (r?.ok === false) { status.className = "bad"; status.textContent = t(r.status === 429 ? "web.busy" : "web.failed"); return; }
    tell();
    drawFinds();
  } }, t("learn.now"));

  function drawSettings() {
    const on = h("input", { type: "checkbox", checked: ai.learn.on, onchange: (e) => { ai.learn.on = e.target.checked; ctx.edit(); drawSettings(); if (ai.learn.on) void ctx.learnNow(ai, () => {}, false).then(() => { if (settings.isConnected) { tell(); drawFinds(); } }); } });
    tell();
    settings.replaceChildren(
      h("h2", {}, t("learn.title")), h("p", { class: "dim" }, t("learn.hint")),
      h("label", { class: "check" }, on, t("learn.on")),
      chips("interests", () => ai.learn.interests, (v) => v.trim().slice(0, 100), t("learn.interestsHint"), LEARN.interests),
      chips("sites", () => ai.learn.sites, address, t("learn.sitesHint"), LEARN.sites, "url"),
      h("div", { class: "row" }, ai.learn.on ? now : null), status);
  }

  function drawFinds() {
    const list = [...ai.found].reverse();
    finds.hidden = !list.length && !ai.learn.on;
    const say = (text) => { status.className = "dim"; status.textContent = text; };
    const take = (ids) => {
      const n = accept(ai, ids);
      if (!n && ai.entries.length >= MOST.entries) { ctx.say(t("me.full", { n: number(MOST.entries) }), "bad"); return; }
      ctx.edit();
      ctx.say(t("learn.found.taken", { n: number(n) }));
      drawFinds();
    };
    const drop = (ids) => { discard(ai, ids); ctx.edit(); say(t("learn.found.dropped")); drawFinds(); };
    finds.replaceChildren(...[
      h("header", {}, h("h2", {}, t("learn.found.title")), list.length ? h("span", { class: "dim" }, number(list.length)) : null),
      h("p", { class: "dim" }, list.length ? t("learn.found.hint") : t("learn.found.empty")),
      list.length > 1 ? h("div", { class: "row" },
        h("button", { class: "second", type: "button", onclick: () => take(list.map((f) => f.id)) }, t("learn.found.takeAll")),
        h("button", { class: "quiet", type: "button", onclick: () => { if (confirm(t("learn.found.dropAllAsk", { n: list.length }))) drop(list.map((f) => f.id)); } }, t("learn.found.dropAll"))) : null,
      h("ul", { class: "stack found" }, list.slice(0, 60).map((f) => h("li", { class: "entry" },
        h("b", {}, f.title),
        h("p", {}, f.text),
        h("p", { class: "dim" }, t("learn.found.for", { q: f.query }), " · ", link(h, f.url, short(f.url))),
        h("div", { class: "row" },
          h("button", { class: "second", type: "button", onclick: () => take([f.id]) }, t("learn.found.take")),
          h("button", { class: "quiet", type: "button", onclick: () => drop([f.id]) }, t("learn.found.drop"))))))].filter(Boolean));
  }

  drawSettings();
  drawFinds();
  return [settings, finds];
}
