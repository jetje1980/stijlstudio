// "ik wil dat de app van inspiratie screenshots precies analyseert de textuur
//  en sillouet van het totaalbeeld. En dat namaken uit mn kast met dezelfde
//  sillouet en materialen en bij voorkeur dezelfde kleuren. Als in dezelfde
//  kleuren niet lukt moet ai door analyse weten welke kleurcombo is gebruikt en
//  in welke verhouding en dan exact hetzelfde voorstellen uit mn kast maar dan
//  met andere kleurcombo (maar wel dat het klopt qua verhouding en of het
//  monochroom, accent, split etc is)"
// node tests/namaken.test.mjs
import { readFileSync } from 'node:fs';
import { zetHex } from '../app/kleur.js';
import { verhouding, verhoudingUitDelen, verhoudingVanStukken, verhoudingLijkt, verhoudingZin,
         stukkenKleurZin, silhouetVan, silhouetLijkt, silhouetZin, stofVan, stofLijkt } from '../app/vorm.js';
import { SOORT_ROL } from '../app/labels.js';
import { naMaken, doelVan, plekken, lijktOp, gedragenZo } from '../app/namaak.js';

const kast = JSON.parse(readFileSync(new URL('../data/kast.json', import.meta.url)));
const rapport = JSON.parse(readFileSync(new URL('../data/rapport.json', import.meta.url)));
const kennis = JSON.parse(readFileSync(new URL('../data/kennis.json', import.meta.url)));
zetHex(kennis.kleuren);
let fout = 0;
const ok = (c, t, extra) => { console.log((c ? '✓ ' : '✗ ') + t + (!c && extra ? '  → ' + extra : '')); if (!c) fout++; };
const vind = n => kast.find(i => i.naam === n);

// ── Verhouding: welke kleur voert, en hoe groot is het accent ───────────────
{
  const items = [vind('Massimo Dutti top brown'), vind('Jeans barrel licht zara'),
    vind('Loafers chuncky massimo dutti'), vind('Tas sezane')].filter(Boolean);
  const v = verhouding(items);
  ok(v.hoofd && v.hoofd.kleur === 'lichtblauw', 'de broek is het grootste vlak, dus de hoofdkleur', v.hoofd && v.hoofd.kleur);
  ok(v.hoofd.deel > v.delen[1].deel, 'en voert op cijfers, niet op gevoel', JSON.stringify(v.delen.map(d => d.kleur + ' ' + d.deel)));
  ok(v.delen.reduce((n, d) => n + d.deel, 0) >= 97, 'de delen tellen op tot ongeveer 100',
    String(v.delen.reduce((n, d) => n + d.deel, 0)));
  ok(v.accent.length === 1 && v.accent[0].kleur === 'groen', 'de kleine, niet-neutrale kleur is het accent', JSON.stringify(v.accent.map(a => a.kleur)));
  ok(/als hoofdkleur/.test(verhoudingZin(v)) && /%/.test(verhoudingZin(v)), 'en het staat in woorden met percentages', verhoudingZin(v));
}

// Een accent dat het halve beeld vult is geen accent meer. Dat verschil is
// precies waar zij eerder over viel (turquoise als grootste blok).
{
  const groot = verhoudingUitDelen([{ kleur: 'turquoise', deel: 55 }, { kleur: 'zand', deel: 30 }, { kleur: 'bruin', deel: 15 }]);
  ok(groot.hoofd.kleur === 'turquoise', 'turquoise van 55% is de hoofdkleur');
  ok(groot.accent.length === 0, 'en dan is er geen accent meer', JSON.stringify(groot.accent.map(a => a.kleur)));
  const klein = verhoudingUitDelen([{ kleur: 'zand', deel: 60 }, { kleur: 'bruin', deel: 28 }, { kleur: 'turquoise', deel: 12 }]);
  ok(klein.hoofd.kleur === 'zand' && klein.accent[0].kleur === 'turquoise',
    'dezelfde kleur van 12% is wél het accent', JSON.stringify([klein.hoofd.kleur, klein.accent.map(a => a.kleur)]));
}

