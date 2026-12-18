import assert from "node:assert/strict";
import { test } from "node:test";

import { LEAST, lesson } from "../src/brain/lesson.js";
import { index, passages, search } from "../src/brain/memory.js";
import { Net } from "../src/brain/net.js";
import { ask, coverage, nearest } from "../src/brain/recall.js";
import { samples } from "../src/samples.js";

const entry = (id, title, text, added = 1, type = "note") => ({ id, type, title, text, source: "", added });

test("a passage never gets longer than 600 characters", () => {
  const list = passages({ entries: [entry("a", "Lang", "wort ".repeat(80000))] });
  assert.ok(list.length >= 600 && list.length <= 3000, `${list.length} passages`);
  for (const p of list) assert.ok(p.text.length <= 600);
});

test("search finds the passage with the words, also with a typo", () => {
  const list = passages({
    entries: [
      entry("1", "Kaffee", "Ich trinke meinen Kaffee schwarz.", 1),
      entry("2", "Haustier", "Mein Hund heißt Bello.", 2),
      entry("3", "Arbeit", "Ich arbeite bei Facetronic.", 3),
    ],
  });
  const found = search(index(list), "wie heist mein hund");
  assert.equal(list[found[0].at].entry, "2");
});

test("filler words alone find nothing", () => {
  const ix = index(passages({ entries: [entry("1", "Kaffee", "Ich trinke Kaffee.")] }));
  assert.deepEqual(search(ix, "und das ist es"), []);
  assert.deepEqual(search(ix, ""), []);
});

test("an about entry is one passage with its title in the index", () => {
  const list = passages({ entries: [entry("me", "Über mich", "Ich heiße Darko. Ich wohne in Wien.", 1, "about")] });
  assert.equal(list.length, 1);
  assert.equal(list[0].text, "Ich heiße Darko. Ich wohne in Wien.");
  assert.equal(list[0].index, "Über mich Ich heiße Darko. Ich wohne in Wien.");
});

test("the oldest entries are kept when there are too many passages", () => {
  const entries = [entry("new", "Neu", "Ein neuer Satz.", 9), entry("old", "Alt", "wort ".repeat(500000), 1)];
  const list = passages({ entries });
  assert.equal(list.length, 3000);
  assert.ok(list.every((p) => p.entry === "old"));
});

// Asked in other words than the entries use, so plain word matching is not enough.
const REWORDED = {
  de: [
    ["In welcher Stadt lebst du?", "a2"],
    ["Als was arbeitest du?", "a3"],
    ["Wie heißt deine Katze?", "a5"],
    ["Welches Gericht magst du am meisten?", "a6"],
    ["Welche Musiker hörst du gern?", "a9"],
    ["Wann stehst du morgens auf?", "a12"],
    ["Auf welches Möbelstück bist du stolz?", "a15"],
    ["Wann ist meine nächste Zahnkontrolle?", "n1"],
    ["Welche Nüsse verträgst du nicht?", "n3"],
    ["An welchem Tag wurde Mia geboren?", "n4"],
    ["Wann war unsere Hochzeit?", "n5"],
    ["Wie viel zahle ich für die Werkstatt?", "n8"],
    ["Wohin reisen wir diesen Sommer?", "n9"],
    ["Wer kümmert sich um die Pflanzen, wenn wir weg sind?", "n12"],
    ["Was hast du dir beim Klettern verletzt?", "n25"],
  ],
  en: [
    ["Which city are you living in?", "a2"],
    ["What kind of work do you do?", "a3"],
    ["What is your cat called?", "a5"],
    ["Which dish do you like best?", "a6"],
    ["Which musicians do you enjoy?", "a9"],
    ["When do you wake up in the morning?", "a12"],
    ["Which piece of furniture are you proud of?", "a15"],
    ["When is my next dental appointment?", "n1"],
    ["Which nuts can't you eat?", "n3"],
    ["On which day was Mia born?", "n4"],
    ["When was our wedding?", "n5"],
    ["How much do I pay for the workshop?", "n8"],
    ["Where are we travelling this summer?", "n9"],
    ["Who looks after the plants while we are gone?", "n12"],
    ["What did you hurt while climbing?", "n25"],
  ],
};

