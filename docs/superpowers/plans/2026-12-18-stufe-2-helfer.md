# Stufe 2 – Helfer, Crawler, Selbstlern-Modus: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ein lokaler Helfer (`helper/`, Node, `127.0.0.1:4601`), der MyAi selbst ausliefert und „Meine KI“ Webseiten lesen, PDFs öffnen und im Selbstlern-Modus dazulernen lässt – ohne dass eine fremde Seite ihn ansprechen kann. Dazu der Umzug des Gedächtnisses aus der `file://`-Version und ein fertiges Programm zum Herunterladen (Mac signiert und notarisiert, Windows unsigniert).

**Architecture:** Der Helfer ist ein kleiner HTTP-Server ohne Framework. Er liefert eine Variante der Ein-Datei-Seite aus (`connect-src 'self'` statt `'none'`, Zufallsschlüssel in der Seite) und eine JSON-Schnittstelle unter `/api/`. Jede Netzanfrage nach außen läuft durch **eine** höfliche Abruf-Schicht (robots.txt, ≥ 1 s je Domain, Größen-, Typ- und Zeitgrenzen, keine Adressen im eigenen Netz). Crawl-Aufträge laufen im Helfer, die App fragt jede Sekunde nach dem Stand. Der Selbstlern-Modus wird von der App gesteuert und läuft nur, solange sie offen ist; der Helfer speichert nichts Persönliches auf der Platte. Die Browser-Seite bekommt einen kleinen Helfer-Client (`src/ui/helper.js`), reine Logik in `src/brain/learn.js` und die Bildschirme in `src/screens/web.js`.

**Tech Stack:** Plain JavaScript (ES2022), Node ≥ 22 (`node:http`, `node:dns`, `node:test`), esbuild. Neu, nur im Helfer: `pdfjs-dist` (Apache-2.0) zum PDF-Lesen; `postject` (Dev) für das eigenständige Programm.

**Spec:** `docs/superpowers/specs/2026-12-18-eigene-ki-design.md`, Abschnitt „Stufe 2“. Stufe 1: `docs/superpowers/plans/2026-12-18-stufe-1-gedaechtnis.md`.

## Abweichungen und Ergänzungen zum Entwurf (zur Freigabe)

1. **PDF-Import** kommt hierher (aus Stufe 1 verschoben). Die App schickt die PDF an den Helfer, der liest den Text mit `pdfjs-dist` und gibt ihn zurück; die Datei bleibt nicht liegen. In der `file://`-Version sagt der PDF-Knopf „Dafür braucht sie den Helfer“.
2. **Keine Adressen im eigenen Netz.** Der Helfer ruft weder `127.0.0.1`, `192.168.x.x`, `10.x`, `172.16–31.x`, `169.254.x`, `::1` noch `fc00::/7`/`fe80::` ab, auch nicht über eine Weiterleitung oder einen DNS-Namen, der dorthin zeigt. Grund: Sonst könnte eine fremde Webseite über eine Weiterleitung den Router oder andere Geräte im Heimnetz abfragen lassen. (Ergänzung Claude.)
3. **Gecrawlte Seiten** (Adresse vom Menschen selbst eingegeben) landen direkt als Einträge im Gedächtnis, eine Seite = ein Eintrag mit Titel und URL. Nur der **Selbstlern-Modus** geht über „Gelernt – bitte prüfen“. So steht es im Entwurf; hier nur ausdrücklich gemacht.
4. **Lauf beim Öffnen:** Der Selbstlern-Modus läuft beim Öffnen nur, wenn der letzte Lauf über 1 Stunde her ist, sonst wartet er bis 6 Stunden nach dem letzten Lauf. Mehrere offene Fenster teilen sich einen Lauf (`navigator.locks`). Grund: Wer die App fünfmal am Tag öffnet, soll nicht fünfmal 30 Seiten abrufen.
5. **Wikipedia über die offizielle API** (`/w/api.php`, Suche + Textauszug), mit eigenem User-Agent nach der API-Etikette und denselben Abstandsregeln. robots.txt gilt für Crawler, die API ist für Programme gedacht; die freigegebenen Websites werden ganz normal mit robots.txt gelesen.
6. **Freigegebene Websites durchsuchen:** Es gibt keine Suchmaschine. Der Helfer liest die Startseite der Website und folgt höchstens 3 Links, deren Linktext oder Adresse ein Wort der Frage enthält. Die App behält von jeder Seite nur die bis zu 3 Abschnitte, die die Stichwortsuche zur Frage findet.
7. **Dateiformat Version 3:** neuer Eintragstyp `web` (Quelle = URL, bis 2.000 Zeichen) und neue Felder `learn` und `found`. Version 1 und 2 öffnen weiter. Der bestehende Test, der `type: "web"` ablehnt, bekommt stattdessen einen erfundenen Typ.
8. **Sicherung mit allen KIs** (`.myai-sicherung.json`) für den Umzug, statt einer Datei je KI.
9. **Mac-Programm als `.app`** („MyAi Helfer.app“): Doppelklick startet den Helfer ohne Terminal und öffnet MyAi im Browser; das Symbol im Dock zeigt, dass er läuft, „Beenden“ im Dock stoppt ihn. Windows: `MyAi-Helfer.exe` mit einem kleinen Konsolenfenster („Helfer läuft – Fenster offen lassen“), Schließen beendet ihn.
10. **Feste Adresse `http://127.0.0.1:4601/`.** `localhost:4601` leitet dorthin um, weil der Browser die beiden Adressen als zwei getrennte Gedächtnisse behandeln würde.