// ── Dezelfde verhouding met ANDERE kleuren: dat is haar vraag ───────────────
{
  const beeld = verhoudingUitDelen([{ kleur: 'olijf/khaki', deel: 50 }, { kleur: 'ecru', deel: 32 }, { kleur: 'paars', deel: 18 }]);
  const zelfdeVorm = verhoudingUitDelen([{ kleur: 'bruin', deel: 48 }, { kleur: 'zand', deel: 34 }, { kleur: 'felroze', deel: 18 }]);
  const andereVorm = verhoudingUitDelen([{ kleur: 'zwart', deel: 90 }, { kleur: 'wit', deel: 10 }]);
  ok(verhoudingLijkt(beeld, zelfdeVorm) >= 0.8,
    'andere kleuren, dezelfde verhouding: dat heet dicht bij', String(verhoudingLijkt(beeld, zelfdeVorm)));
  ok(verhoudingLijkt(beeld, andereVorm) < 0.5,
    'en een heel andere verdeling niet', String(verhoudingLijkt(beeld, andereVorm)));
  ok(verhoudingLijkt(beeld, zelfdeVorm) > verhoudingLijkt(beeld, andereVorm),
    'de verhouding weegt dus echt mee, los van de kleurnamen');
}

// ── De verhouding uit de kleur per stuk ─────────────────────────────────────
// "ik wil dat je op een foto exact per item de kleur analyseert dus pet x
//  kleur, schoen dit en dit.. en dan op basis daarvan analyse maakt van
//  kleurfamilie en verhouding"
{
  const stukken = [
    { wat: 'pet', soort: 'pet', kleur: ['bruin'] },
    { wat: 'oversized shirt', soort: 't-shirt', kleur: ['ecru'] },
    { wat: 'wijde jeans', soort: 'jeans', kleur: ['denimblauw'] },
    { wat: 'sneakers', soort: 'sneakers', kleur: ['wit'] },
    { wat: 'tas', soort: 'tas', kleur: ['felroze'] },
  ];
  const v = verhoudingVanStukken(stukken, SOORT_ROL);
  ok(!!v, 'uit losse stukken komt een verhouding');
  ok(v.hoofd.kleur === 'denimblauw', 'de jeans is het grootste vlak, dus de hoofdkleur', v.hoofd.kleur);
  ok(v.accent.length === 1 && v.accent[0].kleur === 'felroze',
    'de roze tas is het accent: klein vlak, felle kleur', JSON.stringify(v.accent.map(a => a.kleur)));
  ok(v.delen.find(d => d.kleur === 'bruin').deel < v.delen.find(d => d.kleur === 'ecru').deel,
    'een pet weegt minder dan een shirt', JSON.stringify(v.delen.map(d => d.kleur + ' ' + d.deel)));
  const fams = [...new Set(v.delen.map(d => d.fam))];
  ok(fams.includes('blauw') && fams.includes('roze') && fams.includes('bruin'),
    'en de kleurfamilies volgen eruit', JSON.stringify(fams));
  ok(/pet: bruin/.test(stukkenKleurZin(stukken)) && /sneakers: wit/.test(stukkenKleurZin(stukken)),
    'het staat ook per stuk in woorden', stukkenKleurZin(stukken));

  // Een stuk met twee kleuren: de eerste voert op dat stuk.
  const tweeKleuren = verhoudingVanStukken([
    { soort: 'jeans', kleur: ['zwart'] },
    { soort: 't-shirt', kleur: ['wit', 'rood'] },
  ], SOORT_ROL);
  const wit = tweeKleuren.delen.find(d => d.kleur === 'wit');
  const rood = tweeKleuren.delen.find(d => d.kleur === 'rood');
  ok(wit && rood && wit.deel > rood.deel,
    'bij twee kleuren op één stuk voert de eerste', JSON.stringify(tweeKleuren.delen.map(d => d.kleur + ' ' + d.deel)));

  // Een stuk zonder kleur telt niet mee, en verzint geen kleur.
  const zonder = verhoudingVanStukken([{ soort: 'jeans', kleur: ['zwart'] }, { soort: 'pet', kleur: [] }], SOORT_ROL);
  ok(zonder.delen.length === 1, 'een stuk zonder kleur doet niet mee', JSON.stringify(zonder.delen.map(d => d.kleur)));
  ok(verhoudingVanStukken([], SOORT_ROL) === null, 'en zonder stukken is er geen verhouding');
}

// ── Silhouet van een hele look ──────────────────────────────────────────────
{
  const wijdOnder = { boven: vind('Massimo Dutti top brown'), onder: vind('Jeans barrel licht zara') };
  const s = silhouetVan(wijdOnder);
  ok(s.volume === 'onder', 'strakke top met een wijde broek: volume onder', JSON.stringify(s));
  ok(s.lijn === 'A', 'dat is een A-lijn', s.lijn);
  ok(s.kort === true, 'en de cropped lengte wordt gezien', String(s.kort));
  const strak = { boven: vind('Massimo Dutti top brown'), onder: vind('Nike sportlegging zwart') };
  ok(silhouetVan(strak).volume === 'geen', 'alles aansluitend: geen volume', JSON.stringify(silhouetVan(strak)));
  ok(silhouetLijkt(s, silhouetVan(strak)) < 0.6, 'en die twee lijken niet op elkaar',
    String(silhouetLijkt(s, silhouetVan(strak))));
  ok(silhouetLijkt(s, s) === 1, 'hetzelfde silhouet is precies hetzelfde');
  ok(/volume onder/.test(silhouetZin(s)), 'en het staat in woorden', silhouetZin(s));
}

