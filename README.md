<p align="center">
  <img src="docs/readme/hero.webp" alt="MyAi: train your own AI and watch it come to life. No account, no cloud, no prior knowledge." width="100%">
</p>

<p align="center">
  <a href="https://github.com/darkooom/MyAi/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/darkooom/MyAi/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="One file, about 225 KB" src="https://img.shields.io/badge/One%20file-225%20KB-ffbe78">
  <img alt="Runtime dependencies: none" src="https://img.shields.io/badge/Runtime%20dependencies-none-4c8b9b">
  <img alt="Works offline" src="https://img.shields.io/badge/Works-offline-4c8b9b">
  <img alt="Languages: English and German" src="https://img.shields.io/badge/Language-English%20%C2%B7%20Deutsch-1b343c">
  <a href="LICENSE"><img alt="License: Apache-2.0" src="https://img.shields.io/badge/License-Apache--2.0-blue"></a>
</p>

<p align="center">
  <a href="#quick-start"><b>Quick start</b></a>
  &nbsp;·&nbsp;
  <a href="#four-things-it-can-learn"><b>What it learns</b></a>
  &nbsp;·&nbsp;
  <a href="#is-it-really-learning"><b>Is it real?</b></a>
  &nbsp;·&nbsp;
  <a href="docs/HOW_IT_WORKS.md"><b>How it works</b></a>
  &nbsp;·&nbsp;
  <a href="docs/WIE_KI_FUNKTIONIERT.md"><b>Wie funktioniert eine KI?</b></a>
  &nbsp;·&nbsp;
  <a href="docs/ANLEITUNG.md"><b>Deutsche Anleitung</b></a>
</p>

<br>

Everyone talks about AI. Hardly anyone has ever made one.

**MyAi lets anybody train a real neural network, without knowing what that is.** You give it a
few examples in plain words, press one button and watch a cloud of dust turn into a mind. A
minute later you can talk to it, correct it and hand it to a friend as a single file.

<p align="center">
  <img src="docs/readme/learning.webp" alt="A complete lesson: dust drifts in the dark, the percentage climbs, threads grow, the dust gathers into a glowing brain, and the finished AI answers a question with a typo in it" width="100%">
</p>

<p align="center"><sub>A complete lesson, played at about double speed. Every percentage, thread and spark comes from the net that is training at that moment.</sub></p>

## Quick start

1. Download **[MyAi.html](MyAi.html)** (on the next page: *Download raw file*).
2. Double-click it.

That is all. No installation, no account, no internet connection. Press **Watch one learn first**
if you would rather see it happen before you try it yourself, or **How does an AI work?** for seven
short scenes that explain what goes on inside.

## Four things it can learn

<table>
  <tr>
    <td width="50%" valign="top">
      <b>Give answers</b><br>
      Write down a few ways people ask something, and what the answer is. It understands new wordings and typos, and says so when nobody has taught it something.
    </td>
    <td width="50%" valign="top">
      <b>Recognise things</b><br>
      Hold something up to the camera, choose photos or draw. One click takes twenty pictures. After that it tells you live what it sees.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <b>Write text</b><br>
      Give it something to read. It starts with a jumble of letters, finds syllables, then words, then sentences in the style of your text.
    </td>
    <td valign="top">
      <b>Know you</b><br>
      Answer questions about yourself, write notes, add text files. A guided path shows the next step. It answers with sentences from your own entries, says where they come from, and admits when it does not know.
    </td>
  </tr>
</table>

## Product tour

### No empty page

Four abilities, described in one sentence each. The figure takes the form of whatever you point
at: a voice, an eye or handwriting.

<img src="docs/readme/start.webp" alt="Start screen with three choices; a large glowing eye made of points looks at the visitor" width="100%">

### Training is a scene, not a progress bar

The picture goes widescreen and subtitles explain in plain words what is going on. At the lower
right you see what the half-trained AI comes up with at that moment.