// Written after the word groups in lexicon.js were done, to check they were not made for the questions above.
const HELD = {
  de: [
    ["Wie lautet dein Spitzname?", "a1"],
    ["Wo findet man dich am Samstag?", "a13"],
    ["Was trinkst du zum Frühstück?", "a7"],
    ["Welche Sprachen kannst du?", "n17"],
    ["Wovor fürchtest du dich?", "n16"],
    ["Wo hast du deine Ausbildung gemacht?", "n15"],
    ["Welches Auto fahrt ihr?", "n2"],
    ["Was wächst bei dir draußen?", "n23"],
  ],
  en: [
    ["What's your nickname?", "a1"],
    ["Where can I find you on a Saturday?", "a13"],
    ["What do you have for breakfast?", "a7"],
    ["Which languages do you know?", "n17"],
    ["What scares you?", "n16"],
    ["Where did you do your training?", "n15"],
    ["What kind of car do you drive?", "n2"],
    ["What vegetables do you grow?", "n23"],
  ],
};

const trained = new Map();
/** Trains the sample person once per language; the tests share the result. */
function remember(lang) {
  if (!trained.has(lang)) {
    const ai = samples(lang).me;
    const l = lesson(ai);
    for (let i = 0; i < l.steps; i++) l.step(i);
    trained.set(lang, { ai, l, net: Net.unpack(l.net.pack()) });
  }
  return trained.get(lang);
}

test("remembering: answers questions about the sample person with the right source", () => {
  for (const lang of ["de", "en"]) {
    const { ai, net } = remember(lang);
    const hits = (n) => REWORDED[lang].filter(([q, id]) => ask(n, ai, q).best[0]?.entry === id).length;
    const meaning = hits(net);
    const keywords = hits(null);
    assert.ok(meaning >= { de: 10, en: 8 }[lang], `${lang}: ${meaning} of 15`);
    assert.ok(meaning > keywords, `${lang}: net ${meaning}, keywords ${keywords}`);
    const held = HELD[lang].filter(([q, id]) => ask(net, ai, q).best[0]?.entry === id).length;
    assert.ok(held >= 4, `${lang}: ${held} of 8 held-out questions`);
    const answer = ask(net, ai, REWORDED[lang][0][0]);
    assert.ok(answer.known && answer.best.length <= 3 && answer.best[0].sentences.length >= 1);
  }
});

test("remembering: admits what it was never told", () => {
  const odd = {
    de: ["xyzzy", "", "und das?", "wie hoch ist der eiffelturm", "Was ist der Sinn des Lebens?", "Wie wird das Wetter morgen?", "Was kostet ein Flug nach Rom?"],
    en: ["xyzzy", "", "und das?", "how tall is the eiffel tower", "What is the meaning of life?", "What will the weather be like tomorrow?", "How much is a flight to Rome?"],
  };
  for (const lang of ["de", "en"]) {
    const { ai, net } = remember(lang);
    for (const q of odd[lang]) {
      const answer = ask(net, ai, q);
      assert.equal(answer.known, false, `${lang}: ${q} (${answer.sure})`);
      assert.equal(answer.best.length, 0);
    }
  }
});

test("remembering: a German child is not an English filler word", () => {
  const { ai, net } = remember("de");
  // Filler alone asks nothing and scores 0; "Kind" has to count as something asked.
  assert.equal(ask(net, ai, "Hast du ein?").sure, 0);
  assert.ok(ask(net, ai, "Hast du ein Kind?").sure > 0);
});

test("remembering: a correction to a deleted entry opens nothing", () => {
  const { ai, net } = remember("de");
  const odd = ["Wie wird das Wetter morgen?", "Was ist der Sinn des Lebens?"];
  const rest = { ...ai, entries: ai.entries.filter((e) => e.id !== "n4"), feedback: odd.map((q) => ({ q, entry: "n4" })) };
  for (const q of odd) assert.equal(ask(net, rest, q).known, false, q);
});

test("remembering: a correction only helps questions like it", () => {
  const { ai, net } = remember("de");
  const cases = [
    ["Wie wird das Wetter morgen?", "Wie wird das Wetter am Wochenende?"],
    ["Was machst du gern am Wochenende mit Freunden im Sommer?", "Hast du Freunde?"],
  ];
  for (const [q, other] of cases) {
    const taught = { ...ai, feedback: [{ q, entry: "a3" }] };
    assert.equal(ask(net, taught, q).best[0]?.entry, "a3", q);
    assert.equal(ask(net, taught, other).known, false, other);
  }
});

test("remembering: learns from corrections", () => {
  for (const lang of ["de", "en"]) {
    const { ai, net } = remember(lang);
    const right = (n, it, set) => set.filter(([q, id]) => ask(n, it, q).best[0]?.entry === id);
    const before = right(net, ai, HELD[lang]).length;
    const wrong = REWORDED[lang].filter(([q, id]) => ask(net, ai, q).best[0]?.entry !== id);
    const taught = { ...ai, feedback: wrong.map(([q, entry]) => ({ q, entry })) };
    const l = lesson(taught);
    for (let i = 0; i < l.steps; i++) l.step(i);
    const again = Net.unpack(l.net.pack());
    const now = right(again, taught, REWORDED[lang]).length;
    const held = right(again, taught, HELD[lang]).length;
    assert.ok(now >= 14, `${lang}: ${now} of 15 after correcting ${wrong.length}`);
    assert.ok(held >= before, `${lang}: held-out ${held}, before ${before}`);
  }
});

