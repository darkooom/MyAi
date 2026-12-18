/** "Meine KI": where she gets to know you, with a path that always shows the next step, and where you ask her. */
import { freshId, MOST, pieces, tidy } from "../brain/memory.js";
import { ask, nearest } from "../brain/recall.js";
import { link } from "./web.js";

export { pieces };

/**
 * The text key and blanks for how far she has come: "before" only when the
 * last lesson changed something, so she never boasts "41 now, 41 before".
 */
export function progress(history) {
  const now = history.at(-1);
  const before = history.at(-2);
  if (!now) return null;
  const moved = before && (before.right !== now.right || before.of !== now.of);
  return { key: moved ? "me.chat.grew" : "me.chat.can", now: now.right, of: now.of, before: moved ? before.right : null };
}

/** A web page only gives its words: parsed apart from this page, so nothing in it runs or loads. */
async function read(file) {
  const raw = await file.text();
  if (!/\.html?$/i.test(file.name) && file.type !== "text/html") return raw;
  const doc = new DOMParser().parseFromString(raw, "text/html");
  for (const e of doc.querySelectorAll("script, style, noscript, template")) e.remove();
  // Blocks end a line, so sentences of two paragraphs do not run together.
  for (const e of doc.body.querySelectorAll("br, p, div, li, tr, h1, h2, h3, h4, h5, h6, section, article, blockquote, pre")) e.after("\n");
  return doc.body.textContent ?? "";
}

