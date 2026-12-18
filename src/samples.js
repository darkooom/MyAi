/** Ready-made lessons, so that nobody has to start in front of an empty page. */
import { raster } from "./brain/draw.js";
import { random } from "./brain/random.js";

const TALK = {
  de: {
    name: "Gelato",
    topics: [
      ["Öffnungszeiten", "Wir haben jeden Tag von 11 bis 21 Uhr offen. Auch sonntags!", "Wann habt ihr offen?|Wie lange habt ihr heute auf?|Habt ihr sonntags geöffnet?|Wann macht ihr zu?|Seid ihr noch da?|Öffnungszeiten|Ab wann kann ich kommen?"],
      ["Preise", "Eine Kugel kostet 1,80 €, die Waffel gibt es gratis dazu.", "Was kostet eine Kugel?|Wie teuer ist ein Eis?|Preise|Wie viel kosten drei Kugeln?|Was muss ich bezahlen?|Ist das Eis teuer?"],
      ["Sorten", "Heute haben wir Pistazie, Zitrone, Schokolade, Haselnuss und Mango.", "Welche Sorten habt ihr?|Gibt es Schokolade?|Habt ihr auch Pistazie?|Was für Geschmack gibt es?|Sorten heute|Welches Eis gibt es?"],
      ["Vegan", "Alle Fruchtsorten sind vegan: heute Zitrone und Mango. Schokolade auch!", "Habt ihr veganes Eis?|Ist da Milch drin?|Ich vertrage keine Laktose|Welche Sorten sind vegan?|Gibt es was ohne Milch?|Laktosefrei"],
      ["Begrüßung", "Ciao! Schön, dass du da bist. Was möchtest du wissen?", "Hallo|Hi|Guten Tag|Hey|Guten Morgen|Servus|Moin"],
    ],
  },
  en: {
    name: "Gelato",
    topics: [
      ["Opening hours", "We are open every day from 11 am to 9 pm. Sundays too!", "When are you open?|How long are you open today?|Are you open on Sundays?|When do you close?|Opening hours|What time can I come?|Are you still open?"],
      ["Prices", "One scoop is €1.80, and the cone is on us.", "How much is a scoop?|What does ice cream cost?|Prices|How much for three scoops?|What do I have to pay?|Is it expensive?"],
      ["Flavours", "Today we have pistachio, lemon, chocolate, hazelnut and mango.", "Which flavours do you have?|Is there chocolate?|Do you have pistachio?|What flavours are there today?|Flavours|Which ice cream can I get?"],
      ["Vegan", "All fruit flavours are vegan: lemon and mango today. Chocolate too!", "Do you have vegan ice cream?|Is there milk in it?|I am lactose intolerant|Which flavours are vegan?|Anything without milk?|Dairy free"],
      ["Greeting", "Ciao! Good to see you. What would you like to know?", "Hello|Hi|Good morning|Hey|Good afternoon|Hi there|Hello there"],
    ],
  },
};

/** Shapes drawn by a slightly shaky hand. */
const SHAPES = {
  heart: () => [Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * 2 * Math.PI; return [16 * Math.sin(a) ** 3, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; })],
  star: () => [Array.from({ length: 6 }, (_, i) => { const a = ((i * 2) / 5) * 2 * Math.PI; return [15 * Math.sin(a), -15 * Math.cos(a)]; })],
  house: () => [[[-11, 14], [-11, -3], [11, -3], [11, 14], [-11, 14]], [[-13, -3], [0, -15], [13, -3]], [[-3, 14], [-3, 5], [3, 5], [3, 14]]],
  fish: () => [Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * 2 * Math.PI; return [11 * Math.cos(a) - 3, 7 * Math.sin(a)]; }), [[8, 0], [16, -7], [16, 7], [8, 0]], [[-8, -2], [-7.4, -2]]],
};
function shaky(strokes, r) {
  const [a, b, c, d] = [r.between(0.75, 1.25), r.between(-0.2, 0.2), r.between(-0.2, 0.2), r.between(0.75, 1.25)];
  const [p, q, s] = [r.between(0, 6), r.between(0, 6), r.between(0.3, 1.1)];
  return strokes.map((line) => {
    const fine = line.flatMap((to, i) => { if (!i) return [to]; const from = line[i - 1]; return [1, 2, 3].map((k) => from.map((v, j) => v + ((to[j] - v) * k) / 3)); });
    return fine.map(([x, y]) => [a * x + b * y + s * Math.sin(y * 0.45 + p), c * x + d * y + s * Math.cos(x * 0.45 + q)]);
  });
}
const THINGS = { de: { heart: "Herz", star: "Stern", house: "Haus", fish: "Fisch" }, en: { heart: "Heart", star: "Star", house: "House", fish: "Fish" } };

