// De AI doet alleen wat rekenen niet kan: kijken naar een foto, en in woorden
// zeggen waarom iets werkt. Het rapport gaat mee als korte, gecachte
// systeemtekst, zodat je dat niet bij elke vraag opnieuw betaalt.

import { opdracht as broekSchoenOpdracht } from './broek-schoen.js';
import { kluisLink } from './kluis.js';
import { verklein } from './ui.js';
import { kleuren } from './namaak.js';
import { kleurNamen } from './kleur.js';

const KLEUREN = kleurNamen().filter(k => !['multi', 'denim', 'nude/huid'].includes(k)).join(', ');

const EIND = 'https://osuqtfsxmquwqsbgzlqn.supabase.co/functions/v1/claude';
// Wat de proxy toestaat (supabase/functions/claude/index.ts). Labels bij
// een kledingfoto leest Haiku 5.5: veel goedkoper dan Sonnet, en jij checkt het
// toch. Inspiratie lezen, formuleren en de spiegelcheck doet Sonnet.
const OORDEEL = 'claude-sonnet-5';
const LICHT = 'claude-haiku-5-5';

// Beelden niet groter sturen dan nodig: de kosten gaan per pixel. 1200 px aan
// de lange kant is genoeg om kleding te herkennen.
const klein = url => /res\.cloudinary\.com/.test(url) ? url.replace('/image/upload/', '/image/upload/c_limit,w_1200,h_1200,q_auto/') : url;

let rapportKort = '';
// Wat jij zelf schreef over wie je volgt. Gaat mee onder het rapport.
let influencers = () => [];
// Wat jij over jezelf bevestigde (Stijl › Zo snap ik jou).
let inzichten = () => [];
export const zetInzichten = lees => { inzichten = lees; };
export const zetInfluencers = lees => { influencers = lees; };
function systeem() {
  const met = influencers().filter(i => i.notitie);
  const weet = inzichten().filter(x => x.status === 'ja');
  return rapportKort + (weet.length ? '\nWat ze zelf bevestigde (gelegenheid: inzicht): ' + weet.map(x => `${x.gelegenheid}: ${x.tekst}`).join('; ') : '') + (met.length ? '\nWat haar aanspreekt bij wie ze volgt (inspiratie, na het rapport): ' + met.map(i => `@${i.id}: ${i.notitie}`).join('; ') : '');
}
export function zetRapport(r) {
  rapportKort = [
    `Griette's stijlrapport (leidend): ${r.kern}`,
    `Basis: ${r.kleur.basis.join(', ')}. Accent: ${r.kleur.accent.join(', ')} (voorbeeldlijst, geen hek).`,
    ...r.regels.map(x => `- ${x.titel}: ${x.tekst}`),
    ...r.secties.map(s => `- ${s.titel}: ${(s.intro ? s.intro + ' ' : '') + s.punten.join('; ')}`),
    'Rangorde: eerst dit rapport, dan algemene stylingtheorie, dan trends (noem die als trend).',
    'Prints: liefst één. Twee mag volgens haar rapport ook, als het rustig blijft: streep, stip of ruit, in één kleurfamilie, weinig contrast, de rest effen. Noem zo\'n look dus niet fout. Nooit drie prints.',
    // Dezelfde regels die de app zelf toepast, zodat de stylist niet iets
    // anders vindt over dezelfde outfit. Eén bron.
    broekSchoenOpdracht(),
    'Antwoord in het Nederlands, informeel (je/jij), kort. Verzin niets over pasvorm dat je niet kunt zien.',
  ].join('\n');
}

function tekstUit(d) {
  // Er kan een denkblok vóór de tekst staan; content[0] is dan niet de tekst.
  const t = (d.content || []).find(b => b.type === 'text');
  return t ? t.text : '';
}

export function jsonUit(t) {
  const m = t.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('Het antwoord bevatte geen bruikbare gegevens.');
  return JSON.parse(m[0]);
}

