// Welke schoen onder welke broek. Stylingtheorie, dus werkt binnen je rapport
// en niet erboven: dit levert problemen en tips aan `controleer`, en overrulet
// nooit een rapportregel.
//
// Nagezocht in stylingadvies van najaar/winter 2026 (zie BRONNEN onderaan).
// De bronnen zijn het eens over het mechanisme en soms oneens over een
// uitkomst; dat laatste staat erbij in plaats van dat er één kant gekozen wordt.
//
// Het mechanisme onder alles is één ding: een broek met volume brengt zelf al
// massa mee. Een schoen die daar massa bij doet maakt het onderstuk zwaar; een
// schoen die de lijn versmalt of je voet open laat, snijdt het af.

// Van de labels in de kast naar de vorm waar de regels over gaan. De labels
// staan al in de kast (snit, lengte, soort), dus hier hoeft niets geraden te
// worden — en wat er niet staat, wordt ook niet verzonnen.
const SNIT_VORM = {
  barrel: 'barrel', ballon: 'ballon',
  'wide leg': 'wijd', flared: 'wijd', bootcut: 'wijd', culotte: 'wijd',
  recht: 'recht', mom: 'recht',
  slim: 'smal',
  cargo: 'ruim',
};

export const VORM_NAAM = {
  barrel: 'barrel', ballon: 'ballon', wijd: 'wijd', recht: 'recht',
  smal: 'smal', ruim: 'ruim', pantalon: 'pantalon',
};

// Welke vorm heeft dit onderstuk? Niets terug betekent: ik weet het niet, en
// dan zeg ik er ook niets over.
export function broekVorm(i) {
  if (!i) return '';
  if (SNIT_VORM[i.snit]) return SNIT_VORM[i.snit];
  if (i.soort === 'pantalon') return 'pantalon';
  // Zonder snit valt er nog één ding met zekerheid te zeggen: wijd is wijd.
  if (i.pasvorm === 'wijd') return 'wijd';
  if (i.pasvorm === 'aansluitend') return 'smal';
  return '';
}

// Houdt de zoom op bij de enkel of eronder? Een culotte is per definitie kort.
export function broekKort(i) {
  if (!i) return false;
  return i.lengte === 'cropped' || i.snit === 'culotte';
}

const grofWoord = i => /chun?c?ky|platform|plateau|lug|tractor|grof|dad|hiking|wandel|bergschoen|combat|docs|dr\.? ?martens/i
  .test(`${i.naam || ''} ${i.beschrijving || ''}`);
const puntWoord = i => /punt|spits|pointed|slingback|pump|stiletto|kitten|amandel|almond/i
  .test(`${i.naam || ''} ${i.beschrijving || ''}`);
const enkelWoord = i => /enkel|ankle|bootie|chelsea|veterlaars|laarsje/i
  .test(`${i.naam || ''} ${i.beschrijving || ''}`);
const hoogWoord = i => /knie|knee|overknee|hoge schacht|lange laars|kuithoog/i
  .test(`${i.naam || ''} ${i.beschrijving || ''}`);
// Bewust geen modelnamen. Haar Samba's hebben "laag en wijd platform, dik" in
// de beschrijving staan: dat is geen slanke sneaker, terwijl de naam dat wel
// suggereert. De beschrijving uit de fotoscan weet meer dan een modelnaam.
const slankWoord = i => /\bslank|smal model|dun(ne)? zool|fijne zool|leren sneaker/i
  .test(`${i.naam || ''} ${i.beschrijving || ''}`);

