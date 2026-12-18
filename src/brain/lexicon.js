/**
 * Everyday words that mean the same or belong together when people ask about a
 * person. The net only ever sees one person's notes; these groups lend it the
 * little world knowledge it needs to understand "job" where the note says "work".
 * General knowledge, written by hand, one group per line.
 */
import { words } from "./talk.js";

const DE = `
beruf arbeit job arbeite arbeitest arbeitet arbeiten taetigkeit stelle firma
firma unternehmen betrieb arbeitgeber laden geschaeft
kollege kollegin kollegen team mitarbeiter
chef chefin vorgesetzter boss leitung
buero arbeitsplatz atelier
gehalt lohn verdienst verdienen einkommen
kosten kostet preis gebuehr teuer
zahle zahlen bezahle bezahlen bezahlt
konto bank ueberweisung
steuer steuern finanzamt steuerberater
schulden kredit darlehen rate
sparen spare gespart ersparnisse
wohnst wohne wohnen lebst lebe leben zuhause daheim wohnort
stadt ort dorf gemeinde viertel gegend
wohnung haus zuhause heim
adresse strasse hausnummer anschrift
zimmer kueche bad schlafzimmer wohnzimmer flur
balkon terrasse garten hof
umzug umgezogen ziehen
nachbar nachbarin nachbarn gegenueber
heimat herkunft aufgewachsen kindheit
kind kinder tochter sohn nachwuchs baby
tochter maedchen
sohn junge
eltern mutter vater mama papa
mutter mama mutti
vater papa vati
geschwister bruder schwester brueder schwestern
oma opa grosseltern grossmutter grossvater
partner partnerin freund freundin mann frau ehemann ehefrau
verheiratet heirat heiraten geheiratet hochzeit ehe trauung
familie verwandte angehoerige
freunde freund freundin bekannte kumpel
haustier haustiere tier tiere
katze kater katzen kaetzchen mieze
hund hunde welpe ruede huendin
pferd pferde pony reiten
vogel voegel wellensittich papagei
fisch fische aquarium
tierarzt tieraerztin impfung geimpft impfen
essen isst esse gericht gerichte lieblingsessen speise mahlzeit kochen koche
kochen koche kocht rezept backen backe
fruehstueck fruehstuecken
mittagessen mittag
abendessen abendbrot abends
suess suessigkeiten dessert nachtisch
kuchen torte gebaeck
brot broetchen
obst frucht fruechte
gemuese salat
fleisch wurst schnitzel steak
vegetarisch vegan fleischlos
nudeln pasta
mag magst moegen lieblings liebsten gern gerne lieber
hasse eklig ekelt widerlich
trinken trinke trinkst getraenk getraenke
kaffee espresso cappuccino
tee teetrinker
wein rotwein
bier pils
wasser sprudel
allergie allergisch vertrage vertraegst unvertraeglichkeit allergien
krank krankheit erkaeltet grippe
arzt aerztin doktor hausarzt
zahnarzt zahnaerztin zaehne zahn
termin termine verabredung kontrolle untersuchung
medikament medikamente tabletten
verletzt verletzung gebrochen bruch unfall wunde
schlaf schlafen schlafe muede ausschlafen
aufstehen aufstehe stehe stehst wecker wach aufwachen
morgens frueh vormittag
abend abends nacht nachts spaet
feierabend schluss frei
tagesablauf alltag routine
woche wochenende samstag sonntag samstags sonntags
monat monate monatlich
jahr jahre jaehrlich jahrgang
geburtstag geboren geburt jahrgang
uhr uhrzeit zeit
freizeit hobby hobbys hobbies
sport sportlich training trainieren fitness
klettern klettere bouldern
rad fahrrad radfahren radeln velo
laufen joggen rennen
schwimmen schwimme schwimmbad baden
wandern wandere wanderung
berg berge gebirge gipfel
see meer strand ufer
fussball spiel verein
lesen lese liest lektuere
buch buecher roman
film filme kino serie fernsehen
musik lieder songs musiker band bands
singen saenger chor
malen zeichnen basteln
pflanzen blumen pflanze kraeuter
reise reisen urlaub ferien verreisen verreist reist unterwegs
urlaub ferien auszeit
fahren faehrst fahre unterwegs
auto wagen fahrzeug
zug bahn
flug fliegen flugzeug
sommer sommers
winter winters schnee
fruehling herbst
land laender ausland
sprache sprachen spreche sprichst
schule lehrer klasse
ausbildung lehre studium gelernt studiert
uni universitaet hochschule studium
abschluss pruefung zeugnis
ziel ziele vorhaben plaene plan wunsch traeume vorgenommen zukunft
wunsch wuensche wuenscht
wichtig werte prinzipien ueberzeugung
stolz geschafft erfolg leistung
angst aengste fuerchte furcht sorge
nervt nerven aergert aerger stoert genervt
freut freude gluecklich froh
traurig traurigkeit
moebel einrichtung
kunde kunden auftrag auftraggeber
kurs kurse unterricht workshop
computer laptop handy telefon
internet wlan netz
kleidung kleider anziehen
name heisst heisse heissen nennen genannt spitzname
alt alter jahre
groesse koerpergroesse
kirche glaube religion
politik partei waehlen
nachrichten zeitung
fotografie fotos fotografieren kamera
spiele spielen brettspiele
tanzen tanz tanzkurs
yoga meditation entspannung
ehrenamt verein mitglied
geschenk geschenke schenken
feiern feier party fest
weihnachten ostern feiertag
einkaufen supermarkt laden
handy telefonnummer anrufen
email mail nachricht
passwort zugang login
versicherung krankenkasse
gesund gesundheit fit
diaet abnehmen gewicht
rauchen raucher zigaretten
hoeren hoere hoerst zuhoeren
`;

