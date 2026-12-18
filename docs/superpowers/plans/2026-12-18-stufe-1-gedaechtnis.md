# Stufe 1 „Meine KI“ – Gedächtnis: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eine vierte Fähigkeit „Meine KI“ (`kind: "me"`), die man mit Fakten über sich, Notizen und Textdateien füttert, die ein eigenes Bedeutungs-Netz trainiert und Fragen mit Fundstelle beantwortet – mit geführter Anleitung und dem Kapitel „Wie funktioniert eine KI?“.

**Architecture:** Reine Logik in `src/brain/` (Abschnitte + Stichwortsuche, kontrastiv trainierter Encoder auf dem vorhandenen `Net`, Antwortsuche), in Node getestet wie bisher. Bildschirme für „me“ und das Erklär-Kapitel in eigenen Dateien unter `src/screens/`, die von `app.js` einen Kontext bekommen. Training läuft im bestehenden Worker mit dem bestehenden Film.

**Tech Stack:** Plain JavaScript (ES2022), WebGL-Figur wie gehabt, `node:test`, esbuild-Build in eine HTML-Datei.

**Spec:** `docs/superpowers/specs/2026-12-18-eigene-ki-design.md` (Abschnitt „Stufe 1“). Stufe 2 und 3 bekommen eigene Pläne.

**Abweichung vom Entwurf (zur Freigabe):** PDF-Import wandert nach Stufe 2. pdf.js würde die Ein-Datei von ~160 KB auf weit über 1 MB treiben; der Helfer kann PDFs in Node lesen. Stufe 1 nimmt `.txt`, `.md`, `.html`.

## Global Constraints

- Keine Laufzeit-Abhängigkeiten; alles landet in `MyAi.html` (`npm run build`), `npm run check` muss grün sein.
- CSP bleibt `connect-src 'none'` – in Stufe 1 keinerlei Netzverbindung.
- Jeder sichtbare Text steht in `src/lang/de.js` **und** `src/lang/en.js` mit denselben Schlüsseln und Platzhaltern (`test/lang.test.js`).
- Gespeicherter oder importierter Text wird nur über `h()` als Text gezeigt, nie als Markup.
- Node ≥ 22, Tests mit `npm test`. Stil der App: kurze, ruhige Sätze, Du-Form, keine Fachwörter ohne Erklärung.
- Jede Antwort zeigt ihre Quelle (Titel des Eintrags, Datum). Unter der Schwelle: „Weiß ich nicht“ statt Raten.
- Grenzen: 2.000 Einträge, 20.000 Zeichen je Eintrag, 400.000 Zeichen je importierter Datei, 3.000 Abschnitte im Training, 200 offene Fragen, 2.000 Rückmeldungen.

## Review Focus

1. Frage leer, nur Füllwörter („und das?“) oder nur Kauderwelsch → „Weiß ich nicht“, kein Absturz, keine Fundstelle. *(Test in Task 3)*
2. Riesige Datei ohne Satzzeichen (400.000 Zeichen am Stück) → Abschnitte höchstens 600 Zeichen, Training endet in derselben Schrittzahl. *(Test in Task 2 und 3)*
3. Nur ein oder zwei Abschnitte → „Training starten“ sagt, was fehlt; der Encoder sieht nie einen Stapel mit < 2 Abschnitten. *(Test in Task 3)*
4. Eintrag nach dem Training gelöscht oder geändert → Antworten verweisen nie auf gelöschte Einträge; die KI gilt als „nicht mehr aktuell“. *(Test in Task 3)*
5. Eintrag oder `.html`-Datei mit `<script>`/`<img onerror>` → wird als reiner Text gespeichert und gezeigt; HTML-Import nimmt nur den Textinhalt. *(Test in Task 4 und 5)*

---

### Task 1: Net kann mit einem Gradienten von außen lernen

**Files:**
- Modify: `src/brain/net.js` (Methoden `learn`, neu `embed`, `push`)
- Test: `test/brain.test.js`

