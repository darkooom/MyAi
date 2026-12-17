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

## The exam

If a topic or thing has at least five examples, about a fifth of them are held back. After 85 %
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

## Source

```text
src/brain/     the net, the three abilities, the lesson and the background worker
src/being/     the figure: point clouds, shaders, anatomy of the real net
src/ui/        page helpers, camera and drawing pad, storage, sound
src/lang/      German and English
src/samples.js ready-made lessons
src/app.js     the screens
src/shell.js   the page around it all, including the security policy
build.mjs      packs everything into MyAi.html
```