test("remembering: never cites a deleted entry", () => {
  const { ai, net } = remember("de");
  const gone = ai.entries.find((e) => e.id === "n4");
  const rest = { ...ai, entries: ai.entries.filter((e) => e !== gone) };
  for (const q of ["Wann hat Mia Geburtstag?", gone.title, "14. Mai Fahrrad mit Klingel"])
    assert.ok(ask(net, rest, q).best.every((b) => b.entry !== "n4"), q);
});

test("remembering: needs three passages", () => {
  assert.equal(LEAST.passages, 3);
  const ai = { ...samples("de").me, entries: samples("de").me.entries.slice(0, 2) };
  const l = lesson(ai);
  for (let i = 0; i < 5; i++) assert.ok(Number.isFinite(l.step(i)));
});

test("remembering: a huge file still trains in the same number of steps", () => {
  const text = Array.from({ length: 8000 }, (_, i) => `Satz ${i} über Holz und Wasser.`).join(" ").slice(0, 400000);
  const ai = { ...samples("de").me, entries: [entry("f", "Riesig", text.padEnd(400000, " wort"), 1, "file")] };
  const l = lesson(ai);
  assert.equal(l.steps, 1500);
  for (let i = 0; i < 50; i++) assert.ok(Number.isFinite(l.step(i)));
});

test("coverage grows when you teach more", () => {
  const { ai, net } = remember("de");
  const before = coverage(net, ai);
  assert.equal(before.of, ai.entries.length);
  const more = [
    ["Segeln", "Jeden August segle ich mit meinem Bruder auf dem Bodensee."],
    ["Lieblingsbuch", "Mein liebstes Buch ist Momo von Michael Ende, ich lese es jedes Jahr."],
    ["Fahrrad", "Mein rotes Rennrad heißt Blitz und steht im Keller neben der Werkbank."],
    ["Nachbarin", "Unsere Nachbarin Frau Huber gießt die Tomaten, wenn wir verreist sind."],
    ["Schach", "Donnerstags spiele ich Schach im Café am Marktplatz gegen meinen alten Lehrer."],
  ].map(([title, text], i) => entry(`m${i}`, title, text, 2));
  const grown = { ...ai, entries: [...ai.entries, ...more] };
  const l = lesson(grown);
  for (let i = 0; i < l.steps; i++) l.step(i);
  const after = coverage(Net.unpack(l.net.pack()), grown);
  assert.ok(after.of > before.of, `${after.of} of, before ${before.of}`);
  assert.ok(after.right >= before.right, `${after.right} right, before ${before.right}`);
});

test("remembering: offers the nearest entries to pick the right one from", () => {
  const { ai, net } = remember("de");
  const q = REWORDED.de[0][0];
  const list = nearest(net, ai, q);
  assert.equal(list.length, 5);
  assert.equal(new Set(list.map((n) => n.entry)).size, 5, "one find per entry");
  assert.equal(list[0].entry, ask(net, ai, q).best[0].entry, "the answer comes first");
  for (const n of list) assert.ok(n.title !== undefined && n.sentences.length >= 1);
  // Also for a question she cannot answer: then she has to be shown where it is.
  assert.equal(nearest(net, ai, "Wie wird das Wetter morgen?").length, 5);
  assert.equal(nearest(net, ai, "Wie wird das Wetter morgen?", 2).length, 2);
});

test("remembering: the film shows the practice question as written, cut short", () => {
  const long = "Ich baue Möbel aus altem Holz und bringe jedem Stuhl bei, wie er gerade stehen soll. ".repeat(4);
  const ai = { ...samples("de").me, entries: [...samples("de").me.entries, entry("long", "Werkstatt", long, 9)] };
  const l = lesson(ai);
  const words = new Set(ai.entries.flatMap((e) => `${e.title} ${e.text}`.split(/\s+/)));
  for (let i = 0; i < 40; i++) {
    const { item } = l.probe();
    assert.ok(item.length <= 81, item);
    // Not the folded form: every word is one the person wrote (typos would break this).
    for (const w of item.replace(/…$/, "").split(/\s+/).filter(Boolean)) assert.ok(words.has(w), w);
  }
});
