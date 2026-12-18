# Design: Eine eigene KI, die dich kennt

Stand 18.12.2026 · Entscheidungen von Darko sind als solche markiert, alles andere ist ein Vorschlag (Claude).

## Warum

MyAi zeigt heute, *dass* ein Netz lernt, aber keine der drei Fähigkeiten ist im Alltag brauchbar:
die Antwort-KI wählt nur vorgeschriebene Antworten, die Schreib-KI ahmt Buchstaben nach.
Ziel (Darko): Jeder soll sich eine **eigene KI aufbauen, die ihn kennt**, sie Schritt für Schritt
füttern, verstehen, wie sie funktioniert, und sie soll **selbst im Internet nachlesen und dazulernen**.

## Ziele

1. Neue Fähigkeit **„Meine KI“**: ein persönliches Gedächtnis, das Fragen mit Fundstelle beantwortet.
2. Eine geführte **Schritt-für-Schritt-Anleitung** in der App: was man ihr gibt, was daraus wird.
3. Ein Kapitel **„Wie funktioniert eine KI?“**, das am echten Netz auf dem Bildschirm erklärt.
4. **Crawlen** von Webseiten, die man angibt, und ein **Selbstlern-Modus**.
5. Ein **eigenes Sprachmodell**: ein kleines offenes Modell, auf dem Gedächtnis nachtrainiert, das frei redet.
6. Läuft auf **Mac und Windows** (Entscheidung Darko, 18.12.2026).

## Nicht-Ziele

- Kein Cloud-Dienst, kein Konto, keine Telemetrie.
- Kein Modell von null, das mit ChatGPT mithält. Stufe 3 setzt auf ein vortrainiertes Modell.
- Keine allgemeine Websuche über Google-Scraping (Nutzungsbedingungen, bricht ständig).
- Linux und Handys für Stufe 2/3 nicht im ersten Wurf (Stufe 1 läuft überall, wo die App läuft).

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch läuft)

- Sie behauptet Dinge ohne Quelle und man kann nicht nachprüfen, woher sie es hat.
- Daten verlassen das Gerät, ohne dass der Mensch es bewusst ausgelöst hat.
- Eine fremde Webseite kann den lokalen Helfer ansprechen und das Gedächtnis auslesen.
- Der Selbstlern-Modus schreibt ungeprüft Unsinn aus dem Netz ins Gedächtnis.
- Ein „0815-Mensch“ bleibt an Terminal, Python oder Treibern hängen, ohne zu wissen, was er tun soll.

## Ansätze

| Ansatz | Was es bringt | Was es kostet |
| --- | --- | --- |
| **A: Gedächtnis** (eigenes Netz + Suche, im Browser) | offline, von null gelernt, Quelle zu jeder Antwort | redet nicht frei, setzt Antworten aus gefundenen Sätzen zusammen |
| **B: kleines Sprachmodell nachtrainieren** (LoRA, lokal) | redet frei, im eigenen Ton | Download ~1–3 GB, Helfer-Programm, Grafikkarte hilft sehr |

**Entscheidung Darko: beides.** Vorschlag Claude, so umgesetzt: drei Stufen, die aufeinander aufbauen.
Das Gedächtnis aus A ist die Grundlage, aus der B lernt und auf die B bei Fakten zugreift.

Für B auf Mac *und* Windows erwogen:
- **MLX** (nur Apple) – schnell auf dem Mac, fällt für Windows weg.
- **Unsloth** – schnell, aber auf Windows nur über WSL/Nvidia sinnvoll, zickig.
- **PyTorch + Hugging Face PEFT** (Vorschlag) – ein einziger Code-Weg: Apple-Chip (MPS), Nvidia (CUDA), sonst CPU.
  Langsamer als MLX, aber eine Codebasis für beide Systeme.

## Stufe 1 – „Meine KI“: das Gedächtnis (Browser, offline)

**Füttern.** Vier Arten von Futter, jede ein Eintrag mit Herkunft und Datum:
- *Über mich*: kurze Fakten („Ich heiße Darko“, „Ich trinke Kaffee schwarz“). Geführter Fragebogen mit
  ~15 Startfragen (Name, Arbeit, Familie, Vorlieben, Ziele), überspringbar.
- *Notizen*: freier Text.
- *Dateien*: .txt, .md, .pdf (PDF-Text im Browser auslesen; Builder wählt die Bibliothek, sie muss in die Ein-Datei passen
  oder als optionaler Teil nachgeladen werden – **keine** Netzverbindung).
- *Aus dem Netz* (erst mit Stufe 2).

Alles wird in Abschnitte von etwa 2–5 Sätzen zerlegt.