/** @param ctx { ai, t, say, h, number, pickFile, note, changed, train, alive, helper, webCards } */
export function teachMe(body, touch, ctx) {
  const { ai, t, say, h, number, pickFile, note } = ctx;
  const path = h("section", { class: "path" });
  const asks = h("section", { class: "card" });
  const about = h("section", { class: "card" });
  const notes = h("section", { class: "card" });
  const files = h("section", { class: "card" });

  const answered = () => ai.entries.filter((e) => e.type === "about" && e.text.trim()).length;
  const written = () => ai.entries.filter((e) => e.type !== "about" && e.text.trim()).length;
  const edit = () => { touch(); drawPath(); };
  const fresh = () => freshId(ai);
  const full = () => ai.entries.length >= MOST.entries;
  const tellFull = () => say(t("me.full", { n: number(MOST.entries) }), "bad");
  // A correction that points at a deleted entry would only teach her a dead end.
  const drop = (gone) => { ai.entries = ai.entries.filter((e) => !gone.includes(e)); ai.feedback = ai.feedback.filter((f) => !gone.some((e) => e.id === f.entry)); };

  function drawPath() {
    // The default name is no step done; a changed name or an earlier lesson is.
    const done = [ai.name !== t("names.me") || !!ai.net || ai.history.length > 0, answered() >= 5, written() >= 1, !!ai.net && !ai.stale, ai.asked >= 3 && ai.feedback.length >= 1];
    // With the helper, the sixth step is there to take: reading the web, or learning by herself.
    if (ctx.helper) done.push(ai.entries.some((e) => e.type === "web") || !!ai.learn?.on);
    const steps = t("me.path.steps").map((step, i) => (i === 5 && ctx.helper ? t("me.path.helper") : step));
    const next = done.indexOf(false);
    path.replaceChildren(
      h("header", {}, h("h2", {}, t("me.path.title")), h("span", { class: "dim" }, t("me.path.progress", { n: done.filter(Boolean).length, of: done.length }))),
      h("ol", {}, steps.map(([what, why], i) => {
        const soon = i >= done.length;
        const ok = !soon && done[i];
        return h("li", { class: ok ? "done" : soon ? "soon" : i === next ? "next" : "", "aria-current": i === next ? "step" : null },
          h("span", { class: "mark", role: "img", "aria-label": t(ok ? "me.path.done" : "me.path.open") }, ok ? "✓" : String(i + 1)),
          h("div", {}, h("b", {}, what), h("span", {}, why), soon ? h("em", {}, t("me.path.soon")) : null));
      })));
  }

  /* About me: one entry per answered question; an empty answer is no entry. */
  function drawAbout() {
    const questions = t("me.about.questions");
    // Answers to questions in the other language, or from a file, stay visible.
    const asked = [...questions, ...ai.entries.filter((e) => e.type === "about" && !questions.includes(e.title)).map((e) => e.title)];
    const count = h("span", { class: "dim" });
    const tell = () => (count.textContent = t("me.about.count", { n: answered(), of: asked.length }));
    const answer = (q) => ai.entries.find((e) => e.type === "about" && e.title === q);
    const set = (q, text) => {
      const e = answer(q);
      let refused = false;
      if (!text.trim()) { if (e) drop([e]); }
      else if (e) e.text = text;
      else if (full()) refused = true;
      else ai.entries.push({ id: fresh(), type: "about", title: q.slice(0, 200), text, source: "", added: Date.now() });
      edit();
      tell();
      if (refused) tellFull();
    };
    tell();
    about.replaceChildren(
      h("header", {}, h("h2", {}, t("me.about.title")), count),
      h("p", { class: "dim" }, t("me.about.hint")),
      ...asked.map((q) => h("label", { class: "field" }, h("span", {}, q), h("textarea", { rows: 2, maxLength: 2000, value: answer(q)?.text ?? "", oninput: (e) => set(q, e.target.value) }))));
  }

  /* Notes: as many as she likes, newest first. */
  const list = h("div", { class: "stack" });
  function addNote(title = "") {
    if (full()) { tellFull(); return null; }
    const e = { id: fresh(), type: "note", title, text: "", source: "", added: Date.now() };
    ai.entries.push(e);
    edit();
    drawNotes();
    note(written() % 7);
    return e;
  }
  function drawNotes() {
    const card = (e) => h("div", { class: "entry", "data-id": e.id },
      h("div", { class: "head" },
        h("label", { class: "field" }, h("span", {}, t("me.notes.titleLabel")), h("input", { value: e.title, maxLength: 200, placeholder: t("me.notes.titleHint"), oninput: (ev) => { e.title = ev.target.value; edit(); } })),
        h("button", { class: "quiet", "aria-label": t("me.notes.remove", { name: e.title || t("me.notes.unnamed") }), onclick: () => {
          if (e.text.trim() && !confirm(t("me.notes.removeAsk", { name: e.title || t("me.notes.unnamed") }))) return;
          drop([e]); edit(); drawNotes();
        } }, t("remove"))),
      h("label", { class: "field" }, h("span", {}, t("me.notes.textLabel")), h("textarea", { rows: 3, maxLength: MOST.text, value: e.text, placeholder: t("me.notes.textHint"), oninput: (ev) => { e.text = ev.target.value; edit(); } })));
    list.replaceChildren(...ai.entries.filter((e) => e.type === "note").reverse().map(card));
  }
  notes.append(
    h("h2", {}, t("me.notes.title")), h("p", { class: "dim" }, t("me.notes.hint")),
    h("div", { class: "row" }, h("button", { class: "second", onclick: () => { const e = addNote(); if (e) list.querySelector(`[data-id="${e.id}"] input`).focus(); } }, t("me.notes.add"))),
    list);

  /* Files: read here, split into entries of at most 20,000 characters, never sent anywhere. */
  /** A PDF goes to the helper and comes back as text; the file itself stays here. */
  async function readPdf(file) {
    const name = file.name.slice(0, 190);
    if (!ctx.helper) { say(t("me.files.pdfNeeds", { name }), "bad"); return null; }
    if (file.size > 50_000_000) { say(t("me.files.pdfBig", { name }), "bad"); return null; }
    say(t("me.files.reading", { name }));
    const r = await ctx.helper.post("/api/pdf", file, "application/pdf");
    if (r.offline) { say(t("web.offline"), "bad"); return null; }
    if (!r.ok) { say(t(r.status === 413 ? "me.files.pdfBig" : r.status === 429 ? "web.busy" : "me.files.pdfBad", { name }), "bad"); return null; }
    return r.data.text;
  }
  async function addFiles() {
    const pdfs = ctx.helper ? ",.pdf,application/pdf" : "";
    for (const file of await pickFile(`.txt,.md,.markdown,.html,.htm,text/plain,text/markdown,text/html${pdfs}`, true)) {
      let text;
      const pdf = /\.pdf$/i.test(file.name) || file.type === "application/pdf";
      try { text = pdf ? await readPdf(file) : await read(file); } catch { say(t("me.files.bad"), "bad"); continue; }
      if (text === null) continue;
      text = tidy(text);
      const name = file.name.slice(0, 190); // room for " (20)" within 200
      if (!text) { say(t("me.files.empty", { name }), "bad"); continue; }
      if (full()) { tellFull(); return; }
      const parts = pieces(text.slice(0, MOST.file));
      const room = MOST.entries - ai.entries.length;
      const now = Date.now();
      parts.slice(0, room).forEach((part, i) => ai.entries.push({ id: fresh(), type: "file", title: i ? `${name} (${i + 1})` : name, text: part, source: file.name.slice(0, 300), added: now + i }));
      edit();
      drawFiles();
      note(written() % 7);
      if (parts.length > room) say(t("me.files.full", { name }), "bad");
      else if (text.length > MOST.file) say(t("me.files.cut", { name, n: number(MOST.file) }));
    }
  }
  function drawFiles() {
    const by = new Map();
    for (const e of ai.entries) if (e.type === "file") by.set(e.source, [...(by.get(e.source) ?? []), e]);
    files.replaceChildren(
      h("h2", {}, t("me.files.title")), h("p", { class: "dim" }, t(ctx.helper ? "me.files.hintHelper" : "me.files.hint")),
      by.size ? h("ul", { class: "files" }, [...by].map(([name, parts]) => h("li", {},
        h("span", {}, name),
        h("span", { class: "dim" }, t("me.files.size", { n: number(parts.reduce((n, e) => n + e.text.length, 0)) })),
        h("button", { class: "quiet", "aria-label": t("me.files.remove", { name }), onclick: () => {
          if (!confirm(t("me.files.removeAsk", { name }))) return;
          drop(parts); edit(); drawFiles();
        } }, t("remove"))))) : "",
      h("div", { class: "row" }, h("button", { class: "second", onclick: addFiles }, t("me.files.add"))));
  }

  /* Open questions: what she could not answer yet. */
  function drawOpen() {
    asks.hidden = !ai.open.length;
    asks.replaceChildren(
      h("h2", {}, t("me.open.title")), h("p", { class: "dim" }, t("me.open.hint")),
      h("ul", { class: "files" }, ai.open.map((q) => h("li", {}, h("span", {}, q), h("button", { class: "second", onclick: () => {
        const e = addNote(q.slice(0, 200));
        if (!e) return;
        ai.open = ai.open.filter((x) => x !== q);
        edit();
        drawOpen();
        list.querySelector(`[data-id="${e.id}"] textarea`).focus();
      } }, t("me.open.answer"))))));
  }

  drawPath(); drawOpen(); drawAbout(); drawNotes(); drawFiles();
  body.replaceChildren(path, asks, about, notes, files, ...(ctx.webCards?.(() => { drawPath(); }) ?? []));
}

