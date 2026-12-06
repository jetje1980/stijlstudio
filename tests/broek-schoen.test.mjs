// "ik wil duidelijker stijlregels toegepast zien qua schoenen en soort broek
//  (zoek wat do's en don'ts zijn bij soort broek recht, crop, barrel, balloon,
//  pantalon etc., zoek wel op trends zoals bij fashion nu gedragen wordt)"
//
// Toegepast, niet alleen opgeschreven. En: wat niet in de labels staat wordt
// niet geraden.
// node tests/broek-schoen.test.mjs
import { readFileSync } from 'node:fs';
import { broekVorm, broekKort, schoenKenmerken, keur, REGELS, BRONNEN, opdracht } from '../app/broek-schoen.js';
import { controleer } from '../app/engine.js';

const kast = JSON.parse(readFileSync(new URL('../data/kast.json', import.meta.url)));
let fout = 0;
const ok = (c, t, extra) => { console.log((c ? '✓ ' : '✗ ') + t + (!c && extra ? '  → ' + extra : '')); if (!c) fout++; };
const vind = n => kast.find(i => i.naam === n);

// ── De labels lezen, en niets erbij verzinnen ───────────────────────────────
ok(broekVorm(vind('Jeans barrel licht zara')) === 'barrel', 'barrel wordt als barrel gelezen', broekVorm(vind('Jeans barrel licht zara')));
ok(broekVorm(vind('Pull&Bear ballonpijpen jeans blauw')) === 'ballon', 'ballon ook');
ok(broekVorm(vind('pantalon donkerblauw navy hoort bij blazer wol zara')) === 'recht', 'een rechte pantalon leest als recht', broekVorm(vind('pantalon donkerblauw navy hoort bij blazer wol zara')));
ok(broekVorm(vind('Zara cargo broek khaki')) === 'ruim', 'cargo is ruim');
ok(broekVorm(vind('Nike sportlegging zwart')) === 'smal', 'een legging is smal');
ok(broekVorm({ naam: 'broek', soort: 'broek' }) === '', 'zonder snit en zonder pasvorm: geen vorm verzinnen');
ok(broekKort(vind('cropped mid waist jeans zara')) === true, 'cropped is kort');
ok(broekKort(vind('pleatwd trouwer Zara')) === false, 'en een gewone broek niet');

// Haar echte schoenen: de beschrijving uit de fotoscan weet meer dan de naam.
const k = n => schoenKenmerken(vind(n));
ok(k('laarsjes zwart').includes('punt') && k('laarsjes zwart').includes('enkelhoog'),
  'laarsjes met puntige neus: spits én hoog om de enkel', JSON.stringify(k('laarsjes zwart')));
ok(k('Laarzen zwart').includes('schacht') && !k('Laarzen zwart').includes('enkelhoog'),
  '"hoge schacht" in de beschrijving gaat voor het verkleinwoord', JSON.stringify(k('Laarzen zwart')));
ok(k('bruine afzaklaarsjes zara').includes('schacht'),
  'afzaklaarsjes met hoge schacht zijn geen enkellaars', JSON.stringify(k('bruine afzaklaarsjes zara')));
ok(k('laarzen bruin').length === 0,
  'een laars zonder beschrijving: dan weet ik de hoogte niet en claim ik niets', JSON.stringify(k('laarzen bruin')));
ok(k('adidas samba wit zwatt').includes('grof') && !k('adidas samba wit zwatt').includes('slank'),
  'haar Samba\'s hebben een plateau: grof, ondanks wat de modelnaam suggereert', JSON.stringify(k('adidas samba wit zwatt')));
ok(k('Loafers chuncky massimo dutti').includes('grof') && !k('Loafers chuncky massimo dutti').includes('laagopvoet'),
  'een chunky loafer is een grove zool, geen schoen die laag op de voet blijft', JSON.stringify(k('Loafers chuncky massimo dutti')));
ok(k('leren loafers zara maat 38').includes('laagopvoet'), 'een gewone loafer blijft laag op de voet');
ok(k('Zwarte kitten heel sandalen').includes('punt') && k('Zwarte kitten heel sandalen').includes('hak'),
  'een kittenhak is spits en heeft een hak', JSON.stringify(k('Zwarte kitten heel sandalen')));

