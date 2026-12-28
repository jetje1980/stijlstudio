// "In de stijl van …": de look van iemand die je volgt, vertaald naar jouw kast.
// Een stijl is een recept in staat.influencers[].recept, dus gegevens en geen
// code: een nieuwe influencer erbij vraagt geen aanpassing hier.
//   { naam, kern, prompt, kenmerken: [{ naam, zoek: [eis], weeg, moet, tip, anders }], tips: [],
//     printMix: true als twee prints samen bij deze stijl horen,
//     draag: [{ zoek: [eis], hoe }], hoe je een stuk draagt op een beeld (draagwijze.js),
//     nooit: [eis], stukken die deze stijl nooit pakt (jouw eigen vaste stuk mag altijd),
//     minder: [eis], stukken die ze zelden draagt: kost punten, verbiedt niets,
//     keur: waar de stylist op let bij het kiezen (zonder: de vragen in ai.js) }
// Een eis is { slot|soort|snit|pasvorm|textuur|print|kleur|fam|woord|weer: [waarden] }
// (print kan 'geen' zijn; weer is koud, fris, mild of warm, zoals in engine.js);
// binnen een eis moet alles kloppen, van de eisen in `zoek` is één genoeg.
// Een kenmerk kan ook een patroon zijn: niet één stuk, maar hoe het samen gaat.
// "Patronen in kleurcombinaties, materialen, vorm en stylen" (Jet, 28 dec 2026).
//   { naam, deel: kleur|stof|vorm|stylen, weeg,
//     samen: [[eis, …], [eis, …]], van elke groep een ander stuk,
//     look: { methode, volume, stof, lijn, weer: [waarden], kleuren, prints: [min, max], terug: true } }
// (terug: een echte kleur die op twee stukken zit). Een patroon geeft punten en
// verbiedt niets. Per deel telt het sterkste patroon vol en elk volgende minder:
// patronen zijn verschillende manieren om bij iemand uit te komen, geen lijstje
// dat af moet.
// Kies je een stijl, dan laat de motor je eigen stijlregels los (engine.js,
// `losgelaten`). Buiten die keuze gelden ze gewoon.
import { info, hoofdkleur } from './kleur.js';
import { silhouetVan, stofVan } from './vorm.js';

export const VELDEN = ['slot', 'soort', 'snit', 'pasvorm', 'textuur', 'print', 'kleur', 'fam', 'woord', 'weer'];
export const DELEN = { kleur: 'Kleurcombinaties', stof: 'Materialen', vorm: 'Vorm', stylen: 'Stylen' };
const LOOK = ['methode', 'volume', 'stof', 'lijn', 'weer'], TEL = ['kleuren', 'prints'];
const ZELDEN = 5;   // wat zij zelden draagt: iets anders gaat voor, maar het mag
const PER_STIJL = 6;   // zoveel punten voor een kenmerk dat er helemaal bij hoort