## Global Constraints

- `MyAi.html` (die Ein-Datei-Version) behält `connect-src 'none'`, enthält keinen Schlüssel und keine Helfer-Adresse. Eine Seite, die man aus der Helfer-Version „als fertige Seite weitergibt“, ebenso. Test in Task 1.
- Die App selbst bleibt ohne Laufzeit-Abhängigkeiten. Der Helfer darf `pdfjs-dist` nutzen, sonst nur Node-Bordmittel.
- Jeder sichtbare Text steht in `src/lang/de.js` **und** `src/lang/en.js` mit denselben Schlüsseln und Platzhaltern. Du-Form, ruhige kurze Sätze, keine Fachwörter ohne Erklärung.
- Text aus dem Netz oder aus PDFs wird nur über `h()` als Text gezeigt, nie als Markup. Links aus dem Netz nur als `http(s)`-Adresse mit `rel="noopener noreferrer"`.
- Jeder Eintrag aus dem Netz trägt URL und Abrufdatum; jede Antwort daraus nennt sie.
- Der Helfer schreibt nichts Persönliches auf die Platte. Crawl-Ergebnisse liegen nur im Speicher, bis die App sie abgeholt hat (spätestens nach 10 Minuten weg).
- Abrufgrenzen: ≥ 1 s zwischen zwei Anfragen an denselben Host (über alle Aufträge hinweg; `Crawl-delay` aus robots.txt bis 30 s wird beachtet), 15 s Zeitlimit, höchstens 5 Weiterleitungen, höchstens 2 MB je Seite, nur `text/html` und `text/plain`, nur `http`/`https`. Crawl „ganze Website“: Standard 50, höchstens 500 Seiten, gleicher Host. Selbstlern-Lauf: höchstens 30 Seiten. PDF: höchstens 50 MB, höchstens 400.000 Zeichen Text.
- Grenzen in der KI: `found` höchstens 300 Einträge, `learn.interests` höchstens 30 (je 100 Zeichen), `learn.sites` höchstens 20 (je 2.000 Zeichen). Sonst wie Stufe 1.
- Keine Zugangsdaten im Repo. Apple-Zertifikat und Notarisierungs-Zugang nur als GitHub-Secrets. Nichts wird gepusht, getaggt oder veröffentlicht ohne Darkos Ja.
- Node ≥ 22, `npm test` und `npm run check` grün. Tests rufen nie das echte Internet auf, sondern lokale Testserver.

## Review Focus

1. Anfrage an `/api/...` ohne Schlüssel, mit falschem Schlüssel, mit `Host: evil.example:4601` (DNS-Rebinding) oder mit `Origin: https://evil.example` → 403, ohne etwas zu tun. `GET /` mit fremdem `Host` → 421, der Schlüssel wird nie ausgeliefert. *(Task 1)*
2. Eine Seite leitet auf `http://127.0.0.1:…/` oder auf einen Pfad weiter, den robots.txt verbietet → wird nicht abgerufen. *(Task 2)*
3. Drei Anfragen an denselben Host liegen ≥ 1 s auseinander, auch wenn Crawl und Selbstlernen gleichzeitig laufen. *(Task 2)*
4. „Abbrechen“ während eines Crawls → nach höchstens einer laufenden Anfrage ist Schluss, Bereits-Gefundenes bleibt. *(Task 4)*
5. Seite mit `<script>`, `<img onerror>` und `&lt;b&gt;` im Text → im Gedächtnis steht nur Text, im Browser läuft nichts. *(Task 3 und Task 12)*
6. Selbstlern-Modus aus → kein einziger Abruf. An → Funde nur in „Gelernt – bitte prüfen“, nie direkt in `entries`. *(Task 9)*
7. Sicherung mit beschädigter KI → keine KI wird halb übernommen; die heilen werden übernommen, die kaputte gemeldet. *(Task 10)*