// Niet één hokje maar kenmerken: een spitse enkellaars is allebei. De regels
// kijken naar de kenmerken, niet naar het soort.
export function schoenKenmerken(i) {
  if (!i) return [];
  const k = new Set();
  if (grofWoord(i)) k.add('grof');
  if (puntWoord(i)) k.add('punt');
  if (i.soort === 'hakken') k.add('hak');
  if (i.soort === 'laarzen') {
    // Staat de hoogte er echt ("hoge schacht"), dan gaat dat voor het
    // verkleinwoord: "afzaklaarsjes met hoge schacht" is geen enkellaars.
    if (hoogWoord(i)) k.add('schacht');
    else if (enkelWoord(i)) k.add('enkelhoog');
    // Een laars zonder iets erbij: dan weet ik de hoogte niet, en claim ik niets.
  }
  if (i.soort === 'sandalen') k.add('laagopvoet');
  if (i.soort === 'loafers' && !k.has('grof')) k.add('laagopvoet');
  if (/ballerina|ballet|muil|mule|slipper/i.test(`${i.naam || ''} ${i.beschrijving || ''}`)) k.add('laagopvoet');
  if (i.soort === 'sneakers') { k.add('sneaker'); if (slankWoord(i) && !k.has('grof')) k.add('slank'); }
  return [...k];
}

export const KENMERK_NAAM = {
  grof: 'grove zool', punt: 'spitse neus', hak: 'hak', enkelhoog: 'hoog om de enkel',
  schacht: 'hoge schacht', laagopvoet: 'laag op de voet', sneaker: 'sneaker', slank: 'slank model',
};

// `nee` = dit werkt niet, en waarom. `let` = het kan, maar er zit een
// voorwaarde aan of de bronnen zijn het oneens. `tip` = dit is juist goed.
//
// Geen van de drie blokkeert een outfit: dit is stylingtheorie, en die werkt
// binnen je rapport. Alleen een rapportregel haalt een outfit eruit. Je ziet
// het dus staan, en het weegt mee in de score, maar jij beslist.
export const REGELS = [
  { id: 'volume-grof', soort: 'let', weeg: 1, vormen: ['barrel', 'ballon', 'wijd'], kenmerk: 'grof',
    tekst: 'De broek brengt zelf al volume mee en een grove zool doet daar massa bij: het onderstuk wordt zwaar. Een spitse of amandelvormige neus maakt de lijn weer smal.',
    twijfel: 'Hier zijn de stylisten het niet over eens: een deel zet juist een plateau onder een barrel om het volume te evenaren.' },

  { id: 'volume-punt', soort: 'tip', vormen: ['barrel', 'ballon', 'wijd'], kenmerk: 'punt',
    tekst: 'De spitse neus loopt door waar de broek breed ophoudt: dat snijdt het volume af.' },

  { id: 'taper-enkellaars', soort: 'tip', vormen: ['ballon'], kenmerk: 'enkelhoog',
    tekst: 'De ballonvorm loopt naar je enkel toe en een nauwe enkellaars zet die lijn door onder de zoom. Wel een nauwe schacht — een wijde breekt de lijn juist.' },

  { id: 'kort-enkelhoog', soort: 'nee', weeg: 2.5, kort: true, kenmerk: 'enkelhoog',
    tekst: 'De zoom houdt op bij je enkel en de schoen begint daar ook: dan knip je je been op het smalste punt door. Laat de enkel vrij, of neem een broek op lengte bij deze laarzen.' },

  { id: 'kort-laag', soort: 'tip', kort: true, kenmerk: 'laagopvoet',
    tekst: 'Een schoen die laag op je voet blijft laat de enkel zien, en dat rekt je been.' },

  // Advies, geen aftrek: of deze broek écht tot de voet komt staat niet in de
  // labels. Als aftrek duwde deze regel al haar gewone sneakers uit de
  // voorstellen, en dat is te veel gewicht voor iets wat ik niet weet.
  { id: 'lang-slank', soort: 'tip', vormen: ['wijd', 'pantalon'], langeZoom: true,
    kenmerk: 'sneaker', zonder: 'grof',
    tekst: 'Valt deze broek op lengte, dan slokt hij een vlakke, slanke sneaker op: er blijft stof op je voet liggen. Óf de zoom een paar centimeter korter, óf een schoen met wat hoogte eronder.' },

  { id: 'recht-punt', soort: 'tip', vormen: ['pantalon', 'recht'], kenmerk: 'punt',
    tekst: 'Recht en spits volgen dezelfde lijn: de rustigste combinatie die er is.' },

  { id: 'ruim-hak', soort: 'let', weeg: 1.5, vormen: ['ruim'], kenmerk: 'hak',
    tekst: 'Een ruime, losse broek met een hak kan sterk zijn, maar het moet bedoeld lijken: maak de rest dan strak en netjes.' },
];