const STARS = {
  de: {
    name: "Madame Orbit",
    signs: "Widder|Stier|Zwilling|Krebs|Löwe|Jungfrau|Waage|Skorpion|Schütze|Steinbock|Wassermann|Fisch".split("|"),
    who: "Der Mond|Die Sonne|Ein alter Freund|Dein Toaster|Die Venus|Ein Brief|Dein Nachbar".split("|"),
    does: "bringt dir|schenkt dir|zeigt dir|verspricht dir|schickt dir".split("|"),
    what: "großes Glück|einen freien Abend|neuen Mut|ein warmes Brot|eine gute Idee|drei kleine Wunder|endlich Ruhe".split("|"),
    when: "heute|am Abend|noch diese Woche|schon morgen|im Schlaf".split("|"),
    tip: "Trag heute bunte Socken.|Ruf deine Oma an.|Iss mehr Kuchen.|Geh den langen Weg nach Hause.|Sag einmal ja.|Trau dich etwas.|Lach über dich selbst.".split("|"),
    line: (p) => `${p("signs")}: ${p("who")} ${p("does")} ${p("when")} ${p("what")}. ${p("tip")}`,
  },
  en: {
    name: "Madame Orbit",
    signs: "Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces".split("|"),
    who: "The moon|The sun|An old friend|Your toaster|Venus|A letter|Your neighbour".split("|"),
    does: "brings you|gives you|shows you|promises you|sends you".split("|"),
    what: "great luck|a free evening|new courage|warm bread|a good idea|three small wonders|some peace at last".split("|"),
    when: "today|tonight|this week|tomorrow|in your sleep".split("|"),
    tip: "Wear bright socks today.|Call your grandma.|Eat more cake.|Take the long way home.|Say yes once.|Dare something.|Laugh at yourself.".split("|"),
    line: (p) => `${p("signs")}: ${p("who")} ${p("does")} ${p("what")} ${p("when")}. ${p("tip")}`,
  },
};

/**
 * A made-up person, so that "Meine KI" can be tried without typing a life story.
 * About entries are question and answer; notes are title and text.
 */