---

### Task 1: Der Helfer liefert die App aus und lässt nur sie herein

**Files:**
- Modify: `src/shell.js` (Option `helper: string | null` → Policy mit `connect-src 'self'`, Schlüssel in `<script type="application/json" id="helper">`)
- Modify: `build.mjs` (`make({ helper })` exportieren; Aufruf nur noch, wenn als Programm gestartet)
- Create: `helper/guard.js`, `helper/server.js`, `helper/main.js`
- Modify: `package.json` (`"helfer": "node helper/main.js"`)
- Test: `test/helper/server.test.js`

**Interfaces:**
- `shell({ title, css, js, carried, helper })` – ohne `helper` genau wie heute (Byte für Byte, `npm run check` bleibt grün).
- `guard.check(req, key): { ok: true } | { ok: false, status: 403 | 421, why: string }` – Host muss `127.0.0.1:<port>` sein; `Origin` (falls vorhanden) muss `http://127.0.0.1:<port>` sein; unter `/api/` muss `x-myai-key` gleich `key` sein (Vergleich mit `timingSafeEqual`).
- `createHelper({ page: (key) => string, port, key?, net? }): { server, key, close() }` – `GET /` liefert die Seite; `GET /api/hello` → `{ myai: true, version }`. Kopfzeilen: CSP auch als Header plus `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-origin`, `Cache-Control: no-store`. JSON-Körper höchstens 1 MB. `Host: localhost:<port>` → 308 auf `http://127.0.0.1:<port>/`.
- `helper/main.js` – baut die Seite (Entwicklung: über `make({ helper })`; im fertigen Programm: eingebettet), startet auf 4601, öffnet den Browser (`open` / `start` / `xdg-open`, abschaltbar mit `--no-open`). Ist 4601 belegt und antwortet dort ein MyAi-Helfer, öffnet es nur den Browser und endet; sonst klare Meldung auf Deutsch und Englisch.

- [ ] **Step 1: Failing tests**
  - `"the file version can reach nothing"`: `MyAi.html` enthält `connect-src 'none'`, kein `id="helper"`, kein `4601`.
  - `"the helper page may only talk to its own address"`: `shell({..., helper: "k"})` enthält `connect-src 'self'` und den Schlüssel; der Rest der Policy ist gleich.
  - `"a page shared from the helper version carries no key"`: die `share()`-Variante (`shell` ohne `helper`, `js` = Kern) enthält `connect-src 'none'` und keinen Schlüssel.
  - `"strangers are turned away"`: Server auf Port 0 starten; ohne Schlüssel 403, falscher Schlüssel 403, `Host: evil.example:PORT` → 421 (auch für `GET /`), `Origin: https://evil.example` → 403, richtiger Aufruf → 200 `{ myai: true }`; `GET /` liefert Seite mit Schlüssel und Header `frame-ancestors 'none'`; `Host: localhost:PORT` → 308.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** `npm test`, `npm run check` → grün. `npm run helfer` öffnet MyAi unter `http://127.0.0.1:4601/`.
- [ ] **Step 5:** `git commit -m "Helper: serves MyAi and lets only its own page in"`

### Task 2: Höflich abrufen – robots.txt, Abstand, Grenzen

**Files:**
- Create: `helper/robots.js`, `helper/fetch.js`
- Test: `test/helper/fetch.test.js` (lokaler Testserver auf Port 0)