const EN = `
job work works working occupation profession career employment
company firm business employer office shop
colleague colleagues coworker team staff
boss manager supervisor chief
office workplace studio
salary wage wages earn earnings income
cost costs price fee expensive
pay paying paid
account bank transfer
tax taxes accountant
debt loan credit
save saving savings
live lives living home reside hometown
city town village place neighbourhood area
flat apartment house home
address street
room kitchen bathroom bedroom hallway
balcony terrace garden yard
move moved moving
neighbour neighbours neighbor
grew grow raised childhood upbringing
child children kids daughter son baby
daughter girl
son boy
parents mother father mum dad
mother mum mom
father dad
siblings brother sister brothers sisters
grandmother grandfather grandparents grandma grandpa
partner husband wife boyfriend girlfriend spouse
married marry marriage wedding
family relatives
friends friend mates
pet pets animal animals
cat cats kitten
dog dogs puppy
horse horses pony riding
bird birds parrot
fish aquarium
vet veterinarian vaccination vaccinated
food eat eating dish dishes meal meals cook cooking
cook cooking recipe bake baking
lunch midday
dinner supper evening
sweet sweets dessert
cake cakes baking
bread loaf
fruit fruits
vegetables veg
meat sausage steak
vegetarian vegan
noodles pasta
like likes love loves favourite enjoy prefer best
hate dislike disgusting
drink drinks drinking beverage
coffee espresso
tea
wine
beer
water
allergy allergic allergies intolerant
sick ill illness cold flu
doctor gp physician
dentist dental teeth tooth
appointment appointments visit
medicine medication pills
hurt injury injured broke broken accident wound
sleep sleeping tired asleep
wake waking awake alarm
morning mornings
evening evenings night late
finish finished
daily routine
week weekend saturday sunday saturdays sundays
month months monthly
year years yearly
birthday born birth
time clock
hobby hobbies leisure
sport sports training fitness gym
climbing climb climbs bouldering
bike bicycle cycle cycling
run running jogging
swim swimming pool
hike hiking
mountain mountains peak summit
lake sea beach shore
football game club
read reading
book books novel
film films movie movies cinema series tv
music songs musician musicians band bands
sing singer choir
paint draw craft
plants plant flowers herbs
travel travelling trip holiday holidays vacation
holiday holidays vacation break
drive driving
car vehicle
train rail
flight fly plane
summer
winter snow
spring autumn
country countries abroad
language languages speak
school teacher class
apprenticeship training studied study degree
university college
exam graduation
goal goals plan plans wish dream dreams future
wish wishes wants
matters important values principles
proud achievement success
afraid fear scared worry
annoys annoy annoying bothers irritates
happy glad joy
sad
furniture furnishings
customer customers client clients
course courses class lessons workshop
computer laptop phone
internet wifi
shoes shoe
clothes wear
name called call nickname
age old
tall height
church faith religion
politics party vote
news newspaper
photography photos camera
games boardgames play
dance dancing
yoga meditation relax
volunteer club member
gift gifts present presents
party celebrate celebration
christmas easter
groceries supermarket shop
phone number call
email mail message
password login
insurance
healthy health fit
diet weight
smoke smoking cigarettes
listen listening
`;

const groups = (text) => text.trim().split("\n").map((line) => [...new Set(words(line))]).filter((g) => g.length > 1);
export const GROUPS = { de: groups(DE), en: groups(EN) };

/** word -> every other word that shares a group with it, across both languages. */
const NEAR = new Map();
for (const g of [...GROUPS.de, ...GROUPS.en])
  for (const w of g) {
    if (!NEAR.has(w)) NEAR.set(w, new Set());
    for (const o of g) if (o !== w) NEAR.get(w).add(o);
  }

export const near = (word) => [...(NEAR.get(word) ?? [])];
