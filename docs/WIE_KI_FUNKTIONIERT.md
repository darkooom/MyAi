# Wie funktioniert eine KI?

Dasselbe wie das Kapitel **Wie funktioniert eine KI?** in der App, nur zum Nachlesen und etwas
ausführlicher. Du brauchst kein Vorwissen. Alle Zahlen stammen aus MyAi selbst.

## 1. Ein Neuron

Ein Neuron ist eine winzige Rechnung. Es bekommt ein paar Zahlen, nimmt jede mit einem eigenen
Faktor mal, zählt alles zusammen und gibt das Ergebnis weiter. Ist die Summe kleiner als null,
gibt es null weiter. Das ist alles.

Ein einzelnes Neuron kann fast nichts. Erst viele zusammen, in Schichten hintereinander, können
etwas erkennen. In MyAi hat die letzte Schicht vor dem Ergebnis bei jeder KI 64 Neuronen. Das sind die hellen Punkte,
die du auf der Figur siehst.

## 2. Gewichte

Die Faktoren, mit denen ein Neuron seine Eingänge malnimmt, heißen **Gewichte**. Ein Gewicht sagt,
wie stark ein Signal durchkommt. Ein positives Gewicht verstärkt, ein negatives bremst. Auf der
Figur sind das die warmen und die kalten Fäden.

Eine KI ist im Grunde nur eine lange Liste solcher Zahlen:

| KI in MyAi                      | Gewichte (Zahlen, die sie lernt) |
| ------------------------------- | -------------------------------: |
| Antworten geben, Eisdiele       |                          262.598 |
| Dich kennen                     |                        1.073.600 |
| Große Sprachmodelle             |   viele Milliarden               |

Am Anfang ist jedes Gewicht Zufall. Die KI weiß dann noch gar nichts. Im Kapitel in der App siehst
du die Fäden eines frischen Netzes, so wie der Zufall sie gemacht hat.

## 3. Lernen heißt Fehler zurückgeben

Lernen geht so:

1. Die KI bekommt ein Beispiel und rät.
2. Sie vergleicht ihre Antwort mit der richtigen und misst, wie weit sie danebenlag. Das ist der **Fehler**.
3. Sie schickt den Fehler rückwärts durch das Netz. Für jedes Gewicht rechnet sie aus, in welche
   Richtung es sich ändern müsste, damit der Fehler kleiner wird.
4. Jedes Gewicht rückt ein kleines Stück in diese Richtung.

Das wiederholt sie tausende Male. Fachleute nennen das *Backpropagation*. Ein Wunder steckt nicht
dahinter, nur sehr viele kleine Schritte. In MyAi siehst du das im Film: Der Staub ordnet sich, die
Fäden werden wärmer, die Prozentzahl steigt.

## 4. Üben und Prüfen

Wer nur auswendig lernt, besteht keine Prüfung mit neuen Fragen. Bei einer KI ist das genauso.
Darum hält MyAi etwa ein Fünftel deiner Beispiele zurück, sobald es genug davon gibt.

Die KI übt mit dem Rest, und zwar absichtlich verändert: mit Tippfehlern, vertauschten Buchstaben,
schief gehaltenen oder anders beleuchteten Bildern. So lernt sie das Wesentliche und nicht nur die
genaue Form.

Kurz vor Schluss wird sie einmal mit den zurückgehaltenen Beispielen geprüft. Diese Zahl zeigt dir
die App nach dem Training, zum Beispiel „Prüfung mit neuen Beispielen: 3 von 6 richtig“ bei der eingebauten Eisdiele.

## 5. Bedeutung als Ort im Raum

**Dich kennen** sortiert nicht in Fächer. Ihr Netz macht aus jedem Satz 128 Zahlen. Stell dir diese
Zahlen als einen Ort in einem Raum vor, nur eben mit 128 Richtungen statt drei.

Beim Training lernt sie aus deinem Gedächtnis: Was dasselbe meint, soll am selben Ort landen.
Sie stellt sich dazu selbst Fragen zu deinen Texten. Jede Frage wird zu ihrer eigenen Stelle
hingezogen und von den anderen weggeschoben, 1.500 Mal, mit je 16 Stellen auf einmal.

Ein Beispiel: Du hast unter „Wo wohnst du?“ geschrieben „Ich wohne in Freiburg“. Später fragt jemand
„In welcher Stadt lebst du?“. Kaum ein Wort ist gleich. Trotzdem soll die Frage nah bei deiner Antwort
landen. Dabei hilft ihr eine kleine eingebaute Liste mit Alltagswörtern, die zusammengehören, etwa
„wohnen“ und „leben“ oder „Arbeit“ und „Job“, gut 150 Gruppen je Sprache. Das ist das einzige Wissen
in ihr, das nicht von dir kommt. Ihr Netz selbst beginnt mit Zufallszahlen und lernt nur aus deinen
Einträgen.

Fragst du sie etwas, sucht sie zweierlei: Stellen mit denselben Wörtern und Stellen, die am selben
Ort liegen. Was am besten passt, zeigt sie dir.

Ganz sicher ist sie dabei noch nicht. Mit der eingebauten Beispiel-Person findet sie bei 15 Fragen
in anderen Worten 11 Mal die richtige Stelle, eine reine Wortsuche schafft 10. Nachdem die 4 Fehler
mit **Stimmt nicht** korrigiert sind, sind es 15 von 15. Von 8 Fragen, die erst später geschrieben
wurden, beantwortet sie 5 richtig. Jede Korrektur hilft vor allem bei Fragen, die so ähnlich sind.

## 6. Sprachmodelle sagen das nächste Wort voraus

Große Sprachmodelle wie ChatGPT tun im Kern eine einzige Sache: Sie lesen den Text bis hierher und
sagen voraus, welches Wort als Nächstes kommt. Dann hängen sie es an und sagen das nächste voraus.
Und wieder das nächste.

Damit das klappt, haben sie Milliarden Gewichte und haben riesige Mengen Text gelesen. Dabei lernen
sie nebenbei Grammatik, Stil und sehr viel Wissen über die Welt.

**Texte schreiben** in MyAi macht genau dasselbe im Kleinen: Buchstabe für Buchstabe, mit gut
100.000 Gewichten und nur mit deinem Text. Darum klingt sie wie dein Text, weiß aber nichts.

## 7. Warum KIs erfinden und wie Quellen helfen

Ein Sprachmodell wählt das Wort, das am wahrscheinlichsten passt, nicht das, das stimmt. Meist ist
das dasselbe. Fehlt ihm aber das Wissen, klingt die Antwort trotzdem flüssig und sicher. Dann erfindet
es etwas, ohne es zu merken.

Dagegen hilft vor allem eins: nur aus Quellen antworten, die man nachlesen kann. **Dich kennen** macht
es so:

- Sie antwortet nur mit Sätzen aus deinen eigenen Einträgen und schreibt dazu, aus welchem Eintrag
  sie stammen und von wann.
- Passt nichts gut genug, sagt sie „Das weiß ich noch nicht“, statt zu raten. Die Frage landet bei
  deinen offenen Fragen.
- Liegt sie falsch, zeigst du ihr mit **Stimmt nicht** die richtige Stelle. Das lernt sie dazu.

Frei in eigenen Worten antwortet sie deshalb nicht. Das soll später ein eigenes kleines Sprachmodell
können, das auf deinem Gedächtnis weiterlernt und trotzdem seine Quellen nennt. Ein Datum dafür gibt
es noch nicht.

---

Mehr Technik steht in [How MyAi works](HOW_IT_WORKS.md) (englisch), die Anleitung in
[Deine erste eigene KI](ANLEITUNG.md).