**Interfaces:**
- `robots.parse(text): Rules`, `robots.allowed(rules, path): boolean`, `robots.delay(rules): number` – Gruppen nach `User-agent` (`myai` vor `*`), `Allow`/`Disallow` mit längstem Treffer, `*` und `$`. robots.txt 4xx → alles erlaubt; 5xx oder nicht erreichbar → nichts erlaubt (RFC 9309). Je Origin 1 Stunde zwischengespeichert.
- `createFetcher({ gap = 1000, private = false, agent }): { get(url, { accept, signal }): Promise<{ url, type, text } | { skipped: string }> }` – ein Fetcher je Helfer, also ein gemeinsamer Abstand je Host. `skipped` ∈ `robots | private | type | size | status | timeout | scheme | redirects | error`. `private: true` nur in Tests. Prüft jeden Weiterleitungs-Schritt neu (Adresse, robots.txt), löst den Namen selbst auf (`dns.lookup`, alle Adressen) und verbindet sich mit der geprüften Adresse.

- [ ] **Step 1: Failing tests**
  - robots: Beispiele aus RFC 9309 (längster Treffer, `Allow` gewinnt bei Gleichstand, `$`, Gruppe `myai`), 404 → erlaubt, 500 → verboten.
  - `"asks nicely: one second between pages of one host"`: drei Abrufe parallel angestoßen → Abstände ≥ 990 ms.
  - `"follows no redirect into a forbidden place"`: Weiterleitung auf `/private` (robots verbietet) → `skipped: "robots"`; mit `private: false` wird `http://127.0.0.1:PORT/` → `skipped: "private"`.
  - `"takes only text"`: `image/png` → `type`; 3 MB → `size`; `ftp://` → `scheme`; Antwort nach 20 s → `timeout` (Zeitlimit im Test verkürzbar).
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** `git commit -m "Helper: fetches politely, never into the home network"`

### Task 3: Den Haupttext einer Seite herausziehen

**Files:**
- Create: `helper/extract.js`
- Test: `test/helper/extract.test.js`

**Interfaces:**
- `extract(html: string, url: string): { title: string, text: string, links: string[] }` – eigener, fehlertoleranter Zerleger (kein DOM): wirft `script, style, noscript, template, svg, nav, header, footer, aside, form` samt Inhalt weg; nimmt `<article>` oder `<main>`, wenn es eines mit ≥ 200 Zeichen Text gibt, sonst `<body>`; Blöcke (`p, li, h1–h6, div, tr, br, …`) werden Zeilenumbrüche; Entitäten (benannt, `&#…;`, `&#x…;`) werden Zeichen; Kommentare fallen weg. `title` aus `<title>` oder erster `h1`, höchstens 200 Zeichen. `links`: absolute `http(s)`-Adressen aus `<a href>` (mit `<base href>`), ohne `#…`, ohne Doppelte, höchstens 500. Text höchstens 400.000 Zeichen. `text/plain` wird unverändert durchgereicht.

- [ ] **Step 1: Failing tests** – Skripte und Stile verschwinden; `<article>` wird `<nav>`/`<footer>` vorgezogen; `&lt;b&gt;` wird zu `<b>` als Text, `<img onerror>` hinterlässt nichts; Links relativ zu `<base>` aufgelöst, `javascript:` und `mailto:` fehlen; kaputtes HTML (offene Tags, `<p` ohne `>`) wirft nicht.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** `git commit -m "Helper: finds the words of a page"`

### Task 4: Crawl-Aufträge mit Fortschritt und Abbruch

**Files:**
- Create: `helper/crawl.js`
- Modify: `helper/server.js` (Routen)
- Test: `test/helper/crawl.test.js`

**Interfaces:**
- `POST /api/crawl` `{ url, whole: boolean, most: 1..500 }` → `{ job }`. Höchstens 3 Aufträge gleichzeitig (sonst 429).
- `GET /api/crawl/:job?after=n` → `{ state: "running"|"done"|"stopped"|"failed", seen, skipped, current, pages: { url, title, text, at }[] }` – nur Seiten ab Nummer `after`, damit die App nichts doppelt bekommt.
- `DELETE /api/crawl/:job` → bricht ab (`AbortController`), `state: "stopped"`.
- Ablauf: Breitensuche ab `url`; bei `whole` nur Links mit gleichem Host (`www.` gilt als gleich) und nur unterhalb des Startpfads, falls dieser nicht `/` ist; Adressen ohne `#` und ohne typische Sitzungs-Parameter (`utm_*`, `sessionid`) vergleichen; Seiten mit < 200 Zeichen Text zählen als gesehen, werden aber nicht geschickt. Aufträge verfallen 10 Minuten nach Ende.