// ── De regels zelf ──────────────────────────────────────────────────────────
const idsVan = (b, s) => keur(vind(b), vind(s)).map(r => r.id);
ok(idsVan('Jeans barrel licht zara', 'Loafers chuncky massimo dutti').includes('volume-grof'),
  'barrel met een grove zool: het onderstuk wordt zwaar', JSON.stringify(idsVan('Jeans barrel licht zara', 'Loafers chuncky massimo dutti')));
ok(idsVan('Jeans barrel licht zara', 'Pump mango koraalrood').includes('volume-punt'),
  'dezelfde barrel met een spitse pump: juist goed');
ok(idsVan('Pull&Bear ballonpijpen jeans blauw', 'laarsjes zwart').includes('taper-enkellaars'),
  'ballon met een enkellaars zet de lijn door');
ok(idsVan('cropped mid waist jeans zara', 'laarsjes zwart').includes('kort-enkelhoog'),
  'cropped met een enkellaars knipt het been door');
ok(idsVan('cropped mid waist jeans zara', 'Bruine platte sandalen').includes('kort-laag'),
  'cropped met iets dat laag op de voet blijft: goed');
ok(keur(vind('laarzen bruin'), vind('laarzen bruin')).length === 0, 'geen broek: geen oordeel');
ok(keur(vind('Jeans barrel licht zara'), vind('laarzen bruin')).length === 0,
  'een schoen zonder kenmerken: dan zeg ik niets over de combinatie');

const betwist = REGELS.find(r => r.id === 'volume-grof');
ok(!!betwist.twijfel && /niet over eens/.test(betwist.twijfel),
  'waar de bronnen het oneens zijn, staat dat bij de regel', String(betwist.twijfel).slice(0, 60));
ok(betwist.weeg < 2.5, 'en die regel weegt lichter dan een onbetwiste', String(betwist.weeg));
ok(!REGELS.some(r => r.soort === 'hard'),
  'geen enkele regel blokkeert een outfit: stylingtheorie werkt binnen je rapport');
ok(BRONNEN.length >= 6, 'de bronnen staan erbij', String(BRONNEN.length));
ok(BRONNEN.every(b => /^https:\/\//.test(b.url) && b.wat), 'met een link en wat eruit komt');
ok(/barrel/.test(opdracht()) && /grove zool/.test(opdracht()) && /niet weet/.test(opdracht()),
  'de stylist krijgt dezelfde regels, met de opdracht niet te gokken');

// ── En nu echt toegepast op een outfit ──────────────────────────────────────
const rapport = JSON.parse(readFileSync(new URL('../data/rapport.json', import.meta.url)));
function check(namen) {
  const items = namen.map(vind);
  const slots = {};
  for (const i of items) slots[i.rol] = i;
  return controleer({ items, slots, kleur: { methode: 'accent' } }, rapport, { weer: 'mild' });
}
const slecht = check(['Massimo Dutti top brown', 'Jeans barrel licht zara', 'Loafers chuncky massimo dutti']);
const bsProb = slecht.problemen.filter(p => p.regel === 'broek-schoen');
ok(bsProb.length === 1, 'de controle van een outfit noemt het', JSON.stringify(slecht.problemen.map(p => p.regel)));
ok(/volume/.test(bsProb[0].tekst), 'met het mechanisme erbij', bsProb[0] && bsProb[0].tekst.slice(0, 70));
ok(bsProb[0].zacht === true, 'als zacht punt, dus de outfit mag nog bestaan');
ok(slecht.ok === true, 'en de outfit wordt niet geblokkeerd', JSON.stringify(slecht.problemen.filter(p => !p.zacht)));

const goed = check(['Massimo Dutti top brown', 'Jeans barrel licht zara', 'Pump mango koraalrood']);
ok(goed.tips.some(t => /spitse neus/.test(t)), 'en een goede combinatie komt terug als tip', JSON.stringify(goed.tips));

// Op haar echte kast moet elke regel ergens op passen, anders is het een regel
// die alleen op papier bestaat.
const broeken = kast.filter(i => i.rol === 'onder'), schoenen = kast.filter(i => i.rol === 'schoen');
const geraakt = new Set();
for (const b of broeken) for (const s of schoenen) for (const r of keur(b, s)) geraakt.add(r.id);
ok(geraakt.size === REGELS.length, 'elke regel komt in haar eigen kast voor',
  REGELS.filter(r => !geraakt.has(r.id)).map(r => r.id).join(', ') || 'alle');

console.log(fout ? '\n' + fout + ' fout' : '\nalles goed');
process.exit(fout ? 1 : 0);