// Wat zeggen de regels over deze broek met deze schoen? Geeft alles terug wat
// geldt, want een korte barrel met een enkellaars heeft met twee dingen te maken.
export function keur(broek, schoen) {
  const vorm = broekVorm(broek);
  const kort = broekKort(broek);
  const kenmerken = schoenKenmerken(schoen);
  if (!kenmerken.length) return [];
  return REGELS.filter(r => {
    if (!kenmerken.includes(r.kenmerk)) return false;
    if (r.zonder && kenmerken.includes(r.zonder)) return false;
    if (r.vormen && !r.vormen.includes(vorm)) return false;
    if (r.kort && !kort) return false;
    // Op lengte: in elk geval niet kort, en een broek (een rok of short valt
    // hier buiten). Of hij écht tot de voet komt staat niet in de labels, dus
    // zegt de regel zelf "valt deze broek op lengte, dan…" in plaats van het
    // als zekerheid te brengen.
    if (r.langeZoom && (kort || !broek || !['jeans', 'broek', 'pantalon', 'legging'].includes(broek.soort))) return false;
    return true;
  });
}

// Dezelfde regels als tekst voor de stylist, zodat de AI niet iets anders
// vindt dan de app.
export function opdracht() {
  const naam = k => KENMERK_NAAM[k] || k;
  return 'Broek en schoen (stylingtheorie, najaar/winter 2026; het werkt allemaal op één ding: '
    + 'wat doet de schoen met de lijn van de broek):\n'
    + REGELS.map(r => '- ' + (r.soort === 'nee' ? 'NIET' : r.soort === 'tip' ? 'WEL' : 'LET OP')
      + ': ' + (r.vormen ? r.vormen.join('/') : 'elke broek') + (r.kort ? ' (cropped)' : '')
      + (r.langeZoom ? ' (op lengte)' : '') + ' met ' + naam(r.kenmerk) + ' — ' + r.tekst).join('\n')
    + '\nStaat de snit of de lengte van een broek niet in de labels, zeg dan dat je het niet weet '
    + 'en doe er geen uitspraak over.';
}

export const BRONNEN = [
  { naam: 'Irish Times — de broekvormen van dit seizoen, van ballon tot barrel',
    url: 'https://www.irishtimes.com/life-style/fashion/2026/06/08/pump-up-the-volume-how-to-style-this-seasons-trouser-shapes-from-balloon-to-barrel/',
    wat: 'personal shopper Justine King: bij een barrel een spitse schoen, een spitse plateauzool of een slingback met kittenhak' },
  { naam: 'Wardrobe Oxygen — barrel jeans en wijde broeken',
    url: 'https://www.wardrobeoxygen.com/how-to-style-barrel-jeans/',
    wat: 'grove schoenen verkorten het been; lichte washes en rauwe zomen lezen niet als net' },
  { naam: 'Women.com — de beste schoenen bij barrel jeans',
    url: 'https://www.women.com/2130292/best-types-shoes-wear-with-barrel-jeans/',
    wat: 'gestructureerde enkellaarzen werken mee met de uitlopende lijn; grove dad-sneakers worden als verouderd gezien' },
  { naam: 'Jessica Wang — ballon- en barrelbroeken',
    url: 'https://www.jessicawang.com/how-to-style-balloon-barrel-pants/',
    wat: 'een nauwe laars zet de getaperde lijn door onder de zoom; grof schoeisel vecht met het volume dat de broek al heeft' },
  { naam: 'Terilyn Adams — welke schoenen bij een wijde broek',
    url: 'https://terilynadams.com/how-to-style-wide-leg-jeans/',
    wat: 'bij platte schoenen een zoom die net de voet raakt; een grove zool kan meer lengte dragen, een slanke leren sneaker verdwijnt eronder' },
  { naam: 'Shoe Tease — schoenen bij cropped pantalons',
    url: 'https://www.shoe-tease.com/best-shoes-to-wear-with-cropped-dress-pants-capris/',
    wat: 'een schoen die laag op de voet blijft rekt het been; een hoge bootie bij een crop knipt de lijn door' },
];