- [ ] **Step 1: Failing tests** (Testserver mit 12 verlinkten Seiten, robots.txt verbietet eine, eine verlinkt nach außen):
  - „nur diese Seite“ → genau 1 Seite; „Website bis 5“ → 5 Seiten, alle vom Testhost, die verbotene nie abgerufen (Zugriffsprotokoll des Testservers).
  - Abbruch nach der 2. Seite → `stopped`, höchstens 3 Seiten, keine weitere Anfrage danach.
  - `after` liefert nur Neues; 4. gleichzeitiger Auftrag → 429; Anfrage ohne Schlüssel → 403.
- [ ] **Step 2–4:** FAIL → umsetzen → PASS.
- [ ] **Step 5:** `git commit -m "Helper: reads a page or a whole site, and stops when asked"`

### Task 5: PDF-Import im Helfer

**Files:**
- Create: `helper/pdf.js`
- Modify: `helper/server.js`, `package.json` (`pdfjs-dist` als Abhängigkeit)
- Create: `test/fixtures/hallo.pdf` (im Test von Hand erzeugt: kleine PDF mit zwei Seiten Text, Umlaute)
- Test: `test/helper/pdf.test.js`

**Interfaces:**
- `POST /api/pdf` (Körper: rohe Bytes, `content-type: application/pdf`, höchstens 50 MB) → `{ text, pages }`; keine PDF → 415; verschlüsselt oder kaputt → 422 `{ why: "locked" | "broken" }`. Text je Seite mit Leerzeile getrennt, Zeilen anhand der y-Position zusammengesetzt, höchstens 400.000 Zeichen. Nichts wird auf die Platte geschrieben.
- Vorab-Spike (Teil von Step 3): `pdfjs-dist` muss sich mit esbuild in **eine** Datei packen lassen, die als eigenständiges Programm läuft (Task 11). Klappt das nicht, Ausweich-Bibliothek `unpdf` (gleicher Kern, für Umgebungen ohne Worker gebaut) – Ergebnis im Commit festhalten.

- [ ] **Step 1: Failing tests** – Text beider Seiten mit „Größe“ und „Übung“ kommt an; `%PDF` fehlt → 415; abgeschnittene Datei → 422 `broken`; 51 MB → 413.
- [ ] **Step 2–4:** FAIL → umsetzen → PASS.
- [ ] **Step 5:** `git commit -m "Helper: reads PDFs"`

### Task 6: Suchen für den Selbstlern-Modus

**Files:**
- Create: `helper/learn.js`
- Modify: `helper/server.js`
- Test: `test/helper/learn.test.js` (falsche Wikipedia als lokaler Testserver)

**Interfaces:**
- `POST /api/learn` `{ queries: string[≤10], lang: "de"|"en", sites: string[≤20], most: ≤30 }` → `{ job }`; `GET`/`DELETE /api/learn/:job` wie beim Crawl. Seiten tragen zusätzlich `query`.
- Wikipedia: je Frage `action=query&list=search&srlimit=2`, dann `prop=extracts&explaintext=1` für die Treffer; Text höchstens 20.000 Zeichen; URL der Artikelseite als Quelle. Basisadresse im Test austauschbar (`wiki: (lang) => url`).
- Freigegebene Websites: Startseite lesen, höchstens 3 Links folgen, deren Linktext oder Pfad ein Wort der Frage (ohne Füllwörter, Kleinschreibung) enthält. Alles über den Fetcher aus Task 2. Die Seitengrenze gilt für den ganzen Lauf.

- [ ] **Step 1: Failing tests** – zwei Fragen → Seiten aus der falschen Wikipedia mit richtiger `query` und Artikel-URL; Website mit 10 Links → nur die passenden, höchstens 3 je Frage; `most: 4` → höchstens 4 Seiten insgesamt; leere Liste → `done` ohne Abruf.
- [ ] **Step 2–4:** FAIL → umsetzen → PASS.
- [ ] **Step 5:** `git commit -m "Helper: looks things up on Wikipedia and on sites you allowed"`

### Task 7: Datei-Format Version 3 und die Sicherung

**Files:**
- Modify: `src/ui/store.js` (`toFile`, `fromFile`, neu `toBackup`, `fromBackup`)
- Modify: `test/store.test.js`

