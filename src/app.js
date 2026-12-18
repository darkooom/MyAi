import { Net } from "./brain/net.js";
import { due, keep as keepFinds, LEARN, ready } from "./brain/learn.js";
import { LEAST } from "./brain/lesson.js";
import { passages } from "./brain/memory.js";
import { recognise, reply, why } from "./brain/use.js";
import { tidy, write } from "./brain/write.js";
import { firing, wiring } from "./brain/wiring.js";
import { createBeing } from "./being/being.js";
import de from "./lang/de.js";
import en from "./lang/en.js";
import { samples } from "./samples.js";
import { explain } from "./screens/explain.js";
import { aliveMe, progress, teachMe } from "./screens/me.js";
import { learnCards, webCard } from "./screens/web.js";
import { shell } from "./shell.js";
import { createCamera, drawPad, readPhoto, thumb } from "./ui/eyes.js";
import { download, h, pickFile } from "./ui/dom.js";
import { connect, lookUp } from "./ui/helper.js";
import { chord, note, startSound, stopSound, tension } from "./ui/sound.js";
import { all, fromBackup, fromFile, one, remove, save, toBackup, toFile } from "./ui/store.js";

/* global WORKER */
const core = document.currentScript?.textContent ?? document.getElementById("core").textContent;
const $ = (id) => document.getElementById(id);
const app = $("app");
const FORM = { talk: "voice", see: "eye", write: "script", me: "voice" };
/** Only the page the helper serves can talk to it; in the file version this is null. */
const helper = connect();
const RELEASES = "https://github.com/darkooom/MyAi/releases/latest";

/* --------------------------------------------------------------- language */
const remember = (key, value) => { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch { /* private windows */ } return null; };
let lang = remember("myai.lang") ?? (navigator.language?.startsWith("de") ? "de" : "en");
const t = (path, fill = {}) => {
  const found = path.split(".").reduce((o, k) => o?.[k], lang === "de" ? de : en);
  return typeof found === "string" ? found.replace(/\{(\w+)\}/g, (_, k) => fill[k] ?? "") : found;
};
const number = (n) => Math.round(n).toLocaleString(lang === "de" ? "de-DE" : "en-GB");

/* ------------------------------------------------------------------ state */
let being = null;
try { being = createBeing($("stage")); } catch (error) { console.warn("No 3D picture:", error.message); }
document.body.classList.toggle("flat", !being);
let ai = null;
let net = null;
let leave = () => {};
let shelf = [];
let stored = true;

/* -------------------------------------------------- subtitles and the frame */
const line = h("p", { id: "subtitle", role: "status", "aria-live": "polite" });
const page = h("main", { id: "page" });
const top = h("header", { id: "top" });
app.append(h("i", { class: "bar over" }), top, page, line, h("i", { class: "bar under" }));
function say(text, kind = "") {
  if (line.textContent === text) return;
  line.className = kind;
  line.textContent = text;
  line.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
}

let sound = false;
function header() {
  top.replaceChildren(
    h("button", { class: "brand", onclick: home, "aria-label": `MyAi, ${t("home")}` }, "MyAi"),
    h("span", { class: "grow" }),
    h("button", { class: "quiet", "aria-pressed": String(sound), onclick: () => { sound = !sound; if (sound) startSound(); else stopSound(); header(); } }, t(sound ? "soundOff" : "soundOn")),
    h("button", { class: "quiet", lang: lang === "de" ? "en" : "de", onclick: () => { lang = lang === "de" ? "en" : "de"; remember("myai.lang", lang); document.documentElement.lang = lang; header(); again(); } }, t("language")),
  );
}

/** Where the being stands, so that it never hides behind the text. */
const wide = () => innerWidth > 900;
function pose(where) {
  const w = wide();
  const spots = {
    home: w ? { x: 0.42, y: 0.03, scale: 0.74 } : { x: 0, y: 0.5, scale: 0.62 },
    side: w ? { x: -0.385, y: 0.06, scale: 0.72 } : { x: 0, y: 0.66, scale: 0.46 },
    film: w ? { x: 0, y: 0.04, scale: 0.8 } : { x: 0, y: 0.2, scale: 0.86 },
  };
  being?.set(spots[where]);
  document.body.dataset.scene = where;
}
let again = () => {};
let scene = "home";
addEventListener("resize", () => pose(scene));
function show(where, redraw, ...content) {
  leave();
  leave = () => {};
  scene = where;
  again = redraw;
  pose(where);
  names([]);
  page.replaceChildren(...content);
  page.scrollTop = 0;
  scrollTo(0, 0);
}
const title = (text) => { const e = h("h1", { tabindex: "-1" }, text); queueMicrotask(() => e.focus({ preventScroll: true })); return e; };