const ME = {
  de: {
    name: "Leni",
    about: [
      ["Wie heißt du?", "Ich heiße Lena Brandt, aber alle nennen mich Leni."],
      ["Wo wohnst du?", "Ich wohne in Freiburg, in einer Altbauwohnung im Stadtteil Wiehre."],
      ["Was arbeitest du?", "Ich bin Tischlerin und habe eine kleine Werkstatt, in der ich Möbel aus altem Holz baue."],
      ["Wer gehört zu deiner Familie?", "Mein Partner heißt Jonas. Wir haben eine Tochter, Mia, sie ist sieben. Meine Eltern leben am Bodensee."],
      ["Hast du Haustiere?", "Wir haben einen Kater namens Pfeffer. Er ist grau und sehr verfressen."],
      ["Was isst du am liebsten?", "Am liebsten esse ich Käsespätzle mit Röstzwiebeln. Koriander mag ich überhaupt nicht."],
      ["Was trinkst du gern?", "Morgens trinke ich schwarzen Tee mit Milch, abends gern ein Glas Weißwein."],
      ["Was machst du in deiner Freizeit?", "Ich klettere in der Halle, fahre Rennrad und schnitze kleine Figuren aus Lindenholz."],
      ["Welche Musik hörst du?", "Ich höre viel Jazz, vor allem Klavier, und in der Werkstatt alte Soul-Platten."],
      ["Was sind deine Ziele?", "Nächstes Jahr will ich mit dem Rad über die Alpen fahren. Außerdem möchte ich Kurse für Kinder in der Werkstatt anbieten."],
      ["Was ist dir wichtig?", "Ehrlichkeit, Geduld und Dinge reparieren statt wegwerfen."],
      ["Wie sieht dein Tag aus?", "Ich stehe um sechs auf, bringe Mia zur Schule und bin ab acht in der Werkstatt. Um fünf mache ich Feierabend."],
      ["Wo bist du am liebsten?", "Oben auf dem Schauinsland, wenn die Sonne untergeht, oder samstags in der Markthalle."],
      ["Was nervt dich?", "Laute Laubbläser und Leute, die nie pünktlich sind."],
      ["Worauf bist du stolz?", "Auf den großen Esstisch aus Eiche, den ich für meine Eltern gebaut habe."],
    ],
    notes: [
      ["Zahnarzt", "Mein Zahnarzt ist Dr. Kühn in der Gartenstraße. Die nächste Kontrolle ist im März."],
      ["Auto", "Unser Auto ist ein alter blauer VW-Bus. Der TÜV läuft im Juni ab."],
      ["Allergie", "Ich bin allergisch gegen Haselnüsse. Bei Kuchen frage ich immer nach."],
      ["Geburtstag Mia", "Mia hat am 14. Mai Geburtstag. Sie wünscht sich ein rotes Fahrrad mit Klingel."],
      ["Hochzeitstag", "Jonas und ich haben am 3. August 2016 am Titisee geheiratet."],
      ["Internet", "Der Router steht im Flur hinter dem Schuhschrank. Bei Störungen einfach aus- und wieder einstecken."],
      ["Lieblingsbuch", "Mein Lieblingsbuch ist Der Hobbit. Ich lese es jeden Winter wieder."],
      ["Miete Werkstatt", "Die Werkstatt kostet 650 Euro Miete im Monat, fällig immer am Ersten."],
      ["Urlaub", "Im Sommer fahren wir zwei Wochen nach Südtirol, auf einen Bauernhof bei Meran."],
      ["Blutgruppe", "Meine Blutgruppe ist A positiv."],
      ["Schuhgröße", "Ich trage Schuhgröße 39, Kletterschuhe eine Nummer kleiner."],
      ["Nachbarin", "Frau Albers von gegenüber gießt die Blumen, wenn wir verreist sind. Sie hat einen Ersatzschlüssel."],
      ["Tierarzt", "Pfeffer wird jedes Jahr im Oktober bei Dr. Sommer geimpft."],
      ["Brot", "Für mein Dinkelbrot nehme ich 500 Gramm Mehl, Sauerteig und Salz und lasse den Teig über Nacht gehen."],
      ["Lehre", "Meine Lehre habe ich von 2008 bis 2011 bei einer Schreinerei in Offenburg gemacht."],
      ["Angst", "Ich habe Angst vor tiefem Wasser. Deshalb schwimme ich nur am Rand."],
      ["Sprachen", "Ich spreche Deutsch, Englisch und ein bisschen Italienisch, das habe ich von meiner Oma."],
      ["Kunden", "Mein wichtigster Kunde ist das Café Kranz. Für das Café baue ich gerade eine neue Theke."],
      ["Rennrad", "Mein Rennrad ist ein grünes Stahlrad aus den Achtzigern, das ich selbst wieder hergerichtet habe."],
      ["Steuer", "Mein Konto ist bei der Sparkasse Freiburg. Die Steuererklärung macht Herr Yilmaz."],
      ["Schlaf", "Ich brauche acht Stunden Schlaf, sonst bin ich gereizt."],
      ["Film", "Mein Lieblingsfilm ist Die fabelhafte Welt der Amélie."],
      ["Balkon", "Auf dem Balkon wachsen Tomaten, Basilikum und Erdbeeren."],
      ["Kindheit", "Aufgewachsen bin ich in Konstanz direkt am See, mit zwei älteren Brüdern."],
      ["Verletzung", "Vor zwei Jahren habe ich mir beim Klettern das linke Handgelenk gebrochen."],
    ],
  },
  en: {
    name: "Leni",
    about: [
      ["What is your name?", "I am Lena Brandt, but everyone calls me Leni."],
      ["Where do you live?", "I live in Freiburg, in an old flat in the Wiehre district."],
      ["What do you do for work?", "I am a carpenter and run a small workshop where I build furniture from old wood."],
      ["Who is in your family?", "My partner is Jonas. We have a daughter, Mia, she is seven. My parents live by Lake Constance."],
      ["Do you have pets?", "We have a tomcat called Pepper. He is grey and always hungry."],
      ["What is your favourite food?", "I love cheese noodles with fried onions. I cannot stand coriander."],
      ["What do you like to drink?", "In the morning I drink black tea with milk, in the evening a glass of white wine."],
      ["What do you do in your free time?", "I go climbing at the gym, ride my road bike and carve small figures from lime wood."],
      ["What music do you listen to?", "Lots of jazz, mostly piano, and old soul records in the workshop."],
      ["What are your goals?", "Next year I want to cycle across the Alps. I also want to offer courses for children in the workshop."],
      ["What matters to you?", "Honesty, patience and repairing things instead of throwing them away."],
      ["What does your day look like?", "I get up at six, take Mia to school and am in the workshop from eight. I finish work at five."],
      ["Where do you like to be most?", "Up on the Schauinsland when the sun goes down, or at the market hall on Saturdays."],
      ["What annoys you?", "Loud leaf blowers and people who are never on time."],
      ["What are you proud of?", "The big oak dining table I built for my parents."],
    ],
    notes: [
      ["Dentist", "My dentist is Dr. Kuehn on Garden Street. The next check-up is in March."],
      ["Car", "Our car is an old blue VW bus. Its inspection runs out in June."],
      ["Allergy", "I am allergic to hazelnuts. I always ask when there is cake."],
      ["Mia's birthday", "Mia's birthday is on the 14th of May. She wants a red bicycle with a bell."],
      ["Wedding anniversary", "Jonas and I got married on the 3rd of August 2016 at the Titisee."],
      ["Internet", "The router sits in the hallway behind the shoe cupboard. If it stops working, unplug it and plug it back in."],
      ["Favourite book", "My favourite book is The Hobbit. I read it again every winter."],
      ["Workshop rent", "The workshop costs 650 euros rent a month, always due on the first."],
      ["Holiday", "In summer we spend two weeks in South Tyrol, on a farm near Merano."],
      ["Blood type", "My blood type is A positive."],
      ["Shoe size", "I wear shoe size 39, climbing shoes one size smaller."],
      ["Neighbour", "Mrs Albers from across the street waters the flowers when we are away. She has a spare key."],
      ["Vet", "Pepper gets his jabs every October from Dr. Sommer."],
      ["Bread", "For my spelt bread I take 500 grams of flour, sourdough and salt and let the dough rise overnight."],
      ["Apprenticeship", "I did my apprenticeship from 2008 to 2011 at a joinery in Offenburg."],
      ["Fear", "I am afraid of deep water. That is why I only swim near the edge."],
      ["Languages", "I speak German, English and a little Italian, which I got from my grandmother."],
      ["Customers", "My most important customer is Café Kranz. I am building a new counter for the café right now."],
      ["Road bike", "My road bike is a green steel frame from the eighties that I restored myself."],
      ["Taxes", "My account is with the Sparkasse Freiburg. Mr Yilmaz does my tax return."],
      ["Sleep", "I need eight hours of sleep, otherwise I get grumpy."],
      ["Film", "My favourite film is Amélie."],
      ["Balcony", "Tomatoes, basil and strawberries grow on the balcony."],
      ["Childhood", "I grew up in Konstanz right by the lake, with two older brothers."],
      ["Injury", "Two years ago I broke my left wrist while climbing."],
    ],
  },
};