**Das eigene Modell (echtes Training).** Ein „Bedeutungs-Netz“ (Encoder): gehashte Wörter, Wortpaare und
Drei-Buchstaben-Stücke wie heute (`talk.encode`) → 256 ReLU → 128 Zahlen. Es lernt, dass ein Satz und der Abschnitt,
aus dem er stammt, nah beieinander liegen (selbstüberwacht: zufällige Sätze/Wortfenster eines Abschnitts als Ersatz-Frage,
die übrigen Abschnitte im Stapel als Gegenbeispiele, Softmax über die Ähnlichkeiten). Rückmeldungen „Stimmt / Stimmt nicht“
werden zusätzliche Trainingspaare. Das läuft im vorhandenen Worker und mit dem vorhandenen Film (Staub → Gehirn).
`net.js` bekommt dafür einen zweiten Trainingsweg (Gradient von außen statt Softmax-Klasse); Gradiententest wie bisher.

**Antworten.** Frage → Kandidaten über Stichwortsuche (BM25 auf denselben Merkmalen, typo-fest) und Bedeutungs-Netz,
gemischt → beste Abschnitte → die passendsten 1–3 Sätze werden als Antwort gezeigt, **immer mit Quelle** (Eintrag, Datum, ggf. URL).
Unter einer Schwelle: „Weiß ich nicht“ – und die Frage landet auf der Liste „Offene Fragen“ (Futter für den Selbstlern-Modus).
„Stimmt nicht“ → Auswahl der richtigen Stelle oder „Richtige Antwort eintippen“ (wird zu einem *Über-mich*/Notiz-Eintrag).

**Anleitung in der App.** Ein Pfad aus 6 Schritten mit Fortschrittsanzeige, jeder Schritt sagt, *was* zu tun ist und *was es bewirkt*:
1. Name geben · 2. Fragebogen „Über mich“ · 3. Notiz oder Datei hinzufügen · 4. Training (Film) · 5. Fragen stellen und korrigieren ·
6. Weiter füttern / Netz (Stufe 2) / eigenes Sprachmodell (Stufe 3). Nach jedem Schritt zeigt sie, was sich verändert hat
(z. B. „Jetzt kann sie 23 Fragen über dich beantworten, vorher 4“ – gemessen mit automatisch erzeugten Prüffragen).

**„Wie funktioniert eine KI?“** Ein Kapitel in der App (5–7 kurze Szenen) plus `docs/WIE_KI_FUNKTIONIERT.md`:
Neuron · Gewichte · Lernen als „Fehler zurückgeben“ · Training vs. Prüfung · Bedeutung als Ort im Raum (am eigenen Gedächtnis gezeigt) ·
Sprachmodelle sagen das nächste Wort voraus · Warum KIs erfinden und wie Quellen helfen. Jede Szene nutzt die echte Figur und echte Zahlen, wo möglich.

**Speichern.** Neue Art `kind: "me"` in IndexedDB und in der `.myai.json` (Version 2, Prüfung Feld für Feld wie heute).
„Als fertige Seite weitergeben“ für `me` warnt deutlich: enthält persönliche Daten.

## Stufe 2 – Helfer, Crawler, Selbstlern-Modus

**Helfer.** Node-Programm im selben Repo (`helper/`). Läuft auf `127.0.0.1:4601`, nur lokal.

**Verteilung (Entscheidung Darko, 18.12.2026): fertiges Programm zum Herunterladen**, ohne Node und ohne Terminal.
- Gebaut als eigenständiges Programm (Node „single executable application“ oder gleichwertig, Wahl des Builders) für
  macOS (Apple-Chip, optional Intel) und Windows x64, veröffentlicht auf GitHub Releases durch einen CI-Lauf.
- **Mac: signiert und notarisiert** mit Darkos bezahltem Apple-Developer-Konto (Developer ID). Zugangsdaten nur als
  CI-Geheimnisse, nie im Repo. Doppelklick startet den Helfer und öffnet die App im Browser.
- **Windows: zunächst unsigniert.** Die Anleitung zeigt mit Bild, wie man bei der SmartScreen-Warnung
  „Weitere Informationen → Trotzdem ausführen“ wählt. Ein Code-Signing-Zertifikat kann später ergänzt werden.
- Für Entwickler zusätzlich `npm run helfer` im Repo; ein npm-Paket ist nicht vorgesehen.

**Der Helfer liefert die App selbst aus** (Entscheidung Claude, nach Prüfung): Mit Helfer läuft MyAi unter
`http://127.0.0.1:4601/`, nicht als `file://`. Grund: Eine `file://`-Seite hat den Ursprung `null`, den jede lokale Datei teilt –
CORS könnte sie nicht von fremden Dateien unterscheiden, und Windows verliert beim Öffnen oft den `#`-Anker.
So ist der Helfer nur für Seiten von seinem eigenen Ursprung erreichbar (gleicher Ursprung, kein CORS nötig), zusätzlich prüft er
einen Zufallsschlüssel, den er beim Ausliefern in die Seite schreibt, sowie `Host`- und `Origin`-Kopf (gegen DNS-Rebinding).
Die Ein-Datei-Version (`file://`) bleibt für Stufe 1 voll nutzbar und behält `connect-src 'none'`.

**Umzug des Gedächtnisses.** IndexedDB ist je Ursprung getrennt. Die `file://`-Version bekommt den Knopf „Mit Helfer weitermachen“:
er lädt eine Sicherung herunter und erklärt den Start des Helfers; die Helfer-Version bietet beim ersten Start „Sicherung übernehmen“ an.
Danach ist die Helfer-Version der Ort für diese KI (Hinweis in der alten Version).

