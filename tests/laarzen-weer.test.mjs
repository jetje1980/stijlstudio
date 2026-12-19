// Hoge laarzen nooit onder een broek, en zonder weer rekenen met de maand.
// node tests/laarzen-weer.test.mjs
import fs from 'fs';
import { stelVoor, maakOutfit, weerKlasse, geschatteTemp, outfitPastBijWeer, waaromNergens } from '../app/engine.js';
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

// Een UGG (Ultra) Mini komt net boven de enkel: die mag gewoon onder een broek.
ok(!isHogeLaars({ soort: 'laarzen', naam: 'UGG Classic Ultra Mini platform laars' }), 'een UGG Mini telt als enkellaars');
// "Past nergens bij" zegt erbij waarom
const camo = { id: 'c', naam: 'Camouflage jas', rol: 'jas', soort: 'jas', kleur: ['olijf/khaki'], print: 'camouflage', printGroot: 'groot', textuur: 'glad', pasvorm: 'recht', warmte: 3, formeel: 2, comfort: 3, seizoen: 'altijd' };
const ruit = { id: 'r', naam: 'Ruit blouse', rol: 'boven', soort: 'blouse', kleur: ['zwart'], print: 'ruit', printGroot: 'groot', textuur: 'glad', pasvorm: 'recht', warmte: 2, formeel: 3, comfort: 3, seizoen: 'altijd' };
const sneak = { id: 's', naam: 'Witte sneakers', rol: 'schoen', soort: 'sneakers', kleur: ['wit'], print: null, textuur: 'leer', pasvorm: 'recht', warmte: 2, formeel: 2, comfort: 5, seizoen: 'altijd' };
const reden = waaromNergens(ruit, [ruit, jeans, camo, sneak], { rapport, weer: 'koud' });
ok(/print/i.test(reden), 'een ruit blouse met alleen een camouflagejas: de reden is de twee prints (' + reden + ')');

console.log(`\n${goed} goed, ${fout} fout`);
process.exit(fout ? 1 : 0);