// ── Stof: het contrast, niet het exacte materiaal ───────────────────────────
{
  const gemengd = stofVan([vind('Jeans barrel licht zara'), vind('mohair trui off white')].filter(Boolean));
  ok(gemengd.contrast === 'soepel tegen stevig', 'denim met mohair is soepel tegen stevig', JSON.stringify(gemengd));
  const zelfdeSoort = { contrast: 'soepel tegen stevig', families: ['leer', 'fijn gebreid'] };
  ok(stofLijkt(gemengd, zelfdeSoort) > stofLijkt(gemengd, { contrast: 'alles soepel', families: ['glans'] }),
    'ander materiaal maar hetzelfde contrast telt zwaarder dan hetzelfde materiaal met ander contrast');
  ok(stofLijkt(gemengd, { contrast: 'niet te zien', families: [] }) === 0,
    'is het niet te zien, dan is er geen oordeel');
}

// ── En nu het hele namaken op haar echte kast ───────────────────────────────
// Een beeld in kleuren die zij NIET heeft (olijf met mosterd), maar met een
// duidelijk silhouet, stofcontrast en verhouding.
const analyse = {
  samenvatting: 'Wijde olijfgroene broek met een strakke top en een mosterdgele sjaal.',
  // Een hele look, zoals een echt beeld: ook de sjaal en de tas, want die
  // doen mee in de verhouding.
  stukken: [
    { wat: 'strakke top', soort: 'top', kleur: ['ecru'], pasvorm: 'aansluitend', textuur: 'glad', rol: 'boven' },
    { wat: 'wijde broek', soort: 'broek', kleur: ['olijf/khaki'], snit: 'wide leg', pasvorm: 'wijd', textuur: 'structuur', rol: 'onder' },
    { wat: 'leren laarzen', soort: 'laarzen', kleur: ['cognac'], textuur: 'leer', rol: 'schoen' },
    { wat: 'mosterdgele sjaal', soort: 'sjaal', kleur: ['mosterd'], textuur: 'fijn gebreid', rol: 'accessoire' },
    { wat: 'leren tas', soort: 'tas', kleur: ['cognac'], textuur: 'leer', rol: 'tas' },
  ],
  methode: 'accent',
  silhouet: { volume: 'onder', taille: true, lijn: 'A', kort: false, uitleg: 'Strak boven, wijd onder.' },
  stof: { contrast: 'soepel tegen stevig', families: ['structuur', 'leer'], uitleg: 'Ruw naast glad.' },
  kleurverdeling: [{ kleur: 'olijf/khaki', deel: 50 }, { kleur: 'ecru', deel: 32 }, { kleur: 'mosterd', deel: 18 }],
  sferen: ['klassiek'], ideeen: [],
};

const doel = doelVan(analyse);
ok(doel.silhouet && doel.silhouet.volume === 'onder', 'het doel neemt het silhouet over');
ok(doel.stof && doel.stof.contrast === 'soepel tegen stevig', 'en het stofcontrast');
ok(doel.verhouding && doel.verhouding.hoofd.kleur === 'olijf/khaki', 'en de verhouding met de hoofdkleur');
ok(doel.bron === 'stukken', 'die uit de kleur per stuk is gerekend, niet uit een geschat percentage', doel.bron);
ok(doel.verhouding.accent.length === 1 && doel.verhouding.accent[0].kleur === 'mosterd',
  'de sjaal is het accent: klein vlak, echte kleur', JSON.stringify(doel.verhouding.accent.map(a => a.kleur)));
ok(doel.methode === 'accent', 'en de kleurmanier');
ok(doel.families.includes('groen') && doel.families.includes('geel'), 'met de kleurfamilies als voorkeur', JSON.stringify(doel.families));

const r = naMaken(kast, analyse, { rapport });
const beste = r.exact;
ok(!!beste, 'er komt een look uit haar eigen kast');
ok(beste.na.silhouet >= 0.7, 'met bijna hetzelfde silhouet',
  JSON.stringify({ wil: doel.silhouet, kreeg: beste.na.eigen.silhouet, score: beste.na.silhouet }));
