// Silhouet, stof en kleurverhouding van een hele look — niet van losse stukken.
//
// "ik wil dat de app van inspiratie screenshots precies analyseert de textuur
//  en sillouet van het totaalbeeld. En dat namaken uit mn kast met dezelfde
//  sillouet en materialen en bij voorkeur dezelfde kleuren. Als in dezelfde
//  kleuren niet lukt moet ai door analyse weten welke kleurcombo is gebruikt en
//  in welke verhouding en dan exact hetzelfde voorstellen uit mn kast maar dan
//  met andere kleurcombo (maar wel dat het klopt qua verhouding en of het
//  monochroom, accent, split etc is)"
//
// Alle drie worden hier gerekend, niet door de AI gevraagd: dan is het na te
// rekenen en zegt de app over haar eigen outfits hetzelfde als over een beeld.
import { info } from './kleur.js';

// ── KLEURVERHOUDING ─────────────────────────────────────────────────────────
// Hoeveel van wat je ziet is welke kleur? Dat is geen exacte meting maar een
// benadering op basis van hoeveel oppervlak een rol inneemt: een broek is meer
// beeld dan een riem. Zo kun je "hoofdkleur, steunkleur, accent" uitrekenen in
// plaats van het te laten raden.
//
// De getallen zijn bewust grof en tellen op tot ongeveer 100 voor een gewone
// outfit. Ze zeggen iets over verhouding, niet over vierkante centimeters.
export const ROL_VLAK = {
  onder: 34, boven: 26, heel: 52, laag: 20, jas: 28,
  schoen: 7, tas: 6, riem: 2, sjaal: 4, muts: 3,
};

// Een jas dekt een deel van wat eronder zit af: zonder dit telt een outfit met
// jas op meer dan 100 en wordt het bovenstuk te zwaar gewogen.
const JAS_DEKT = { boven: 0.45, laag: 0.5, heel: 0.35 };

// Een short of minirokje laat veel minder kleur zien dan een lange broek.
export const isKort = i => i.soort === 'short' || (i.soort === 'rok' && (i.lengte === 'mini' || (!i.lengte && /rokje|mini/i.test(i.naam || ''))));
export const vlakVan = i => i.rol === 'accessoire' ? (ROL_VLAK[i.soort] || 3) : (ROL_VLAK[i.rol] || 3) * (isKort(i) ? 0.6 : 1);

// Een stuk met twee kleuren: de eerste is de hoofdkleur van dat stuk, de
// tweede een bijkleur. Niet half-half, want "donkerblauw met wit" is geen
// gelijke verdeling — de eerste voert. Hoeveel de tweede krijgt hangt af van
// wat het is: strepen verdelen bijna gelijk, een halsrandje of gouden knoop
// zie je amper. Zegt de fotocheck dat er maar één kleur te zien is (een tint
// zonder tweede kleur), dan is de tweede naam alleen een nuance.
const PRINT_DEEL = { streep: 0.4, ruit: 0.35, bloem: 0.35, patroon: 0.35, patchwork: 0.4, stip: 0.2, luipaard: 0.3, dieren: 0.25 };
export function tweedeDeel(i) {
  if ((i.kleur || []).filter(Boolean).length < 2) return 0;
  if (i.kleur[1] === 'goud' || i.kleur[1] === 'zilver') return 0.05;
  if (i.print) return PRINT_DEEL[i.print] || 0.3;
  if (!i.tint) return 0.3;
  return !i.tint.hex2 ? 0 : i.rol === 'schoen' ? 0.3 : 0.15;
}

export function verhouding(items) {
  const heeftJas = items.some(i => i.rol === 'jas');
  const per = new Map();
  let totaal = 0;
  for (const i of items) {
    const kleuren = (i.kleur || []).filter(Boolean);
    if (!kleuren.length) continue;
    let vlak = vlakVan(i);
    if (heeftJas && JAS_DEKT[i.rol]) vlak *= (1 - JAS_DEKT[i.rol]);
    const twee = tweedeDeel(i), delen = twee ? [vlak * (1 - twee), vlak * twee] : [vlak];
    delen.forEach((d, n) => { per.set(kleuren[n], (per.get(kleuren[n]) || 0) + d); });
    totaal += vlak;
  }
  if (!totaal) return { delen: [], hoofd: null, steun: [], accent: [] };
  const delen = [...per.entries()]
    .map(([kleur, vlak]) => ({ kleur, deel: Math.round((vlak / totaal) * 100), ...info(kleur) }))
    .sort((a, b) => b.deel - a.deel);

  // Rollen: wat het grootste vlak heeft voert. Een kleine, niet-neutrale kleur
  // is het accent; de rest steunt. Een accent dat de helft van het beeld vult
  // is geen accent meer maar de hoofdkleur — dat verschil is precies waar zij
  // naar vroeg ("turquoise als grootste blok").
  const hoofd = delen[0];
  const accent = delen.filter(d => d !== hoofd && !d.neutraal && d.deel <= 25);
  const steun = delen.filter(d => d !== hoofd && !accent.includes(d));
  return { delen, hoofd, steun, accent };
}