**Interfaces:**
- KI `me` bekommt: `learn = { on: boolean, interests: string[], sites: string[], last: number }` (Standard `{ on: false, interests: [], sites: [], last: 0 }`) und `found: Found[]`, `Found = { id, title (≤200), text (≤20.000), url (≤2.000, nur http/https), query (≤300), at }`. `Entry.type` zusätzlich `"web"`; bei `web` ist `source` eine `http(s)`-URL bis 2.000 Zeichen.
- `toFile` schreibt `version: 3`; `fromFile` liest 1, 2, 3 (Dateien ohne `learn`/`found` bekommen die Standardwerte).
- `toBackup(ais): string` → `{ format: "myai-backup", version: 1, at, ais: [<Inhalt wie toFile>] }`; `fromBackup(text): { ais: AI[], broken: number }` – jede KI einzeln mit `fromFile` geprüft; kaputte werden gezählt, nicht halb übernommen.

- [ ] **Step 1: Failing tests** – eine KI mit `web`-Eintrag, `learn` und `found` übersteht die Datei; Version-2-Datei öffnet und hat `learn.on === false`; abgewiesen: `found` mit `javascript:`-URL, `sites` mit 21 Einträgen, `type: "weird"`; Sicherung mit drei KIs, eine davon kaputt → `ais.length === 2`, `broken === 1`.
- [ ] **Step 2–4:** FAIL → umsetzen → PASS.
- [ ] **Step 5:** `git commit -m "Files: version 3 with web entries, and a backup of all AIs"`

### Task 8: „Aus dem Netz“ und PDFs in der App

**Files:**
- Create: `src/ui/helper.js` (Client)
- Create: `src/screens/web.js` (`webCard(ctx)`)
- Modify: `src/screens/me.js` (Karte „Aus dem Netz“ nach „Dateien“; `.pdf` im Dateiknopf)
- Modify: `src/app.js` (Helfer erkennen, in den Kontext geben)
- Modify: `src/lang/de.js`, `src/lang/en.js` (Block `web`)

**Interfaces:**
- `helper` = `null` in der `file://`-Version, sonst `{ key, get(path), post(path, body, type?), del(path) }` aus `#helper`; Fehler werden zu `{ offline: true }`, wenn der Helfer nicht antwortet.
- `webCard(ctx)` – Adresse, Wahl „Nur diese Seite“ / „Diese Website, bis [50] Seiten“, Start. Während des Laufs: „{n} Seiten gelesen, gerade: {url}“ und „Abbrechen“. Jede Seite wird ein Eintrag `type: "web"`, `title` = Seitentitel, `source` = URL, `added` = Abrufzeit; lange Seiten mit `pieces()` geteilt wie Dateien. Gleiche URL ein zweites Mal → alter Eintrag wird ersetzt. Grenze 2.000 Einträge wie bisher. Ohne Helfer: kurzer Text „Dafür braucht sie den Helfer“ mit Knopf „Mit Helfer weitermachen“ (Task 10).
- Antworten aus `web`-Einträgen zeigen als Quelle Titel, Datum und die Adresse als Link.

- [ ] **Step 1: Failing test** in `test/lang.test.js`: `de.web` und `en.web` haben dieselben Schlüssel (läuft über den bestehenden Test) und `test/helper/client.test.js`: der Client schickt `x-myai-key` und meldet `offline`, wenn niemand antwortet (mit `fetch`-Ersatz).
- [ ] **Step 2–4:** FAIL → umsetzen → PASS; `npm run build`.
- [ ] **Step 5:** `git commit -m "Meine KI: reads pages and PDFs through the helper"`

### Task 9: Selbstlern-Modus

**Files:**
- Create: `src/brain/learn.js`
- Modify: `src/screens/web.js` (Karten „Selbst dazulernen“ und „Gelernt – bitte prüfen“)
- Modify: `src/app.js` (Zeitplan, solange die App offen ist)
- Modify: `src/lang/de.js`, `src/lang/en.js` (Block `learn`)
- Test: `test/learn.test.js`