ok(beste.na.verhouding >= 0.5, 'en een verhouding die in de buurt komt',
  JSON.stringify({ wil: verhoudingZin(doel.verhouding), kreeg: verhoudingZin(beste.na.eigen.verhouding), score: beste.na.verhouding }));

// Niets erbij verzinnen: elk stuk in de look hoort bij een stuk op de foto, of is
// iets wat je aan moet hebben en staat apart bij `erbij`.
const klopt = l => l.items.every(i => l.rijen.some(x => x.item === i) || l.erbij.some(e => e.item === i));
ok(klopt(beste), 'er zit niets in dat niet op de foto staat', beste.items.map(i => i.naam).join(' + '));
ok(beste.slots.onder && ['broek', 'pantalon', 'jeans'].includes(beste.slots.onder.soort), 'een broek blijft een broek', beste.slots.onder && beste.slots.onder.naam);

// Haar kast heeft geen mosterd: dan zegt hij dat, in plaats van een sjaal te pakken
// die er niets mee te maken heeft.
ok(!kast.some(i => (i.kleur || []).includes('mosterd')), 'haar kast heeft geen mosterd');
const sjaal = r.gevonden.find(g => g.stuk.soort === 'sjaal');
ok(!sjaal.item || sjaal.graad !== 'zelfde', 'een mosterdgele sjaal heet niet "dit heb je"', sjaal.item && sjaal.item.naam);

// Een rok op de foto wordt nooit een short of broek, hoe goed de kleur ook klopt.
const satijn = naMaken(kast, { ...analyse, methode: 'mono', stukken: [
  { wat: 'grof gebreide coltrui', soort: 'trui', kleur: ['ecru'], textuur: 'grof gebreid', pasvorm: 'wijd' },
  { wat: 'satijnen midirok', soort: 'rok', kleur: ['ecru'], textuur: 'glans', pasvorm: 'recht', lengte: 'midi' }] }, { rapport });
ok(satijn.exact.slots.onder.soort === 'rok', 'een satijnen rok wordt een rok, geen spijkershort', satijn.exact.slots.onder.naam);
ok(satijn.exact.erbij.length === 1 && satijn.exact.erbij[0].slot === 'schoen', 'schoenen die niet op de foto staan, staan apart', JSON.stringify(satijn.exact.erbij.map(e => e.slot)));

// Een jas op de foto komt mee, ook al is het niet koud.
const metJas = naMaken(kast, { ...analyse, stukken: analyse.stukken.concat({ wat: 'zwarte jas', soort: 'jas', kleur: ['bruin'], textuur: 'glad', pasvorm: 'wijd' }) }, { rapport });
ok(metJas.gevonden.at(-1).item && metJas.exact.items.includes(metJas.gevonden.at(-1).item), 'de jas van de foto zit in de look');

// Een wit shirt onder een trui is een laag eronder, niet het bovenstuk.
const lagen = plekken([{ wat: 'wit shirt, zoom komt onder de trui uit', soort: 't-shirt', kleur: ['wit'] }, { wat: 'blauwe trui', soort: 'trui', kleur: ['marine'] }]);
ok(lagen[0].slot === 'extra' && lagen[0].eronder && lagen[1].slot === 'boven', 'het shirt zit eronder, de trui is je bovenstuk', JSON.stringify(lagen.map(l => l.slot)));

// Lezingen schrijven een kleur soms net anders dan de kast.
ok(lijktOp({ soort: 'top', kleur: ['gebroken wit'] }, { soort: 'top', kleur: ['gebroken-wit'], naam: '' }).d.kleur === 1, '"gebroken wit" is dezelfde kleur als "gebroken-wit"');
const oor = { wat: 'gouden oorringen', soort: 'sieraad', kleur: ['goud'] };
ok(!lijktOp(oor, { soort: 'sieraad', kleur: ['goud'], naam: 'Gouden ketting' }) && lijktOp(oor, { soort: 'sieraad', kleur: ['goud'], naam: 'Gouden oorbellen' }), 'oorringen worden geen ketting');

// Botst de foto met het rapport, dan zie je hem toch, met de regel erbij, en
// ernaast (als het kan) een versie die klopt.
const wijd = naMaken(kast, { stukken: [
  { wat: 'pluizige oversized trui', soort: 'trui', kleur: ['ecru'], textuur: 'pluizig', pasvorm: 'wijd' },
  { wat: 'wijde jeans', soort: 'jeans', kleur: ['lichtblauw'], textuur: 'denim', pasvorm: 'wijd', snit: 'barrel' }], methode: 'neutraal' }, { rapport });