**Interfaces:**
- Produces: `net.embed(ids: number[], values: number[]|null, drop = 0): Float32Array` – Ausgabe der letzten Schicht **vor** Softmax, als Kopie. `net.push(ids, values, grad: Float32Array): void` – sammelt Gradienten für `dLoss/dOutput = grad` bezogen auf den **letzten** `embed`/`run`-Aufruf mit genau dieser Eingabe. `learn` bleibt in Verhalten und Signatur gleich und nutzt intern `push`.

- [ ] **Step 1: Failing test**

```js
test("an outside gradient matches a measured slope", () => {
  const net = new Net({ inputs: 5, hidden: [6, 4], outputs: 3, seed: 5 });
  const ids = [0, 3]; const values = [1, 0.7]; const dir = Float32Array.from([0.3, -1, 0.5]);
  const loss = () => net.embed(ids, values).reduce((s, v, i) => s + v * dir[i], 0);
  loss(); net.push(ids, values, dir);
  for (const block of net.blocks())
    for (let i = 0; i < block.w.length; i += 3) {
      const old = block.w[i];
      block.w[i] = old + 1e-3; const up = loss(); block.w[i] = old - 1e-3; const down = loss(); block.w[i] = old;
      assert.ok(Math.abs((up - down) / 2e-3 - block.g[i]) < 5e-3);
    }
});
```

- [ ] **Step 2:** `npm test` → FAIL „net.embed is not a function“.
- [ ] **Step 3:** `embed` = Vorwärtslauf ohne Softmax (Rumpf aus `run` herauslösen, `run` ruft ihn und rechnet danach Softmax). `push` = Rückwärtsteil aus `learn` ab „`err[last]` ist gesetzt“; `learn` setzt `err[last]` wie bisher und ruft `push`.
- [ ] **Step 4:** `npm test` → alle Tests grün, auch der alte Gradiententest und die drei Fähigkeiten.
- [ ] **Step 5:** `git commit -m "Net learns from an outside gradient"`

### Task 2: Abschnitte und Stichwortsuche

**Files:**
- Create: `src/brain/memory.js`
- Test: `test/memory.test.js`

**Interfaces:**
- Consumes: `talk.words`, `talk.encode`, `talk.SMALL` aus `src/brain/talk.js`.
- Produces:
  - `PASSAGE = { most: 600, least: 40 }`
  - `sentences(text: string): string[]` – Sätze; Text ohne Satzzeichen wird nach spätestens 300 Zeichen an Wortgrenzen geteilt.
  - `passages(ai): { entry: string, title: string, text: string, index: string }[]` – aus `ai.entries` (Typ siehe Task 4). Einträge `type: "about"` werden **ein** Abschnitt mit `text = entry.text`, `index = title + " " + text`. Andere Einträge: aufeinanderfolgende Sätze sammeln bis ≥ `least` und ≤ `most` Zeichen; `title` = Eintragstitel; höchstens 3.000 Abschnitte insgesamt (älteste Einträge zuerst behalten).
  - `index(list): Index` und `search(ix: Index, question: string, top = 20): { at: number, score: number }[]` – BM25 (k1 = 1.2, b = 0.75) über die Merkmal-IDs von `talk.encode(p.index)`; Füllwörter aus `SMALL` zählen in der Frage nicht. Leere oder füllwortfreie Frage → `[]`.

- [ ] **Step 1: Failing tests**
  - `"a passage never gets longer than 600 characters"`: 400.000 Zeichen `"wort ".repeat(...)` als Notiz → jeder Abschnitt `text.length <= 600`, mindestens 600 Abschnitte, höchstens 3.000.
  - `"search finds the passage with the words, also with a typo"`: drei Einträge (Kaffee schwarz / Hund heißt Bello / Arbeit bei Facetronic) → `search(ix, "wie heist mein hund")[0].at` zeigt auf den Bello-Abschnitt.
  - `"filler words alone find nothing"`: `search(ix, "und das ist es")` → `[]`; `search(ix, "")` → `[]`.
