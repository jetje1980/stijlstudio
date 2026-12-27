// "In de stijl van …": de look van iemand die je volgt, vertaald naar jouw kast.
// Een stijl is een recept in staat.influencers[].recept, dus gegevens en geen
// code: een nieuwe influencer erbij vraagt geen aanpassing hier.
//   { naam, kern, prompt, kenmerken: [{ naam, zoek: [eis], weeg, moet, tip, anders }], tips: [],
//     printMix: true als twee prints samen bij deze stijl horen,
//     draag: [{ zoek: [eis], hoe }], hoe je een stuk draagt op een beeld (draagwijze.js) }
// Een eis is { slot|soort|snit|pasvorm|textuur|print|kleur|fam|woord: [waarden] };
// binnen een eis moet alles kloppen, van de eisen in `zoek` is één genoeg.
// Kies je een stijl, dan laat de motor je eigen stijlregels los (engine.js,
// `losgelaten`). Buiten die keuze gelden ze gewoon.
import { info, hoofdkleur } from './kleur.js';

export const VELDEN = ['slot', 'soort', 'snit', 'pasvorm', 'textuur', 'print', 'kleur', 'fam', 'woord'];
const PER_STIJL = 6;   // zoveel punten voor een kenmerk dat er helemaal bij hoort

const letters = 'a-z0-9à-ÿ';
// Aan het begin van een woord, nooit middenin: "hak" zit in "khaki".
const heeftWoord = (tekst, w) => new RegExp(`(^|[^${letters}])${String(w).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(tekst);

export function klopt(i, slot, eis) {
  return Object.entries(eis).every(([veld, w]) => {
    if (veld === 'slot') return w.includes(slot);
    if (veld === 'kleur') return w.includes(hoofdkleur(i));
    if (veld === 'fam') return w.includes(info(hoofdkleur(i)).fam);
    if (veld === 'woord') { const t = `${i.naam} ${i.beschrijving || ''}`.toLowerCase(); return w.some(x => heeftWoord(t, x)); }
    return w.includes(i[veld]);
  });
}

// Per kenmerk: welk stuk in deze look het doet, of null.
export function kenmerkenIn(o, recept) {
  const stukken = Object.entries(o.slots).flatMap(([s, i]) => [].concat(i || []).map(x => [s, x]));
  return recept.kenmerken.map(k => {
    const raak = stukken.find(([s, i]) => k.zoek.some(e => klopt(i, s, e)));
    return { kenmerk: k, item: raak ? raak[1] : null };
  });
}
export const stijlPunten = (o, recept) => kenmerkenIn(o, recept).reduce((t, { kenmerk, item }) => t + (item ? (kenmerk.weeg ?? 1) * PER_STIJL : 0), 0);
export const heeftKern = (o, recept) => kenmerkenIn(o, recept).every(x => x.item || !x.kenmerk.moet);
// De looks met de meeste kenmerken eerst; bij gelijk de volgorde van de motor.
export const opStijl = (looks, recept) => looks.map((o, n) => [o, stijlPunten(o, recept), n]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(([o]) => o);
export const wilRiem = recept => recept.kenmerken.some(k => k.zoek.some(e => (e.soort || []).includes('riem')));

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
  return { naam: tekst(r.naam, 30), kern: tekst(r.kern, 300), prompt: tekst(r.prompt, 4000), printMix: r.printMix === true, kenmerken,
    draag: (Array.isArray(r.draag) ? r.draag : []).map(d => ({ zoek: eisen(d?.zoek), hoe: tekst(d?.hoe, 200) })).filter(d => d.zoek.length && d.hoe).slice(0, 12),
    tips: (Array.isArray(r.tips) ? r.tips : []).map(t => tekst(t, 200)).filter(Boolean).slice(0, 4) };
}

// Iedereen in je lijst met een recept: { id, naam, recept }.
export const stijlen = staat => (staat.influencers || []).map(i => ({ id: i.id, recept: schoonRecept(i.recept) }))
  .filter(x => x.recept).map(x => ({ ...x, naam: x.recept.naam || x.id }));