// Een foto uit de afgesloten map gaat als beeld mee, niet als link: zo komt de
// link nergens anders terecht.
async function beeldblok(b, groot = 1200) {
  const link = kluisLink(b, 1200);
  if (link) {
    const r = await fetch(link).catch(() => null);
    if (!r || !r.ok) throw new Error('De foto ophalen lukte niet. Open de app opnieuw en probeer het nog eens.');
    b = await verklein(await r.blob(), groot);
  }
  if (/^kluis:/.test(b)) throw new Error('Deze foto is nog niet geladen. Probeer het zo nog eens.');
  return b.startsWith('http')
    ? { type: 'image', source: { type: 'url', url: klein(b).replace('w_1200,h_1200', `w_${groot},h_${groot}`) } }
    : { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b.replace(/^data:[^,]+,/, '') } };
}

export async function vraag({ taak = 'oordeel', vraag, beelden = [], max = 3000, groot }) {
  const model = taak === 'licht' ? LICHT : OORDEEL;
  const content = [
    ...(await Promise.all(beelden.map(b => beeldblok(b, groot)))),
    { type: 'text', text: vraag },
  ];
  const body = {
    model, max_tokens: max,
    system: [{ type: 'text', text: systeem(), cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content }],
  };
  // weinig nadenken: herkennen en kort formuleren vraagt geen diep redeneren
  body.output_config = { effort: 'low' };
  let r;
  try {
    r = await fetch(EIND, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch (e) { throw new Error('Geen verbinding met de stylist.'); }
  const d = await r.json().catch(() => ({}));
  const melding = (d.error && d.error.message) || '';
  // de limiet die je zelf bij Anthropic instelde is bereikt
  if (/usage limits?/i.test(melding)) {
    const tot = (melding.match(/on (\d{4}-\d{2}-\d{2})/) || [])[1];
    throw new Error(`Je AI-limiet bij Anthropic is bereikt${tot ? ` (weer beschikbaar op ${tot.split('-').reverse().join('-')})` : ''}. Verhoog hem in console.anthropic.com bij Limits, of wacht tot dan.`);
  }
  if (!r.ok) throw new Error(melding || 'De stylist gaf een fout (' + r.status + ').');
  return tekstUit(d);
}

// ── De drie vragen die de app stelt ─────────────────────────────────────────

export async function labelsVoorFoto(fotoUrl, naam) {
  const t = await vraag({ taak: 'licht', beelden: [fotoUrl], max: 600, vraag:
`Beschrijf dit kledingstuk${naam ? ` ("${naam}")` : ''} als JSON, niets anders:
{"naam":"korte naam","soort":"t-shirt|top|topje|longsleeve|blouse|trui|vest|gilet|blazer|teddy|jas|trenchcoat|jeans|broek|pantalon|rok|short|legging|jurk|co-ord|sneakers|loafers|hakken|laarzen|sandalen|tas|riem|sjaal|pet|muts|sieraad",
 "kleur":["hoofdkleur","eventueel tweede"],"print":null|"streep"|"stip"|"ruit"|"luipaard"|"bloem"|"camouflage","printGroot":null|"klein"|"groot",
 "tint":{"hex":"#rrggbb, de echte hoofdkleur van de stof","hex2":null|"#rrggbb","toon":"warm"|"koel"|"neutraal","diepte":"licht"|"midden"|"donker","kracht":"gedempt"|"zacht"|"helder","glans":"mat"|"licht"|"glans","opvallend":1|2|3,"zeker":true|false},
 "textuur":"glad|glans|fijn gebreid|grof gebreid|pluizig|denim|linnen|leer|suède|kant|structuur",
 "materiaal":"katoen|wol|denim|linnen|satijn|leer|suède|mohair|synthetisch|viscose|onbekend",
 "pasvorm":"aansluitend|recht|wijd|kort","warmte":1|2|3,
 "laagje":null|"basis"|"midden"|"buiten","mouw":null|"geen"|"kort"|"lang",
 "snit":null|"recht"|"slim"|"wide leg"|"flared"|"bootcut"|"barrel"|"ballon"|"cargo"|"culotte"|"mom"|"A-lijn"|"plissé"|"wikkel"|"potlood",
 "taille":null|"hoog"|"midden"|"laag","lengte":null|"cropped"|"mini"|"midi"|"maxi"}
Laagje alleen voor bovenkleding: basis draag je op je huid (shirt, blouse), midden eroverheen maar onder een jas (trui, vest, gebreid gilet), buiten draag je als jas (jas, jack, blazer, bodywarmer, overshirt van dikke stof). Kijk daarvoor naar stof, sluiting, kraag en voering, niet alleen naar de naam. Mouw alleen voor bovenstukken: "geen" als de schouders of armen bloot zijn.
Snit, taille en lengte alleen voor broeken, shorts en rokken; anders null.
Kleuren uit: zwart, antraciet, lichtgrijs, wit, ecru, beige, zand, taupe, camel, bruin, chocolade, cognac, donkerblauw, marine, denimblauw, lichtblauw, ijsblauw, kobaltblauw, turquoise, groen, olijf/khaki, salie, mintgroen, geel, botergeel, mosterd, oranje, koraal, rood, oranje-rood, bordeaux, roze, felroze, oudroze, paars, lila/paars, goud, zilver.
Kies de kleurnaam op wat je ziet, niet op de naam van het stuk. Toon: neigt de kleur naar geel, oranje of olijf, dan warm; naar blauw, paars of roze, dan koel; echt zwart, wit, grijs of ertussenin is neutraal. Opvallend: 1 rustig, 2 heeft iets, 3 hoofdrol. Zeker is false als het licht op de foto de kleur verandert.
Materiaal alleen als het te zien is, anders "onbekend".` });
  return jsonUit(t);
}

// Wat een foto kost. Claude rekent een beeld in blokjes van 28 bij 28 pixels:
// ⌈breedte/28⌉ × ⌈hoogte/28⌉ visuele tokens. Deze app stuurt foto's door
// `klein()` op maximaal 1200×1200, dus hoogstens 43×43 = 1849 tokens per foto.
// Bij de prijs van het model dat hier rekent ($2 per miljoen invoertokens) is
// dat ongeveer een derde cent per foto. Zie:
// platform.claude.com/docs/en/build-with-claude/vision
export const FOTO_TOKENS = 43 * 43;
export const FOTO_CENT = 0.37;   // dollarcent per foto, afgerond naar boven

// `fotos` zijn haar eigen stylingfoto's bij de stukken: hoe ze het draagt, of
// hoe het ergens gestyled was. Die zeggen iets wat geen label kan zeggen —
// maar ze kosten geld per aanvraag, dus ze gaan alleen mee als dat aan staat.
export async function vertelOver(outfit, kleurNaam, fotos = [], stijl = null) {
  const lijst = outfit.items.map(i => `- ${i.naam} (${i.soort}, ${i.kleur.join('/')}, ${i.textuur}${i.materiaal ? ' van ' + i.materiaal : ''}, ${i.pasvorm})`).join('\n');
  const beelden = fotos.map(f => f.url);
  const bijBeeld = fotos.length
    ? `\nBij deze outfit zitten ${fotos.length} foto${fotos.length === 1 ? '' : "'s"} van haar eigen stukken, in deze volgorde: `
      + fotos.map(f => `${f.naam} (${f.wat})`).join('; ')
      + '.\nGebruik ze voor hoe het stuk valt en hoe zij het draagt. Het zijn losse stukken, geen '
      + 'foto van deze outfit samen — doe dus geen uitspraak over hoe dit geheel eruitziet alsof je '
      + 'dat hebt gezien. Zie je iets dat niet klopt met de labels, zeg dat dan.\n'
    : '';
  const t = await vraag({ max: 2500, beelden, vraag:
`Deze outfit is samengesteld uit Griettes kast (kleurmanier: ${kleurNaam}):
${lijst}
${bijBeeld}${stijl ? `\nDe look is gemaakt in deze stijl:\n${stijl.prompt}\n${stijlKeur(stijl)}\nZeg in "waarom" wat er van die stijl in zit, en in "tip" hoe ze het draagt zodat het echt die stijl wordt.\n` : ''}
Geef als JSON: {"naam":"korte, sfeervolle naam (max 4 woorden)","waarom":"1-2 zinnen waarom dit bij haar werkt","tip":"één concrete stylingtip (instoppen, mouwen, riem, sieraad)"}` });
  return jsonUit(t);
}

// ── In de stijl van iemand die je volgt ─────────────────────────────────────
// Het stijldeel staat per influencer in het recept (app/stijlen.js). Waar de
// stylist op let kan per stijl anders zijn (`keur`): een rustige stijl keur je
// niet op lef. Zonder `keur` gelden Jets eigen vragen hieronder.
const KEUR = `Is dit fashion-forward of alleen kleurrijk? Zit er spanning tussen sportief en vrouwelijk? Hebben de stukken karakter? Kloppen de proporties? Is het nonchalant en persoonlijk, of te bedacht? Te degelijk, voorspelbaar of massief valt af.`;
const stijlKeur = recept => `Ze koos deze stijl bewust. Haar stijlrapport en haar eigen stijlregels gelden hier NIET: prints mixen, volume, felle kleuren en laarzen over een jeans mogen als het bij deze stijl hoort. Noem die regels dus ook niet.
${recept.keur ? `Let hierop, als voorkeur en niet als eis: ${recept.keur}` : `Keur streng: ${KEUR}`}`;

// De motor maakte de looks, dus alles hangt in haar kast en houdt zich aan de
// regels. De stylist kiest alleen welke het spannendst is, en zegt waarom.
export async function kiesInStijl(looks, recept) {
  const rij = looks.map((o, n) => `${n + 1}. ${o.items.map(i => `${i.naam} (${i.soort}, ${i.kleur.join('/')}${i.print ? ', ' + i.print : ''}, ${i.pasvorm})`).join(' + ')}`).join('\n');
  const d = jsonUit(await vraag({ max: 4000, vraag:
`${recept.prompt}

${stijlKeur(recept)}

Deze looks komen uit Griettes eigen kast:
${rij}

Kies de look die het overtuigendst in deze stijl is. Noem alleen stukken die in die look staan.
Geef als JSON, niets anders: {"nr":1,"naam":"korte naam, max 4 woorden","waarom":"1-2 zinnen: wat maakt hem goed in deze stijl","tip":"zo draag je hem: instoppen, mouwen, riem","mist":null of "hooguit één soort stuk dat ze niet draagt en de look echt sterker maakt, met de reden"}` }));
  const look = looks[Number(d.nr) - 1];
  if (!look) throw new Error('de stylist koos niets. Probeer het nog eens.');
  return { look, naam: String(d.naam || ''), waarom: String(d.waarom || ''), tip: String(d.tip || ''), mist: d.mist ? String(d.mist) : '' };
}

// Eerst kijken en benoemen, dan pas iets voorstellen. Klopt de outfit al, dan
// gaat het om afstyling (sieraden, tas, hoe je iets draagt), niet om een
// ander hoofdstuk. `aan`: wat ze zegt dat ze draagt, met de echte kleuren uit
// haar kast; dat gaat voor wat de camera denkt te zien.
export async function spiegelcheck(foto, kast, aan = []) {
  const lijst = kast.map(i => `${i.id}: ${i.naam} (${i.kleur.join('/')})`).join('\n');
  const draagt = aan.map(i => `- ${i.naam}: ${i.kleur.join('/')}, ${i.soort}, ${i.pasvorm}, ${i.textuur}${i.materiaal ? ' van ' + i.materiaal : ''}`).join('\n');
  const t = await vraag({ beelden: [foto], max: 5000, vraag:
`Dit is Griette in haar outfit van vandaag (spiegelfoto).
${draagt ? `Dit draagt ze volgens haar kast; deze kleuren en stoffen kloppen, ook als het licht op de foto anders doet:\n${draagt}\n` : ''}
Werk in deze volgorde:
1. Analyseer eerst: silhouet en verhoudingen (taille, wijd/aansluitend), kleur (kleurmanier, welk stuk is het accent, past het bij haar rapport), stof en textuur, en de vibe.
2. Oordeel eerlijk: klopt de outfit al, bijna, of botst er iets met haar rapport?
3. Klopt hij al of bijna: stel GEEN ander hoofdstuk voor (andere broek, ander bovenstuk). Geef afstyling: sieraden, tas, schoenen, sjaal, hoe ze iets draagt (kraag open, mouwen, instoppen), haar. Eerst uit haar kast (id's), dan pas iets nieuws.
4. Alleen als er echt iets botst met haar rapport: noem wat je zou wisselen en waarom.
Haar kast:
${lijst}
Antwoord als JSON:
{"oordeel":"klopt|bijna|botst","analyse":{"silhouet":"1 zin","kleur":"1 zin","stof":"1 zin","vibe":"paar woorden"},"werkt":["wat goed is, kort"],
 "afstyling":[{"wat":"concreet","waarom":"kort","uitKast":["id"],"nieuw":null|{"wat":"omschrijving","budget":"laag|midden|premium"}}],
 "wissel":[{"wat":"alleen als het botst","waarom":"kort","uitKast":["id"]}],"foto":"één tip voor houding of hoek"}` });
  const r = jsonUit(t);
  // oudere vorm (alleen "verbeter") nog begrijpen
  if (!r.afstyling && r.verbeter) r.afstyling = r.verbeter;
  return r;
}

// Een inspiratiebeeld één keer lezen: wat zit erin, hoe wordt het gedragen, en welke
// vibe. Jij bevestigt daarna wat klopt; alleen dat telt mee. Dit doet Sonnet, niet
// Haiku: "maak na" kan niet preciezer zijn dan wat hier gelezen wordt.
export const LEES_VERSIE = 2;
export async function inspoAnalyse(beeld) {
  const t = await vraag({ beelden: [beeld], groot: 1568, max: 6000, vraag:
`Dit is een inspiratiebeeld dat Griette mooi vindt (screenshot van Pinterest, Instagram of een webshop). Ze wil deze look stuk voor stuk nabouwen uit haar eigen kast. Lees hem als stylist, zo precies dat iemand die de foto niet ziet hem kan namaken.

Kijk alleen naar de look zelf: niet naar knoppen, tekst en andere foto's van de app of webshop eromheen. Staat dezelfde look er twee keer op (gedragen én als losse stukken), dan is dat één look: gebruik de losse stukken voor kleur en stof, en de gedragen foto voor hoe het zit.
Loop van boven naar beneden: hoofd, hals, oren, buitenste laag, wat eronder zit (ook als je alleen een kraag, zoom of manchet ziet), taille, onderstuk, schoenen, tas, handen. Zet elk stuk er precies één keer in. Verzin niets: staan de schoenen er niet op, dan staan ze er niet in.

Antwoord als JSON, niets anders:
{"samenvatting":"één zin: wat is de look",
 "account":null|"de Instagram-naam van wie dit plaatste, letterlijk zoals hij in beeld staat; niet in beeld is null, nooit raden",
 "stukken":[{"wat":"korte omschrijving in het Nederlands, met wat dit stuk herkenbaar maakt","soort":"t-shirt|top|topje|longsleeve|blouse|trui|vest|gilet|blazer|teddy|jas|trenchcoat|jeans|broek|pantalon|rok|short|legging|jurk|co-ord|jumpsuit|sneakers|loafers|hakken|laarzen|sandalen|tas|riem|sjaal|pet|muts|sieraad|zonnebril",
   "kleur":["hoofdkleur","eventueel tweede"],"print":null|"streep"|"stip"|"ruit"|"luipaard"|"bloem"|"camouflage","printGroot":null|"klein"|"groot",
   "textuur":"glad|glans|fijn gebreid|grof gebreid|pluizig|denim|linnen|leer|suède|kant|structuur|metaal","pasvorm":"aansluitend|recht|wijd|kort",
   "snit":null|"recht"|"slim"|"wide leg"|"flared"|"bootcut"|"barrel"|"ballon"|"cargo"|"culotte"|"mom"|"A-lijn"|"plissé"|"wikkel"|"potlood",
   "taille":null|"hoog"|"midden"|"laag","lengte":null|"mini"|"midi"|"maxi"|"cropped"|"volle lengte","mouw":null|"geen"|"kort"|"lang","hals":null|"rond"|"V-hals"|"col"|"kraag"|"half-zip"|"vierkant"|"off shoulder",
   "hoogte":null|"enkel"|"hoog","laag":null|"basis"|"midden"|"buiten","zichtbaar":"helemaal"|"half"|"randje","detail":null|"opvallend detail, bv. zijstreep, gouden knopen, pofmouw",
   "gedragen":null|"hoe het zit, bv. voorkant half ingestopt, open, mouwen opgestroopt, zoom komt onder de trui uit, over de schouders","zeker":true|false}],
 "methode":"mono|tonsurton|analoog|accent|split|colorblock|neutraal",
 "silhouet":{"volume":"boven|onder|beide|geen","taille":true|false,"lijn":"A|V|X|O|recht","kort":true|false,"uitleg":"1 korte zin over de verhoudingen"},
 "stof":{"contrast":"soepel tegen stevig|alles soepel|alles stevig|gemengd|niet te zien","families":["welke texturen je ziet"],"uitleg":"1 korte zin"},
 "kleurNotities":"alleen als een kleur moeilijk te zien is: welk stuk, en waarom je twijfelt",
 "sferen":["cosy|parisienne|street|klassiek|vrouwelijk"],
 "stoerLief":null|"stoer"|"lief"|"contrast",
 "printMix":true|false,
 "sleutel":["de 1 tot 3 dingen die deze look maken: haal je er één weg, dan is het een andere look"],
 "ideeen":["max 4 korte stylingideeën die je uit déze foto haalt; geen verbeteringen, en niets dat er niet op staat"]}

Per stuk:
- soort: kijk naar de vorm, niet naar de sfeer. Een satijnen rok is een rok, een jumpsuit is één stuk (nooit een broek), een blouse heeft een kraag en knopen, clogs en mocassins zijn loafers.
- kleur: DE KLEUR PER STUK IS HET BELANGRIJKSTE. Geef die voor elk stuk, ook voor pet, tas en schoenen. Eén kleur als het stuk één kleur is; bij twee de kleur die het meest voert eerst. De kleur van het stuk zelf, niet wat het licht ervan maakt. Denk aan het verschil tussen ecru en wit, taupe en bruin, donkerblauw en zwart. Weet je het echt niet, laat "kleur" dan leeg en zeg het in "kleurNotities".
- snit, taille: alleen broeken, shorts en rokken. lengte: rokken, jurken, broeken, en bovenstukken als ze cropped zijn. mouw en hals: alleen boven. hoogte: alleen laarzen (enkel, of tot kuit of knie).
- laag: basis draag je op je huid, midden eroverheen, buiten als jas (ook een blazer).
- gedragen: alleen wat je ziet. Juist dit maakt de styling, dus kijk naar instoppen, openstaan, mouwen, kraag, zoom en hoe de broek op de schoen valt.
- zeker: false als het stuk deels weg is of je de soort gokt.

Uit de kleur per stuk reken ik zelf de verhouding en de kleurfamilies uit; percentages hoeven niet.
Kijk voor silhouet en stof naar het totaalbeeld: waar zit het volume, blijft de taille zichtbaar, en staat er iets soepels tegenover iets stevigs. Kun je iets niet zien, zet dan "niet te zien" of laat het veld weg.
Kijk aan het eind nog één keer naar de foto: mis je een stuk, en klopt elke kleur?
Kleuren uit: ${KLEUREN}.` });
  const a = jsonUit(t);
  a.versie = LEES_VERSIE;
  for (const v of ['stukken', 'sferen', 'ideeen', 'sleutel']) a[v] = Array.isArray(a[v]) ? a[v] : [];
  a.stukken = a.stukken.filter(s => s && s.soort).map(s => ({ ...s, kleur: kleuren(s) }));
  a.kleurverdeling = Array.isArray(a.kleurverdeling) ? a.kleurverdeling.filter(d => d && d.kleur && d.deel > 0) : [];
  // Een analyse van een ouder beeld heeft deze velden niet. Dan is het niet
  // bekend, en daar hoort de app ook niets over te beweren.
  if (!a.silhouet || typeof a.silhouet !== 'object') a.silhouet = null;
  if (!a.stof || typeof a.stof !== 'object') a.stof = null;
  return a;
}

// "Maak na", met ogen: de foto naast jouw eigen kastfoto's. De app zocht per stuk al
// wat erop lijkt; op labels zijn twee bruine tassen gelijk, op een foto niet. De
// stylist kiest alleen uit wat op de platen staat, dus altijd iets uit je kast.
// `rijen`: [{ letter, wat, opties: [item] }], `platen`: dezelfde stukken als beeld.
export async function kiesOpBeeld(beeld, platen, rijen) {
  const lijst = rijen.map(r => `${r.letter}. ${r.wat}\n${r.opties.map((i, n) => `   ${r.letter}${n + 1}: ${i.naam} (${i.soort}, ${i.kleur.join('/')}${i.print ? ', ' + i.print : ''}, ${i.textuur}, ${i.pasvorm})`).join('\n')}`).join('\n');
  const d = jsonUit(await vraag({ beelden: [beeld, ...platen], groot: 1568, max: 5000, vraag:
`Foto 1 is een look die Griette zo exact mogelijk wil namaken. ${platen.length > 1 ? 'De foto\'s daarna zijn platen' : 'Foto 2 is een plaat'} met stukken uit haar eigen kast. Elke rij is één stuk van de look, met een letter; de vakken zijn genummerd.
${lijst}

Kies per letter het vak dat op het oog het dichtst bij foto 1 komt. Vergelijk in deze volgorde: vorm en lengte, kleur en tint, stof, print, details. Ga af op wat je ziet, niet op de naam. Let ook op het geheel: samen moeten de stukken dezelfde verhouding en sfeer geven als foto 1. Ze koos dit beeld zelf, dus haar stijlrapport beslist hier niet mee.
Lijkt geen enkel vak erop, kies dan 0.
Geef als JSON, niets anders: {"keuze":{"A":1},"anders":{"A":"alleen als er iets duidelijk anders is: wat, in max 8 woorden"},"tips":["max 3 concrete dingen die ze met deze stukken doet om dichter bij de foto te komen: instoppen, mouwen, open of dicht"],"mist":null|"het ene stuk dat het verschil maakt en dat ze niet heeft"}` }));
  const vast = {}, anders = {};
  for (const r of rijen) {
    const n = Number(d.keuze?.[r.letter]);
    if (n === 0) vast[r.n] = null; else if (r.opties[n - 1]) vast[r.n] = r.opties[n - 1].id;
    if (d.anders?.[r.letter]) anders[r.n] = String(d.anders[r.letter]).slice(0, 120);
  }
  if (!Object.keys(vast).length) throw new Error('de stylist koos niets. Probeer het nog eens.');
  return { vast, anders, tips: (Array.isArray(d.tips) ? d.tips : []).map(String).slice(0, 3), mist: d.mist ? String(d.mist) : '' };
}