- [ ] **Step 2:** `npm test` → FAIL (Modul fehlt).
- [ ] **Step 3:** Implementieren wie in Interfaces.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** `git commit -m "Memory: passages and keyword search"`

### Task 3: Das Bedeutungs-Netz lernen und Fragen beantworten

**Files:**
- Modify: `src/brain/lesson.js` (neuer Zweig `kind === "me"`, `LEAST.passages = 3`)
- Modify: `src/brain/worker.js` (`results` für `me` = 24 wie bei `write`)
- Create: `src/brain/recall.js`
- Modify: `src/samples.js` (`samples(lang).me`: „Muster-Person“, de + en, ~40 Einträge: 15 `about`, 25 Notizen)
- Test: `test/memory.test.js`

**Interfaces:**
- Consumes: Task 1 (`embed`, `push`), Task 2 (`passages`, `index`, `search`).
- Produces:
  - `lesson(ai)` für `kind: "me"` → Objekt mit derselben Form wie heute (`net, steps, step(i), score(), probe(), result()`); Netz `new Net({ inputs: talk.INPUTS, hidden: [256, 64], outputs: 128, seed })`, `steps = 1500`.
  - `recall.KNOW: number` – Schwelle, vom Builder per Test festgelegt.
  - `recall.ask(net: Net|null, ai, question: string): { known: boolean, sure: number, best: { entry: string, title: string, sentences: string[] }[] }` – `best` höchstens 3, aus den **aktuellen** `passages(ai)`; bei `known === false` ist `best` leer. `net === null` → nur Stichwortsuche.
  - `recall.coverage(net, ai): { right: number, of: number }` – Prüffrage je Eintrag: bei `about` der Titel (die Frage), sonst die mittleren 6 Wörter des ersten Abschnitts; richtig, wenn `ask(...).best[0].entry === entry.id` und `known`.

Trainingsschritt (nicht aus Signaturen ableitbar):

```text
je Schritt: B = min(16, Abschnitte) verschiedene Abschnitte ziehen.
  Anfrage je Abschnitt: mit 25 % eine passende Rückmeldung (ai.feedback, q → entry) falls vorhanden,
  sonst ein zufälliger Satz oder ein Fenster von 5–12 Wörtern daraus, durch talk.vary verändert.
  q_i = normiert(embed(Anfrage_i)), p_j = normiert(embed(Abschnitt_j.index)); s_ij = 10 · q_i·p_j
  Verlust = Mittel über i von −log softmax_j(s_ij)[i]
  Gradienten nach q_i und p_j ausrechnen (durch die Normierung hindurch), dann für jedes Element
  embed erneut laufen lassen und push(ids, values, grad) – das Netz merkt sich nur den letzten Lauf.
  net.update(0.003 · (1 − 0.9·i/steps), 0.0005)
Prüfung: vorab 20 % der Abschnitte (bei ≥ 5) bekommen je eine feste Anfrage; nach 85 % der Schritte
  result = { right: Anzahl Anfragen, deren Abschnitt Platz 1 unter allen ist, of }. Danach normal weiter.
score(): dasselbe auf bis zu 60 Trainingsanfragen (Anteil auf Platz 1).
probe(): { item: Anfrage, label: richtiger Abschnitt, guess: bester Abschnitt, sure }.
ask(): Kandidaten = Vereinigung aus search(top 20) und den 20 besten nach Kosinus;
  Mischwert = 0.5 · (BM25 / größter BM25) + 0.5 · Kosinus; sure = Mischwert des Besten;
  Satzauswahl: die 1–3 Sätze des Abschnitts mit den meisten Frage-Merkmalen, in Originalreihenfolge.
Abschnitts-Vektoren je Netz in einer WeakMap zwischenspeichern.
```

