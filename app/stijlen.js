// "In de stijl van …": de look van iemand die je volgt, vertaald naar jouw kast.
// Een stijl is een recept in staat.influencers[].recept, dus gegevens en geen
// code: een nieuwe influencer erbij vraagt geen aanpassing hier.
//   { naam, kern, prompt, kenmerken: [{ naam, zoek: [eis], weeg, moet, tip, anders }], tips: [],
//     printMix: true als twee prints samen bij deze stijl horen,
//     draag: [{ zoek: [eis], hoe }], hoe je een stuk draagt op een beeld (draagwijze.js),
//     nooit: [eis], stukken die deze stijl nooit pakt (jouw eigen vaste stuk mag altijd),
//     keur: waar de stylist op let bij het kiezen (zonder: de vragen in ai.js) }
// Een eis is { slot|soort|snit|pasvorm|textuur|print|kleur|fam|woord|weer: [waarden] }
// (print kan 'geen' zijn; weer is koud, fris, mild of warm, zoals in engine.js);
// binnen een eis moet alles kloppen, van de eisen in `zoek` is één genoeg.
// Kies je een stijl, dan laat de motor je eigen stijlregels los (engine.js,
// `losgelaten`). Buiten die keuze gelden ze gewoon.
import { info, hoofdkleur } from './kleur.js';

export const VELDEN = ['slot', 'soort', 'snit', 'pasvorm', 'textuur', 'print', 'kleur', 'fam', 'woord', 'weer'];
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

// Per kenmerk: welk stuk in deze look het doet, of null.
export function kenmerkenIn(o, recept, weer) {
  const stukken = Object.entries(o.slots).flatMap(([s, i]) => [].concat(i || []).map(x => [s, x]));
  return recept.kenmerken.map(k => {
    const raak = stukken.find(([s, i]) => k.zoek.some(e => klopt(i, s, e, weer)));
    return { kenmerk: k, item: raak ? raak[1] : null };
  });
}
export const stijlPunten = (o, recept, weer) => kenmerkenIn(o, recept, weer).reduce((t, { kenmerk, item }) => t + (item ? (kenmerk.weeg ?? 1) * PER_STIJL : 0), 0);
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
  const kenmerken = (Array.isArray(r.kenmerken) ? r.kenmerken : []).map(k => ({
    naam: tekst(k?.naam, 60), tip: tekst(k?.tip, 200), anders: tekst(k?.anders, 200), moet: k?.moet === true,
    weeg: Math.min(1.5, Math.max(0.2, Number(k?.weeg) || 1)),
    zoek: eisen(k?.zoek),
  })).filter(k => k.naam && k.zoek.length).slice(0, 8);
  if (kenmerken.length < 2) return null;
  // Hoogstens twee harde eisen, anders blijft er van je kast niets over.
  let n = 0;
  for (const k of kenmerken) if (k.moet && ++n > 2) k.moet = false;
  return { naam: tekst(r.naam, 30), kern: tekst(r.kern, 300), prompt: tekst(r.prompt, 4000), keur: tekst(r.keur, 600), printMix: r.printMix === true, nooit: eisen(r.nooit).slice(0, 12), kenmerken,
    draag: (Array.isArray(r.draag) ? r.draag : []).map(d => ({ zoek: eisen(d?.zoek), hoe: tekst(d?.hoe, 200) })).filter(d => d.zoek.length && d.hoe).slice(0, 12),
    tips: (Array.isArray(r.tips) ? r.tips : []).map(t => tekst(t, 200)).filter(Boolean).slice(0, 4) };
}

// Iedereen in je lijst met een recept: { id, naam, recept }.
export const stijlen = staat => (staat.influencers || []).map(i => ({ id: i.id, recept: schoonRecept(i.recept) }))
  .filter(x => x.recept).map(x => ({ ...x, naam: x.recept.naam || x.id }));