/**
 * Asking her: every answer names where it comes from, "I don't know" puts the
 * question on her list of open questions, and a correction teaches her at once.
 * @param ctx { ai, net (current, read on every question), t, say, h, number, note, think, readOut, learnMore, keep, grown, wide, lang }
 */
export function aliveMe(body, panel, ctx) {
  const { ai, t, say, h, number, note, think, readOut, learnMore, keep, grown, wide, lang } = ctx;
  const log = h("ol", { class: "chat", "aria-live": "polite" });
  const input = h("input", { placeholder: t("try.ask", { name: ai.name }), "aria-label": t("try.ask", { name: ai.name }), maxLength: 300, autocomplete: "off" });
  let aloud = false;
  let busy = false;
  const down = () => { const s = panel.querySelector(".scroll"); s.scrollTo({ top: s.scrollHeight, behavior: "smooth" }); };
  const day = (id) => { const e = ai.entries.find((x) => x.id === id); return e ? new Date(e.added).toLocaleDateString(lang === "de" ? "de-DE" : "en-GB") : ""; };
  // Read on the web: the source names the page and lets you open it.
  const source = (b) => {
    const e = ai.entries.find((x) => x.id === b.entry);
    const said = t("me.chat.source", { title: b.title || t("me.notes.unnamed"), date: day(b.entry) });
    return e?.type === "web" ? [said, " · ", link(h, e.source, t("me.chat.web"))] : said;
  };
  const find = (b, cls = "") => h("div", { class: `find ${cls}`.trim() }, h("p", {}, b.sentences.join(" ")), h("p", { class: "dim" }, source(b)));

  // One answer per question: a new word about it replaces the old one.
  const told = (q, entry) => {
    if (ai.feedback.some((f) => f.q === q && f.entry === entry)) return;
    ai.feedback = [...ai.feedback.filter((f) => f.q !== q), { q, entry }].slice(-MOST.feedback);
  };
  const park = (q) => {
    const same = (x) => x.toLowerCase() === q.toLowerCase();
    if (!ai.open.some(same)) ai.open = [...ai.open, q].slice(-MOST.open);
  };

  /** A short lesson, then the same question again, so she shows what she learnt. */
  async function relearn(q, at) {
    busy = true;
    at.replaceChildren(h("p", { class: "dim" }, t("say.learning")));
    const ok = await learnMore();
    busy = false;
    at.remove();
    if (ok && log.isConnected) { say(grown()); answer(q, true); }
  }

  /** She writes the answer down as a note with the question as its title. */
  function typeIt(q, at) {
    const text = h("textarea", { rows: 3, maxLength: MOST.text, "aria-label": t("me.chat.typeLabel") });
    at.replaceChildren(
      h("label", { class: "field" }, h("span", {}, t("me.chat.typeLabel")), text),
      h("div", { class: "row" }, h("button", { class: "main", onclick: () => {
        const said = text.value.trim();
        if (busy) return;
        if (!said) { text.focus(); return; }
        if (ai.entries.length >= MOST.entries) { say(t("me.full", { n: number(MOST.entries) }), "bad"); return; }
        const id = freshId(ai);
        ai.entries.push({ id, type: "note", title: q.slice(0, 200), text: said.slice(0, MOST.text), source: "", added: Date.now() });
        told(q, id);
        ai.open = ai.open.filter((x) => x.toLowerCase() !== q.toLowerCase());
        // Until the lesson is over, the net does not know the new note.
        ai.stale = true;
        keep();
        void relearn(q, at);
      } }, t("me.chat.teach"))));
    text.focus();
    down();
  }

  /** "Stimmt nicht": where the right answer is, among the nearest entries, or typed in. */
  function wrong(q, item, wrongEntry) {
    const at = h("div", { class: "fix" });
    const near = nearest(ctx.net, ai, q, 6).filter((b) => b.entry !== wrongEntry).slice(0, 5);
    at.append(
      h("p", {}, t(near.length ? "me.chat.where" : "me.chat.whereNone")),
      h("div", { class: "stack" }, near.map((b) => h("button", { class: "second pick", onclick: () => {
        if (busy) return;
        told(q, b.entry);
        keep();
        void relearn(q, at);
      } }, h("b", {}, b.title || t("me.notes.unnamed")), h("span", {}, b.sentences.join(" "))))),
      h("div", { class: "row" }, h("button", { class: "quiet", onclick: () => typeIt(q, at) }, t("me.chat.type"))));
    item.append(at);
    down();
  }

  /** `again`: asked once more by her after a lesson, which is no new question of yours. */
  function answer(q, again = false) {
    hints.remove();
    if (!again) ai.asked += 1;
    const { known, best } = ask(ctx.net, ai, q);
    think(null);
    note(known ? 4 : 0);
    const item = h("li", { class: known ? "" : "lost" });
    if (known) {
      const said = best[0].sentences.join(" ");
      const more = best.slice(1);
      const extra = h("div", { class: "stack", hidden: true }, more.map((b) => find(b, "more")));
      const open = more.length ? h("button", { class: "quiet", "aria-expanded": "false", onclick: () => {
        extra.hidden = !extra.hidden;
        open.setAttribute("aria-expanded", String(!extra.hidden));
        open.textContent = t(extra.hidden ? "me.chat.more" : "me.chat.less");
      } }, t("me.chat.more")) : null;
      const right = h("button", { class: "second", onclick: () => {
        told(q, best[0].entry);
        keep();
        verdict.replaceChildren(h("span", { class: "dim" }, t("me.chat.noted")));
      } }, t("me.chat.right"));
      const no = h("button", { class: "quiet", onclick: () => { if (busy) return; verdict.remove(); wrong(q, item, best[0].entry); } }, t("try.wrong"));
      const verdict = h("div", { class: "row" }, right, no);
      item.append(h("p", {}, said), h("p", { class: "dim" }, source(best[0])), open ? h("div", { class: "row" }, open) : null, extra, verdict);
      if (aloud) readOut(said);
    } else {
      park(q);
      const at = h("div", { class: "fix" });
      const teachIt = h("button", { class: "second", onclick: () => { if (!busy) typeIt(q, at); } }, t("try.teachIt"));
      at.append(h("div", { class: "row" }, teachIt));
      item.append(h("p", {}, t("me.chat.unknown")), h("p", { class: "dim" }, t("me.chat.parked")), at);
      if (aloud) readOut(t("me.chat.unknown"));
    }
    keep();
    log.append(item);
    down();
  }

  const asking = (q) => { if (busy) return; log.append(h("li", { class: "you" }, h("p", {}, q))); answer(q); };
  const form = h("form", { class: "join ask", onsubmit: (e) => { e.preventDefault(); const q = input.value.trim(); if (!q || busy) return; input.value = ""; asking(q); } }, input, h("button", { class: "main" }, t("try.send")));
  // Her own questions about you make the first ones easy to try.
  const hints = h("div", { class: "row" }, ai.entries.filter((e) => e.type === "about" && e.text.trim()).slice(0, 3).map((e) => h("button", { class: "second", onclick: () => asking(e.title) }, e.title)));
  body.append(log, hints);
  const local = globalThis.speechSynthesis ? h("label", { class: "check" }, h("input", { type: "checkbox", onchange: (e) => { aloud = e.target.checked; if (!aloud) speechSynthesis.cancel(); else speechSynthesis.getVoices(); } }), t("try.readOut")) : null;
  panel.querySelector("footer").before(h("div", { class: "dock" }, form, local));
  if (wide()) input.focus({ preventScroll: true });
}