- [ ] **Step 1: Failing tests**
  - `"remembering: answers questions about the sample person with the right source"`: für de und en `samples(lang).me` trainieren (`lesson` + alle Schritte, dann `Net.unpack(l.net.pack())`); eine Liste von 15 handgeschriebenen **umformulierten** Fragen mit erwarteter Eintrags-ID im Test. Erwartet: `ask` liefert für ≥ 12 die richtige Quelle auf Platz 1, **und mehr Treffer als `ask(null, ...)`** (nur Stichwortsuche).
  - `"remembering: admits what it was never told"`: `["xyzzy", "", "und das?", "wie hoch ist der eiffelturm"]` (en: `"how tall is the eiffel tower"`) → `known === false`, `best.length === 0`.
  - `"remembering: never cites a deleted entry"`: trainieren, dann einen Eintrag aus `ai.entries` entfernen, dessen Prüffrage stellen → keine `best[*].entry` ist die gelöschte ID.
  - `"remembering: needs three passages"`: `LEAST.passages === 3`; `lesson` mit 2 Abschnitten wirft nicht, aber `missing()`-Logik (Task 5) nutzt diese Grenze.
  - `"remembering: a huge file still trains in the same number of steps"`: eine 400.000-Zeichen-Notiz → `lesson(ai).steps === 1500`, 50 Schritte laufen ohne Fehler.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementieren (`lesson.js`, `recall.js`, Beispiel-Person). Schwelle `KNOW` so wählen, dass beide ersten Tests grün sind.
- [ ] **Step 4:** `npm test` → PASS. Falls das Netz die Stichwortsuche nicht schlägt: Fenstergröße, Stapel, Schritte, Mischung anpassen; **nicht** den Test abschwächen, sondern bei Misserfolg melden.
- [ ] **Step 5:** `git commit -m "Remembering: a meaning net trained on your own memory"`

### Task 4: Speichern und Datei-Format Version 2

**Files:**
- Modify: `src/ui/store.js` (`toFile`, `fromFile`)
- Test: `test/store.test.js`

**Interfaces:**
- Produces: KI-Objekt `kind: "me"`:
  `{ id, kind: "me", name, net, letters: null, result, stale, entries: Entry[], feedback: { q: string, entry: string }[], open: string[], asked: number, history: { right: number, of: number, at: number }[] }`,
  `Entry = { id: string, type: "about"|"note"|"file", title: string, text: string, source: string, added: number }`.
  `toFile` schreibt `version: 2`; `fromFile` akzeptiert 1 und 2, prüft „me“ Feld für Feld mit den Grenzen aus Global Constraints; bei `me` mit Netz: `net.outputs === 128`, `hidden` genau `[256, 64]`. `toFile(ai, { memory: false })` lässt für `me` die Einträge **nicht** weg (ohne sie antwortet sie nicht) – siehe Task 6 für die Warnung.

- [ ] **Step 1: Failing tests**
  - `"a memory survives the trip through a file"`: `samples("de").me` mit gepacktem Netz → Hin und zurück, `entries`, `feedback`, `open` gleich, neue `id`.
  - `"old files still open"`: eine Datei mit `version: 1` (talk) wird gelesen.
  - zur Liste `"files that do not fit are refused"` hinzufügen: `me` mit `entries[0].type = "web"`, mit `entries[0].text` als Objekt, mit 2.001 Einträgen, mit `net.outputs = 64`.
  - `"taught markup stays text"`: Eintrag `text: "<img src=x onerror=alert(1)>"` überlebt die Datei unverändert als Zeichenkette (Darstellung siehe Task 5).
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementieren.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** `git commit -m "Files: version 2 with memories"`

### Task 5: Füttern – Bildschirm mit Anleitungs-Pfad

**Files:**
- Create: `src/screens/me.js` (`teachMe`, später auch `aliveMe`)
- Modify: `src/app.js` (Startseite: vierte Wahl; `fresh("me")`; `FORM.me = "voice"`; `missing()`, `bare()`, `used()`, `labels()` für `me`; `teach()`/`alive()` verzweigen auf `src/screens/me.js`)
- Modify: `src/lang/de.js`, `src/lang/en.js` (Block `me`, `kinds.me`, `names.me`, `need.passages`, `say.me`, `train.story.me`)
- Test: `test/lang.test.js` läuft mit; Bedienung prüft Task 8.

