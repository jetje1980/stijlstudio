// "Of liever…": drie kleine ingangen onder de look van vandaag. Soms heb je
// zin in een stijl, soms in één stuk, soms in een kleur; je hoeft het alleen
// aan te tikken. Elke dag andere, en "andere drie" geeft de volgende (`ronde`).
// Wat je vaker aantikt komt wat eerder langs, maar verdringt de rest niet.
// Rekenen, geen AI. `staat.ingangen` telt je tikken: {'stijl:tessa': 3, …}.
import { stelVoor, lot, slotVan, pastBijWeer, sfeerDragers } from './engine.js';
import { stijlen, opStijl, klopt } from './stijlen.js';
import { info, lijktOp, hoofdkleur } from './kleur.js';

const KLEDING = ['boven', 'onder', 'heel', 'laag'];
const dagNr = datum => Math.floor(Date.parse(datum + 'T12:00:00Z') / 864e5);

// Eén kant van elke tik: hoogstens een half duwtje, anders zie je na een week
// alleen nog dezelfde stijl.
function volgorde(lijst, dag, tikken) {
  const w = x => lot(x.id, dag) + Math.min(tikken[x.id] || 0, 5) * 0.08;
  return lijst.slice().sort((a, b) => w(b) - w(a));
}

// Een stuk telt je tikken als één soort, maar is hier wel een eigen ingang.
export const sleutel = x => x.soort === 'stuk' ? 'stuk:' + x.stuk.id : x.id;

const kort = naam => { const t = String(naam).replace(/\s*\([^)]*\)/g, '').trim(); return t.length > 26 ? t.slice(0, 25).replace(/\s+\S*$/, '') + '…' : t; };
const kleurNaam = k => k.split('/')[0];

// Stijl: met een stuk van jou op de foto dat er echt bij hoort.
function stijlIngangen(kast, staat, ctx, dag) {
  return stijlen(staat).map(s => {
    const eisen = s.recept.kenmerken.slice().sort((a, b) => (b.moet || 0) - (a.moet || 0) || b.weeg - a.weeg).flatMap(k => k.zoek);
    const past = kast.filter(i => i.foto && KLEDING.includes(i.rol) && pastBijWeer(i, ctx.weer) && eisen.some(e => klopt(i, slotVan(i), e, ctx.weer)));
    const stuk = past.sort((a, b) => lot(a.id + s.id, dag) - lot(b.id + s.id, dag))[0];
    return { soort: 'stijl', id: 'stijl:' + s.id, stijl: s, naam: `Zoals ${s.naam}`, sub: 'in jouw kast', stuk };
  });
}

// Stuk: iets nieuws of iets wat je lang niet zag, en niet wat je nu al ziet.
function stukIngangen(kast, ctx, dag, look) {
  const nu = new Set(look ? look.items.map(i => i.id) : []), gezien = {};
  for (const [d, ids] of Object.entries(ctx.getoond || {})) for (const id of ids) if (!gezien[id] || gezien[id] < d) gezien[id] = d;
  const w = i => lot(i.id, dag) + (gezien[i.id] ? 0 : 0.35) + ((ctx.nieuw || []).includes(i.id) ? 0.15 : 0);
  return kast.filter(i => KLEDING.includes(i.rol) && i.foto && !['legging', 'sporttop'].includes(i.soort) && !nu.has(i.id) && !(ctx.recent && ctx.recent.has(i.id)) && pastBijWeer(i, ctx.weer))
    .sort((a, b) => w(b) - w(a))
    .map(i => ({ soort: 'stuk', id: 'stuk', naam: `Met je ${kort(i.naam)}`, sub: (ctx.nieuw || []).includes(i.id) ? 'nieuw in je kast' : '', stuk: i }));
}

// Kleur: een rijtje uit Robins voorbeelden waarvan je alle kleuren in kleding
// hebt. Colorblocking niet: je rapport zoekt balans, dat kies je bij Stijl.
const MANIER = { split: 'split', tonsurton: 'ton-sur-ton', analoog: 'kleuren naast elkaar', accent: 'rustig met een accent', mono: 'monochroom' };
const en = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l[l.length - 1];
function kleurIngangen(kast, rapport, ctx) {
  const kleding = kast.filter(i => [...KLEDING, 'jas'].includes(i.rol) && pastBijWeer(i, ctx.weer));
  const heeft = k => kleding.some(i => i.kleur[0] && lijktOp(k, i.kleur[0]));
  // en genoeg om er een look van te maken: een boven- en een onderstuk, of een jurk
  const kan = v => { const r = new Set(kleding.filter(i => i.kleur[0] && v.some(k => lijktOp(k, hoofdkleur(i)))).map(i => i.rol)); return r.has('heel') || (r.has('boven') && r.has('onder')); };
  return (rapport.methoden || []).filter(m => MANIER[m.id]).flatMap(m => m.voorbeelden.filter(v => v.every(heeft) && kan(v)).map(v => {
    const naam = m.id === 'mono' ? `Alles in ${info(v[0]).fam}` : en(v.map(kleurNaam));
    return { soort: 'kleur', id: `kleur:${m.id}:${v.join('+')}`, methode: m.id, palet: v, naam: naam[0].toUpperCase() + naam.slice(1), sub: MANIER[m.id] };
  }));
}