<img src="docs/readme/film.webp" alt="Training in widescreen: 79 percent, subtitle 'The first syllables', and a sample of half-finished words" width="100%">

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/readme/teach.webp" alt="Teaching view with a topic, example questions and the answer" width="100%">
      <p align="center"><b>Teach</b><br><sub>Questions in, answer below. The subtitle always says what is still missing</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/readme/talk.webp" alt="Conversation in which the AI answers two questions and admits that it does not know the third" width="100%">
      <p align="center"><b>Talk</b><br><sub>Shows how sure it is and which word decided it. Wrong? Two clicks and it has learnt</sub></p>
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="docs/readme/see.webp" alt="A hand-drawn star is recognised while the matching cells light up" width="100%">
      <p align="center"><b>See</b><br><sub>Drawings, photos or the camera, recognised while you move</sub></p>
    </td>
    <td valign="top">
      <img src="docs/readme/write.webp" alt="The AI writes horoscopes letter by letter, with a slider for imagination" width="100%">
      <p align="center"><b>Write</b><br><sub>Letter by letter, with a slider from careful to wild</sub></p>
    </td>
  </tr>
</table>

### Give it away

<img src="docs/readme/share.webp" alt="Sharing dialog with two options: as a finished page and as a backup" width="100%">

**As a finished page** wraps your AI into one HTML file that opens with a double click and works
right away. **As a backup** keeps everything you taught it, so that you can continue later.

### On the phone too

<p align="center">
  <img src="docs/readme/phone.webp" alt="MyAi on three phones: start, training and conversation" width="100%">
</p>

<sub>All pictures are filmed from the running app with its built-in examples and can be recreated
with <code>npm run pictures</code>.</sub>

## Is it really learning?

Yes. There is no hidden service and no ready-made model inside. The net starts with random
numbers and learns only from what you give it.

One honest addition: **Know you** ships with a small hand-written list of everyday words that
belong together, about 150 groups each in German and English ("job, work, profession"). The net
is still trained from zero and only on your memory; the list only lets it practise with related
words, so that "What kind of work do you do?" can find your note about your job.

```mermaid
flowchart LR
    YOU["Your examples"] --> MIX["Altered on purpose<br/>typos, tilt, light"]
    MIX --> NET["Neural net<br/>in your browser"]
    NET -- "guess" --> CHECK{"Right?"}
    CHECK -- "shift the connections a little" --> NET
    NET --> EXAM["Exam<br/>examples it has never seen"]
    EXAM --> ALIVE["Talk · see · write"]
    ALIVE -- "that is wrong" --> YOU
```

