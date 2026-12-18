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
buero werkstatt arbeitsplatz atelier praxis
gehalt lohn verdienst verdienst verdienen bezahlung einkommen geld
kosten kostet preis zahle zahlen bezahle bezahlen teuer miete gebuehr euro
miete mieten wohnungsmiete pacht
konto bank sparkasse ueberweisung
steuer steuern steuererklaerung finanzamt steuerberater
schulden kredit darlehen rate
sparen spare gespart ersparnisse
wohnst wohne wohnen lebst lebe leben zuhause daheim wohnort
stadt ort dorf gemeinde stadtteil viertel gegend
wohnung haus zuhause heim altbau
adresse strasse hausnummer anschrift
zimmer kueche bad schlafzimmer wohnzimmer flur
balkon terrasse garten hof
umzug umgezogen ziehen
nachbar nachbarin nachbarn gegenueber
heimat herkunft aufgewachsen kindheit gross geworden stamme
kind kinder tochter sohn nachwuchs baby
tochter maedchen
sohn junge
eltern mutter vater mama papa
mutter mama mutti
vater papa vati
geschwister bruder schwester brueder schwestern
oma opa grosseltern grossmutter grossvater
partner partnerin freund freundin mann frau ehemann ehefrau
verheiratet heirat heiraten geheiratet hochzeit ehe hochzeitstag trauung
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
fruehstueck fruehstuecke morgens
mittagessen mittag
abendessen abendbrot abends
suess suessigkeiten schokolade kuchen dessert nachtisch
kuchen torte gebaeck backen
brot broetchen backen teig mehl
obst frucht fruechte apfel erdbeeren
gemuese salat tomaten
fleisch wurst schnitzel steak
vegetarisch vegan fleischlos
kaese kaesespaetzle
nudeln pasta spaetzle
mag magst moegen lieblings liebsten gern gerne lieber
mag nicht hasse eklig ekelt widerlich
trinken trinke trinkst getraenk getraenke
kaffee espresso cappuccino
tee teetrinker
wein weisswein rotwein
bier pils
wasser sprudel
allergie allergisch vertrage vertraegst unvertraeglichkeit allergien
krank krankheit erkaeltet grippe
arzt aerztin doktor praxis hausarzt
zahnarzt zahnaerztin zaehne zahn zahnkontrolle kontrolle
termin termine verabredung kontrolle untersuchung
blutgruppe blut
medikament medikamente tabletten
verletzt verletzung gebrochen bruch unfall wunde
schlaf schlafen schlafe muede ausschlafen
aufstehen aufstehe stehe stehst wecker wach aufwachen
morgen morgens frueh vormittag
abend abends nacht nachts spaet
feierabend schluss frei
tag tagesablauf alltag routine tag
woche wochenende samstag sonntag samstags sonntags
monat monate monatlich
jahr jahre jaehrlich jahrgang
geburtstag geboren geburt jahrgang alt alter
uhr uhrzeit zeit
freizeit hobby hobbys hobbies freie
sport sportlich training trainieren fitness
klettern klettere kletterhalle bouldern kletterschuhe
rad fahrrad rennrad radfahren radeln velo
laufen joggen rennen
schwimmen schwimme schwimmbad baden
wandern wandere berge gipfel
berg berge alpen gebirge gipfel
see meer strand ufer wasser
fussball spiel verein
lesen lese liest buch buecher roman lektuere
buch lieblingsbuch buecher roman
film filme kino lieblingsfilm serie fernsehen
musik lieder songs hoeren hoere hoerst musiker band bands platten
jazz soul rock pop klassik
instrument klavier gitarre geige spielen
singen saenger chor
malen zeichnen basteln schnitzen handwerk
garten gaertnern pflanzen blumen giessen
pflanzen blumen pflanze kraeuter
reise reisen urlaub ferien verreisen verreist reist unterwegs
urlaub ferien auszeit
fahren faehrst fahre unterwegs
auto wagen fahrzeug bus
zug bahn
flug fliegen flugzeug
sommer sommerurlaub sommers
winter winters schnee
fruehling herbst
land laender ausland
sprache sprachen spreche sprichst
deutsch englisch italienisch franzoesisch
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
lieblingsort ort liebsten platz
markt markthalle einkaufen
handwerk tischler tischlerin schreiner schreinerin schreinerei
moebel moebelstueck tisch stuhl schrank regal esstisch
holz eiche buche linde
kunde kunden auftrag auftraggeber
kurs kurse unterricht workshop
computer laptop handy telefon
internet wlan router netz
schluessel ersatzschluessel
schuhe schuhgroesse groesse
kleidung kleider anziehen
name heisst heisse heissen nennen genannt spitzname
alt alter jahre
gross groesse koerpergroesse
wetter regen sonne warm kalt
kirche glaube religion
politik partei waehlen
nachrichten zeitung
fotografie fotos fotografieren kamera
spiele spielen brettspiele
tanzen tanz tanzkurs
yoga meditation entspannung
ehrenamt verein mitglied
geschenk geschenke schenken wuenscht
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
`;

const EN = `
job work works working occupation profession career employment
company firm business employer office shop
colleague colleagues coworker team staff
boss manager supervisor chief
office workshop workplace studio
salary wage wages earn earnings income pay paid money
cost costs price pay paying expensive rent fee euros
rent renting lease
account bank savings transfer
tax taxes return accountant
debt loan credit
save saving savings
live lives living home reside hometown
city town village place district neighbourhood area
flat apartment house home
address street
room kitchen bathroom bedroom hallway
balcony terrace garden yard
move moved moving
neighbour neighbours neighbor
grew grow raised childhood hometown
child children kids daughter son baby
daughter girl
son boy
parents mother father mum dad
mother mum mom
father dad
siblings brother sister brothers sisters
grandmother grandfather grandparents grandma grandpa
partner husband wife boyfriend girlfriend spouse
married marry marriage wedding anniversary
family relatives
friends friend mates
pet pets animal animals
cat cats tomcat kitten
dog dogs puppy
horse horses pony riding
bird birds parrot
fish aquarium
vet jabs vaccination vaccinated
food eat eating dish dishes meal meals cook cooking
cook cooking recipe bake baking
breakfast morning
lunch midday
dinner supper evening
sweet sweets chocolate cake dessert
cake cakes baking
bread dough flour baking
fruit fruits apple strawberries
vegetables salad tomatoes
meat sausage steak
vegetarian vegan
cheese
noodles pasta
like likes love loves favourite enjoy prefer best
hate dislike stand disgusting
drink drinks drinking beverage
coffee espresso
tea
wine
beer
water
allergy allergic allergies intolerant
sick ill illness cold flu
doctor gp practice
dentist dental teeth tooth checkup check
appointment appointments visit checkup
blood type
medicine medication pills
hurt injury injured broke broken accident wound
sleep sleeping tired asleep
wake waking get up alarm
morning mornings early
evening evenings night late
finish finished
day daily routine
week weekend saturday sunday saturdays sundays
month months monthly
year years yearly
birthday born birth age old
time clock
free hobby hobbies spare leisure
sport sports training fitness gym
climbing climb climbs bouldering
bike bicycle cycle cycling ride
run running jogging
swim swimming pool
hike hiking mountains
mountain mountains alps peak summit
lake sea beach shore water
football game club
read reading book books novel
book books novel
film films movie movies cinema series tv
music songs listen listening musician musicians band bands records
jazz soul rock pop classical
instrument piano guitar violin play
sing singer choir
paint draw craft carve carving
garden gardening plants flowers water
plants flowers plant herbs
travel travelling trip holiday holidays vacation away
holiday holidays vacation break
drive driving
car vehicle bus
train rail
flight fly plane
summer
winter snow
spring autumn
country countries abroad
language languages speak
german english italian french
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
favourite place spot
market shopping
carpenter joiner joinery woodwork
furniture table chair cupboard shelf
wood oak beech
customer customers client clients
course courses class lessons workshop
computer laptop phone
internet wifi router
key keys spare
shoes shoe size
clothes wear
name called call nickname
age old
tall height
weather rain sun warm cold
church faith religion
politics party vote
news newspaper
photography photos camera
games boardgames play
dance dancing
yoga meditation relax
volunteer club member
gift gifts present presents wants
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