// De verhouding uit de stukken van een inspiratiebeeld: pet bruin, schoen
// cognac, broek olijf — en daaruit volgt wat voert, wat steunt en wat accent
// is. Dat is beter dan de AI vragen welk percentage van het beeld olijf is:
// een kleur per stuk is te zien en na te kijken, een percentage is een gok.
// En het gaat door dezelfde telling als een outfit uit haar eigen kast, dus
// "dezelfde verhouding" is een vergelijking van gelijke dingen.
export function verhoudingVanStukken(stukken, soortRol = {}) {
  const items = (stukken || [])
    .filter(s => s && (s.kleur || []).filter(Boolean).length)
    .map(s => ({ rol: s.rol || soortRol[s.soort] || 'accessoire', kleur: s.kleur, print: s.print, soort: s.soort }));
  if (!items.length) return null;
  return verhouding(items);
}

// Per stuk welke kleur, in woorden. Precies wat zij beschreef: "pet x kleur,
// schoen dit en dit".
export function stukkenKleurZin(stukken) {
  return (stukken || [])
    .filter(s => s && (s.kleur || []).filter(Boolean).length)
    .map(s => `${s.wat || s.soort}: ${s.kleur.filter(Boolean).join(' met ')}`)
    .join(' · ');
}

// Dezelfde rolverdeling, maar dan op percentages die ergens anders vandaan
// komen — bijvoorbeeld wat de AI in een inspiratiebeeld zag. Zo gaan een beeld
// en een outfit uit je kast door precies dezelfde regels, en is "dezelfde
// verhouding" een vergelijking en geen gevoel.
export function verhoudingUitDelen(lijst) {
  const schoon = (lijst || [])
    .filter(d => d && d.kleur && d.deel > 0)
    .map(d => ({ kleur: d.kleur, deel: Math.round(d.deel), ...info(d.kleur) }))
    .sort((a, b) => b.deel - a.deel);
  if (!schoon.length) return { delen: [], hoofd: null, steun: [], accent: [] };
  const hoofd = schoon[0];
  const accent = schoon.filter(d => d !== hoofd && !d.neutraal && d.deel <= 25);
  const steun = schoon.filter(d => d !== hoofd && !accent.includes(d));
  return { delen: schoon, hoofd, steun, accent };
}

// Twee verhoudingen vergelijken: niet op kleurnaam maar op vorm. Leidt er één
// kleur even sterk, en zit het accent in dezelfde orde van grootte?
export function verhoudingLijkt(a, b) {
  if (!a || !b || !a.hoofd || !b.hoofd) return 0;
  let p = 0;
  // Het grootste blok ongeveer even groot (binnen 15 procentpunt).
  const dh = Math.abs(a.hoofd.deel - b.hoofd.deel);
  p += dh <= 10 ? 1 : dh <= 20 ? 0.5 : 0;
  // Even veel kleuren die meedoen.
  if (a.delen.length === b.delen.length) p += 0.5;
  else if (Math.abs(a.delen.length - b.delen.length) === 1) p += 0.25;
  // Accent: wel of geen, en zo ja ongeveer even groot.
  const aa = a.accent[0], ba = b.accent[0];
  if (!aa && !ba) p += 0.5;
  else if (aa && ba) p += Math.abs(aa.deel - ba.deel) <= 12 ? 0.5 : 0.25;
  // Voert een neutrale kleur, of een echte kleur? Dat verandert de hele look.
  if (a.hoofd.neutraal === b.hoofd.neutraal) p += 0.5;
  return p / 2.5;
}

// In woorden, zodat het onder een kaart kan staan.
export function verhoudingZin(v) {
  if (!v || !v.hoofd) return '';
  const stuk = d => `${d.kleur} ${d.deel}%`;
  const delen = [`${stuk(v.hoofd)} als hoofdkleur`];
  if (v.steun.length) delen.push(v.steun.slice(0, 2).map(stuk).join(' en ') + ' als steun');
  if (v.accent.length) delen.push(v.accent.slice(0, 2).map(stuk).join(' en ') + ' als accent');
  return delen.join(', ');
}

// ── SILHOUET ────────────────────────────────────────────────────────────────
// Waar zit het volume, blijft de taille zichtbaar, en welke lijn geeft dat?
// Dit is wat "hetzelfde silhouet" betekent als je een beeld namaakt.
const WIJD = i => i.pasvorm === 'wijd';
const STRAK = i => i.pasvorm === 'aansluitend';

export const STOPBAAR = new Set(['blouse', 't-shirt', 'top', 'topje', 'longsleeve']);
// Een dunne trui (fijn gebreid, sweatstof) kun je ook half instoppen; grof of
// pluizig breisel niet, dat bolt op.
export const instopbaar = b => STOPBAAR.has(b.soort) || (b.soort === 'trui' && !/grof|pluizig/.test(b.textuur || ''));