The figure is the instrument panel. The bright points are the 64 neurons of the last layer, the
threads are the strongest real weights, and after a question the cells that light up are the ones
that fired. The dust gathers as your examples start to sit. Brain shape, glow and film grain are
staging, and so is the tempo: the first steps run in slow motion, *Fast-forward* shows the true
speed. [The full list](docs/HOW_IT_WORKS.md#what-is-real-on-screen-and-what-is-staging) is in the docs.

| Built-in example | Examples       | Trainable numbers | Pure computing time¹ | Result                                                    |
| ---------------- | -------------- | ----------------: | -------------------: | --------------------------------------------------------- |
| Ice cream parlour | 32 questions   |           262,598 |              ≈ 0.5 s | Built-in exam: 3 of 6 wordings it had never seen²         |
| Doodles          | 48 drawings    |            60,740 |                ≈ 4 s | 144 of 144 new drawings from the same generator           |
| Horoscopes       | 12,389 letters |           100,775 |               ≈ 10 s | Over 80 % real words from the text (checked by a test)    |
| Sample person    | 40 entries     |         1,073,600 |                ≈ 9 s | Questions in other words: 11 of 15 (English 9), after correcting the misses 15 of 15 (English 14)³ |

<sub>¹ Node.js 24 on an Apple-silicon Mac. ² A handful of examples is not much. More wordings per topic are what helps, and the app says so. ³ Keyword search alone finds 10 of 15 (English 8). Eight more questions, written only after the word list was finished, are answered 5 of 8 (English 4), before and after the corrections: a correction helps questions like it, not every question.</sub>

## What it cannot do

- It is not ChatGPT. It knows nothing about the world, only what you showed it.
- It does not invent answers. In a conversation it picks one of the answers you wrote. *Know
  you* shows sentences from your own entries, always with the entry and date they come from.
- *Know you* understands questions in other words only partly at first. It gets better with
  every *That is wrong*. It does not yet answer freely in its own words.
- It recognises your cup on your table, not every cup in the world.
- It writes in the style of your text, without any idea whether the content is true.

That is the point: at this size you can see where an AI gets its knowledge from, and where it ends.

**Coming later**, as an outlook and without a date: a small helper program on your computer that
can read web pages you choose and look up open questions for you to check, and after that an own
small language model, trained on your memory, that answers in its own words and still names its
sources.

## Privacy

Your texts, drawings and pictures stay on your device. This is enforced, not just promised: the
page carries a [security policy](src/shell.js) with `connect-src 'none'`, so the browser blocks
any request it might try to make. There is no telemetry and no web font from elsewhere. Camera
pictures are reduced to 64 × 64 pixels before they are stored.

The [helper](docs/HELFER.md) is an optional small program that lets *Know you* read web pages and
PDFs and look things up by itself. It serves MyAi at `http://127.0.0.1:4601/`, where the page may
talk to the helper and nothing else (`connect-src 'self'`); the helper answers only that page,
obeys `robots.txt`, never reads anything in your home network and stores nothing personal. Without
it, `MyAi.html` stays exactly as closed as described above.

When you pass on a finished page, the dialog tells you what is inside. A writing AI can repeat
passages from the text it has read, so do not share one that has read your diary. A finished page
of *Know you* contains everything it knows about you, and the app asks before saving it.

## For developers

Plain JavaScript, WebGL 2 and Web Workers. Requirements: Node.js 22 or newer.

```bash
git clone https://github.com/darkooom/MyAi.git
cd MyAi
npm install
npm run dev        # http://localhost:4600, rebuilds on every change
```

| Command            | Purpose                                                             |
| ------------------ | ------------------------------------------------------------------- |
| `npm run build`    | Pack everything into `MyAi.html`                                    |
| `npm test`         | Train all four abilities for real and check what they can do        |
| `npm run check`    | Make sure `MyAi.html` matches the source                            |
| `npm run pictures` | Film the README pictures again (needs Chrome, ffmpeg, WebP tools)   |
| `npm run helfer`   | Start the [helper](docs/HELFER.md) from the source and open MyAi in it |
| `npm run helfer:bauen` | Build the helper as a program of its own into `dist/`           |

```text
src/brain/    the neural net, written by hand, and the four abilities
src/being/    the figure: point clouds, shaders, anatomy of the real net
src/ui/       camera, drawing pad, storage, sound
src/lang/     English and German
src/screens/  "Know you", the web and learning by itself, "How does an AI work?"
helper/       the optional helper: serves MyAi, reads pages and PDFs, looks things up
test/         lessons with an exam, damaged files that must be refused, the helper against local test sites
```

Want it in your language? Copy `src/lang/en.js`, translate it and open a pull request. See
[CONTRIBUTING.md](CONTRIBUTING.md).

## Browsers

Current versions of Chrome, Edge, Safari and Firefox should run it; so far it has been tested in
Chrome on macOS, on desktop and phone sizes. Without WebGL 2 the figure is missing and everything
else still works. *Reduced motion* in the system settings is respected.

## License

[Apache License 2.0](LICENSE). The embedded typefaces
[Michroma](https://github.com/googlefonts/Michroma-font) and
[Instrument Sans](https://github.com/Instrument/instrument-sans) are licensed under the SIL Open
Font License 1.1.
