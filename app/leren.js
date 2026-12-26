// De stylist die leert. Je zegt "net niet", de stylist zegt wat er volgens hem
// wringt, en pas als jij "ja, precies" zegt onthoudt hij het. Een inzicht is
// geen verbod: het weegt mee in de score, en een look mag het nog steeds
// breken als er niets beters is.
//
// Rekenen, geen AI: elke reden kijkt zelf of ze in de look te zien is, en noemt
// dan de stukken waar het om gaat. Zo is na te kijken waarom hij iets denkt.
import { info } from './kleur.js';
import { mouwen, kortOnder, karakter } from './engine.js';

const KLEDING = ['boven', 'onder', 'heel', 'laag', 'jas'];
const kleding = o => o.items.filter(i => KLEDING.includes(i.rol));
const kl = i => info(i.kleur[0]);
const zacht = i => ['fijn gebreid', 'grof gebreid', 'pluizig'].includes(i.textuur);
const gem = (l, v) => l.reduce((t, i) => t + (i[v] || 3), 0) / Math.max(1, l.length);
export const en = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l[l.length - 1];
const namen = l => en(l.map(i => i.naam));

// Welk verhaal vertelt een stuk? Rood met roze is één kleurverhaal; rood met
// glimmend leer zijn er twee.
const BUREN = { rood: 'warm', roze: 'warm', paars: 'warm', oranje: 'zon', geel: 'zon', blauw: 'koel', turquoise: 'koel', groen: 'groen' };
function verhaal(i) {
  if (i.print && !['streep'].includes(i.print)) return 'print';
  if (i.textuur === 'leer' && i.rol !== 'jas') return 'leer';
  const k = kl(i);
  if (!k.neutraal && k.verzadigd >= 0.5 && i.textuur !== 'denim') return BUREN[k.fam] || k.fam;
  return null;
}

export const REDENEN = {
  opvallers: {
    chip: 'Te veel tegelijk', woord: /druk|te veel|schreeuw|vecht|veel tegelijk|gek/,
    inzicht: 'Eén ding mag knallen, de rest blijft rustig.',
    zie(o) {
      const per = new Map();
      for (const i of kleding(o)) { const v = verhaal(i); if (v && !per.has(v)) per.set(v, i); }
      const l = [...per.values()];
      return l.length >= 2 && !(l[0].set && l.every(i => i.set === l[0].set)) ? { stukken: l, zin: `${namen(l)} willen ${l.length > 2 ? 'allemaal' : 'allebei'} opvallen` } : null;
    },
  },
  bloot: {
    chip: 'Te bloot', woord: /bloot|naakt/,
    inzicht: 'Niet bloot boven én onder.',
    zie(o) {
      const b = o.slots.heel || o.slots.boven;
      const kort = kortOnder(o.slots.onder) || (o.slots.heel && o.slots.heel.lengte === 'mini');
      return b && kort && mouwen(b) !== 'lang' ? { stukken: [b, o.slots.onder].filter(Boolean), zin: 'het is bloot boven én onder' } : null;
    },
  },
  hard: {
    chip: 'Niets zachts erbij', woord: /hard|onaf|kaal|mist|koud|warm|cosy|knus|stijf/,
    inzicht: 'Er hoort iets zachts of warms bij.',
    zie: o => kleding(o).some(zacht) ? null : { stukken: [], zin: 'er zit niets zachts of warms bij' },
  },
  lief: {
    chip: 'Te lief of tuttig', woord: /tuttig|lief|braaf|truttig|zoet|meisjes/,
    inzicht: 'Iets nets styl je stoer af, niet lief.',
    zie(o) {
      const l = o.items.filter(i => karakter(i) === 'lief');
      if (o.items.some(i => karakter(i) === 'stoer')) return null;
      return l.length >= 2 || (l.length && gem(kleding(o), 'formeel') >= 3.3) ? { stukken: l, zin: `${namen(l)} ${l.length > 1 ? 'maken' : 'maakt'} het lief, en er staat niets stoers tegenover` } : null;
    },
  },
  saai: {
    chip: 'Te saai', woord: /saai|gewoon|niks|flets|grauw|doods/,
    inzicht: 'Er moet één ding in zitten dat het leuk maakt.',
    zie: o => o.items.some(i => verhaal(i) || !kl(i).neutraal && kl(i).verzadigd >= 0.4 && i.textuur !== 'denim') ? null : { stukken: [], zin: 'alles is rustig, er zit niets in dat het leuk maakt' },
  },
  volume: {
    chip: 'Te lomp', woord: /lomp|zak|volume|dik|vormloos|wijd|groot/,
    inzicht: 'Niet overal volume: ergens moet je vorm te zien zijn.',
    zie(o) {
      const l = kleding(o).filter(i => i.pasvorm === 'wijd');
      return l.length >= 2 ? { stukken: l, zin: `${namen(l)} zijn ${l.length > 2 ? 'allemaal' : 'allebei'} wijd, dus je vorm verdwijnt` } : null;
    },
  },
  zit: {
    chip: 'Zit niet lekker', woord: /zit niet|knel|prik|strak|oncomfort|lekker|lopen|hak/,
    inzicht: 'Het moet de hele dag lekker zitten.',
    zie(o) {
      const l = o.items.filter(i => (KLEDING.includes(i.rol) || i.rol === 'schoen') && i.comfort && i.comfort <= 3).sort((a, b) => a.comfort - b.comfort);
      return l.length >= 2 || (l[0] && l[0].comfort <= 2) ? { stukken: l.slice(0, 2), zin: `${namen(l.slice(0, 2))} ${l.length > 1 ? 'zitten' : 'zit'} niet de hele dag lekker` } : null;
    },
  },
  rommelig: {
    chip: 'Accessoires rommelig', woord: /rommel|tas|muts|sjaal|schoen|sieraad|accessoire/,
    inzicht: 'Accessoires in één kleur, niet allemaal een andere.',
    zie(o) {
      const eigen = new Set(kleding(o).map(i => kl(i).fam)), per = new Map();
      for (const i of o.items.filter(i => !KLEDING.includes(i.rol))) if (!kl(i).neutraal && !eigen.has(kl(i).fam) && !per.has(kl(i).fam)) per.set(kl(i).fam, i);
      const l = [...per.values()];
      return l.length >= 2 ? { stukken: l, zin: `${namen(l)} hebben elk een andere kleur` } : null;
    },
  },
};