export function silhouetVan(slots) {
  const boven = slots.boven || slots.heel;
  const onder = slots.onder || slots.heel;
  const laag = slots.laag || slots.jas;
  const bovenWijd = !!(boven && (WIJD(boven) || (laag && WIJD(laag))));
  const onderWijd = !!(onder && WIJD(onder));
  const volume = bovenWijd && onderWijd ? 'beide' : bovenWijd ? 'boven' : onderWijd ? 'onder' : 'geen';
  // Taille zichtbaar: iets strak op de taille, een hoge taille onder, of een
  // riem. Een set hoort als geheel en zegt hier niets over.
  const taille = (onder && onder.taille === 'hoog') || (boven && STRAK(boven)) || !!slots.riem;
  // De lijn die eruit komt, in de termen die stylisten gebruiken.
  const lijn = volume === 'onder' ? 'A' : volume === 'boven' ? 'V' : volume === 'beide' ? 'O'
    : taille ? 'X' : 'recht';
  return { volume, taille, lijn,
    kort: !!(onder && (onder.lengte === 'cropped' || onder.snit === 'culotte')) };
}

export function silhouetLijkt(a, b) {
  if (!a || !b) return 0;
  let p = 0;
  if (a.volume === b.volume) p += 1.5;
  else if ((a.volume === 'beide' && b.volume !== 'geen') || (b.volume === 'beide' && a.volume !== 'geen')) p += 0.5;
  if (a.taille === b.taille) p += 0.75;
  if (a.lijn === b.lijn) p += 0.75;
  return p / 3;
}

export const silhouetZin = s => !s ? '' : [
  s.volume === 'geen' ? 'aansluitend silhouet' : `volume ${s.volume === 'beide' ? 'boven en onder' : s.volume}`,
  s.taille ? 'taille zichtbaar' : 'taille niet benadrukt',
  `${s.lijn}-lijn`,
].join(' · ');

// ── STOF ────────────────────────────────────────────────────────────────────
// Niet welk materiaal, maar het contrast: staat er iets soepels tegenover iets
// stevigs? Dat is wat een look zijn karakter geeft, en wat je kunt namaken ook
// als je de stof zelf niet hebt.
const SOEPEL = new Set(['glans', 'kant', 'fijn gebreid', 'grof gebreid', 'pluizig']);
const STEVIG = new Set(['denim', 'leer', 'suède', 'structuur', 'linnen']);
const karakterVan = t => SOEPEL.has(t) ? 'soepel' : STEVIG.has(t) ? 'stevig' : 'glad';

export function stofVan(items) {
  const texturen = items.filter(i => i.textuur).map(i => i.textuur);
  if (!texturen.length) return { contrast: 'niet te zien', families: [] };
  const soorten = new Set(texturen.map(karakterVan));
  const contrast = soorten.has('soepel') && soorten.has('stevig') ? 'soepel tegen stevig'
    : soorten.size === 1 && soorten.has('soepel') ? 'alles soepel'
    : soorten.size === 1 && soorten.has('stevig') ? 'alles stevig'
    : 'gemengd';
  return { contrast, families: [...new Set(texturen)] };
}

export function stofLijkt(a, b) {
  if (!a || !b || a.contrast === 'niet te zien' || b.contrast === 'niet te zien') return 0;
  let p = a.contrast === b.contrast ? 1 : 0.25;
  // Dezelfde stoffen erin is een bonus, maar het contrast weegt zwaarder: dat
  // is wat je ziet, ook als het suède is in plaats van leer.
  const gelijk = (a.families || []).filter(f => (b.families || []).includes(f)).length;
  if (gelijk) p += Math.min(0.5, gelijk * 0.25);
  return p / 1.5;
}

// Waarom klopt deze look? Kleur, vorm en stof in gewone taal, elk één regel.
// Alleen wat er echt te zien is: zonder bekende stof komt er geen stofregel.
const en = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l[l.length - 1];
export function klopt(o) {
  const v = verhouding(o.items);
  const uit = [];
  if (v.hoofd) {
    const steun = v.steun.slice(0, 2).map(d => d.kleur), accent = v.accent.slice(0, 2).map(d => d.kleur);
    uit.push(['Kleur', `${v.hoofd.kleur} voert de boventoon${steun.length ? `, ${en(steun)} ${steun.length > 1 ? 'steunen' : 'steunt'}` : ''}${accent.length ? `, met ${en(accent)} als accent` : ''}.`]);
  }
  const s = silhouetVan(o.slots);
  uit.push(['Vorm', {
    onder: 'ruim van onderen, rustig van boven', boven: 'ruim van boven, smaller van onderen',
    beide: 'boven en onder ruim', geen: 'dicht bij je lijf',
  }[s.volume] + (s.taille ? ', en je taille blijft zichtbaar.' : '.')]);
  const stof = stofVan(o.items);
  const zin = { 'soepel tegen stevig': 'zacht tegenover stevig', 'alles soepel': 'alles zacht', 'alles stevig': 'alles stevig', gemengd: 'een mix' }[stof.contrast];
  if (zin) uit.push(['Stof', `${zin} (${stof.families.slice(0, 4).join(', ')}).`]);
  return uit;
}

export const stofZin = s => !s ? '' : s.contrast
  + ((s.families || []).length ? ' (' + s.families.slice(0, 4).join(', ') + ')' : '');