**Interfaces:**
- Consumes: Task 2 `passages`, Task 3 `LEAST.passages`, Task 4 Objektform.
- Produces: `teachMe(body: HTMLElement, touch: () => void, ctx: Ctx): void` mit
  `Ctx = { ai, t, say, h, number, pickFile, note, changed, train: () => void, alive: () => void }` – `app.js` baut den Kontext; `me.js` importiert nichts aus `app.js`.

Inhalt des Bildschirms:
- **Pfad** oben, 6 Schritte, jeder mit Haken wenn erfüllt und einem Satz „was es bewirkt“: 1 Name (immer erfüllt, sobald gespeichert) · 2 Über mich (≥ 5 beantwortet) · 3 Notiz oder Datei (≥ 1) · 4 Training (`net && !stale`) · 5 Fragen gestellt und korrigiert (`asked ≥ 3` und ≥ 1 Rückmeldung) · 6 „Weiter“ (Ausblick auf Netz und eigenes Sprachmodell, als „kommt bald“ ohne Knopf).
- **Über mich:** 15 Startfragen aus `lang.me.about.questions` (Builder schreibt sie: Name, Wohnort, Arbeit, Familie, Haustiere, Essen, Trinken, Hobbys, Musik, Ziele, Werte, Tagesablauf, Lieblingsorte, was nervt, worauf stolz). Jede Antwort wird Eintrag `type: "about"`, `title` = Frage, leer lassen = überspringen.
- **Notizen:** Titel + Textfeld, beliebig viele, löschbar.
- **Dateien:** `.txt`, `.md`, `.html`; `.html` → `new DOMParser().parseFromString(x, "text/html").body.textContent` (kein Einfügen ins Dokument, keine Skriptausführung). Eintrag `type: "file"`, `source` = Dateiname, gekürzt auf 400.000 Zeichen.
- **Offene Fragen:** Liste aus `ai.open` mit „Antwort eintragen“ → neue Notiz mit der Frage als Titel, Frage verschwindet aus der Liste.
- `missing()` für `me`: weniger als `LEAST.passages` Abschnitte → `need.passages` mit Anzahl.
- „Fertiges Beispiel“ lädt `samples(lang).me`.

- [ ] **Step 1:** `test/lang.test.js` um einen Test ergänzen: `de.me.about.questions.length === 15` und `en.me.about.questions.length === 15`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Bildschirm, Texte, Verzweigungen umsetzen.
- [ ] **Step 4:** `npm test` → PASS; `npm run build` ohne Fehler.
- [ ] **Step 5:** `git commit -m "Meine KI: feeding with a guided path"`

### Task 6: Fragen, Quellen, Korrigieren

**Files:**
- Modify: `src/screens/me.js` (`aliveMe`)
- Modify: `src/app.js` (Verzweigung in `alive()`, `learnMore` im Kontext; Teilen-Dialog: für `me` Text `share.pageTextMe` mit deutlicher Warnung vor persönlichen Daten)
- Modify: `src/lang/de.js`, `src/lang/en.js`

**Interfaces:**
- Consumes: Task 3 `ask`, `coverage`; `learnMore(): Promise<boolean>` aus `app.js` über `ctx`.
- Produces: `aliveMe(body, panel, ctx: Ctx & { net, learnMore, think, readOut })`.

Verhalten:
- Chat wie `aliveTalk` (gleiche CSS-Klassen). Antwort = Sätze aus `best[0]`, darunter Quelle „aus: {title}, {Datum}“; „Mehr Fundstellen“ klappt `best[1..2]` auf.
- `known === false` → Text „Das weiß ich noch nicht.“, Frage in `ai.open` (ohne Doppelte, höchstens 200), Knopf „Bring es ihr bei“ → Eingabefeld für die Antwort → neuer Eintrag `note` mit Frage als Titel → `learnMore()`.
- „Stimmt“ → `feedback.push({ q, entry })`. „Stimmt nicht“ → Auswahl aus den 5 nächsten Abschnitten (`ask` mit größerem `top` intern) oder „Richtige Antwort eintippen“ (wie oben) → `learnMore()`.
- Jede Frage erhöht `ai.asked`. Nach jedem Training: `coverage` an `ai.history` anhängen; im Untertitel „Jetzt kann sie {now} von {of} Fragen über dich beantworten, vorher {before}.“ (beim ersten Mal ohne „vorher“).