// Wat er in deze look te zien is, het duidelijkste eerst.
export const gezien = o => Object.keys(REDENEN).map(id => ({ id, ...REDENEN[id].zie(o) })).filter(r => r.zin);

// Jouw eigen woorden naar redenen: eerst wat je noemt én wat te zien is.
export function uitWoorden(tekst, o) {
  const t = String(tekst || '').toLowerCase();
  const genoemd = Object.keys(REDENEN).filter(id => REDENEN[id].woord.test(t));
  const zicht = gezien(o).map(r => r.id);
  return [...genoemd.filter(id => zicht.includes(id)), ...genoemd.filter(id => !zicht.includes(id))];
}

// "Snap ik. Het rokje en de top willen allebei opvallen, en …" Noem de reden
// die je koos, met hoogstens één ding dat er ook speelt.
export function vermoeden(o, id, ook = []) {
  const eerst = REDENEN[id].zie(o);
  if (!eerst) return null;
  const zinnen = [eerst.zin, ...ook.filter(x => x !== id).map(x => REDENEN[x].zie(o)).filter(Boolean).map(r => r.zin)].slice(0, 3);
  const z = en(zinnen);
  return z[0].toUpperCase() + z.slice(1) + '.';
}

// ── Wat hij onthoudt ────────────────────────────────────────────────────────
export const GELEGENHEDEN = [['gewoon', 'Gewone dag'], ['werk', 'Werk'], ['podium', 'Podium'], ['feest', 'Feest'], ['altijd', 'Altijd']];
export const geldt = (inzichten, gelegenheid) => (inzichten || []).filter(x => x.status === 'ja' && (x.gelegenheid === 'altijd' || x.gelegenheid === gelegenheid));

// Voor de score: hoeveel bevestigde inzichten breekt deze look?
export const strijdig = (o, redenen) => (redenen || []).filter(id => REDENEN[id] && REDENEN[id].zie(o));
export const redenenVoor = (staat, gelegenheid = 'gewoon') => [...new Set(geldt(staat.inzichten, gelegenheid).map(x => x.reden).filter(Boolean))];

// Combinaties waar je "nee" tegen zei: boven + onder samen, niet de losse stukken.
export const paar = o => ['boven', 'onder', 'heel'].map(s => o.slots[s] && o.slots[s].id).filter(Boolean).join('+');
export const neeParen = staat => new Set((staat.reacties || []).filter(r => r.oordeel === 'nee').map(r => r.paar));

export function onthoudInzicht(s, { reden = null, tekst, gelegenheid, van = '', status = 'ja', id }) {
  const al = (s.inzichten ||= []).find(x => x.gelegenheid === gelegenheid && (reden ? x.reden === reden : x.tekst === tekst));
  if (al) { al.status = status; al.keer = (al.keer || 1) + 1; return al; }
  const x = { id: id || 'i-' + Date.now().toString(36), reden, tekst, gelegenheid, van, status, datum: new Date().toISOString().slice(0, 10) };
  s.inzichten.push(x);
  return x;
}