**Crawlen.** Man gibt eine Adresse an, wählt „nur diese Seite“ oder „diese Website, bis N Seiten“ (Standard 50, max. 500).
Der Helfer hält sich an robots.txt, wartet ≥1 s pro Anfrage je Domain, nimmt nur HTML/Text, zieht den Haupttext heraus
und schickt Abschnitte mit URL und Datum an die App. Fortschritt live sichtbar, jederzeit abbrechbar.

**Selbstlern-Modus.** Schalter, standardmäßig aus. Wenn an:
- Quellen: Fragen aus „Offene Fragen“ und Themen, die der Mensch als „Interessen“ markiert hat.
- Suche: Wikipedia (de/en, offizielle API) und die vom Menschen freigegebenen Websites. Weitere Suchdienste mit eigenem
  API-Schlüssel sind ein späterer Schritt, nicht im ersten Wurf.
- Grenzen: max. 30 Seiten pro Lauf; ein Lauf beim Öffnen der App und dann alle 6 Stunden, **solange die App offen ist**
  (Entscheidung Claude: der Helfer speichert keine persönlichen Daten auf der Platte, das Gedächtnis bleibt an einem Ort).
- **Nichts landet direkt im Gedächtnis.** Gefundenes kommt in „Gelernt – bitte prüfen“, mit Quelle; der Mensch übernimmt
  einzeln oder alle, oder verwirft. Übernommenes wird beim nächsten Training gelernt.

## Stufe 3 – Eigenes Sprachmodell

**Installation durch den Helfer.** `uv` (ein einzelnes Programm, Mac und Windows) richtet ein abgeschottetes Python mit
PyTorch, Transformers und PEFT ein. Die App zeigt vorher Größe und Dauer und fragt; ohne „Ja“ wird nichts geladen.

**Modell.** Standard *Qwen2.5-0.5B-Instruct* (Apache-2.0, ~1 GB). Auf Rechnern mit Apple-Chip ≥16 GB oder Nvidia ≥8 GB
wird *Qwen2.5-1.5B-Instruct* angeboten. Gerät: MPS → CUDA → CPU (CPU mit klarer Warnung zur Dauer).

**Trainingsdaten.** Aus dem Gedächtnis: (a) Über-mich-Fakten als Frage-Antwort-Paare, (b) Korrekturen,
(c) zu jedem Abschnitt 2–3 Fragen, die das Grundmodell selbst vorschlägt; der Mensch kann sie vor dem Training durchsehen.
Training mit LoRA, 1–3 Durchgänge, Fortschritt (Verlust, Beispielantworten) im selben Film wie heute.

**Reden.** Chat in der App über den Helfer. Vor jeder Antwort holt die App die passenden Abschnitte aus dem Gedächtnis
und gibt sie dem Modell mit; die Antwort zeigt die genutzten Quellen. Ohne Fundstelle soll es sagen, dass es raten würde.
Vergleichsknopf „vorher / nachher“ (Grundmodell gegen eigenes), damit man sieht, was das Training gebracht hat.

**Ablage.** Modell und LoRA-Bausteine liegen im Helfer-Ordner im Benutzerverzeichnis, nicht in der HTML-Datei.
Trainingsdaten schickt die App nur für die Dauer des Trainings, danach löscht der Helfer sie.

**Ohne Helfer** (Entscheidung Claude): Der Chat mit dem Sprachmodell zeigt „Helfer ist aus“ und antwortet mit Stufe 1
(Gedächtnis-Antworten), deutlich so gekennzeichnet. Weitergegebene Seiten enthalten nichts aus Stufe 3.

## Weitere Entscheidungen von Claude

- Alles zweisprachig Deutsch/Englisch wie bisher.
- Eine Person kann mehrere „Meine KI“ anlegen (wie heute mehrere KIs).

## Was der Builder entscheidet

- Genaue Abschnittsgröße, Mischung BM25/Netz, Schwellen – mit Tests gegen ein Beispiel-Gedächtnis festlegen.
- PDF-Bibliothek und Haupttext-Extraktion im Helfer.
- Feinheiten von UI und Texten im Stil der bestehenden App (ruhige Sprache, Untertitel, keine Fachwörter ohne Erklärung).
- Aufteilung in Commits; Stufen werden nacheinander geliefert, jede für sich nutzbar.

## Tests

- Stufe 1: Beispiel-Gedächtnis („Muster-Person“, ~40 Einträge) mit Prüffragen; das trainierte Netz muss die Stichwortsuche
  allein messbar schlagen. Gradiententest für den neuen Trainingsweg. Beschädigte v2-Dateien werden abgewiesen.
- Stufe 2: Crawler gegen einen lokalen Testserver (robots.txt, Grenzen, Abbruch); Anfragen ohne Schlüssel werden abgewiesen.
- Stufe 3: Rauchtest mit winzigem Modell auf CPU in der CI optional; echter Lauf manuell auf Mac und Windows.
