// node tests/stof.test.mjs
// Telt het materiaal mee? Wol bij kou, linnen bij warmte, een hoge hals zonder
// sjaal iets minder. Altijd een duwtje, en zonder stof verandert er niets.
import fs from 'fs';
import { vezels, stofDuw, stofMix, noem, hogeHals } from '../app/stof.js';
import { zetHex } from '../app/kleur.js';
import { maakOutfit } from '../app/engine.js';
const rapport = JSON.parse(fs.readFileSync('data/rapport.json'));
zetHex(JSON.parse(fs.readFileSync('data/kennis.json')).kleuren);
let fout = 0, goed = 0;
const ok = (c, t) => { if (c) goed++; else { fout++; console.log('✗', t); } };
const v = materiaal => vezels({ materiaal }), bijna = (a, b) => Math.abs(a - b) < 0.01;
ok(bijna(v('53% merinowol, 47% biologisch katoen').wol, 0.53), 'percentages wol');
ok(bijna(v('38% polyamide, 31% kid mohair, 30% merinowol, 1% elastaan').wol, 0.61), 'mohair en merino bij elkaar');
ok(bijna(v('68% linnen, 32% viscose').koel, 1), 'linnen en viscose zijn koel');
ok(bijna(v('62% elastomultiester, 31% katoen, 7% elastaan').synth, 0.62), 'elastomultiester is polyester');
ok(bijna(v('kunstleer (100% polyurethaan op viscosemix)').synth, 1), 'kunstleer is kunststof');
ok(bijna(v('sweatstof (66% katoen, 34% polyester)').synth, 0.34), 'tekst voor de haakjes stoort niet');
ok(v('wolmix').wol === 0.5 && v('100% wol').wol === 1 && v('wol').wol === 1, 'een mix telt half');
ok([null, undefined, '', 'onbekend', 'katoen', 'denim (100% katoen)'].every(m => { const x = v(m); return !x.wol && !x.koel && !x.synth; }), 'niet weten of gewoon katoen: niets');

const s = x => ({ id: x.naam, print: null, textuur: 'fijn gebreid', pasvorm: 'recht', warmte: 3, formeel: 3, comfort: 3, seizoen: 'altijd', kleur: ['marine'], ...x });
const onder = s({ naam: 'Jeans', soort: 'jeans', rol: 'onder', textuur: 'denim', kleur: ['denimblauw'], warmte: 2 });
const schoen = s({ naam: 'Loafers', soort: 'loafers', rol: 'schoen', textuur: 'leer', kleur: ['bruin'], warmte: 2 });
const trui = (materiaal, hals) => s({ naam: 'Trui', soort: 'trui', rol: 'boven', materiaal, hals });
const punt = (b, weer, extra = {}) => maakOutfit({ boven: b, onder, schoen, ...extra }, { rapport, weer }).score;
ok(punt(trui('100% wol'), 'koud') > punt(trui('100% acryl'), 'koud'), 'bij kou wol voor acryl');
ok(punt(trui('100% acryl'), 'koud') === punt(trui(null), 'koud'), 'acryl krijgt bij kou geen straf');
ok(punt(trui('100% wol'), 'mild') === punt(trui(null), 'mild'), 'bij mild weer maakt het niet uit');
ok(punt(trui('100% linnen'), 'warm') > punt(trui('100% polyester'), 'warm'), 'bij warmte linnen voor polyester');
const wol = trui('100% wol');
ok(stofDuw({ slots: { boven: wol, laag: wol, jas: wol } }, 'koud') === 1.2, 'nooit meer dan een duwtje');
ok(hogeHals({ hals: 'col' }) === 1 && hogeHals({ hals: 'col met rits' }) === 0.5 && hogeHals({ hals: 'hoge hals met rits' }) === 0.5, 'een rits kan open');
ok(!hogeHals({ hals: 'ronde hals' }) && !hogeHals({ hals: 'V-hals' }) && !hogeHals({}) && !hogeHals(null), 'open halzen niet');
const verschil = x => punt(trui(null), 'koud', x) - punt(trui(null, 'col'), 'koud', x);
const ketting = s({ naam: 'Ketting goud', soort: 'sieraad', rol: 'accessoire', textuur: 'metaal', kleur: ['goud'], warmte: 1 });
ok(bijna(verschil({}), 0.8), 'een col telt iets minder');
ok(bijna(verschil({ sieraad: ketting }), 0), 'met een ketting niet');
const o = maakOutfit({ boven: trui(null, 'col'), onder, schoen }, { rapport, weer: 'koud' });
ok(o.check.ok && o.check.tips.some(t => /hoge hals/i.test(t)), 'het mag altijd, met de tip');

// Stoffen mixen: rapport (soepel tegen stevig, mat tegen glans), stylisten
// (één dik stuk, één keer glans) en influencers (leer of suède bij denim).
const gym = s({ naam: 'Sneakers', soort: 'sneakers', rol: 'schoen', textuur: 'glad', kleur: ['wit'], warmte: 1 });
const rok = s({ naam: 'Satijnen rok', soort: 'rok', rol: 'onder', textuur: 'glans', materiaal: 'satijn', kleur: ['bruin'], warmte: 2 });
const bloes = s({ naam: 'Blouse', soort: 'blouse', rol: 'boven', textuur: 'glans', materiaal: 'satijn', kleur: ['ecru'], warmte: 1 });
const dikTrui = s({ naam: 'Dikke trui', soort: 'trui', rol: 'boven', textuur: 'grof gebreid' });
const dikVest = s({ naam: 'Pluizig vest', soort: 'vest', rol: 'laag', textuur: 'pluizig' });
const mix = slots => stofMix({ slots });
ok(mix({ boven: trui('100% merinowol'), onder: rok, schoen: gym }).punten > mix({ boven: bloes, onder: rok, schoen: gym }).punten, 'zacht bij satijn wint van satijn op satijn');
ok(/mat tegen glans/.test(mix({ boven: trui('100% merinowol'), onder: rok, schoen: gym }).zin), 'en zegt waarom');
ok(mix({ boven: trui('100% merinowol'), onder, schoen }).punten > mix({ boven: trui('100% merinowol'), onder, schoen: gym }).punten, 'leer bij denim telt extra');
ok(mix({ boven: dikTrui, laag: dikVest, onder, schoen }).punten < mix({ boven: trui('100% merinowol'), laag: dikVest, onder, schoen }).punten, 'twee dikke lagen kosten punten');
ok([mix({ boven: bloes, onder: rok, laag: dikVest, schoen }), mix({ boven: trui('wol'), onder, schoen }), mix({ heel: s({ naam: 'Jurk', soort: 'jurk', rol: 'heel' }) })].every(x => x.punten >= -1 && x.punten <= 2.2), 'altijd een duwtje');
ok(noem({ soort: 'vest', textuur: 'fijn gebreid', materiaal: '46% lyocell, 44% wol, 10% kasjmier' }) !== 'kasjmier vest' && !/kasjmier/.test(noem({ soort: 'vest', textuur: 'fijn gebreid', materiaal: '46% lyocell, 44% wol, 10% kasjmier' })), 'een beetje kasjmier heet geen kasjmier');
console.log(`${goed} goed, ${fout} fout`); process.exit(fout ? 1 : 0);