// `niet`: ingangen die vandaag niets opleverden.
export function ingangen(kast, staat, ctx, datum, ronde = 0, look = null, niet = []) {
  const dag = dagNr(datum), tik = staat.ingangen || {};
  const kies = alles => { const lijst = alles.filter(x => !niet.includes(sleutel(x))); return lijst.length ? lijst[ronde % lijst.length] : null; };
  return [
    kies(volgorde(stijlIngangen(kast, staat, ctx, dag), dag, tik)),
    kies(stukIngangen(kast, ctx, dag, look)),
    kies(volgorde(kleurIngangen(kast, ctx.rapport, ctx), dag, tik)),
  ].filter(Boolean);
}

// De looks achter een ingang, de beste eerst. Wat je nu al ziet aan jas,
// schoenen en tas komt niet meteen terug, tenzij het niet anders kan.
export function achter(ingang, kast, ctx, datum, look = null, aantal = 6) {
  const nu = look ? look.items.filter(i => ['jas', 'schoen', 'tas'].includes(i.rol)).map(i => i.id) : [];
  const zoek = uit => {
    const c = { ...ctx, dag: dagNr(datum), seed: 0, uitsluiten: (ctx.uitsluiten || []).concat(uit) };
    if (ingang.soort === 'stijl') {
      const r = ingang.stijl.recept;
      return opStijl(stelVoor(kast, { ...c, stijl: r, printMix: !!r.printMix }, 20), r, ctx.weer).slice(0, aantal);
    }
    if (ingang.soort === 'stuk') return stelVoor(kast, { ...c, anker: [ingang.stuk.id] }, aantal);
    // Alleen kleding in deze kleuren: sneller, en precies wat je aantikte.
    // Bij "alles in zwart" horen ook je jas en tas daarbij, als je die hebt.
    const erin = i => i.kleur[0] && ingang.palet.some(k => lijktOp(k, hoofdkleur(i)));
    const mee = ingang.methode === 'mono' ? ['jas', 'tas'].filter(r => kast.some(i => i.rol === r && erin(i) && pastBijWeer(i, ctx.weer) && !c.uitsluiten.includes(i.id))) : [];
    const mag = kast.filter(i => ![...KLEDING, ...mee].includes(i.rol) || erin(i));
    const precies = stelVoor(mag, { ...c, inKleding: true, palet: ingang.palet }, 12);
    return precies.sort((a, b) => (b.kleur.methode === ingang.methode) - (a.kleur.methode === ingang.methode)).slice(0, aantal);
  };
  const uit = zoek(nu);
  if (uit.length || !nu.length) return uit;
  return zoek([]);
}

// ── Spelen met je look ──────────────────────────────────────────────────────
// `stuk` blijft vast (of null: alles mag anders) en je kiest er zelf een
// kleurmanier bij, een sfeer of iemand die je volgt, of allebei. `keuze`:
// {methode, palet, sfeer, stijl}; met `palet` blijven het precies die kleuren.
// Komt er niets goeds uit, dan is de lijst leeg: liever dat dan iets geforceerds.
export function speel(stuk, keuze, kast, ctx, datum, aantal = 6) {
  const r = keuze.stijl && keuze.stijl.recept;
  const vast = stuk ? [stuk.id] : [];
  // elke keuze zijn eigen duwtje, anders zie je steeds dezelfde jas en tas
  const eigen = [keuze.methode, keuze.sfeer, keuze.stijl && keuze.stijl.id].join('|');
  const c = { ...ctx, dag: dagNr(datum) + Math.round(lot(eigen, 1) * 1000), seed: 0, anker: vast,
    ...(r ? { stijl: r, printMix: !!r.printMix } : {}), ...(keuze.sfeer ? { sfeer: [keuze.sfeer], sfeerKracht: 2.5 } : {}) };
  const zoek = (extra, diep = keuze.sfeer || r ? 20 : aantal) => {
    let l = stelVoor(kast, { ...c, ...extra }, diep);
    if (keuze.sfeer) l = l.map(o => [o, sfeerDragers(o, keuze.sfeer, vast)]).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1] || b[0].score - a[0].score).map(([o]) => o);
    // eerst beter zoeken, dan pas zeggen dat het niet lukt
    if (keuze.sfeer && !l.length && diep < 40) return zoek(extra, 40);
    return (r ? opStijl(l, r, ctx.weer) : l).slice(0, aantal);
  };
  if (!keuze.methode) return zoek({});
  if (keuze.palet) return zoek({ inKleding: true, palet: keuze.palet });
  const uit = zoek({ methode: keuze.methode, inKleding: true });
  // Heb je geen winterjas in die kleur, dan is alles onder je jas één kleur.
  return uit.length || keuze.methode !== 'mono' || !stuk ? uit : zoek({ inKleding: true, palet: [hoofdkleur(stuk)] });
}
