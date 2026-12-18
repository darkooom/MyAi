/** "Meine KI": where she gets to know you, with a path that always shows the next step. */

const MOST = { entries: 2000, text: 20_000, file: 400_000 };

/** Same text, calmer spaces: no runs of blanks, at most one empty line in a row. */
const tidy = (text) => text.replace(/\r\n?/g, "\n").replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

/**
 * Cuts a long text into pieces that each fit one entry: at a paragraph if one
 * is near, else after a sentence, else between words. No text is lost.
 */
export function pieces(text, most = MOST.text) {
  const out = [];
  let rest = tidy(text);
  while (rest.length > most) {
    const room = rest.slice(0, most);
    let cut = room.lastIndexOf("\n\n");
    if (cut < most / 2) { const end = [...room.matchAll(/[.!?…]["'”’)\]]*\s/g)].pop(); cut = end ? end.index + end[0].length : -1; }
    if (cut < most / 2) cut = Math.max(room.lastIndexOf(" "), room.lastIndexOf("\n"));
    if (cut < most / 2) cut = most;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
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

/** @param ctx { ai, t, say, h, number, pickFile, note, changed, train, alive } */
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
  const fresh = () => { let id; do id = crypto.randomUUID().slice(0, 8); while (ai.entries.some((e) => e.id === id)); return id; };
  const full = () => ai.entries.length >= MOST.entries;
  const tellFull = () => say(t("me.full", { n: number(MOST.entries) }), "bad");
  // A correction that points at a deleted entry would only teach her a dead end.
  const drop = (gone) => { ai.entries = ai.entries.filter((e) => !gone.includes(e)); ai.feedback = ai.feedback.filter((f) => !gone.some((e) => e.id === f.entry)); };

  function drawPath() {
    const done = [!!ai.name, answered() >= 5, written() >= 1, !!ai.net && !ai.stale, ai.asked >= 3 && ai.feedback.length >= 1];
    const next = done.indexOf(false);
    path.replaceChildren(
      h("header", {}, h("h2", {}, t("me.path.title")), h("span", { class: "dim" }, t("me.path.progress", { n: done.filter(Boolean).length, of: done.length }))),
      h("ol", {}, t("me.path.steps").map(([what, why], i) => {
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
  async function addFiles() {
    for (const file of await pickFile(".txt,.md,.markdown,.html,.htm,text/plain,text/markdown,text/html", true)) {
      let text;
      try { text = tidy(await read(file)); } catch { say(t("me.files.bad"), "bad"); continue; }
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
      h("h2", {}, t("me.files.title")), h("p", { class: "dim" }, t("me.files.hint")),
      by.size ? h("ul", { class: "files" }, [...by].map(([name, parts]) => h("li", {},
        h("span", {}, name),
        h("span", { class: "dim" }, t("me.files.size", { n: number(parts.reduce((n, e) => n + e.text.length, 0)) })),
        h("button", { class: "quiet", "aria-label": t("me.files.remove", { name }), onclick: () => {
          if (!confirm(t("me.files.removeAsk", { name }))) return;
          drop(parts); edit(); drawFiles();
        } }, t("remove"))))) : null,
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
  body.replaceChildren(path, asks, about, notes, files);
}
