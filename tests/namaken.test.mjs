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
import { naMaken, doelVan, hoeNa } from '../app/engine.js';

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

const r = naMaken(kast, analyse, { rapport, weer: 'mild', geheugen: {} });
ok(r.outfits.length > 0, 'er komen voorstellen uit haar eigen kast', String(r.outfits.length));
ok(r.outfits.every(o => o.na), 'en bij elk staat hoe dicht het bij het beeld zit');
const beste = r.outfits[0];
ok(beste.na.silhouet >= 0.7, 'het beste voorstel heeft bijna hetzelfde silhouet',
  JSON.stringify({ wil: doel.silhouet, kreeg: beste.na.eigen.silhouet, score: beste.na.silhouet }));
ok(beste.na.verhouding >= 0.5, 'en een verhouding die in de buurt komt',
  JSON.stringify({ wil: verhoudingZin(doel.verhouding), kreeg: verhoudingZin(beste.na.eigen.verhouding), score: beste.na.verhouding }));
ok(beste.na.stof !== null, 'en er is iets over de stof te zeggen', JSON.stringify(beste.na.eigen.stof));
ok(beste.check.ok, 'het voorstel breekt geen rapportregel',
  JSON.stringify(beste.check.problemen.filter(p => !p.zacht).map(p => p.tekst)));

// Haar kast heeft geen mosterd. Dus: andere kleuren, maar de vorm van de
// kleurcombinatie moet kloppen.
const heeftMosterd = kast.some(i => (i.kleur || []).includes('mosterd'));
ok(!heeftMosterd, 'haar kast heeft geen mosterd, dus dit is echt het geval "andere kleuren"');
ok(beste.na.zelfdeManier || beste.na.verhouding >= 0.6,
  'dan klopt óf de kleurmanier óf de verhouding — niet alleen "het is ook een outfit"',
  JSON.stringify({ manier: beste.kleur.methode, wil: doel.methode, verhouding: beste.na.verhouding }));

// Hetzelfde beeld maar met een silhouet dat zij juist niet moet namaken: de
// scores horen dan anders uit te vallen.
const andersom = { ...analyse, silhouet: { volume: 'geen', taille: false, lijn: 'recht', kort: false } };
const r2 = naMaken(kast, andersom, { rapport, weer: 'mild', geheugen: {} });
ok(r2.outfits.length > 0, 'ook daar komen voorstellen uit');
const anderSil = r2.outfits[0].na.eigen.silhouet;
ok(JSON.stringify(anderSil) !== JSON.stringify(beste.na.eigen.silhouet) || r2.outfits[0].na.silhouet !== beste.na.silhouet,
  'een ander silhouet in het beeld geeft een ander voorstel of een andere score',
  JSON.stringify({ a: beste.na.eigen.silhouet, b: anderSil }));

// Een oude analyse zonder de nieuwe velden mag niets kapotmaken en mag ook
// niets beweren.
const oud = { samenvatting: 'x', stukken: analyse.stukken, methode: 'accent', sferen: [], ideeen: [] };
const rOud = naMaken(kast, oud, { rapport, weer: 'mild', geheugen: {} });
ok(rOud.outfits.length > 0, 'een beeld van vóór deze verandering werkt nog');
ok(rOud.doel.silhouet === null && rOud.doel.stof === null,
  'silhouet en stof zijn dan niet bekend', JSON.stringify({ sil: rOud.doel.silhouet, stof: rOud.doel.stof }));
ok(rOud.outfits[0].na.silhouet === null, 'dus wordt daar niets over beweerd');
// Maar de verhouding wél: die komt uit de kleuren per stuk, en die stonden er
// altijd al. Een ouder beeld krijgt dus gratis zijn verhouding terug.
ok(rOud.doel.verhouding && rOud.doel.bron === 'stukken',
  'de verhouding komt er wel uit, want de kleur per stuk stond er altijd al', JSON.stringify(rOud.doel.bron));

// Stukken zonder kleur: dan valt er niets te rekenen, en dan zegt de app niets.
const geenKleur = { samenvatting: 'x', methode: 'accent', sferen: [], ideeen: [],
  stukken: [{ wat: 'top', soort: 'top', kleur: [], rol: 'boven' }, { wat: 'broek', soort: 'broek', kleur: [], rol: 'onder' }] };
const rGeen = naMaken(kast, geenKleur, { rapport, weer: 'mild', geheugen: {} });
ok(rGeen.doel.verhouding === null && rGeen.doel.families.length === 0,
  'stukken zonder kleur geven geen verhouding en geen families', JSON.stringify(rGeen.doel));
ok(rGeen.outfits.length > 0 && rGeen.outfits[0].na.verhouding === null,
  'en dan wordt er niets over de verhouding beweerd');

console.log(fout ? '\n' + fout + ' fout' : '\nalles goed');
process.exit(fout ? 1 : 0);