- [ ] **Step 1:** In `test/memory.test.js`: `"coverage grows when you teach more"` – Beispiel-Person trainieren, `coverage` merken, 5 Notizen ergänzen, neu trainieren → `of` größer, `right` nicht kleiner.
- [ ] **Step 2:** `npm test` → FAIL oder PASS (falls schon erfüllt: Test bleibt als Absicherung).
- [ ] **Step 3:** Bildschirm umsetzen.
- [ ] **Step 4:** `npm test` → PASS; `npm run build`.
- [ ] **Step 5:** `git commit -m "Meine KI: answers with sources and learns from corrections"`

### Task 7: Kapitel „Wie funktioniert eine KI?“ und Dokumentation

**Files:**
- Create: `src/screens/explain.js` (`explain(ctx)`)
- Modify: `src/app.js` (Knopf auf der Startseite, neben „Erst mal zuschauen“)
- Modify: `src/lang/de.js`, `src/lang/en.js` (Block `explain`: 7 Szenen mit `title`, `text`)
- Create: `docs/WIE_KI_FUNKTIONIERT.md`
- Modify: `docs/ANLEITUNG.md` (Abschnitt „Eine KI, die dich kennt“), `docs/HOW_IT_WORKS.md` (Abschnitt „Remembering“, Tabelle um eine Zeile), `README.md` (vierte Fähigkeit, Tabelle „Built-in example“ um die Beispiel-Person mit echten Zahlen aus dem Test)

**Interfaces:**
- Produces: `explain(ctx: { t, h, say, being, show, home })`.

Szenen (Reihenfolge fest, Text schreibt der Builder im Stil der App; jede Szene setzt die Figur):
1 Ein Neuron (`become("dust")`, ruhig) · 2 Gewichte (`become("brain")`, Fäden) · 3 Lernen heißt Fehler zurückgeben · 4 Üben und Prüfen · 5 Bedeutung als Ort im Raum (am eigenen Gedächtnis erklärt) · 6 Sprachmodelle sagen das nächste Wort voraus · 7 Warum KIs erfinden und wie Quellen helfen. Vor/Zurück, Esc → Startseite, `prefers-reduced-motion` wie bisher.

- [ ] **Step 1:** `test/lang.test.js` ergänzen: `de.explain.scenes.length === 7` (gleich für en).
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Umsetzen, Dokumente schreiben (Zahlen aus `npm test` übernehmen, nicht schätzen).
- [ ] **Step 4:** `npm test` → PASS; `npm run build`; `npm run check` → OK.
- [ ] **Step 5:** `git commit -m "How an AI works, and the guide for Meine KI"`

### Task 8: Im Browser prüfen

**Files:** keine (nur bei Fehlern Fixes in den betroffenen Dateien).

- [ ] **Step 1:** `npm run dev`, `http://localhost:4600` im Browser-Fenster öffnen.
- [ ] **Step 2:** Durchspielen: „Meine KI“ → Fertiges Beispiel → Training (Film läuft, Prozent steigt) → 3 Fragen stellen, eine davon unbekannt → Antwort eintragen → „Stimmt nicht“ mit Auswahl → Untertitel zeigt „vorher/nachher“. Erwartet: keine Konsolenfehler, Quelle bei jeder Antwort.
- [ ] **Step 3:** Notiz mit `<img src=x onerror=alert(1)>` anlegen und erfragen → erscheint als Text, kein Dialog.
- [ ] **Step 4:** Handygröße (375 × 812) und Englisch kurz prüfen; Kapitel „Wie funktioniert eine KI?“ ganz durchklicken.
- [ ] **Step 5:** Sicherung speichern, KI löschen, Sicherung öffnen → antwortet wie vorher. `npm run build`, `npm run check`, `git commit` falls Fixes.
