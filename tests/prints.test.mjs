// node tests/prints.test.mjs
// Print op print: rustig (rapport) mag altijd, gedurfd (trend) alleen als je het
// aanzet, en drie prints nooit.
import fs from 'fs';
import { zetHex } from '../app/kleur.js';
import { maakOutfit, stelVoor } from '../app/engine.js';
import { printMix, printsIn, bijnaEffen } from '../app/prints.js';
const lees = f => JSON.parse(fs.readFileSync(`data/${f}.json`));
const kast = lees('kast'), rapport = lees('rapport');
zetHex(lees('kennis').kleuren);
let goed = 0, fout = 0;
const ok = (c, t) => { if (c) goed++; else { fout++; console.log('✗', t); } };
const p = (print, kleur, x = {}) => ({ id: print + kleur, naam: `${print} ${kleur}`, print, kleur, textuur: 'glad', ...x });
const t = (hex, hex2, x = {}) => ({ tint: { hex, hex2, toon: 'neutraal', opvallend: 2, kracht: 'gedempt', ...x } });

const jas = p('ruit', ['bruin', 'zwart'], { rol: 'jas', soort: 'jas', ...t('#33291f', '#1c211c') });
const streep = p('streep', ['chocolade', 'hemelsblauw'], { rol: 'boven', soort: 'longsleeve', ...t('#5a3b34', '#2f8fc4') });
ok(bijnaEffen(jas) && !bijnaEffen(streep), 'een donkere ruit ton-sur-ton is van een afstand een stof, een streep met contrast niet');
let m = printMix(jas, streep);
ok(m.ok && m.rustig && /bruin/.test(m.waarom) && m.waarom.includes(streep.naam + ' is de baas'), 'ruitjas met gestreepte longsleeve in bruin: rustig');
ok(printMix(p('stip', ['donkerblauw', 'wit']), p('streep', ['lichtblauw', 'wit'])).rustig, 'fijne stip met streep in blauw-wit: rustig (rapport)');
ok(printMix(p('stip', ['zwart', 'wit']), p('streep', ['wit', 'zwart'])).rustig, 'zwart-wit met zwart-wit: rustig (rapport)');
ok(printMix(p('streep', ['blauw', 'donkerblauw'], { printGroot: 'klein' }), p('streep', ['donkerblauw'], { printGroot: 'groot' })).rustig, 'smalle met brede streep: rustig (rapport)');
ok(!printMix(p('streep', ['donkerblauw']), p('streep', ['donkerblauw'])).ok, 'twee gelijke strepen niet');
m = printMix(p('luipaard', ['camel', 'zwart']), p('streep', ['chocolade', 'ecru']));
ok(m.ok && !m.rustig, 'luipaard met streep: kan, maar gedurfd');
ok(!printMix(p('luipaard', ['camel'], { printGroot: 'klein' }), p('luipaard', ['taupe'])).ok, 'twee verschillende luipaarden niet');
ok(!printMix(jas, p('patroon', ['ecru', 'rood'], { printGroot: 'groot', ...t('#dfcaae', '#c8322f', { opvallend: 3 }) })).ok, 'bruine ruitjas met rood-wit patroon niet');
ok(!printMix(p('ruit', ['bordeaux', 'wit'], { printGroot: 'klein' }), p('bloem', ['wit', 'oranje'])).ok, 'alleen wit delen is te weinig');
ok(!printMix(p('streep', ['groen'], t('#1f9a62', '#1a2350', { kracht: 'helder' })), p('ruit', ['groen'], t('#6c5f42', '#223c40'))).ok, 'fel met gedempt niet');
ok(!printMix(p('stip', ['bruin'], t('#46302c', '#f0ece6', { opvallend: 3 })), p('streep', ['bruin'], t('#2a1a1e', '#dcd8ca', { opvallend: 3 }))).ok, 'twee sterren niet');

const broek = { id: 'b', naam: 'Jeans', soort: 'jeans', rol: 'onder', kleur: ['denimblauw'], print: null, textuur: 'denim', pasvorm: 'recht', warmte: 2, formeel: 2, comfort: 4 };
const heel = x => ({ pasvorm: 'recht', warmte: 2, formeel: 2, comfort: 4, ...x });
const prob = (slots, c = {}) => maakOutfit(slots, { rapport, weer: 'fris', ...c });
let o = prob({ boven: heel(streep), onder: broek, jas: heel(jas) });
ok(o.printMix === 'rustig' && !o.check.problemen.some(x => x.regel === 'prints') && o.check.tips.some(x => /zoals in je rapport/.test(x)), 'rustige mix gaat door zonder knop, met uitleg');
const leo = heel(p('luipaard', ['camel', 'zwart'], { rol: 'onder', soort: 'broek' }));
o = prob({ boven: heel(streep), onder: leo });
ok(o.check.problemen.some(x => x.regel === 'prints' && /aan als je/.test(x.tekst)), 'gedurfde mix niet vanzelf, wel zeggen hoe');
ok(prob({ boven: heel(streep), onder: leo }, { printMix: true }).printMix === 'gedurfd', 'met de knop wel');
o = prob({ boven: heel(streep), onder: broek, jas: heel(jas), sjaal: heel(p('stip', ['bruin', 'wit'], { rol: 'accessoire', soort: 'sjaal' })) }, { printMix: true });
ok(o.check.problemen.some(x => x.regel === 'prints'), 'drie prints nooit');
const set = [heel(p('luipaard', ['bruin'], { rol: 'boven', soort: 'trui', set: 's' })), { ...leo, set: 's' }];
ok(printsIn(set).length === 1 && !prob({ boven: set[0], onder: set[1] }).check.problemen.some(x => x.regel === 'prints'), 'een set in dezelfde print telt als één print');

// Een kleine print in je tas, sjaal of pet mag, met een kanttekening (Jet, 30 dec 2026).
o = prob({ boven: heel(streep), onder: broek, tas: heel(p('luipaard', ['camel', 'zwart'], { rol: 'tas', soort: 'tas', tint: { hex: '#b08850', hex2: '#111111', opvallend: 3, kracht: 'zacht' } })) });
ok(o.check.ok && o.check.problemen.some(x => x.regel === 'prints' && x.zacht) && !o.printMix, 'een print in je tas naast een print in je kleding mag, en kost punten');
ok(!prob({ onder: leo, tas: heel(p('luipaard', ['camel', 'zwart'], { rol: 'tas', soort: 'tas' })) }).check.ok, 'luipaardbroek met luipaardtas blijft net niet');
ok(!prob({ boven: heel(streep), onder: leo }).check.ok, 'twee gedurfde prints in je kleding niet');

const los = stelVoor(kast, { rapport, weer: 'mild' }, 12);
ok(los.every(x => printsIn(x.items).length < 2 || x.printMix === 'rustig' || x.check.problemen.some(p => p.regel === 'prints' && p.zacht)), 'voorstellen zonder knop: hooguit rustig, of een kleine print in een accessoire');
console.log(`${goed} goed, ${fout} fout`);
process.exit(fout ? 1 : 0);
