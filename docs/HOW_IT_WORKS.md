# How MyAi works

Everything below happens in one browser tab. There is no server part.

## The net

[`src/brain/net.js`](../src/brain/net.js) is a plain feed-forward network written by hand: one
layer that takes a list of active inputs, one or two layers of ReLU neurons, a softmax at the
end. It learns with backpropagation and Adam. A test compares the computed gradients with
measured slopes, so the maths is checked and not assumed.

| Ability     | What goes in                                                                | Neurons  | What comes out                        |
| ----------- | --------------------------------------------------------------------------- | -------- | ------------------------------------- |
| Answers     | Words, word pairs and three-letter pieces, hashed to 4,096 inputs           | 64       | One value per topic, plus "none"      |
| Recognising | A 64 × 64 picture as 12 × 12 colours and 8 × 8 cells of edge directions     | 64       | One value per thing                   |
| Writing     | The last 18 characters                                                      | 128 + 64 | One value per character               |
| Remembering | A question or a passage, coded like Answers into 4,096 inputs               | 256 + 64 | 128 numbers: a place in a space of meaning |

### Answers

Three-letter pieces are why typos survive: "mcuh" still shares enough with "much". While
practising, letters are dropped and swapped on purpose. An extra class made of everyday
sentences that belong to no topic teaches the net to say "none of these". On top of that, an
answer is only given when enough of the telling words in the question have been seen before.

The AI picks one of the answers you wrote. It never makes one up.

"What decided it" is computed by leaving out each word once and measuring how far the
certainty drops.

### Recognising

There is no pre-trained vision model inside. The net only ever sees your pictures, moved,
tilted, zoomed, mirrored and relit at random. That is enough for drawings, for objects in front
of the same background or for poses. It is not enough to recognise any cup in any kitchen.

### Writing

The net predicts the next character, again and again. It has no notion of facts. "Imagination"
is the sampling temperature: low values take the likeliest character, high values take risks.
A small net can repeat whole passages of its text, so treat a shared writer like the text itself.

### Remembering

*Know you* keeps everything you tell it as entries: answers to the questions about you, notes
and text files. Each entry is cut into passages of at most 600 characters. Its net does not pick
a class. It turns any text into 128 numbers, a place in a space of meaning, and learns that a
question and the passage it belongs to should lie close together (contrastive learning):

- From every passage it makes its own practice questions: one of its sentences or a short run of
  its words, with letters dropped or swapped.
- Half of the time a word is swapped for one that means the same. These come from a small
  hand-written list in [`src/brain/lexicon.js`](../src/brain/lexicon.js): everyday word groups,
  about 150 each in German and English. That list is the only knowledge in it that you did not
  give it. The net itself starts from random numbers and is trained only on your memory.
- In each step 16 passages are drawn. Each question is pulled towards its own passage and pushed
  away from the 15 others, with a softmax over their similarities.
- Every *That is wrong* with the right place becomes a training pair of its own that comes round
  again and again.

When you ask, two sides vote: a keyword search (BM25 on the same words and pieces, so typos are
forgiven) and the net, which finds passages that mean the same in other words. The keyword side
leads; the net settles what keywords alone cannot tell apart. It only answers when enough of the
telling words in your question occur in its memory at all, and when the best passage fits well
enough. Then it shows the sentences that fit best, from up to three entries, each with the entry
and date it comes from.
Otherwise it says "I don't know that yet" and keeps the question as an open question.

It never writes an answer of its own. On the built-in sample person it finds the right entry for
11 of 15 questions asked in other words (keywords alone: 10), and for all 15 once the four misses
have been corrected. Eight questions written later, to check the word list was not made for the
first ones, are answered 5 of 8. In English the same four figures are: 9 of 15 reworded, 8 of 15 with keywords only, 14 of 15 after corrections, and 4 of 8 held-out. Answering freely in its own words
needs a language model; that is planned for a later stage.

After every lesson it asks itself one check question per entry and tells you how many it can
answer, and how many it could before when that changed.

## The exam

If a topic or thing has at least five examples, about a fifth of them are held back. *Know you*
makes one fixed question for a fifth of its passages, apart from its practice questions, and is
tested on those. After 85 %
of the training the net is tested on them once, and that is the number you see. Then they join
the remaining training, so nothing you taught is wasted.

The percentage during training is something else: the share of your own examples, slightly
altered, that are answered correctly with more than 60 % certainty.

## What is real on screen, and what is staging

| On screen                            | Where it comes from                                                             |
| ------------------------------------ | ------------------------------------------------------------------------------- |
| 64 bright cells                      | The neurons of the last hidden layer                                            |
| Threads and their brightness         | The strongest weights of the net, updated about eight times a second            |
| Warm or cold threads                 | Positive or negative weights                                                    |
| Cells lighting up                    | Their activation for your last input                                            |
| Names on the surface                 | The outputs of the net                                                          |
| Dust gathering, cold turning to warm | The share of examples that sit                                                  |
| The brain shape, film grain, glow    | Staging                                                                         |
| The speed                            | Staging: the first steps run in slow motion. *Fast-forward* shows the true speed |

## Files

A `.myai.json` backup holds everything you taught plus the trained net, one byte per weight.
Files are checked field by field before they are used, and taught text is only ever shown as
text, never as markup.

"As a finished page" wraps the same data into a copy of the whole app.

Version 3 of the file adds entries read from the web (with their address), the settings for
learning by itself and the finds still waiting to be checked. Versions 1 and 2 still open. A backup
for moving to the helper (`.myai-sicherung.json`) holds every AI; each is checked on its own, and a
damaged one is left out whole.

## The helper

The optional [helper](HELFER.md) is a small Node program. It serves MyAi itself, so the page and
the helper share one origin (`http://127.0.0.1:4601`) and no CORS is needed. The page it serves
carries a random key, new at every start; every request under `/api/` must bring it, and the Host
and Origin headers must name that address, which defeats DNS rebinding. A `file://` page has the
origin `null`, which every local file shares; that is why the file version cannot use the helper.

Every request to the web goes through one fetcher: it reads `robots.txt` (RFC 9309), waits at
least a second between two requests to one host across all jobs, follows at most five redirects
and checks each, takes only HTML and plain text up to 2 MB, and refuses addresses in the home
network, also when a name or a redirect leads there. The text of a page is taken out by a small
tolerant parser of its own: menus, scripts and forms are left out, an article is preferred to the
rest. PDFs are read with pdf.js in memory.

Learning by itself is driven by the page, not the helper: only while MyAi is open, at most every
six hours. The helper looks the questions up on Wikipedia through its API and follows at most three
fitting links per allowed site. The page keeps from each result only the passages that the keyword
search finds for the question, and puts them on a list a person checks.

## Source

```text
src/brain/     the net, the four abilities, the lesson and the background worker
src/being/     the figure: point clouds, shaders, anatomy of the real net
src/ui/        page helpers, camera and drawing pad, storage, sound
src/lang/      German and English
src/samples.js ready-made lessons
src/app.js     the screens
src/screens/   "Know you" and the chapter "How does an AI work?"
src/shell.js   the page around it all, including the security policy
build.mjs      packs everything into MyAi.html
helper/        the optional helper (see HELFER.md)
```
