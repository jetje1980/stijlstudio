// "Maak na": een look van een foto zo exact mogelijk nabouwen uit je eigen kast.
//
// Jet, 27 dec 2026: "beter de looks en inspiratie analyseren, en bij maak na echt
// exact stijl en outfit nabouwen". Daarvoor zocht de app een gewone outfit met de
// gevonden stukken erin: er kwamen een pet en een vest bij die niet op de foto
// stonden, en een satijnen rok werd een spijkershort.
//
// Nu volgt de look de foto stuk voor stuk. Per stuk telt hoe goed jouw stuk erop
// lijkt (soort, kleur, print, stof, pasvorm, snit, lengte), en samen telt of de
// verhoudingen blijven: is op de foto alles ecru, dan horen jouw stukken ook bij
// elkaar te passen. Er komt niets bij, behalve wat je nodig hebt om de deur uit te
// kunnen (schoenen, een broek), en dat staat er dan bij.
//
// Botst de look met je rapport, dan zie je hem toch, met de regel erbij: jij koos
// dit beeld. Daaronder staat de versie die wel binnen je rapport blijft.
import { hex, info, METHODEN } from './kleur.js';
import { maakOutfit, slotVan, mouwen, kortOnder } from './engine.js';
import { isHogeLaars } from './broek-schoen.js';
import { SOORT_ROL, isOnderweg } from './labels.js';
import { verhouding, verhoudingUitDelen, verhoudingVanStukken, verhoudingLijkt,
         silhouetVan, silhouetLijkt, stofVan, stofLijkt } from './vorm.js';

