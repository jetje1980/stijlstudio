// Waar is het van gemaakt? `materiaal` is vrije tekst: soms precies ("70% wol,
// 30% polyamide"), soms één woord ("katoen"), vaak leeg. Hier wordt dat een
// duwtje: bij kou wol, alpaca, mohair en kasjmier, bij warm weer linnen,
// viscose en lyocell. Nooit een verbod, en weet hij de stof niet, dan telt er
// niets.
import { printsIn, bijnaEffen } from './prints.js';
const WOL = /wol|merino|alpaca|mohair|kasjmier|angora/, KOEL = /linnen|viscose|lyocell|tencel|modal|cupro|zijde|ramie/,
  SYNTH = /polyester|multiester|polyamide|acryl|nylon|synthetisch|polyurethaan/;
const GRENS = 1.2;

// { wol, koel, synth }: welk deel van de stof, van 0 tot 1
export function vezels(i) {
  const t = String((i && i.materiaal) || '').toLowerCase();
  const uit = { wol: 0, koel: 0, synth: 0 };
  const tel = (naam, deel) => {
    if (WOL.test(naam)) uit.wol += deel;
    else if (KOEL.test(naam)) uit.koel += deel;
    else if (SYNTH.test(naam)) uit.synth += deel;
  };
  const delen = [...t.matchAll(/(\d+(?:[.,]\d+)?)\s*%\s*([^,;()%\d]+)/g)];
  if (delen.length) {
    for (const [, n, naam] of delen) tel(naam.split(' op ')[0], parseFloat(n.replace(',', '.')) / 100);
    for (const k in uit) uit[k] = Math.min(1, uit[k]);
    return uit;
  }
  // zonder percentages: wat er staat, gelijk verdeeld, een mix telt half
  const woorden = t.split(/,|\/|\ben\b/).map(x => x.trim()).filter(Boolean);
  for (const w of woorden) tel(w, (/mix/.test(w) ? 0.5 : 1) / woorden.length);
  return uit;
}

// Hoeveel de stof van een look erbij doet, tussen -1,2 en 1,2.
export function stofDuw(o, weer) {
  const { boven, onder, heel, laag, jas } = o.slots;
  const som = (stukken, f) => stukken.filter(Boolean).reduce((t, i) => t + f(vezels(i)), 0);
  let s = 0;
  if (weer === 'koud') s = som([boven, heel, laag, jas], v => v.wol * 0.8);
  if (weer === 'fris') s = som([boven, heel, laag, jas], v => v.wol * 0.4);
  if (weer === 'warm') s = som([boven, onder, heel], v => v.koel * 0.7 - v.synth * 0.7);
  return Math.max(-GRENS, Math.min(GRENS, s));
}

// Een hoge, gesloten hals. Met een rits kan hij open, en telt hij half.
export const hogeHals = i => !i || !i.hals || !/\bcol\b|coltrui|hoge hals|\bhoog|gesloten|turtle/i.test(i.hals) ? 0 : /rits/i.test(i.hals) ? 0.5 : 1;

// ── STOFFEN MIXEN ───────────────────────────────────────────────────────────
// Welke stoffen maken elkaar sterker? Wat van wie komt:
// - RAPPORT (Robin, Materialen): "beste combinatie is soepel + stevig", met als
//   voorbeelden viscose bij denim en kasjmier bij satijn; zonder kleurcontrast
//   twee texturen tegenover elkaar, zoals mat tegen glans; liever geen grove,
//   zware stoffen.
// - STYLISTEN: dik breisel bij satijn (Valeria, Style Architect, herfst 2026);
//   één ding met glans tussen mat, twee dikke lagen niet op elkaar, nooit drie
//   keer glans (Daryna Marchenko, MioLook); rond de drie stoffen in een hele
//   look (Fashionaholic, herfst 2026).
// - INFLUENCERS: suède, leer of teddy bij denim zit in bijna elk recept.
// De punten zelf zijn eigen inschatting: duwtjes, nooit een verbod.
const ZACHT = /kasjmier|cashmere|mohair|alpaca|merino|fleece|sweat|jersey|flanel|tricot/, SOEPEL = /satijn|zijde|viscose|lyocell|tencel|modal|cupro|tule|kant|velours/,
  STEVIG = /denim|leer|suède|twill|canvas|tweed|ribfluweel|corduroy/;

// Hoe voelt en valt een stuk: zacht (brei, teddy), soepel (satijn, viscose),
// stevig (denim, leer) of gewoon (een katoenen shirt).
export function valt(i) {
  const t = i.textuur || '', m = String(i.materiaal || '').toLowerCase();
  if (['denim', 'leer', 'suède'].includes(t)) return 'stevig';
  if (/gebreid|pluizig/.test(t)) return 'zacht';
  if (t === 'glans' || t === 'kant') return 'soepel';
  if (STEVIG.test(m)) return 'stevig';
  if (SOEPEL.test(m) || vezels(i).koel >= 0.5 && t !== 'linnen') return 'soepel';
  if (ZACHT.test(m)) return 'zacht';
  return ['structuur', 'linnen'].includes(t) ? 'stevig' : 'gewoon';
}
const glimt = i => i.textuur === 'glans' || !!(i.tint && i.tint.glans === 'glans');
const dik = i => /grof|pluizig/.test(i.textuur || '');
// Hoe je een stuk noemt als het om de stof gaat: "mohair vest", "leren jas".
// De vezel als die er toe doet, anders hoe het eruitziet.
const HET = /^(vest|gilet|t-shirt|topje|badpak|rokje)$/;
const HOE = { 'fijn gebreid': ['fijngebreide', 'fijngebreid'], 'grof gebreid': ['grofgebreide', 'grofgebreid'], pluizig: ['pluizige', 'pluizig'], glans: ['glanzende', 'glanzend'],
  kant: ['kanten', 'kanten'], denim: ['denim', 'denim'], leer: ['leren', 'leren'], 'suède': ['suède', 'suède'], linnen: ['linnen', 'linnen'], structuur: ['stevige', 'stevig'], glad: ['gladde', 'glad'] };