const letters = 'a-z0-9à-ÿ';
// Aan het begin van een woord, nooit middenin: "hak" zit in "khaki".
const heeftWoord = (tekst, w) => new RegExp(`(^|[^${letters}])${String(w).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(tekst);

export function klopt(i, slot, eis, weer) {
  return Object.entries(eis).every(([veld, w]) => {
    if (veld === 'weer') return !weer || w.includes(weer);
    if (veld === 'slot') return w.includes(slot);
    if (veld === 'print') return w.includes(i.print || 'geen');
    if (veld === 'kleur') return w.includes(hoofdkleur(i));
    if (veld === 'fam') return w.includes(info(hoofdkleur(i)).fam);
    if (veld === 'woord') { const t = `${i.naam} ${i.beschrijving || ''}`.toLowerCase(); return w.some(x => heeftWoord(t, x)); }
    return w.includes(i[veld]);
  });
}

// Van elke groep een ander stuk: rood bij jeans is geen rode jeans.
function verdeel(groepen, past, n = 0, bezet = []) {
  if (n === groepen.length) return bezet;
  for (const x of past[n]) {
    if (bezet.includes(x)) continue;
    const uit = verdeel(groepen, past, n + 1, [...bezet, x]);
    if (uit) return uit;
  }
  return null;
}

// Wat je alleen aan de hele look ziet: de kleurmanier, het silhouet, het
// contrast in stof, hoeveel echte kleuren en prints. Eén keer per look, en
// alleen wat het recept vraagt.
function kijker(o, stukken) {
  const maak = {
    methode: () => o.kleur?.methode, volume: () => silhouetVan(o.slots).volume, lijn: () => silhouetVan(o.slots).lijn,
    stof: () => stofVan(stukken.filter(([s]) => ['boven', 'onder', 'heel', 'laag', 'jas', 'schoen'].includes(s)).map(([, i]) => i)).contrast,
    fams: () => stukken.filter(([, i]) => i.soort !== 'sieraad').map(([, i]) => info(hoofdkleur(i))).filter(k => !k.neutraal && k.fam !== 'multi').map(k => k.fam),
    prints: () => stukken.filter(([, i]) => i.print).length,
  }, weet = {};
  return veld => veld in weet ? weet[veld] : (weet[veld] = maak[veld]());
}
function ziet(look, kijk, weer) {
  const binnen = (n, [van, tot]) => n >= van && n <= tot;
  return Object.entries(look).every(([veld, w]) => veld === 'weer' ? !weer || w.includes(weer)
    : veld === 'kleuren' ? binnen(new Set(kijk('fams')).size, w) : veld === 'prints' ? binnen(kijk('prints'), w)
    : veld === 'terug' ? new Set(kijk('fams')).size < kijk('fams').length : w.includes(kijk(veld)));
}

// Per kenmerk: welk stuk in deze look het doet, of null. `items` is wat je kunt
// aanwijzen: bij een patroon meer stukken, bij iets van de hele look niets.
export function kenmerkenIn(o, recept, weer) {
  const stukken = Object.entries(o.slots).flatMap(([s, i]) => [].concat(i || []).map(x => [s, x]));
  const vind = eisen => stukken.filter(([s, i]) => eisen.some(e => klopt(i, s, e, weer))).map(([, i]) => i);
  const kijk = kijker(o, stukken);
  return recept.kenmerken.map(k => {
    if (k.look && !ziet(k.look, kijk, weer)) return { kenmerk: k, item: null, items: [] };
    if (!k.zoek.length) return { kenmerk: k, item: stukken[0]?.[1] || null, items: [] };
    const items = k.samen ? verdeel(k.samen, k.samen.map(vind)) || [] : vind(k.zoek).slice(0, 1);
    return { kenmerk: k, item: items[0] || null, items };
  });
}
// Wat je erover vertelt: per deel de sterkste, hoogstens twee.
export function patronenIn(o, recept, weer) {
  const wel = kenmerkenIn(o, recept, weer).filter(x => x.item).sort((a, b) => b.kenmerk.weeg - a.kenmerk.weeg);
  return [...Object.entries(DELEN), [undefined, '']].map(([deel, naam]) => ({ deel, naam, lijst: wel.filter(x => x.kenmerk.deel === deel).slice(0, deel ? 2 : 8) })).filter(d => d.lijst.length);
}
// Wat haar sterkste patroon is op een punt waar deze look niets van haar heeft: eerlijk
// zeggen, dan snap je waarom hij niet helemaal van haar is.
export function mistIn(o, recept, weer) {
  const alle = kenmerkenIn(o, recept, weer);
  return Object.keys(DELEN).filter(d => !alle.some(x => x.item && x.kenmerk.deel === d))
    .map(d => alle.filter(x => x.kenmerk.deel === d).sort((a, b) => b.kenmerk.weeg - a.kenmerk.weeg)[0]?.kenmerk).filter(Boolean);
}
const MINDER = [1, 0.5, 0.25];
export function stijlPunten(o, recept, weer) {
  const per = {};
  let t = 0;
  for (const { kenmerk, item } of kenmerkenIn(o, recept, weer)) {
    if (!item) continue;
    const w = (kenmerk.weeg ?? 1) * PER_STIJL;
    if (kenmerk.deel) (per[kenmerk.deel] = per[kenmerk.deel] || []).push(w); else t += w;
  }
  for (const l of Object.values(per)) l.sort((a, b) => b - a).forEach((w, n) => { t += w * (MINDER[n] ?? 0.1); });
  // Mixt iemand geen prints, dan gaat één print voor; een set hoort gewoon samen.
  const bedrukt = ['boven', 'onder', 'heel', 'laag', 'jas'].map(s => o.slots[s]).filter(i => i?.print);
  if (!recept.printMix && bedrukt.length > 1 && !(bedrukt[0].set && bedrukt.every(i => i.set === bedrukt[0].set))) t -= ZELDEN;
  if (recept.minder?.length) for (const [s, i] of Object.entries(o.slots)) for (const x of [].concat(i || [])) if (recept.minder.some(e => klopt(x, s, e, weer))) t -= ZELDEN;
  return t;
}
// Wat jij zelf koos staat vast en hoeft niet aan het recept te voldoen: gaat een
// kenmerk over die plek, dan is het geen eis meer maar een pluspunt, en vult de stijl de rest aan. Zonder
// dit gaf je bloemenbroek bij Hortense niets, want zij draagt daar luipaard.
const DICHT = { onder: ['onder', 'heel'], boven: ['boven', 'heel'], heel: ['heel', 'boven', 'onder'] };
export function heeftKern(o, recept, weer, vast = []) {
  const plek = new Set(Object.entries(o.slots).filter(([, i]) => [].concat(i || []).some(x => vast.includes(x.id))).flatMap(([s]) => DICHT[s] || [s]));
  return kenmerkenIn(o, recept, weer).every(x => x.item || !x.kenmerk.moet || x.kenmerk.zoek.some(e => (e.slot || []).some(s => plek.has(s))));
}
// De looks met de meeste kenmerken eerst; bij gelijk de volgorde van de motor.
export const opStijl = (looks, recept, weer) => looks.map((o, n) => [o, stijlPunten(o, recept, weer), n]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(([o]) => o);
const wil = soort => recept => recept.kenmerken.some(k => k.zoek.some(e => (e.soort || []).includes(soort)));
export const wilRiem = wil('riem'), wilPet = wil('pet');
export const nooitInStijl = (i, slot, recept, weer) => (recept.nooit || []).some(e => klopt(i, slot, e, weer));

// Wat uit je gegevens of van de AI komt, eerst nakijken: een recept dat niet
// klopt zou anders stilletjes elke look wegstrepen.
export function schoonRecept(r) {
  if (!r || typeof r !== 'object') return null;
  const tekst = (t, n) => String(t || '').trim().slice(0, n);
  const eisen = z => (Array.isArray(z) ? z : []).map(e => Object.fromEntries(VELDEN
    .map(v => [v, [].concat(e?.[v] ?? []).filter(x => typeof x === 'string' && x.trim())]).filter(([, w]) => w.length))).filter(e => Object.keys(e).length);
  const kijkt = l => {
    const uit = {};
    for (const v of LOOK) { const w = [].concat(l?.[v] ?? []).filter(x => typeof x === 'string' && x); if (w.length) uit[v] = w; }
    for (const v of TEL) if (Array.isArray(l?.[v]) && l[v].length === 2 && l[v].every(Number.isFinite)) uit[v] = l[v];
    if (l?.terug === true) uit.terug = true;
    return Object.keys(uit).some(v => v !== 'weer') ? uit : null;
  };
  const kenmerken = (Array.isArray(r.kenmerken) ? r.kenmerken : []).map(k => {
    // Valt er een groep weg omdat hij niet klopt, dan zegt het patroon iets anders: dan liever niet.
    const samen = (Array.isArray(k?.samen) ? k.samen : []).map(eisen), heel = samen.length > 1 && samen.every(g => g.length);
    const look = kijkt(k?.look);
    return { ...(DELEN[k?.deel] ? { deel: k.deel } : {}), ...(heel ? { samen: samen.slice(0, 4) } : {}), ...(look ? { look } : {}),
    naam: tekst(k?.naam, 60), tip: tekst(k?.tip, 200), anders: tekst(k?.anders, 200), moet: k?.moet === true,
    weeg: Math.min(1.5, Math.max(0.2, Number(k?.weeg) || 1)),
    // van een patroon staan hier alle stukken die erbij horen, voor wie er één zoekt
    zoek: heel ? samen.slice(0, 4).flat() : samen.length ? [] : eisen(k?.zoek) };
  }).filter(k => k.naam && (k.zoek.length || (k.look && !k.samen))).slice(0, 18);
  if (kenmerken.length < 2) return null;
  // Hoogstens twee harde eisen, anders blijft er van je kast niets over.
  let n = 0;
  for (const k of kenmerken) if (k.moet && ++n > 2) k.moet = false;
  return { naam: tekst(r.naam, 30), kern: tekst(r.kern, 300), prompt: tekst(r.prompt, 4000), keur: tekst(r.keur, 600), printMix: r.printMix === true, nooit: eisen(r.nooit).slice(0, 12), minder: eisen(r.minder).slice(0, 12), kenmerken,
    draag: (Array.isArray(r.draag) ? r.draag : []).map(d => ({ zoek: eisen(d?.zoek), hoe: tekst(d?.hoe, 200) })).filter(d => d.zoek.length && d.hoe).slice(0, 12),
    tips: (Array.isArray(r.tips) ? r.tips : []).map(t => tekst(t, 200)).filter(Boolean).slice(0, 4) };
}

// Iedereen in je lijst met een recept: { id, naam, recept }.
export const stijlen = staat => (staat.influencers || []).map(i => ({ id: i.id, recept: schoonRecept(i.recept) }))
  .filter(x => x.recept).map(x => ({ ...x, naam: x.recept.naam || x.id }));