/** Fixed ids and times, so that the same person always trains the same way. */
function me(l) {
  const at = Date.UTC(2026, 0, 1);
  const about = ME[l].about.map(([title, text], i) => ({ id: `a${i + 1}`, type: "about", title, text, source: "", added: at + i * 60000 }));
  const notes = ME[l].notes.map(([title, text], i) => ({ id: `n${i + 1}`, type: "note", title, text, source: "", added: at + (100 + i) * 60000 }));
  return { kind: "me", name: ME[l].name, entries: [...about, ...notes], feedback: [], open: [], asked: 0, history: [] };
}

export function samples(lang, seed = 5) {
  const l = lang === "de" ? "de" : "en";
  const r = random(seed);
  const stars = STARS[l];
  return {
    talk: { kind: "talk", name: TALK[l].name, topics: TALK[l].topics.map(([title, answer, phrases]) => ({ title, answer, phrases: phrases.split("|") })) },
    see: {
      kind: "see",
      name: l === "de" ? "Kritzel" : "Doodle",
      drawing: true,
      things: Object.entries(SHAPES).map(([key, shape]) => ({ name: THINGS[l][key], pictures: Array.from({ length: 12 }, () => raster(shaky(shape(), r))) })),
    },
    write: { kind: "write", name: stars.name, text: Array.from({ length: 170 }, () => stars.line((key) => r.pick(stars[key]))).join("\n") },
    me: me(l),
  };
}