/** The names that float on the being are the real outputs of the net. */
let tags = [];
function names(list) { tags = list.map((name) => h("span", {}, name)); $("names").replaceChildren(...tags); lit = null; }
let lit = null;
function follow(spots) {
  tags.forEach((tag, i) => {
    const s = spots[i];
    if (!s) return;
    const seen = lit === i ? 1 : Math.max(0, Math.min(1, (s.front + 0.15) * 2.2)) * (lit == null ? 0.85 : 0.2);
    tag.style.opacity = seen.toFixed(2);
    tag.classList.toggle("lit", lit === i);
    tag.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(${s.x > innerWidth - 140 ? "calc(-100% - 12px)" : "12px"}, -50%)`;
  });
}

/* ---------------------------------------------------------------- storage */
let saving;
function keep(now = false) {
  clearTimeout(saving);
  const it = ai;
  const go = () => save(it).then(() => (stored = true), () => { if (stored) say(t("say.noSave")); stored = false; });
  if (now) return go();
  saving = setTimeout(go, 400);
}
const fresh = (kind) => ({
  id: crypto.randomUUID(), kind, name: t(`names.${kind}`), net: null, letters: null, result: null, stale: false,
  ...(kind === "talk" ? { topics: [blankTopic(), blankTopic()] } : kind === "see" ? { drawing: false, things: [blankThing(), blankThing()] }
    : kind === "me" ? { entries: [], feedback: [], open: [], asked: 0, history: [], learn: { on: false, interests: [], sites: [], last: 0 }, found: [] } : { text: "" }),
});
const blankTopic = () => ({ title: "", phrases: [], answer: "" });
const blankThing = () => ({ name: "", pictures: [] });
function open(it) {
  ai = it.kind === "me" ? ready(it) : it;
  net = ai.net ? Net.unpack(ai.net) : null;
  if (net && !ai.stale) alive(); else teach();
}
function changed() { if (ai.net) ai.stale = true; keep(); }
const labels = () => (ai.kind === "talk" ? ai.topics.map(topicName) : ai.kind === "see" ? ai.things.map(thingName) : ai.kind === "me" ? passages(ai).map((p) => p.title || t("me.notes.unnamed")) : (ai.letters ?? []).slice(0, 24).map((c) => (c.trim() ? c : "")));
/** Talk and see answer with one of a few classes, and those classes float on the being. Write and me do not. */
const sorts = (kind) => kind === "talk" || kind === "see";
const topicName = (topic, i) => topic.title.trim() || topic.phrases[0] || t("talk.unnamed", { n: i + 1 });
const thingName = (thing, i) => thing.name.trim() || t("see.unnamed", { n: i + 1 });

/* ------------------------------------------------------------------- home */
async function home() {
  ai = null;
  net = null;
  const moved = Number(remember("myai.moved")) || 0;
  const choice = (kind) => {
    const [name, text] = t(`kinds.${kind}`);
    const look = () => { being?.become(FORM[kind]); being?.set({ chaos: 0.02, heat: 0.75, voice: kind === "talk" ? 0.35 : 0 }); say(t(`say.${kind}`)); note({ talk: 0, see: 2, write: 4, me: 5 }[kind]); };
    return h("button", { class: "choice", onpointerenter: look, onfocus: look, onclick: () => { ai = fresh(kind); teach(); } }, h("b", {}, name), h("span", {}, text));
  };
  const rest = () => { being?.become("dust"); being?.set({ chaos: 0.2, heat: 0.06, voice: 0, show: 0 }); say(t("say.home")); };
  const list = h("div", { class: "choices", onpointerleave: rest }, choice("talk"), choice("see"), choice("write"), choice("me"));
  const mine = h("section", { class: "shelf" });
  show("home", home, h("div", { class: "poster" },
    title(t("tagline")), h("p", { class: "lead" }, t("intro")),
    h("h2", {}, t("ask")), list,
    h("div", { class: "row" },
      h("button", { class: "second", onclick: () => { ai = { ...fresh("write"), ...samples(lang).write }; train(); } }, t("demo")),
      h("button", { class: "second", onclick: () => explain({ t, h, say, being, show, home }) }, t("explain.open")),
      h("button", { class: "quiet", onclick: load }, t("openFile")),
      helper ? h("button", { class: "quiet", onclick: takeBackup }, t("move.take")) : h("button", { class: "quiet", onclick: move }, t("move.button")),
      helper ? h("button", { class: "quiet", onclick: async () => { if (!confirm(t("move.quitAsk"))) return; await helper.post("/api/quit"); say(t("move.quitDone")); } }, t("move.quit")) : null),
    !helper && moved ? h("p", { class: "note" }, t("move.moved", { date: new Date(moved).toLocaleDateString(lang === "de" ? "de-DE" : "en-GB") })) : null,
    mine));
  rest();
  try { shelf = await all(); } catch { shelf = []; }
  if (!mine.isConnected) return;
  // A new home at the helper: the first thing to offer is bringing the AIs along.
  if (!shelf.length && helper) { mine.replaceChildren(h("section", { class: "card" }, h("h2", {}, t("move.take")), h("p", { class: "dim" }, t("move.takeHint")), h("div", { class: "row" }, h("button", { class: "second", onclick: takeBackup }, t("move.take"))))); return; }
  if (!shelf.length) return;
  mine.replaceChildren(h("h2", {}, t("yours")), h("ul", {}, shelf.map((it) => h("li", {},
    h("button", { class: "mine", onclick: () => open(it) }, h("b", {}, it.name), h("span", {}, `${t(`kinds.${it.kind}`)[0]}, ${t(it.net ? "ready" : "untrained")}`)),
    h("button", { class: "quiet", "aria-label": `${t("remove")}: ${it.name}`, onclick: () => { if (confirm(t("removeAsk", { name: it.name }))) void remove(it.id).then(home); } }, t("remove"))))));
}
async function load() {
  const [file] = await pickFile(".json,application/json");
  if (!file) return;
  const content = await file.text();
  // A backup of all AIs opened here by mistake is still welcome.
  if (/"format"\s*:\s*"myai-backup"/.test(content.slice(0, 200))) { await takeBackup(content); return; }
  try { ai = fromFile(content); } catch { say(t("say.badFile"), "bad"); return; }
  await keep(true);
  open(ai);
}

/* ------------------------------------------------------------------ teach */
/** What is still missing, in words. Null means the lesson can begin. */
function missing() {
  if (ai.kind === "write") { const n = tidy(ai.text).length; return n < LEAST.letters ? t("need.letters", { n: number(LEAST.letters - n) }) : null; }
  if (ai.kind === "me") { const n = LEAST.passages - passages(ai).length; return n > 0 ? t(n === 1 ? "need.passages1" : "need.passages", { n }) : null; }
  if (ai.kind === "talk") {
    const used = ai.topics.filter((x) => x.title.trim() || x.phrases.length || x.answer.trim());
    for (const x of used) {
      const name = topicName(x, ai.topics.indexOf(x));
      const n = LEAST.phrases - x.phrases.length;
      if (n > 0) return t(n === 1 ? "need.phrases1" : "need.phrases", { n, name });
      if (!x.answer.trim()) return t("need.answer", { name });
    }
    return used.length < LEAST.topics ? t("need.topics") : null;
  }
  const used = ai.things.filter((x) => x.name.trim() || x.pictures.length);
  for (const x of used) {
    if (!x.name.trim()) return t("need.thingName");
    const n = LEAST.pictures - x.pictures.length;
    if (n > 0) return t(n === 1 ? "need.pictures1" : "need.pictures", { n, name: x.name });
  }
  return used.length < LEAST.things ? t("need.things") : null;
}
const bare = () => (ai.kind === "write" ? !ai.text.trim() : ai.kind === "me" ? !ai.entries.length : ai.kind === "talk" ? !ai.topics.some((x) => x.title || x.phrases.length || x.answer) : !ai.things.some((x) => x.name || x.pictures.length));

function teach() {
  being?.become(FORM[ai.kind]);
  being?.set({ chaos: 0.02, heat: 0.6, voice: ai.kind === "talk" ? 0.2 : 0, show: 0 });
  const go = h("button", { class: "main", onclick: () => { const why = missing(); if (why) { say(why, "bad"); return; } train(); } }, t(ai.net ? "again" : "start"));
  const sample = h("button", { class: "second", onclick: () => { Object.assign(ai, samples(lang)[ai.kind]); changed(); teach(); } }, t("sample"));
  const check = () => { const why = missing(); go.classList.toggle("off", !!why); sample.hidden = !bare(); say(why ?? t("say.enough")); };
  const touch = () => { changed(); check(); };
  const body = h("div", { class: "lesson" });
  show("side", teach, h("div", { class: "panel" },
    h("div", { class: "scroll" },
      title(t(`${ai.kind}.title`)),
      h("label", { class: "field" }, h("span", {}, t("nameLabel")), h("input", { value: ai.name, maxLength: 40, oninput: (e) => { ai.name = e.target.value.trim() || t(`names.${ai.kind}`); changed(); } })),
      sample, body),
    h("footer", {}, go, ai.net ? h("button", { class: "quiet", onclick: () => alive() }, t("toTalk")) : null)));
  const webCards = (redrawPath) => {
    const c = { ai, t, h, say, number, lang, helper, move, leaving, learnNow: learnFor, lastRun: (id) => lastRuns.get(id), edit: () => { touch(); redrawPath(); } };
    return [webCard(c), ...learnCards(c)];
  };
  const teachMine = () => teachMe(body, touch, { ai, t, say, h, number, pickFile, note, changed, train: () => go.click(), alive: () => alive(), helper, webCards });
  ({ talk: teachTalk, see: teachSee, write: teachWrite, me: teachMine })[ai.kind](body, touch);
  check();
}

function teachTalk(body, touch) {
  const card = (topic, i) => {
    const chips = h("ul", { class: "chips" });
    const input = h("input", { placeholder: t("talk.phraseHint"), maxLength: 300, "aria-label": t("talk.phrases"), onkeydown: (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); add(); } }, onblur: () => add(false) });
    const add = (stay = true) => {
      const text = input.value.trim();
      if (!text) return;
      input.value = "";
      // The same question cannot belong to two topics at once.
      for (const other of ai.topics) other.phrases = other.phrases.filter((p) => p.toLowerCase() !== text.toLowerCase());
      topic.phrases.push(text);
      fill();
      touch();
      note(topic.phrases.length % 7);
      if (stay) input.focus();
    };
    const fill = () => chips.replaceChildren(...topic.phrases.map((p) => h("li", {}, h("span", {}, p), h("button", { "aria-label": t("talk.removePhrase", { name: p }), onclick: () => { topic.phrases = topic.phrases.filter((x) => x !== p); fill(); touch(); input.focus(); } }, "×"))));
    fill();
    return h("section", { class: "card" },
      h("div", { class: "head" },
        h("label", { class: "field" }, h("span", {}, t("talk.topic")), h("input", { value: topic.title, placeholder: i === 0 ? t("talk.topicHint") : "", maxLength: 80, oninput: (e) => { topic.title = e.target.value; touch(); } })),
        ai.topics.length > 2 ? h("button", { class: "quiet", "aria-label": t("talk.removeTopic", { name: topicName(topic, i) }), onclick: () => { ai.topics.splice(i, 1); touch(); draw(); } }, t("remove")) : null),
      h("div", { class: "field" }, h("span", {}, t("talk.phrases")), chips, h("div", { class: "join" }, input, h("button", { class: "second", onclick: () => add() }, t("talk.addPhrase")))),
      h("label", { class: "field" }, h("span", {}, t("talk.answer")), h("textarea", { rows: 2, value: topic.answer, placeholder: t("talk.answerHint"), maxLength: 2000, oninput: (e) => { topic.answer = e.target.value; touch(); } })));
  };
  const draw = () => body.replaceChildren(...ai.topics.map(card), h("button", { class: "second wide", onclick: () => { ai.topics.push(blankTopic()); touch(); draw(); body.querySelectorAll(".card").item(ai.topics.length - 1).querySelector("input").focus(); } }, t("talk.addTopic")));
  draw();
}

function teachSee(body, touch) {
  const eyes = h("div", { class: "eyes" });
  const list = h("div");
  let camera = null;
  let pad = null;
  leave = () => camera?.stop();
  const source = () => {
    camera?.stop();
    camera = pad = null;
    if (ai.drawing) { pad = drawPad({ label: t("see.drawHere") }); eyes.replaceChildren(pad.element, h("button", { class: "quiet", onclick: pad.wipe }, t("see.wipe"))); return; }
    const note = h("p", { class: "dim" }, t("see.cameraWhy"));
    const on = h("button", { class: "second", onclick: async () => {
      on.disabled = true;
      try { camera = await createCamera(); if (!eyes.isConnected) { camera.stop(); return; } eyes.replaceChildren(camera.element); draw(); } catch { on.disabled = false; note.textContent = t("see.cameraNo"); }
    } }, t("see.cameraOn"));
    eyes.replaceChildren(h("div", { class: "lens" }, on, note));
  };
  const empty = () => ai.things.every((x) => !x.pictures.length);
  const mode = h("div", { class: "modes" });
  const modes = () => mode.replaceChildren(
    h("div", { class: "segments", role: "group" }, [false, true].map((drawing) => h("button", { "aria-pressed": String(ai.drawing === drawing), disabled: !empty() && ai.drawing !== drawing, onclick: () => { ai.drawing = drawing; source(); modes(); draw(); touch(); } }, t(drawing ? "see.draw" : "see.camera")))),
    empty() ? "" : h("p", { class: "dim" }, t("see.locked")));
  const after = () => { touch(); modes(); };
  const card = (thing, i) => {
    const pics = h("ul", { class: "pictures" });
    const count = h("span", { class: "dim" });
    const fill = () => {
      count.textContent = thing.pictures.length === 1 ? t("see.count1") : t("see.count", { n: thing.pictures.length });
      pics.replaceChildren(...thing.pictures.map((p) => h("li", {}, h("button", { "aria-label": t("see.removePicture"), onclick: () => { thing.pictures = thing.pictures.filter((x) => x !== p); fill(); after(); } }, thumb(p)))));
    };
    fill();
    const act = ai.drawing
      ? h("button", { class: "second", onclick: () => { const p = pad.read(); if (!p) { say(t("see.keepFirst"), "bad"); return; } thing.pictures.push(p); pad.wipe(); fill(); after(); note(thing.pictures.length % 7); } }, t("see.keep"))
      : h("button", { class: "second", disabled: !camera, onclick: async (e) => {
          const button = e.currentTarget;
          list.inert = true;
          for (let n = 1; n <= 20 && button.isConnected; n++) { thing.pictures.push(camera.read()); button.textContent = t("see.shooting", { n }); note(n % 7, { loud: 0.03, long: 0.4 }); await new Promise((r) => setTimeout(r, 150)); }
          list.inert = false;
          if (!button.isConnected) { keep(); return; }
          button.textContent = t("see.shoot");
          fill(); after();
        } }, t("see.shoot"));
    return h("section", { class: "card" },
      h("div", { class: "head" },
        h("label", { class: "field" }, h("span", {}, t("see.thing")), h("input", { value: thing.name, placeholder: i === 0 ? t("see.thingHint") : "", maxLength: 60, oninput: (e) => { thing.name = e.target.value; touch(); } })),
        ai.things.length > 2 ? h("button", { class: "quiet", "aria-label": t("see.removeThing", { name: thingName(thing, i) }), onclick: () => { ai.things.splice(i, 1); after(); draw(); } }, t("remove")) : null),
      h("div", { class: "row" }, act, ai.drawing ? null : h("button", { class: "quiet", onclick: async () => {
        for (const file of await pickFile("image/*", true)) { try { thing.pictures.push(await readPhoto(file)); } catch { say(t("say.badPhoto"), "bad"); } }
        fill(); after();
      } }, t("see.photos")), count),
      pics);
  };
  const draw = () => list.replaceChildren(...ai.things.map(card), h("button", { class: "second wide", onclick: () => { ai.things.push(blankThing()); touch(); draw(); } }, t("see.addThing")));
  source(); modes(); draw();
  body.replaceChildren(mode, eyes, list);
}

function teachWrite(body, touch) {
  const count = h("span", { class: "dim" });
  const tell = () => (count.textContent = t("write.count", { n: number(ai.text.length) }));
  const area = h("textarea", { rows: 13, value: ai.text, placeholder: t("write.hint"), oninput: (e) => { ai.text = e.target.value; tell(); touch(); } });
  tell();
  body.replaceChildren(
    h("label", { class: "field" }, h("span", {}, t("write.label")), area),
    h("div", { class: "row" }, h("button", { class: "second", onclick: async () => { const [file] = await pickFile(".txt,.md,text/plain"); if (!file) return; ai.text = (await file.text()).slice(0, 400_000); area.value = ai.text; tell(); touch(); } }, t("write.open")), count),
    h("p", { class: "dim" }, t("write.more")));
}

/* --------------------------------------------------------------- training */
/** Starts the background worker. `seconds` null means: no film, just learn. */
function school(it, seconds, on) {
  const url = URL.createObjectURL(new Blob([WORKER], { type: "text/javascript" }));
  const worker = new Worker(url);
  const lessonFor = { kind: it.kind, drawing: it.drawing, text: it.text, topics: it.topics, things: it.things, entries: it.entries, feedback: it.feedback };
  const stop = () => { worker.terminate(); URL.revokeObjectURL(url); };
  worker.onmessage = ({ data }) => { if (data.type === "done" || data.type === "failed") stop(); on(data); };
  worker.onerror = (e) => { e.preventDefault(); stop(); on({ type: "failed" }); };
  worker.postMessage({ type: "train", ai: lessonFor, seconds });
  return { stop, hurry: () => worker.postMessage({ type: "hurry" }) };
}
const used = (it) => {
  if (it.kind === "talk") it.topics = it.topics.filter((x) => x.phrases.length);
  if (it.kind === "see") it.things = it.things.filter((x) => x.pictures.length);
  if (it.kind === "me") it.entries = it.entries.filter((x) => x.title.trim() || x.text.trim());
  return it;
};
function graduate(data) {
  Object.assign(ai, { net: data.net, letters: data.letters, result: data.result, stale: false });
  // After every lesson, so she can show how far she has come.
  if (ai.kind === "me" && data.coverage) ai.history = [...ai.history, { ...data.coverage, at: Date.now() }].slice(-200);
  net = Net.unpack(ai.net);
  return keep(true);
}

function train() {
  used(ai);
  const story = t(`train.story.${sorts(ai.kind) ? "sort" : ai.kind}`);
  const big = h("output", { class: "big" }, "0 %");
  const rounds = h("span", { class: "dim" }, t("train.rounds", { n: 0 }));
  const fill = h("i");
  const thought = h("div", { class: "thought" });
  let run = null;
  let score = 0;
  show("film", train,
    h("div", { class: "credits" }, title(t("train.title", { name: ai.name })),
      h("p", { class: "score" }, big, h("span", {}, t(ai.kind === "write" ? "train.letters" : "train.right"))), rounds),
    thought,
    h("div", { class: "reel" }, h("div", { class: "track", "aria-hidden": "true" }, fill),
      h("button", { class: "second", onclick: () => run.hurry() }, t("train.forward")), h("button", { class: "quiet", onclick: () => teach() }, t("train.stop"))));
  const titles = labels();
  const tagged = sorts(ai.kind) ? titles : [];
  being?.results(sorts(ai.kind) ? tagged.length : 24);
  being?.rest();
  being?.become("brain");
  being?.set({ chaos: 1.1, heat: 0.05, voice: 0, show: 0.9 });
  names(tagged);
  say(story[0]);
  run = school(ai, ai.kind === "write" ? 34 : 24, (m) => {
    if (m.type === "step") {
      score = m.score;
      big.textContent = `${Math.round(score * 100)} %`;
      rounds.textContent = t("train.rounds", { n: number(m.steps * (ai.kind === "write" ? 32 : 16)) });
      fill.style.transform = `scaleX(${m.done})`;
      // Order and warmth of the picture follow what it has really learnt.
      being?.set({ chaos: 1.1 * (1 - score) ** 1.2 + 0.04, heat: 0.05 + 0.9 * score });
      being?.wiring(m.wiring);
      tension(score);
      const part = ai.kind === "write" ? [0, 0.004, 0.03, 0.12, 0.35, 0.85] : [0, 0.004, 0.025, 0.12, 0.35, 0.85];
      say(story[part.filter((x) => m.done >= x).length - 1]);
    } else if (m.type === "probe") {
      const guess = titles[m.guess] ?? t("train.other");
      const text = ai.kind === "write" ? m.text.replace(/\s+/g, " ") : m.picture ? t("train.sees", { name: guess }) : t("train.hears", { text: m.item, name: guess });
      thought.replaceChildren(...(m.picture ? [thumb(m.picture)] : []), h("p", { class: m.guess === m.label ? "" : "off" }, text));
      thought.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
      note(Math.round(score * 6));
    } else if (m.type === "done") {
      void graduate(m);
      chord();
      alive(true);
    } else { teach(); say(t("say.failed"), "bad"); }
  });
  leave = () => run.stop();
}

/** A short lesson in between, after someone has corrected the AI. */
function learnMore() {
  say(t("say.learning"));
  being?.set({ chaos: 0.5 });
  const it = ai;
  const before = leave;
  return new Promise((done) => {
    const run = school(it, null, async (m) => {
      if (m.type !== "step") leave = before;
      if (m.type === "step") being?.wiring(m.wiring);
      else if (m.type === "done") { await graduate(m); settle(); say(it.kind === "me" ? grown() : t("try.learnt")); chord(); done(true); } else { say(t("say.failed"), "bad"); settle(); done(false); }
    });
    // Leaving halfway keeps the new example, but the net does not know it yet.
    leave = () => { run.stop(); it.stale = true; void save(it).catch(() => {}); before(); };
  });
}

/* ------------------------------------------------------------------ alive */
function settle() {
  const tagged = sorts(ai.kind) ? labels() : [];
  being?.results(sorts(ai.kind) ? tagged.length : 24);
  being?.wiring(wiring(net, sorts(ai.kind) ? tagged.length : 24));
  being?.become("brain");
  being?.set({ chaos: 0.02, heat: 0.95, voice: 0, show: 0.75 });
  tension(0.3);
  names(tagged);
}
function think(result) { being?.think(firing(net), result); lit = result; }
/** How many questions about you she can answer now, and how many before the last lesson. */
function grown() {
  const p = progress(ai.history);
  if (!p) return t("try.learnt");
  return t(p.key, { now: number(p.now), of: number(p.of), before: p.before == null ? "" : number(p.before) });
}

function alive(justLearnt = false) {
  if (!net) { teach(); return; }
  const body = h("div", { class: "body" });
  const panel = h("div", { class: "panel" },
    h("div", { class: "scroll" }, title(ai.name), ai.stale ? h("p", { class: "note" }, t("try.stale")) : null, body),
    h("footer", {}, h("button", { class: ai.stale ? "main" : "second", onclick: () => teach() }, t("try.teach")), h("button", { class: "second", onclick: share }, t("try.share"))));
  show("side", alive, panel);
  settle();
  const r = ai.result;
  say(justLearnt && ai.kind === "me" ? grown() : justLearnt && r ? t(r.right / r.of < 0.8 ? "done.examLow" : "done.exam", r) : t("say.hello"));
  const aliveMine = () => {
    // A getter: a lesson in between brings a new net, and the chat must ask that one.
    aliveMe(body, panel, { ai, t, say, h, number, note, think, readOut, learnMore, keep, grown, wide, lang, get net() { return net; } });
    leave = () => globalThis.speechSynthesis?.cancel();
  };
  ({ talk: aliveTalk, see: aliveSee, write: aliveWrite, me: aliveMine })[ai.kind](body, panel);
}

function readOut(text) {
  const s = globalThis.speechSynthesis;
  if (!s) return;
  s.cancel();
  // Only voices that live on this device: some browsers send text to a server for the others.
  const voice = s.getVoices().find((v) => v.localService && v.lang.startsWith(lang));
  if (!voice) return;
  const u = Object.assign(new SpeechSynthesisUtterance(text), { voice, lang: voice.lang, rate: 0.98 });
  u.onstart = () => being?.set({ voice: 0.8 });
  u.onend = u.onerror = () => being?.set({ voice: 0 });
  s.speak(u);
}

function aliveTalk(body, panel) {
  const log = h("ol", { class: "chat", "aria-live": "polite" });
  const input = h("input", { placeholder: t("try.ask", { name: ai.name }), "aria-label": t("try.ask", { name: ai.name }), maxLength: 300, autocomplete: "off" });
  let aloud = false;
  let busy = false;
  const down = () => { const s = panel.querySelector(".scroll"); s.scrollTo({ top: s.scrollHeight, behavior: "smooth" }); };
  const fix = (text, at, button) => {
    button.hidden = true;
    const pick = async (topic) => {
      if (busy) return;
      for (const x of ai.topics) x.phrases = x.phrases.filter((p) => p.toLowerCase() !== text.toLowerCase());
      ai.topics[topic].phrases.push(text);
      busy = true;
      choices.replaceChildren(h("p", { class: "dim" }, t("say.learning")));
      const ok = await learnMore();
      busy = false;
      choices.remove();
      if (ok) answer(text);
    };
    const choices = h("div", { class: "fix" }, h("p", {}, t("try.belongs", { text })), h("div", { class: "row" },
      ai.topics.map((x, i) => h("button", { class: "second", onclick: () => pick(i) }, topicName(x, i))),
      h("button", { class: "quiet", onclick: () => { ai.topics.push({ title: "", phrases: [text], answer: "" }); changed(); teach(); page.querySelectorAll(".card").item(ai.topics.length - 1).scrollIntoView(); } }, t("try.newTopic"))));
    at.append(choices);
    down();
  };
  const answer = (text) => {
    hints.remove();
    const { topic, sure } = reply(net, ai, text);
    think(topic);
    note(topic ?? 0);
    const known = topic != null;
    const said = known ? ai.topics[topic].answer : t("try.unknown");
    const reasons = why(net, ai, text).map((w) => w.word);
    const item = h("li", { class: known ? "" : "lost" }, h("p", {}, said));
    const button = h("button", { class: "quiet", onclick: () => fix(text, item, button) }, t(known ? "try.wrong" : "try.teachIt"));
    item.append(h("div", { class: "row" }, known ? h("span", { class: "dim" }, [t("try.sure", { n: Math.round(sure * 100) }), reasons.length ? t("try.why", { words: reasons.join(", ") }) : ""].filter(Boolean).join(". ")) : null, button));
    log.append(item);
    if (aloud) readOut(said);
    being?.set({ voice: 0.35 });
    setTimeout(() => being?.set({ voice: 0 }), 900);
    down();
  };
  const form = h("form", { class: "join ask", onsubmit: (e) => { e.preventDefault(); const text = input.value.trim(); if (!text || busy) return; input.value = ""; log.append(h("li", { class: "you" }, h("p", {}, text))); answer(text); } }, input, h("button", { class: "main" }, t("try.send")));
  const hints = h("div", { class: "row" });
  const first = ai.topics.slice(0, 3).map((x) => x.phrases[0]).filter(Boolean);
  hints.append(...first.map((text) => h("button", { class: "second", onclick: () => { log.append(h("li", { class: "you" }, h("p", {}, text))); answer(text); } }, text)));
  body.append(log, hints);
  const local = globalThis.speechSynthesis ? h("label", { class: "check" }, h("input", { type: "checkbox", onchange: (e) => { aloud = e.target.checked; if (!aloud) speechSynthesis.cancel(); else speechSynthesis.getVoices(); } }), t("try.readOut")) : null;
  panel.querySelector("footer").before(h("div", { class: "dock" }, form, local));
  leave = () => globalThis.speechSynthesis?.cancel();
  if (wide()) input.focus({ preventScroll: true });
}

function aliveSee(body) {
  const eyes = h("div", { class: "eyes" });
  const verdict = h("p", { class: "verdict", role: "status" }, t(ai.drawing ? "try.drawSomething" : "try.looks"));
  const bars = h("ul", { class: "bars" }, ai.things.map((x, i) => h("li", {}, h("span", {}, thingName(x, i)), h("i", {}, h("b")), h("output", {}, "0 %"))));
  let last = null;
  let calm = null;
  let shown;
  const look = (rgb) => {
    last = rgb;
    const list = recognise(net, ai, rgb);
    const p = ai.things.map((_, i) => list.find((x) => x.index === i).sure);
    calm = calm && !ai.drawing ? calm.map((v, i) => v * 0.65 + p[i] * 0.35) : p;
    const best = calm.indexOf(Math.max(...calm));
    const sure = calm[best] > 0.62;
    [...bars.children].forEach((li, i) => { li.querySelector("b").style.transform = `scaleX(${calm[i]})`; li.querySelector("output").textContent = `${Math.round(calm[i] * 100)} %`; li.classList.toggle("best", sure && i === best); });
    const result = sure ? best : null;
    if (result !== shown || ai.drawing) { think(result); if (sure) note(best); verdict.textContent = sure ? t("try.isThis", { name: thingName(ai.things[best], best) }) : t("try.unsure"); shown = result; }
    fix.hidden = !complete;
  };
  // Without the original pictures there is nothing to learn from again.
  const complete = ai.things.every((x) => x.pictures.length >= LEAST.pictures);
  const fix = h("div", { class: "fix", hidden: true }, h("p", {}, t("try.correct")), h("div", { class: "row" }, ai.things.map((x, i) => h("button", { class: "second", onclick: async () => {
    if (!last || fix.inert) return;
    const p = last;
    x.pictures.push(p);
    fix.inert = true;
    await learnMore();
    fix.inert = false;
    if (fix.isConnected && ai.drawing) look(p);
  } }, thingName(x, i)))));
  let camera = null;
  let timer = null;
  leave = () => { clearInterval(timer); camera?.stop(); };
  if (ai.drawing) {
    const pad = drawPad({ label: t("try.drawSomething"), onchange: (p) => p && look(p) });
    eyes.append(pad.element, h("button", { class: "quiet", onclick: () => { pad.wipe(); fix.hidden = true; verdict.textContent = t("try.drawSomething"); being?.rest(); lit = null; } }, t("see.wipe")));
  } else {
    const note = h("p", { class: "dim" }, t("see.cameraWhy"));
    const preview = h("div", { class: "preview" });
    const on = h("button", { class: "main", onclick: async () => {
      on.disabled = true;
      try { camera = await createCamera(); if (!eyes.isConnected) { camera.stop(); return; } eyes.replaceChildren(camera.element); timer = setInterval(() => { if (!fix.inert) look(camera.read()); }, 160); } catch { on.disabled = false; note.textContent = t("see.cameraNo"); }
    } }, t("see.cameraOn"));
    eyes.append(h("div", { class: "lens" }, on, h("button", { class: "second", onclick: async () => { const [file] = await pickFile("image/*"); if (!file) return; try { calm = null; const p = await readPhoto(file); preview.replaceChildren(thumb(p)); look(p); } catch { say(t("say.badPhoto"), "bad"); } } }, t("try.pickPhoto")), preview, note));
  }
  body.append(eyes, verdict, bars, fix);
}

function aliveWrite(body) {
  const starts = tidy(ai.text).split(/(?<=[.!?\n])\s+/).map((s) => s.split(/\s/)[0]).filter((s) => s.length > 2);
  const input = h("input", { value: starts[0] ?? "", placeholder: t("try.beginHint"), maxLength: 120 });
  const fantasy = h("input", { type: "range", min: 0.15, max: 1.25, step: 0.05, value: 0.5 });
  const paper = h("p", { class: "paper", "aria-live": "off" });
  let timer = null;
  leave = () => clearInterval(timer);
  const go = () => {
    clearInterval(timer);
    const start = input.value.trim();
    const text = write(net, ai.letters, start, { length: 240, fantasy: Number(fantasy.value) });
    const letters = [...text];
    paper.textContent = start;
    let i = 0;
    let typed = start;
    const type = () => {
      if (i >= letters.length) { clearInterval(timer); paper.classList.remove("typing"); return; }
      // Run the net again for this letter, so the glow shows the thought behind it.
      if (i % 5 === 0) { write(net, ai.letters, typed, { length: 1, fantasy: 0 }); think(null); note((i / 5) % 7, { loud: 0.02, long: 0.5 }); }
      typed += letters[i++];
      paper.textContent = typed;
    };
    paper.classList.add("typing");
    timer = setInterval(type, matchMedia("(prefers-reduced-motion: reduce)").matches ? 4 : 34);
  };
  body.append(h("form", { onsubmit: (e) => { e.preventDefault(); go(); } },
    h("label", { class: "field" }, h("span", {}, t("try.begin")), h("div", { class: "join" }, input, h("button", { class: "main" }, t("try.go")))),
    h("label", { class: "field" }, h("span", {}, t("try.fantasy")), fantasy, h("div", { class: "ends dim", "aria-hidden": "true" }, h("span", {}, t("try.fantasyLow")), h("span", {}, t("try.fantasyHigh"))))), paper);
  go();
}

/* --------------------------------------------------------- moving, helper */
/** Something to do when the screen is left, besides what is already planned. */
function leaving(stop) { const before = leave; leave = () => { stop(); before(); }; }

/** From the file version to the helper: one backup with every AI, then three steps. */
function move() {
  const date = new Date().toISOString().slice(0, 10);
  const name = `${lang === "de" ? "MyAi-Sicherung" : "MyAi-backup"}-${date}.myai-sicherung.json`;
  const saved = h("p", { class: "dim", role: "status" });
  const steps = t("move.steps");
  const acts = [
    h("button", { class: "second", onclick: async () => {
      let list = [];
      try { list = await all(); } catch { /* nothing stored */ }
      download(name, "application/json", toBackup(list));
      remember("myai.moved", String(Date.now()));
      saved.textContent = t("move.saved", { name });
    } }, t("move.save")),
    h("a", { class: "button second", href: RELEASES, target: "_blank", rel: "noopener noreferrer" }, t("move.download")),
    null,
  ];
  const dialog = h("dialog", { onclose: () => { dialog.remove(); if (scene === "home") void home(); }, onclick: (e) => e.target === dialog && dialog.close() }, h("div", {},
    h("h2", {}, t("move.title")),
    h("p", {}, t("move.text")),
    h("ol", { class: "steps" }, steps.map(([what, why], i) => h("li", {}, h("b", {}, `${i + 1}. ${what}`), h("span", { class: "dim" }, why), acts[i], i === 0 ? saved : null))),
    h("button", { class: "quiet", onclick: () => dialog.close() }, t("move.close"))));
  document.body.append(dialog);
  dialog.showModal();
}

/** At the helper: every AI from the backup comes in; one with the same name may replace its twin. */
async function takeBackup(content = null) {
  if (content === null) {
    const [file] = await pickFile(".json,application/json");
    if (!file) return;
    content = await file.text();
  }
  let got;
  try { got = fromBackup(content); } catch { say(t("move.bad"), "bad"); return; }
  let have = [];
  try { have = await all(); } catch { /* nothing stored */ }
  for (const it of got.ais) {
    const twin = have.find((x) => x.kind === it.kind && x.name === it.name);
    if (twin && confirm(t("move.twin", { name: it.name }))) it.id = twin.id;
    await save(it);
  }
  await home();
  say(got.broken ? t("move.takenBroken", { n: number(got.ais.length), broken: number(got.broken) }) : t("move.taken", { n: number(got.ais.length) }), got.broken ? "bad" : "");
}

/* ---------------------------------------------------- learning by herself */
const lastRuns = new Map(); // id -> finds of her last run, while this page is open
let learning = null;
/**
 * One run for one memory, only while this page is open. `force` is "Learn now";
 * otherwise only when it is due. Several open windows share one run.
 */
async function learnFor(it, on = () => {}, force = true) {
  if (!helper || !it.learn?.on) return null;
  if (!force && !due(it, Date.now(), true)) return null;
  const work = async () => {
    const { pages, result } = await lookUp(helper, it, lang, on);
    if (result.offline || result.ok === false) return result;
    // Her latest self: the one on screen, or the stored one, never an old copy.
    const target = ai?.id === it.id ? ai : (await one(it.id).catch(() => null)) ?? null;
    if (!target) return result;
    ready(target);
    const fresh = keepFinds(target, pages);
    target.learn.last = Date.now();
    lastRuns.set(target.id, fresh.length);
    await save(target).catch(() => {});
    return { ...result, fresh };
  };
  if (globalThis.navigator?.locks) return navigator.locks.request("myai-learn", { ifAvailable: true }, (lock) => (lock ? work() : null));
  if (learning) return null;
  learning = work().finally(() => { learning = null; });
  return learning;
}
async function tick(opening) {
  let list;
  try { list = await all(); } catch { return; }
  for (const it of list) {
    if (it.kind !== "me" || !due(ready(it), Date.now(), opening)) continue;
    await learnFor(ai?.id === it.id ? ai : it, () => {}, true);
  }
}

/* ------------------------------------------------------------------ share */
function share() {
  const file = ai.name.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "MyAi";
  const box = (name, text, act) => h("section", {}, h("h3", {}, name), h("p", { class: "dim" }, text), h("button", { class: "second", onclick: act }, t("share.save")));
  const dialog = h("dialog", { onclose: () => dialog.remove(), onclick: (e) => e.target === dialog && dialog.close() }, h("div", {},
    h("h2", {}, t("share.title", { name: ai.name })),
    box(t("share.page"), t(`share.pageText${{ talk: "Talk", see: "", write: "Write", me: "Me" }[ai.kind]}`), () => (ai.kind !== "me" || confirm(t("share.pageAskMe"))) && download(`${file}.html`, "text/html", shell({ title: ai.name, css: $("look").textContent, js: core, carried: toFile(ai, { memory: ai.kind === "talk" }) }))),
    box(t("share.file"), t(ai.kind === "me" ? "share.fileTextMe" : "share.fileText"), () => download(`${file}.myai.json`, "application/json", toFile(ai))),
    h("button", { class: "quiet", onclick: () => dialog.close() }, t("share.close"))));
  document.body.append(dialog);
  dialog.showModal();
}

/* ------------------------------------------------------------------ start */
document.documentElement.lang = lang;
if (being) being.onFrame(follow);
header();
const carried = $("carried").textContent.trim();
if (carried) {
  try { open(fromFile(carried)); } catch { void home().then(() => say(t("say.badFile"), "bad")); }
} else void home();
// Learning by herself happens only here, at the helper, and only while this page is open.
if (helper) { setTimeout(() => void tick(true), 3000); setInterval(() => void tick(false), LEARN.check); }
