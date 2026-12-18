# Der Helfer

*English below.*

MyAi läuft als eine einzige Datei im Browser und schickt nichts ins Netz. Das bleibt so. Der **Helfer** ist
ein kleines Programm auf deinem Rechner, das MyAi drei Dinge zusätzlich beibringt:

- **Webseiten lesen**, die du angibst: eine Seite oder eine ganze Website.
- **PDFs lesen.**
- **Selbst dazulernen:** Sie sucht bei Wikipedia und auf Websites, die du erlaubst, nach Antworten auf ihre offenen Fragen.
  Was sie findet, landet in **Gelernt – bitte prüfen**. Erst wenn du es übernimmst, kommt es in ihr Gedächtnis.

Mit dem Helfer öffnet sich MyAi unter `http://127.0.0.1:4601/`. Diese Adresse gibt es nur auf deinem Rechner.

## Herunterladen und starten

Lade die Datei für deinen Rechner von der [Release-Seite](https://github.com/darkooom/MyAi/releases/latest) und pack sie aus.

**Mac:** `MyAi-Helfer-mac-arm64.zip` für Macs mit Apple-Chip (ab 2020), `-x64.zip` für ältere Macs mit Intel.
Zieh **MyAi Helfer** in den Ordner *Programme* und öffne es mit einem Doppelklick. MyAi öffnet sich im Browser.
Der Helfer ist von Apple geprüft (notarisiert). Er läuft im Hintergrund, ohne Fenster.

**Windows:** `MyAi-Helfer-windows-x64.zip`. Doppelklick auf **MyAi-Helfer.exe**. Weil das Programm noch nicht
signiert ist, zeigt Windows beim ersten Start eine blaue Warnung:

![Erst „Weitere Informationen“, dann „Trotzdem ausführen“](readme/smartscreen.svg)

1. Klick auf **Weitere Informationen**.
2. Klick auf **Trotzdem ausführen**.

Das musst du nur beim ersten Mal tun. Danach öffnet sich ein kleines schwarzes Fenster („MyAi Helfer läuft“) und MyAi im Browser.
Lass das schwarze Fenster offen, solange du MyAi benutzt.

## Beenden

- In MyAi auf der Startseite: **Helfer beenden**.
- Windows: das schwarze Fenster schließen.
- Ist er schon aus, sagt MyAi beim nächsten Lesen: „Der Helfer antwortet nicht.“ Starte ihn einfach wieder.

## Umziehen aus der Datei-Version

Deine KIs liegen im Speicher des Browsers, getrennt nach Adresse. Die Datei-Version und die Helfer-Version
sehen deshalb nicht dieselben KIs. So nimmst du sie mit:

1. In der Datei-Version (`MyAi.html`): **Mit Helfer weitermachen** → **Sicherung speichern**. Das ist eine Datei mit allen deinen KIs.
2. Helfer herunterladen und starten.
3. In der Helfer-Version: **Sicherung übernehmen** und die Datei wählen.

## Was der Helfer darf und was nicht

- Er antwortet nur der Seite, die er selbst ausgeliefert hat. Sie trägt einen Zufallsschlüssel, den er bei jedem Start neu erzeugt.
  Andere Webseiten in deinem Browser können ihn nicht ansprechen, auch nicht mit Tricks über Namen, die auf deinen Rechner zeigen.
- Er liest nur Seiten, die du angibst, oder beim Selbstlernen Wikipedia und die Websites, die du erlaubt hast.
- Er hält sich an `robots.txt`, fragt jede Website höchstens einmal pro Sekunde und liest höchstens 500 Seiten pro Auftrag
  (beim Selbstlernen 30 pro Lauf).
- Er liest nichts in deinem Heimnetz: keine Router, keine Drucker, nichts auf `192.168.…` oder deinem eigenen Rechner.
- Er speichert nichts Persönliches. Dein Gedächtnis bleibt im Browser; PDFs und gelesene Seiten liegen nur im Arbeitsspeicher, bis MyAi sie abgeholt hat.
- Selbstlernen ist ausgeschaltet, bis du es einschaltest, und läuft nur, solange MyAi offen ist: beim Öffnen, wenn die letzte Suche länger als eine Stunde her ist, und dann höchstens alle sechs Stunden.

## Für Entwickler

```bash
npm run helfer          # startet den Helfer aus dem Quelltext und öffnet MyAi
npm run helfer:bauen    # baut das Programm nach dist/ (Mac: auch „MyAi Helfer.app“)
```

Nur zum Entwickeln: `npm run helfer -- --heimnetz-erlauben` liest auch Seiten auf deinem Rechner (lokale Testseiten),
`--wikipedia=http://127.0.0.1:…` setzt eine Ersatz-Wikipedia ein. Im fertigen Programm gibt es beides nicht.

```text
helper/server.js   die Tür: liefert MyAi aus, prüft Schlüssel, Host und Origin
helper/fetch.js    der einzige Weg nach draußen: robots.txt, Abstand je Host, Grenzen, kein Heimnetz
helper/extract.js  der Haupttext einer Seite, ohne Browser
helper/crawl.js    eine Seite oder eine Website lesen
helper/learn.js    Wikipedia und erlaubte Websites durchsuchen
helper/pdf.js      PDFs lesen (pdf.js)
helper/jobs.js     Aufträge mit Fortschritt und Abbruch
helper/build.mjs   das Programm bauen
```

### Veröffentlichen

Der Workflow `.github/workflows/helfer.yml` baut für Mac (Apple-Chip und Intel) und Windows, wenn ein Tag `helfer-v…` gesetzt
oder er von Hand gestartet wird. Er legt nur einen **Entwurf** eines Release an; veröffentlichen tut ein Mensch.

Für die Mac-Signatur braucht er diese Repository-Secrets (Settings → Secrets and variables → Actions):

| Secret                 | Inhalt                                                                 |
| ---------------------- | ---------------------------------------------------------------------- |
| `MACOS_CERT_P12`       | Zertifikat „Developer ID Application“ samt Schlüssel als .p12, base64-kodiert (`base64 -i cert.p12`) |
| `MACOS_CERT_PASSWORD`  | Passwort der .p12-Datei                                                |
| `APPLE_ID`             | Apple-ID des Entwickler-Kontos                                         |
| `APPLE_TEAM_ID`        | Team-ID (10 Zeichen, developer.apple.com → Membership)                 |
| `APPLE_APP_PASSWORD`   | App-spezifisches Passwort für die Notarisierung (appleid.apple.com)    |

Fehlt eines, bricht der Mac-Teil mit einer klaren Meldung ab. Zugangsdaten gehören nie ins Repository.
Windows bleibt vorerst unsigniert; ein Code-Signing-Zertifikat lässt sich später im Windows-Teil ergänzen.

---

# The helper

MyAi runs as a single file in the browser and sends nothing to the network. That stays so. The **helper** is a small
program on your computer that adds three things: **reading web pages** you name (one page or a whole site),
**reading PDFs**, and **learning by itself** from Wikipedia and from websites you allow. What it finds by itself waits in
**Learnt – please check** until you take it over.

With the helper, MyAi opens at `http://127.0.0.1:4601/`, an address that exists only on your computer.

**Download** the file for your computer from the [release page](https://github.com/darkooom/MyAi/releases/latest).
*Mac:* `arm64` for Apple chips, `x64` for Intel; move **MyAi Helfer** to *Applications* and double-click it. It is notarized
by Apple and runs in the background. *Windows:* double-click **MyAi-Helfer.exe**. It is not signed yet, so Windows warns
on the first start: click **More info**, then **Run anyway** (see the picture above). Keep the small black window open while you use MyAi.

**Stop it** with **Stop the helper** on MyAi's start page, or by closing the black window on Windows.

**Moving from the file version:** in `MyAi.html` choose **Continue with the helper** → **Save a backup**; start the helper and
choose **Take over a backup**.

**What it may do:** it answers only the page it served itself (a random key, new at every start, plus Host and Origin
checks), reads only what you name or allow, obeys `robots.txt`, asks each site at most once a second, never reads anything
in your home network, and stores nothing personal. Learning by itself is off until you switch it on and runs only while MyAi is open.

For developers and releasing, see the German section above: commands, files, and the secrets the release workflow needs.