ok(wijd.exact.slots.boven.pasvorm === 'wijd' && wijd.exact.slots.onder.pasvorm === 'wijd', 'wijd op wijd op de foto wordt wijd op wijd');
ok(wijd.botst.some(t => /wijd op wijd/i.test(t)), 'met de rapportregel erbij', wijd.botst.join(' | '));
ok(!wijd.rapport || wijd.rapport.check.ok, 'en de versie ernaast blijft binnen het rapport');

// Zelf kiezen gaat voor, en weglaten kan ook.
const ander = r.gevonden[1].opties[1];
const zelf = naMaken(kast, analyse, { rapport }, { 1: ander.id, 3: null, 4: null });
ok(zelf.exact.slots.onder.id === ander.id, 'wat je zelf kiest, blijft staan');
ok(!zelf.exact.slots.tas && !zelf.exact.slots.sjaal, 'wat je weglaat, blijft weg');

// Wat onderweg is kun je niet aan, maar je hoort het wel als dat beter was.
const over = kast.map(i => i.id === r.gevonden[0].item.id ? { ...i, naam: i.naam + ' (onderweg)' } : i);
ok(naMaken(over, analyse, { rapport }).exact.items.every(i => !/onderweg/.test(i.naam)), 'niets wat nog onderweg is');

// Een oude lezing zonder silhouet, stof en kleur mag niets kapotmaken en niets beweren.
const rOud = naMaken(kast, { samenvatting: 'x', stukken: analyse.stukken, methode: 'accent' }, { rapport });
ok(rOud.exact && rOud.doel.silhouet === null && rOud.exact.na.silhouet === null, 'een oude lezing werkt nog, en over het silhouet wordt niets beweerd');
const rGeen = naMaken(kast, { stukken: [{ wat: 'top', soort: 'top', kleur: [] }, { wat: 'broek', soort: 'broek', kleur: [] }] }, { rapport });
ok(rGeen.exact && rGeen.doel.verhouding === null && rGeen.exact.na.verhouding === null, 'zonder kleuren geen verhouding');
ok(naMaken(kast, { stukken: [] }, { rapport }).exact === null, 'zonder stukken geen look');

// Op het oog, niet op papier: oudroze ligt dicht bij beige, maar is geen beige broek.
{
  const basis = { soort: 'broek', rol: 'onder', textuur: 'structuur', pasvorm: 'wijd', print: null };
  const roze = { ...basis, id: 'x-roze', naam: 'wijde broek', kleur: ['oudroze'] }, kaki = { ...basis, id: 'x-kaki', naam: 'wijde broek', kleur: ['olijf/khaki'] };
  const beige = { wat: 'wijde broek', soort: 'broek', kleur: ['beige'], textuur: 'structuur', pasvorm: 'wijd' };
  ok(lijktOp(beige, kaki).punten > lijktOp(beige, roze).punten, 'voor een beige broek liever kaki dan oudroze');
  const schoen = { rol: 'schoen', print: null, pasvorm: 'recht' };
  const loafer = { ...schoen, id: 'x-l', soort: 'loafers', naam: 'loafers', textuur: 'leer', kleur: ['chocolade'] }, boot = { ...schoen, id: 'x-b', soort: 'laarzen', naam: 'boots', textuur: 'suède', kleur: ['cognac'] };
  const cognac = { wat: 'loafers', soort: 'loafers', kleur: ['cognac'], textuur: 'suède' };
  ok(lijktOp(cognac, loafer).punten > lijktOp(cognac, boot).punten, 'voor cognac loafers liever donkere loafers dan cognac boots');
  const wit = naMaken([{ ...basis, id: 'x-w', rol: 'boven', soort: 'longsleeve', naam: 'longsleeve', textuur: 'glad', pasvorm: 'recht', kleur: ['wit'] }, kaki, loafer],
    { stukken: [{ wat: 'longsleeve', soort: 'longsleeve', kleur: ['wit', 'kobaltblauw'], textuur: 'glad', pasvorm: 'recht' }] }, { rapport }).gevonden[0];
  ok(wit.graad === 'lijkt' && wit.anders.includes('zonder kobaltblauw'), '"dit heb je" alleen als alle kleuren kloppen', wit.graad + ' ' + wit.anders);
}

// Hoe het op de foto gedragen wordt, gaat mee.
const zo = gedragenZo(naMaken(kast, { ...analyse, stukken: analyse.stukken.map((s, n) => n ? s : { ...s, gedragen: 'voorkant half ingestopt' }) }, { rapport }).gevonden);
ok(Object.values(zo)[0] === 'voorkant half ingestopt', 'hoe je het draagt staat bij jouw stuk');

console.log(fout ? '\n' + fout + ' fout' : '\nalles goed');
process.exit(fout ? 1 : 0);