**Interfaces:**
- `due(ai, now): boolean` – `learn.on` und (`last === 0` oder `now − last ≥ 6 h` oder beim Öffnen `≥ 1 h`, siehe Abweichung 4).
- `queries(ai): string[]` – erst offene Fragen (neueste zuerst), dann Interessen; ohne Doppelte; höchstens 10.
- `keep(ai, pages): Found[]` – je Seite die bis zu 3 Abschnitte, die `search()` für ihre `query` findet und deren Wert über der Schwelle `recall.KNOW` liegt; nichts, was schon in `entries` (gleiche URL und gleicher Text) oder in `found` steht; höchstens 300 insgesamt (älteste fallen heraus).
- Übernehmen (`accept(ai, ids)`) → je Fund ein Eintrag `type: "web"`; war `query` eine offene Frage, verschwindet sie aus `open` und es entsteht eine Rückmeldung `{ q, entry }`. Verwerfen entfernt aus `found`. `ai.stale = true` nach Übernahme.
- UI: Schalter (aus), Interessen als Chips, freigegebene Websites als Liste, „Jetzt lernen“, „Zuletzt: {Datum}, {n} Funde“. Liste mit Titel, Auszug, Adresse, „Übernehmen“ / „Verwerfen“ je Fund, „Alle übernehmen“ / „Alle verwerfen“. Pfad-Schritt 6 („Weiter“) zeigt in der Helfer-Version die neuen Möglichkeiten statt „kommt bald“.
- Zeitplan: Nach dem Start der Helfer-Version und dann alle 10 Minuten prüft die App `due()` für jede „Meine KI“; ein Lauf zur Zeit (`navigator.locks.request("myai-learn", { ifAvailable: true })`). Fenster zu → nichts läuft weiter.

- [ ] **Step 1: Failing tests** – `due` aus/an/kurz nach dem letzten Lauf; `queries` Reihenfolge und Grenze; `keep` nimmt nichts Doppeltes, nichts unter der Schwelle, nie mehr als 300; `accept` schreibt `web`-Einträge, schließt die offene Frage, legt die Rückmeldung an; mit `learn.on === false` ruft der Zeitplan den Helfer nie auf (Client-Ersatz zählt Aufrufe).
- [ ] **Step 2–4:** FAIL → umsetzen → PASS; `npm run build`.
- [ ] **Step 5:** `git commit -m "Meine KI: learns by herself, and you decide what she keeps"`

### Task 10: Umzug in die Helfer-Version

**Files:**
- Modify: `src/app.js` (Startseite), `src/screens/me.js`
- Modify: `src/lang/de.js`, `src/lang/en.js` (Block `move`)

**Verhalten:**
- `file://`-Version: Auf der Startseite (wenn es KIs gibt) und überall, wo „braucht den Helfer“ steht: „Mit Helfer weitermachen“ → Dialog mit drei Schritten: 1. Sicherung speichern (lädt `MyAi-Sicherung-JJJJ-MM-TT.myai-sicherung.json` mit allen KIs) · 2. Helfer herunterladen (Link auf die Release-Seite, öffnet im neuen Tab – Navigation, keine Verbindung) · 3. Helfer starten und dort „Sicherung übernehmen“. Danach merkt sie sich das Datum (`localStorage`) und zeigt auf der Startseite: „Deine KIs wohnen jetzt im Helfer. Was du hier änderst, kommt dort nicht an.“
- Helfer-Version: Ist das Regal leer, steht oben „Sicherung übernehmen“; sonst unter „Datei öffnen“. Gleiche KI (gleicher Name und gleiche Art) schon da → fragen „ersetzen oder daneben legen“. Meldet, wie viele übernommen wurden und wie viele kaputt waren.

- [ ] **Step 1:** Logik-Test in `test/store.test.js`: Sicherung aus `toBackup` → `fromBackup` → `save`-fähige Objekte mit neuen IDs (Rest in Task 7). Bedienung prüft Task 12.
- [ ] **Step 2–4:** umsetzen → `npm test`, `npm run build`.
- [ ] **Step 5:** `git commit -m "Moving to the helper: one backup, taken over in one step"`

### Task 11: Das fertige Programm und seine Veröffentlichung

**Files:**
- Create: `helper/build.mjs` (`npm run helfer:bauen`), `helper/sea-config.json`, `helper/mac/Info.plist`, `helper/mac/entitlements.plist`
- Create: `.github/workflows/helfer.yml`
- Modify: `.github/workflows/ci.yml` (Helfer-Tests laufen mit `npm test` ohnehin; zusätzlich Bau-Rauchtest auf Linux)
- Create: `docs/HELFER.md` (Deutsch und Englisch: Herunterladen, Mac, Windows mit SmartScreen-Anleitung und Bild `docs/readme/smartscreen.svg`, Beenden, was der Helfer darf und was nicht)
- Modify: `README.md`, `docs/ANLEITUNG.md`, `docs/HOW_IT_WORKS.md`

