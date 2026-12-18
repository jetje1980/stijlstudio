// Hoge laarzen nooit onder een broek, en zonder weer rekenen met de maand.
// node tests/laarzen-weer.test.mjs
import fs from 'fs';
import { stelVoor, maakOutfit, weerKlasse, geschatteTemp, outfitPastBijWeer } from '../app/engine.js';
import { isHogeLaars } from '../app/broek-schoen.js';
import { zetHex } from '../app/kleur.js';
const lees = n => JSON.parse(fs.readFileSync(new URL(`../data/${n}.json`, import.meta.url)));
const kast = lees('kast'), rapport = lees('rapport');
zetHex(lees('kennis').kleuren);
let goed = 0, fout = 0;
const ok = (c, t) => { c ? goed++ : fout++; console.log((c ? '✓ ' : '✗ ') + t); };
const stuk = n => kast.find(i => i.naam === n);

ok(isHogeLaars(stuk('Laarzen zwart')) && isHogeLaars(stuk('laarzen bruin')), 'laarzen zonder hoogte tellen als hoog');
ok(!isHogeLaars(stuk('laarsjes zwart')), 'laarsjes zijn enkelhoog');
ok(isHogeLaars(stuk('bruine afzaklaarsjes zara')), 'afzaklaarsjes met "hoge schacht" in de beschrijving zijn hoog');
ok(!isHogeLaars({ ...stuk('Laarzen zwart'), hoogte: 'enkel' }), 'zelf "enkel" gekozen gaat voor de naam');
const jeans = stuk('Jean Agolde'), rok = kast.find(i => i.soort === 'rok'), top = stuk('Donkerbruin longsleeve aansluitend');
ok(!maakOutfit({ boven: top, onder: jeans, schoen: stuk('Laarzen zwart') }, { rapport, weer: 'koud' }).check.ok, 'hoge laarzen onder een jeans: nooit');
ok(!maakOutfit({ boven: top, onder: rok, schoen: stuk('Laarzen zwart') }, { rapport, weer: 'koud' }).check.problemen.some(p => p.regel === 'laarzen'), 'hoge laarzen bij een rok: mag');
let mis = 0;
for (const weer of ['koud', 'fris', 'mild']) for (let seed = 0; seed < 10; seed++)
  for (const o of stelVoor(kast, { rapport, weer, seed, geheugen: {} }))
    if (o.slots.onder && ['broek', 'jeans', 'pantalon', 'legging'].includes(o.slots.onder.soort) && isHogeLaars(o.slots.schoen)) mis++;
ok(mis === 0, `geen enkel voorstel met hoge laarzen onder een broek (${mis})`);

ok(geschatteTemp('2026-12-18') === 7 && weerKlasse(null, '2026-12-18') === 'koud', 'december zonder weer: koud, niet mild');
ok(weerKlasse(null, '2026-07-10') === 'warm' && weerKlasse(null, '2026-04-10') === 'fris', 'juli warm, april fris');
ok(weerKlasse(18, '2026-12-18') === 'mild', 'een echte temperatuur gaat voor de maand');
ok(!outfitPastBijWeer([stuk('Witte denim shorts'), top], 'koud') && outfitPastBijWeer([jeans, top], 'koud'), 'een short past niet bij koud, een jeans wel');

console.log(`\n${goed} goed, ${fout} fout`);
process.exit(fout ? 1 : 0);