const BIJV = { kasjmier: 'kasjmieren', mohair: 'mohair', alpaca: 'alpaca', merinowol: 'merinowollen', wol: 'wollen', satijn: 'satijnen', zijde: 'zijden', viscose: 'viscose', lyocell: 'lyocell', ribfluweel: 'ribfluwelen' };
const deelVan = (m, x) => parseFloat((m.match(new RegExp(`(\\d+)\\s*%\\s*[^,\\d]*${x}`)) || [0, 0])[1]);
export function noem(i) {
  const m = String(i.materiaal || '').toLowerCase(), warm = vezels(i).wol >= 0.3, v = Object.keys(BIJV).filter(x => m.includes(x) && (!warm || WOL.test(x))).sort((a, b) => deelVan(m, b) - deelVan(m, a))[0], mee = v && (WOL.test(v) ? warm : !['denim', 'leer', 'suède', 'kant', 'linnen'].includes(i.textuur));
  const hoe = HOE[i.textuur] || HOE.glad;
  if (i.soort === 'jeans') return i.textuur === 'glans' ? 'glanzende jeans' : 'jeans';
  return `${mee ? BIJV[v] : hoe[HET.test(i.soort) ? 1 : 0]} ${i.soort}`;
}

// { punten, zin }. Kijkt naar de kleding, en voor glans en suède ook
// naar schoenen en tas. Een set is één stof: daar doet de rest het werk.
export function stofMix(o) {
  const { boven, onder, heel, laag, jas, schoen, tas } = o.slots;
  const set = boven && onder && boven.set && boven.set === onder.set;
  const kleding = [boven, set ? null : onder, heel, laag, jas].filter(Boolean), klein = [schoen, tas].filter(Boolean), alles = kleding.concat(klein);
  let punten = 0, paar = null;
  const zoek = (f, g, l = kleding) => { for (const a of l) if (f(a)) { const b = l.find(x => x !== a && g(x)); if (b) return [a, b]; } return null; };
  const zachtig = i => ['zacht', 'soepel'].includes(valt(i)), stevig = i => valt(i) === 'stevig';

  // rapport: soepel of zacht tegen stevig, of zacht tegen glans
  // Je jas gaat binnen uit: die maakt het contrast maar half.
  const kern = kleding.filter(i => i !== jas);
  const kernTegen = zoek(zachtig, stevig, kern), tegen = kernTegen || zoek(zachtig, stevig);
  const rijk = zoek(i => valt(i) === 'zacht' && !glimt(i), i => glimt(i) && i.textuur !== 'leer', kern);
  if (kernTegen) { punten += 1; paar = tegen; }
  else if (zoek(i => valt(i) === 'gewoon', stevig, kern)) { punten += 0.6; paar = tegen; }
  else if (tegen || zoek(i => valt(i) === 'gewoon', stevig)) { punten += 0.5; paar = tegen; }
  if (rijk) { punten += kernTegen ? 0.5 : 1; paar = rijk; }

  // stylisten: één dik stuk bij iets glads, en één of twee keer glans in mat
  const dikke = kern.filter(dik), glans = alles.filter(i => i !== jas && glimt(i));
  if (dikke.length === 1 && kern.some(i => !dik(i) && ['glad', 'glans', 'kant'].includes(i.textuur))) punten += 0.3;
  if (boven && laag && dik(boven) && dik(laag)) punten -= 0.8;
  if (glans.length === 1) punten += 0.3;
  if (kern.filter(glimt).length > 1) punten -= 0.4;

  // influencers: suède, leer of teddy bij denim
  const denim = onder && onder.textuur === 'denim';
  const maatje = denim && [laag, schoen, tas].find(i => i && (['suède', 'leer'].includes(i.textuur) || i === laag && i.textuur === 'pluizig'));
  if (maatje) punten += 0.3;

  // rond de drie stoffen van top tot teen; met een print erbij is er al
  // genoeg te zien
  const lijf = kern.concat(schoen || []), soorten = new Set(lijf.map(i => i.textuur)).size, print = printsIn(lijf).some(i => !bijnaEffen(i));
  if (soorten >= 3 && !print) punten += 0.3;

  let zin = '';
  if (paar) {
    const [a, b] = paar;
    zin = `${paar === rijk ? 'mat tegen glans' : `${valt(a)} tegen stevig`}: ${noem(a)} bij ${noem(b)}`;
    const los = glans.length === 1 && !paar.includes(glans[0]) ? glans[0] : null;
    zin += (los ? `, met een glimp glans (${los.soort})` : maatje && !paar.includes(maatje) ? `, met ${noem(maatje)} erbij` : '') + '.';
  }
  return { punten: Math.max(-1, Math.min(2.2, Math.round(punten * 10) / 10)), zin };
}
