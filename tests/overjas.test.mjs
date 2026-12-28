// Een dunne, wijde jas is bij kou geen winterjas, behalve als overjas over een
// dik vest of een fleece. node tests/overjas.test.mjs
import fs from 'fs';
import { stelVoor, maakOutfit, laagVan } from '../app/engine.js';
import { zetHex } from '../app/kleur.js';
const lees = n => JSON.parse(fs.readFileSync(new URL(`../data/${n}.json`, import.meta.url)));
const rapport = lees('rapport');
zetHex(lees('kennis').kleuren);
const MD = 'custom-1775631826255', FLEECE = 'custom-1775926950310';
const kastMet = extra => lees('kast').map(i => i.id === MD ? { ...i, materiaal: 'polyamide (nylon)', warmte: 1, ...extra } : i);
const zonder = kastMet({}), met = kastMet({ overjas: true });
let goed = 0, fout = 0;
const ok = (c, t) => { c ? goed++ : fout++; console.log((c ? '✓ ' : '✗ ') + t); };
const ctx = { rapport, weer: 'koud' };
const look = (kast, laag, weer = 'koud') => {
  const s = n => kast.find(i => i.naam === n), id = n => kast.find(i => i.id === n);
  const slots = { boven: s('Donkerbruin longsleeve aansluitend'), onder: s('Jean Agolde'), schoen: s('laarsjes zwart'), jas: id(MD) };
  if (laag) slots.laag = typeof laag === 'string' ? id(laag) : laag;
  return maakOutfit(slots, { ...ctx, weer });
};
const gelijk = (a, b) => Math.abs(a - b) < 1e-9;

const f = look(met, FLEECE);
ok(f.check.ok, 'longsleeve, fleece en de dunne jas: mag');
ok(gelijk(f.score - look(zonder, FLEECE).score, 2.5), 'over de fleece geen strafpunten meer bij kou');
ok(f.check.tips.some(t => /iets diks eronder/.test(t)), 'en hij zegt waarom het warm genoeg is');
ok(gelijk(look(met).score, look(zonder).score), 'zonder dikke laag blijft hij te dun bij kou');
ok(look(met).check.tips.some(t => /dik vest of een fleece/.test(t)), 'en dan zegt hij wat eronder moet');
const dun = { ...met.find(i => i.id === FLEECE), id: 'dun', warmte: 2 };
ok(gelijk(look(met, dun).score, look(zonder, dun).score), 'een dun vestje is niet genoeg');
const gilet = met.find(i => i.soort === 'gilet' && i.warmte >= 3);
ok(gelijk(look(met, gilet).score, look(zonder, gilet).score), 'een gilet zonder mouwen ook niet');
ok(gelijk(look(met, FLEECE, 'mild').score, look(zonder, FLEECE, 'mild').score), 'bij ander weer verandert er niets');
const blazer = met.find(i => i.soort === 'blazer');
ok(!look(met, blazer).check.ok, 'over een blazer: nog steeds nooit twee jassen');

const gevuld = lees('kast').map(i => i.id === MD ? { ...i, materiaal: 'katoen, gewatteerd' } : i), katoen = lees('kast').map(i => i.id === MD ? { ...i, materiaal: 'katoen' } : i);
ok(gelijk(look(gevuld).score - look(katoen).score, 2.5), 'een gewatteerde katoenen jas is wel een winterjas');

// Een vest dat je als jasje draagt (laagje: buiten) mag over een trui; een gebreid vest niet.
const trui = met.find(i => i.soort === 'trui' && i.rol === 'boven' && i.pasvorm === 'recht'), basisVest = { id: 'v', naam: 'Rood vest', soort: 'vest', rol: 'laag', kleur: ['rood'], print: null, textuur: 'glad', pasvorm: 'wijd', warmte: 2, formeel: 3, comfort: 3, seizoen: 'altijd' };
const overTrui = (laag, jas) => maakOutfit({ boven: trui, onder: met.find(i => i.naam === 'Jean Agolde'), schoen: met.find(i => i.naam === 'laarsjes zwart'), laag, ...(jas ? { jas } : {}) }, { ...ctx, weer: 'fris' }).check.problemen.filter(p => p.regel === 'laagjes').length;
ok(!overTrui({ ...basisVest, laagje: 'buiten' }), 'een vest dat je als jasje draagt mag over een trui');
ok(overTrui(basisVest) > 0, 'een gewoon vest over een trui niet');
ok(overTrui({ ...basisVest, laagje: 'buiten' }, met.find(i => i.id === MD)) > 0, 'en ook niet onder een jas');

let twee = 0, drie = 0, keerMet = 0, keerZonder = 0;
for (let seed = 0; seed < 12; seed++) {
  for (const o of stelVoor(met, { ...ctx, seed, geheugen: {}, anker: [MD] })) {
    if (o.items.filter(i => laagVan(i) === 'buiten').length > 1) twee++;
    if (o.items.filter(i => laagVan(i) === 'midden').length > 1) drie++;
  }
  keerMet += stelVoor(met, { ...ctx, seed, geheugen: {} }).filter(o => (o.slots.jas || {}).id === MD).length;
  keerZonder += stelVoor(zonder, { ...ctx, seed, geheugen: {} }).filter(o => (o.slots.jas || {}).id === MD).length;
}
ok(!twee && !drie, 'nooit twee jassen of twee dikke lagen in een voorstel');
console.log(`  (voorstellen bij kou met deze jas: ${keerZonder} zonder, ${keerMet} met de regel)`);
console.log(`\n${goed} goed, ${fout} fout`);
process.exit(fout ? 1 : 0);