// ── KLEUR ────────────────────────────────────────────────────────────────────
// Op het oog, niet op de naam: taupe en chocolade zijn allebei "bruin", maar op
// een foto zie je het verschil meteen. Afstand in CIELAB, waarbij een andere tint
// (beige of oudroze) zwaarder telt dan iets lichter of donkerder.
function lab(naam) {
  const h = hex(naam).replace('#', ''), v = h.length === 3 ? [...h].map(c => c + c).join('') : h;
  const [r, g, b] = [0, 2, 4].map(n => parseInt(v.slice(n, n + 2), 16) / 255).map(c => c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92);
  const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const x = f((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.9505), y = f(r * 0.2126 + g * 0.7152 + b * 0.0722), z = f((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const afstand = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], 1.4 * (p[1] - q[1]), 1.4 * (p[2] - q[2])); };
const DENIM = new Set(['denimblauw', 'denim', 'lichtblauw']);
function kleurLijkt(a, b) {
  if (a === b) return 1;
  let s = Math.exp(-((afstand(a, b) / 30) ** 2));
  // Oudroze ligt op papier niet ver van beige, maar een roze broek is geen beige broek:
  // een echte kleur kan niet doorgaan voor een neutrale, en andersom.
  if (!DENIM.has(a) && !DENIM.has(b) && info(a).neutraal !== info(b).neutraal) s *= 0.25;
  return DENIM.has(a) && DENIM.has(b) ? Math.max(s, 0.7) : s;
}
// Namen die een lezing net anders schrijft dan je kast.
const ANDERS = { 'gebroken wit': 'gebroken-wit', 'off white': 'gebroken-wit', crème: 'ecru', creme: 'ecru', olijf: 'olijf/khaki', khaki: 'olijf/khaki', olijfgroen: 'olijf/khaki', lila: 'lila/paars', donkergrijs: 'antraciet' };
export const kleuren = x => (x.kleur || []).filter(Boolean).map(k => ANDERS[String(k).toLowerCase()] || k);
function kleurPunten(s, i) {
  const a = kleuren(s), b = kleuren(i);
  if (!a.length || !b.length) return 0.5;
  // Bruin met witte strepen of wit met bruine: op de foto zie je hetzelfde.
  if (s.print && s.print === i.print && a[1] && b[1]) return Math.max(kleurLijkt(a[0], b[0]) * 0.6 + kleurLijkt(a[1], b[1]) * 0.4, (kleurLijkt(a[0], b[1]) + kleurLijkt(a[1], b[0])) * 0.48);
  const hoofd = Math.max(kleurLijkt(a[0], b[0]), b[1] ? kleurLijkt(a[0], b[1]) * 0.75 : 0);
  if (!a[1] && !b[1]) return hoofd;
  const tweede = a[1] && b[1] ? Math.max(kleurLijkt(a[1], b[1]), kleurLijkt(a[1], b[0]) * 0.75) : 0.4;
  return hoofd * 0.8 + tweede * 0.2;
}

// ── SOORT ────────────────────────────────────────────────────────────────────
// Wat voor elkaar kan doorgaan, en hoe goed. Staat een paar er niet bij, dan kan
// het niet: een short is geen midirok, hoe goed de kleur ook klopt.
const PAREN = {
  'top topje': 0.75, 'top t-shirt': 0.8, 'top longsleeve': 0.75, 'top blouse': 0.5, 'topje t-shirt': 0.45, 'topje sporttop': 0.5,
  't-shirt longsleeve': 0.6, 't-shirt blouse': 0.35, 'longsleeve trui': 0.6, 'longsleeve blouse': 0.45, 'trui vest': 0.55, 'trui top': 0.35, 'trui blouse': 0.25,
  'vest gilet': 0.4, 'vest teddy': 0.45, 'vest blazer': 0.35, 'vest jas': 0.35, 'blazer jas': 0.55, 'blazer trenchcoat': 0.4, 'blazer gilet': 0.35, 'teddy jas': 0.6, 'teddy trui': 0.4, 'jas trenchcoat': 0.65, 'jas gilet': 0.3,
  'jeans broek': 0.65, 'jeans pantalon': 0.45, 'broek pantalon': 0.9, 'broek legging': 0.2, 'jeans legging': 0.2,
  'jurk jumpsuit': 0.5, 'co-ord jumpsuit': 0.6, 'jurk co-ord': 0.4,
  'sneakers loafers': 0.35, 'loafers hakken': 0.45, 'loafers laarzen': 0.4, 'loafers sandalen': 0.3, 'hakken sandalen': 0.55, 'hakken laarzen': 0.45, 'sneakers laarzen': 0.25,
  'muts pet': 0.35,
};
const soortLijkt = (a, b) => a === b ? 1 : PAREN[`${a} ${b}`] || PAREN[`${b} ${a}`] || 0;
const SIERAAD = [['oor', /oor|creool|creol|hoepel/i], ['hals', /ketting|collier/i], ['pols', /armband|bangle/i], ['ring', /\bring/i]];
const welkSieraad = t => (SIERAAD.find(([, r]) => r.test(t || '')) || [''])[0];

// ── VORM ─────────────────────────────────────────────────────────────────────
const BREED = { aansluitend: 0, kort: 1, recht: 1, wijd: 2 };
const SNITTEN = [['wide leg', 'palazzo', 'flared', 'cargo'], ['barrel', 'ballon'], ['recht', 'mom', 'bootcut'], ['slim', 'legging', 'potlood'], ['A-lijn', 'plissé', 'wikkel']];
const snitLijkt = (a, b) => a === b ? 1 : SNITTEN.some(g => g.includes(a) && g.includes(b)) ? 0.65 : 0.2;
const LANG = { mini: 0, cropped: 1, midi: 1.6, maxi: 2.4, 'volle lengte': 2.4 };
const ZACHT = new Set(['fijn gebreid', 'grof gebreid', 'pluizig']);
const STEVIG = new Set(['denim', 'structuur', 'linnen']);
const OPVALLEND = new Set(['glans', 'leer', 'kant', 'pluizig', 'suède']);
function stofLijktOp(a, b) {
  if (a === b) return 1;
  for (const g of [ZACHT, STEVIG, new Set(['leer', 'suède']), new Set(['glans', 'kant', 'glad'])]) if (g.has(a) && g.has(b)) return 0.55;
  return 0.15;
}
const lengteVan = i => i.lengte || (i.soort === 'rok' && (['mini', 'midi', 'maxi'].find(l => new RegExp(l, 'i').test(i.naam || '')) || (/rokje/i.test(i.naam || '') ? 'mini' : ''))) || '';

// Woorden die een stuk echt onderscheiden ("half-zip", "ballonmouw", "hart"), op de
// stam en vanaf het begin van een woord: "hak" zit in "khaki".
const GEWOON = new Set(['zara', 'mango', 'maat', 'deel', 'hoort', 'soort', 'mijn', 'wijde', 'wijd', 'strakke', 'oversized', 'recht', 'rechte', 'lange', 'korte', 'kort', 'brede', 'grote', 'kleine', 'with', 'over', 'onder', 'broek', 'shirt', 'hals', 'mouw', 'mouwen', 'fijn', 'grof', 'gebreid', 'gebreide', 'fijngebreid', 'fijngebreide', 'donker', 'licht']);
const woorden = t => String(t || '').toLowerCase().split(/[^a-z0-9à-ÿ]+/).filter(w => w.length >= 4 && !GEWOON.has(w));
function woordOverlap(s, i) {
  const b = woorden(`${i.naam} ${i.beschrijving || ''}`), weg = new Set([...kleuren(s), s.soort].flatMap(woorden));
  return [...new Set(woorden([s.wat, s.detail].filter(Boolean).join(' ')))].filter(w => !weg.has(w) && b.some(x => x.startsWith(w) || w.startsWith(x))).length;
}

// Hoe goed lijkt dit stuk op wat er op de foto staat? 0 tot 1, met per onderdeel
// de punten erbij, zodat de app kan zeggen wat er anders is.
export function lijktOp(s, i) {
  const soort = soortLijkt(s.soort, i.soort);
  if (!soort) return null;
  if (s.soort === 'sieraad') { const a = welkSieraad(s.wat), b = welkSieraad(i.naam); if (a && a !== b) return null; }
  const d = { soort, kleur: kleurPunten(s, i) };
  const voet = SOORT_ROL[s.soort] === 'schoen';
  // Bij schoenen maakt de vorm de look: zoek je cognac loafers, dan zijn donkerbruine
  // loafers dichterbij dan cognac boots.
  if (voet && soort === 1 && s.kleur?.length && i.kleur?.length && info(kleuren(s)[0]).fam === info(kleuren(i)[0]).fam) d.kleur = Math.max(d.kleur, 0.6);
  d.print = !s.print && !i.print ? 1 : s.print === i.print ? 1 : s.print && i.print ? 0.35 : 0;
  if (s.textuur && i.textuur && s.soort !== 'sieraad') d.stof = stofLijktOp(s.textuur, i.textuur);
  const schoen = voet, los = ['tas', 'accessoire'].includes(SOORT_ROL[s.soort]);
  if (!schoen && !los) {
    if (s.pasvorm in BREED && i.pasvorm in BREED) d.pasvorm = s.pasvorm === i.pasvorm ? 1 : [0.75, 0.45, 0][Math.abs(BREED[s.pasvorm] - BREED[i.pasvorm])];
    if (s.snit && i.snit) d.snit = snitLijkt(s.snit, i.snit);
    if (lengteVan(s) && lengteVan(i)) d.lengte = Math.max(0, 1 - Math.abs(LANG[lengteVan(s)] - LANG[lengteVan(i)]) / 1.6);
    if (s.mouw && ['boven', 'heel'].includes(SOORT_ROL[s.soort])) d.mouw = s.mouw === mouwen(i) ? 1 : 0.2;
    if (s.taille && i.taille) d.taille = s.taille === i.taille ? 1 : 0.4;
  }
  if (s.soort === 'laarzen' && i.soort === 'laarzen') {
    const hoog = s.hoogte ? s.hoogte === 'hoog' : /knie|hoge|hoog/i.test(s.wat || '') && !/enkel/i.test(s.wat || '');
    d.hoogte = hoog === isHogeLaars(i) ? 1 : 0;
  }
  // Satijn, leer, kant en pluizig maken een look; glad of structuur zie je amper.
  const weeg = { soort: schoen ? 6 : 3, kleur: 3.2, print: s.print ? 3 : 1.6, stof: OPVALLEND.has(s.textuur) || OPVALLEND.has(i.textuur) ? 2.4 : 1.2, pasvorm: 1.2, snit: 1.6, lengte: 1.3, mouw: 0.6, taille: 0.3, hoogte: 2 };
  let t = 0, w = 0;
  for (const k in d) { t += d[k] * weeg[k]; w += weeg[k]; }
  // De kleur zie je het eerst: klopt die niet, dan redt de rest het niet.
  const punten = (t / w) * (0.72 + 0.28 * d.kleur) + Math.min(0.08, woordOverlap(s, i) * 0.04);
  return { punten, d };
}

// Een tweede kleur die je echt ziet (kobalten mouwen aan een wit shirt) en die jouw
// stuk niet heeft.
const mistKleur = (s, i) => kleuren(s).slice(1).find(k => kleurLijkt(k, kleuren(s)[0]) < 0.3 && kleuren(i).length && !kleuren(i).some(x => kleurLijkt(k, x) >= 0.35));
// "Dit heb je" zeggen we alleen als het klopt: zelfde soort stuk, zelfde kleur.
const graadVan = (l, s, i) => !l ? null : l.punten >= 0.8 && l.d.kleur >= 0.7 && l.d.soort >= 0.75 && l.d.print === 1 && !(l.d.stof < 0.5) && !(l.d.pasvorm < 0.4) && !mistKleur(s, i) ? 'zelfde' : l.punten >= 0.6 && l.d.kleur >= 0.35 ? 'lijkt' : 'anders';
const kort = k => (k || []).filter(Boolean).join(' met ');
function verschil(s, i, l) {
  if (!l) return [];
  const { d } = l, uit = [];
  if (d.soort < 0.75) uit.push(`${i.soort} in plaats van ${s.soort}`);
  if (d.kleur < 0.7) uit.push(`${kort(i.kleur)} in plaats van ${kort(s.kleur)}`);
  else if (d.print === 1 && mistKleur(s, i)) uit.push(`zonder ${mistKleur(s, i)}`);
  if (d.print < 1) uit.push(!s.print ? `met ${i.print}print` : !i.print ? `zonder ${s.print}` : `${i.print} in plaats van ${s.print}`);
  if (d.stof < 0.5) uit.push(`${i.textuur}, niet ${s.textuur}`);
  if (d.lengte < 0.7) uit.push(`${lengteVan(i)}, niet ${lengteVan(s)}`);
  else if (d.pasvorm < 0.5) uit.push(`${i.pasvorm}, niet ${s.pasvorm}`);
  if (d.hoogte === 0) uit.push(isHogeLaars(i) ? 'hoger dan op de foto' : 'lager dan op de foto');
  // Het belangrijkste eerst; meer dan drie verschillen leest niemand.
  return uit.slice(0, 3);
}

// ── WAAR ZIT ELK STUK ────────────────────────────────────────────────────────
// Twee bovenstukken op één foto is een laag eronder: een wit shirt dat onder een
// trui uitkomt hoort erbij, maar is niet je bovenstuk.
const DIK = { topje: 0, sporttop: 0, 't-shirt': 1, top: 1, longsleeve: 2, blouse: 2, trui: 3 };
const HOOFD = ['boven', 'onder', 'heel', 'laag', 'jas', 'schoen', 'tas', 'muts', 'sjaal', 'riem', 'sieraad'];
export function plekken(stukken) {
  const rijen = (stukken || []).map((stuk, n) => ({ n, stuk, slot: stuk.soort === 'zonnebril' ? 'extra' : slotVan({ soort: stuk.soort, rol: SOORT_ROL[stuk.soort] || stuk.rol || 'accessoire' }) }));
  const boven = rijen.filter(r => r.slot === 'boven');
  if (boven.length > 1) {
    const onderop = r => (r.stuk.laag === 'basis' ? -5 : 0) + (/\bonder (de|het|een)\b|eronder|manchet|randje/i.test(r.stuk.wat || '') ? -3 : 0) + (DIK[r.stuk.soort] ?? 1);
    boven.sort((a, b) => onderop(b) - onderop(a)).slice(1).forEach(r => { r.slot = 'extra'; r.eronder = true; });
  }
  const bezet = new Set();
  for (const r of rijen) { if (r.slot === 'extra') continue; if (bezet.has(r.slot) || !HOOFD.includes(r.slot)) r.slot = 'extra'; else bezet.add(r.slot); }
  return rijen;
}
const GEWICHT = { heel: 1.6, boven: 1, onder: 1.1, laag: 0.9, jas: 1, schoen: 0.7, tas: 0.5, extra: 0.35 };
const gewicht = r => GEWICHT[r.slot] ?? 0.35;
const KERN = new Set(['heel', 'boven', 'onder', 'laag', 'jas', 'schoen', 'tas']);

// Per stuk op de foto alles uit je kast dat ervoor door kan gaan, de beste eerst.
export function zoekNa(kast, stukken) {
  return plekken(stukken).map(r => {
    const opties = kast.map(item => ({ item, l: lijktOp(r.stuk, item) })).filter(x => x.l)
      .sort((a, b) => b.l.punten - a.l.punten);
    // Een accessoire dat er niet op lijkt laten we weg; een broek of jas hoort in
    // de look, dus daar komt het dichtste voor in de plaats.
    return { ...r, opties: opties.filter(x => KERN.has(r.slot) ? x.l.punten >= (r.slot === 'tas' ? 0.5 : 0.35) : x.l.punten >= 0.55 && x.l.d.kleur >= 0.35) };
  });
}

// ── DE HELE LOOK ─────────────────────────────────────────────────────────────
// Wat je uit het beeld als geheel wilt halen: silhouet, stof en kleurverhouding.
// De verhouding komt uit de kleur per stuk (na te kijken), niet uit een percentage
// dat de AI schat.
export function doelVan(analyse) {
  if (!analyse) return null;
  const uitStukken = verhoudingVanStukken((analyse.stukken || []).map(s => ({ ...s, kleur: kleuren(s) })), SOORT_ROL);
  const delen = (analyse.kleurverdeling || []).filter(d => d && d.kleur && d.deel > 0);
  const vh = uitStukken || (delen.length ? verhoudingUitDelen(delen) : null);
  return {
    silhouet: analyse.silhouet && analyse.silhouet.volume ? analyse.silhouet : null,
    stof: analyse.stof && analyse.stof.contrast ? analyse.stof : null,
    verhouding: vh,
    bron: uitStukken ? 'stukken' : delen.length ? 'schatting' : '',
    methode: METHODEN[analyse.methode] ? analyse.methode : null,
    families: vh ? [...new Set(vh.delen.map(d => d.fam))] : [],
  };
}

// Hoe dicht zit deze look bij het beeld? In losse onderdelen, zodat je ziet wát er
// klopt.
export function hoeNa(o, doel) {
  if (!doel) return null;
  const eigen = { silhouet: silhouetVan(o.slots), stof: stofVan(o.items), verhouding: verhouding(o.items) };
  return {
    silhouet: doel.silhouet ? silhouetLijkt(doel.silhouet, eigen.silhouet) : null,
    stof: doel.stof ? stofLijkt(doel.stof, eigen.stof) : null,
    verhouding: doel.verhouding ? verhoudingLijkt(doel.verhouding, eigen.verhouding) : null,
    kleurfamilies: doel.families.length ? doel.families.filter(f => eigen.verhouding.delen.some(d => d.fam === f)).length / doel.families.length : null,
    zelfdeManier: doel.methode ? o.kleur.methode === doel.methode : null, eigen,
  };
}

// Blijven de kleuren zich tot elkaar verhouden zoals op de foto? Trui en rok allebei
// ecru: dan horen jouw trui en rok ook dicht bij elkaar te liggen, in welke kleur dan
// ook.
function samenhang(rijen) {
  const r = rijen.filter(x => x.item && ['boven', 'onder', 'heel', 'laag', 'jas'].includes(x.slot) && kleuren(x.stuk).length && kleuren(x.item).length);
  let t = 0, n = 0;
  for (let a = 0; a < r.length; a++) for (let b = a + 1; b < r.length; b++) {
    const foto = Math.min(60, afstand(kleuren(r[a].stuk)[0], kleuren(r[b].stuk)[0])), kast = Math.min(60, afstand(kleuren(r[a].item)[0], kleuren(r[b].item)[0]));
    t += 1 - Math.abs(foto - kast) / 60; n++;
  }
  return n ? t / n : 1;
}

// Een pak op de foto (jasje en broek in dezelfde kleur) hoort uit jouw kast ook een
// pak te worden, als je er een hebt.
function alsPak(rijen) {
  const a = rijen.find(x => x.slot === 'laag'), b = rijen.find(x => x.slot === 'onder');
  return !!(a?.item?.set && b?.item && a.item.set === b.item.set && kleuren(a.stuk)[0] === kleuren(b.stuk)[0]);
}

function bouw(rijen, erbij, ctx) {
  const slots = {}, extra = [];
  for (const r of rijen) if (r.item) { if (r.slot === 'extra') extra.push(r.item); else slots[r.slot] = r.item; }
  Object.assign(slots, erbij);
  if (extra.length) slots.extra = extra;
  return maakOutfit(slots, ctx);
}
// Wat je rapport liever niet heeft telt hier ook, al is het in de app geen verbod
// meer (`rapport`): dan zie je de waarschuwing en de versie die er wel bij past.
const hard = o => o.check.problemen.filter(p => !p.zacht || p.rapport);

// Alle stukken samen kiezen. Eén stuk uit je kast kan maar één keer, dus niet per
// stuk de beste pakken maar de beste combinatie. `streng`: alleen looks die binnen
// je rapport blijven.
function besteLook(gezocht, doel, ctx, { streng = false, vast = {}, erbij = {} } = {}) {
  const totaal = gezocht.reduce((t, r) => t + gewicht(r), 0) || 1;
  const diep = streng ? 9 : 6, breed = streng ? 260 : 70;
  let straal = [{ rijen: [], ids: new Set(Object.values(erbij).map(i => i.id)), p: 0 }];
  for (const r of [...gezocht].sort((a, b) => (b.n in vast) - (a.n in vast) || gewicht(b) - gewicht(a))) {
    const gekozen = r.n in vast ? r.opties.filter(o => o.item.id === vast[r.n]) : null;
    // Wat er het meest op lijkt wint; iets anders alleen als het er vlak bij zit. Heb je
    // niets dat er echt op lijkt, dan mag de samenhang met de rest meer meebeslissen.
    const eerste = r.opties[0]?.l.punten || 0, marge = eerste < 0.6 ? 0.12 : 0.03;
    const opties = gekozen && (gekozen.length || vast[r.n] === null) ? gekozen
      : r.opties.slice(0, diep).filter((o, n) => streng || n < 1 || gezocht.some(x => x !== r && x.opties[0]?.item === r.opties[0].item) || o.l.punten >= eerste - marge);
    // Leeg mag alleen als er niets is, of (binnen je rapport) bij een los stuk.
    const leeg = !opties.length || (streng && !['boven', 'onder', 'heel', 'schoen'].includes(r.slot));
    const volgende = [];
    for (const s of straal) {
      const vrij = opties.filter(o => !s.ids.has(o.item.id));
      for (const o of vrij) volgende.push({ rijen: s.rijen.concat({ ...r, item: o.item, l: o.l }), ids: new Set(s.ids).add(o.item.id), p: s.p + o.l.punten * gewicht(r) });
      if (leeg || !vrij.length) volgende.push({ ...s, rijen: s.rijen.concat({ ...r, item: null, l: null }) });
    }
    straal = volgende.sort((a, b) => b.p - a.p).slice(0, breed);
  }
  let beste = null;
  for (const s of straal) {
    const o = bouw(s.rijen, erbij, ctx), fouten = hard(o);
    if (streng && fouten.length) continue;
    const na = hoeNa(o, doel), som = ['silhouet', 'stof', 'verhouding'].map(k => na[k]).filter(x => x !== null);
    // Per stuk weegt verreweg het zwaarst. Lijken twee stukken er even goed op, dan
    // wint wat samen het beeld bewaart en je rapport heel laat.
    const punten = s.p / totaal + samenhang(s.rijen) * 0.08 + (alsPak(s.rijen) ? 0.06 : 0) + (som.length ? som.reduce((a, b) => a + b, 0) / som.length : 0) * 0.05 - fouten.length * 0.02;
    if (!beste || punten > beste.punten) beste = { punten, o, na, rijen: s.rijen.sort((a, b) => a.n - b.n) };
  }
  return beste;
}

// Wat niet op de foto staat maar wat je wel aan moet: een onderkant, een bovenstuk,
// schoenen. Hier kiest de gewone stylist, binnen je rapport.
function vulAan(look, kast, ctx, vast) {
  const erbij = {}, opties = {}, heeft = s => look.o.slots[s] || erbij[s];
  const nodig = [];
  if (!heeft('heel')) { if (!heeft('boven')) nodig.push('boven'); if (!heeft('onder')) nodig.push('onder'); }
  if (!heeft('schoen')) nodig.push('schoen');
  for (const slot of nodig) {
    const lijst = [];
    for (const i of kast) {
      if (i.rol !== slot || look.o.items.some(x => x.id === i.id) || ['sporttop', 'legging', 'short', 'zwemkleding'].includes(i.soort) || i.open) continue;
      const o = maakOutfit({ ...look.o.slots, ...erbij, [slot]: i }, ctx), k = info(kleuren(i)[0]);
      // Rustig: het hoort niet bij de foto, dus het mag ook niet opvallen.
      const p = o.score - hard(o).length * 5 - (k.neutraal ? 0 : 4) - (i.print ? 4 : 0) - (kortOnder(i) ? 6 : 0);
      lijst.push({ p, i });
    }
    lijst.sort((a, b) => b.p - a.p);
    const kies = lijst.find(x => x.i.id === vast['+' + slot]) || lijst[0];
    if (kies) { erbij[slot] = kies.i; opties[slot] = lijst.slice(0, 9).map(x => x.i); }
  }
  return { erbij, opties };
}

// `vast`: {nummer van het stuk: id}, wat jij of de stylist al koos (null: niets), en
// {'+schoen': id} voor wat erbij komt omdat het niet op de foto staat.
export function naMaken(kast, analyse, ctx = {}, vast = {}) {
  const c = { rapport: ctx.rapport, weer: ctx.weer, geheugen: ctx.geheugen, printMix: ctx.printMix || !!analyse.printMix };
  // Wat nog onderweg is kun je niet aan. Is het wel de beste, dan zeggen we dat.
  const hier = kast.filter(i => !isOnderweg(i) || Object.values(vast).includes(i.id));
  const doel = doelVan(analyse), gezocht = zoekNa(hier, analyse.stukken), straks = zoekNa(kast.filter(isOnderweg), analyse.stukken);
  const maak = streng => {
    let look = besteLook(gezocht, doel, c, { streng, vast });
    if (!look || !look.o.items.length) return null;
    const { erbij, opties } = vulAan(look, hier, c, vast);
    if (Object.keys(erbij).length) look = besteLook(gezocht, doel, c, { streng, vast, erbij }) || look;
    return { ...look.o, na: look.na, rijen: look.rijen, erbij: Object.entries(erbij).map(([slot, item]) => ({ slot, item, opties: opties[slot] })) };
  };
  const rij = r => {
    const st = (straks.find(x => x.n === r.n)?.opties || [])[0];
    return { n: r.n, stuk: r.stuk, slot: r.slot, eronder: !!r.eronder, item: r.item, graad: graadVan(r.l, r.stuk, r.item), punten: r.l ? r.l.punten : 0, anders: r.item ? verschil(r.stuk, r.item, r.l) : [],
      opties: r.opties.slice(0, 9).map(o => o.item), straks: st && st.l.punten > (r.l ? r.l.punten : 0.5) + 0.04 ? st.item : null };
  };
  const exact = maak(false);
  const botst = exact ? hard(exact).map(p => p.tekst) : [];
  // Kan het ook binnen je rapport? Alleen als het echt een andere look is.
  const rapport = botst.length ? maak(true) : null;
  const gevonden = exact ? exact.rijen.map(rij) : gezocht.map(r => rij({ ...r, item: null, l: null }));
  return { exact, botst, rapport, gevonden, mist: gevonden.filter(g => !g.item), doel };
}

// Hoe de look op de foto gedragen wordt, per stuk uit je kast: voor de tekst naar
// ChatGPT (draagwijze.js).
export const gedragenZo = rijen => Object.fromEntries(rijen.filter(r => r.item && r.stuk.gedragen).map(r => [r.item.id, r.stuk.gedragen]));