**Interfaces / Ablauf:**
- `helper/build.mjs`: Seite mit `make({ helper: "__KEY__" })` erzeugen, `helper/main.js` mit esbuild als eine CommonJS-Datei bündeln (Seite und pdf.js eingebettet), Node-SEA-Blob erzeugen, in eine Kopie des laufenden `node` einsetzen (`postject`). Mac: `.app`-Bündel (`Contents/MacOS/myai-helfer`, `Info.plist`, Symbol). Ausgabe in `dist/` (in `.gitignore`).
- Selbsttest des Programms: `--selbsttest` startet auf einem freien Port, ruft `/` und `/api/hello` auf und beendet sich mit 0 – damit prüft die CI jedes gebaute Programm.
- `.github/workflows/helfer.yml`: startet **nur** bei einem Tag `helfer-v*` oder von Hand (`workflow_dispatch`). Jobs: `macos-14` (Apple-Chip) und `macos-13` (Intel): bauen, Zertifikat aus `MACOS_CERT_P12`/`MACOS_CERT_PASSWORD` in einen Wegwerf-Schlüsselbund, `codesign --options runtime --entitlements … --timestamp`, `xcrun notarytool submit --wait` mit `APPLE_ID`, `APPLE_TEAM_ID`, `APPLE_APP_PASSWORD`, `xcrun stapler staple`, zip. `windows-latest`: bauen, Selbsttest, zip. Letzter Job: Entwurf eines GitHub-Release mit den drei Dateien und Prüfsummen (`draft: true` – veröffentlichen tut Darko selbst). Ohne Secrets bricht der Mac-Job mit einer klaren Meldung ab.

- [ ] **Step 1:** Test `test/helper/build.test.js` (nur wenn `MYAI_BUILD=1`, sonst übersprungen): `npm run helfer:bauen` erzeugt ein Programm, `--selbsttest` endet mit 0.
- [ ] **Step 2:** Lokal auf dem Mac bauen (unsigniert) und `--selbsttest` sowie einen echten Start prüfen.
- [ ] **Step 3:** Workflow schreiben; `actionlint` (falls vorhanden) oder sorgfältiges Lesen. **Kein** Push, kein Tag – das echte Signieren läuft erst, wenn Darko die Secrets einträgt und einen Tag setzt.
- [ ] **Step 4:** Dokumentation; Zahlen und Größen aus dem lokalen Bau übernehmen.
- [ ] **Step 5:** `git commit -m "The helper as a program for Mac and Windows"`

### Task 12: Im Browser prüfen

**Files:** keine (nur bei Fehlern Fixes in den betroffenen Dateien).

- [ ] **Step 1:** `npm run build`; `MyAi.html` per `file://` öffnen: Policy `connect-src 'none'` (Konsole: `fetch` scheitert), Knopf „Mit Helfer weitermachen“ lädt die Sicherung.
- [ ] **Step 2:** `npm run helfer -- --no-open`; `http://127.0.0.1:4601/` öffnen → „Sicherung übernehmen“ → KIs da, antworten wie vorher.
- [ ] **Step 3:** Lokale Testseite (kleiner Server mit 5 Seiten, eine mit `<script>alert(1)</script>` und `<img onerror>`) crawlen – dafür startet der Helfer im Testmodus mit `--heimnetz-erlauben` (nur Entwicklung, im fertigen Programm nicht vorhanden): Fortschritt sichtbar, Abbrechen wirkt, Einträge mit URL, kein Dialog geht auf. Training, dann eine Frage aus der Seite → Antwort mit Adresse als Quelle.
- [ ] **Step 4:** PDF hineinziehen → Einträge, Antwort daraus. Selbstlern-Modus mit falscher Wikipedia (Testmodus) einschalten → Funde in „Gelernt – bitte prüfen“, einer übernommen, einer verworfen; `entries` wächst nur um den übernommenen.
- [ ] **Step 5:** Von außen anklopfen: in der Konsole einer anderen Seite (`http://localhost:4600`) `fetch("http://127.0.0.1:4601/api/hello")` → scheitert (kein CORS, kein Schlüssel). Handygröße und Englisch kurz prüfen. `npm test`, `npm run check`, `git commit` falls Fixes.
