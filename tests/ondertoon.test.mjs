// Ondertoon: koel paarsbruin op warm zand is geen ton-sur-ton. Alles met
// verzonnen stukken, zodat het los van de echte kast klopt.
// node tests/ondertoon.test.mjs
import fs from 'node:fs';
import { zetHex, herken, pastBij, pastBijPalet, toonBotst, kleurVan, ondertoon } from '../app/kleur.js';
import { maakOutfit } from '../app/engine.js';
const lees = n => JSON.parse(fs.readFileSync(new URL('../data/' + n, import.meta.url)));
zetHex(lees('kennis.json').kleuren);
let fout = 0;
const ok = (w, t, x = '') => { console.log(w ? 'ok  ' : 'FOUT', t, w ? '' : x); if (!w) fout++; };
const st = (id, rol, soort, kleur, tint, textuur = 'glad') => ({ id, naam: id, rol, soort, kleur: [kleur], textuur, pasvorm: rol === 'onder' ? 'wijd' : 'kort', warmte: 2, formeel: 3, comfort: 3, seizoen: 'altijd', ...(tint ? { tint } : {}) });
const vest = st('vest', 'laag', 'vest', 'taupe', { hex: '#7d6c6b', toon: 'koel', kracht: 'gedempt' }, 'pluizig');
const zand = st('zandbroek', 'onder', 'pantalon', 'beige', { hex: '#b4a585', toon: 'warm', kracht: 'gedempt' }, 'structuur');
const warmVest = { ...vest, id: 'warmvest', naam: 'warmvest', tint: { hex: '#8a7355', toon: 'warm' } };
const shirt = st('shirt', 'boven', 't-shirt', 'wit');
const bruin = st('donkere broek', 'onder', 'broek', 'chocolade', { hex: '#33211a', toon: 'warm' });
const een = m => ['mono', 'tonsurton'].includes(m.methode);

ok(!een(herken([shirt, zand, vest])), 'koel vest op warme zandbroek: geen ton-sur-ton', herken([shirt, zand, vest]).methode);
ok(een(herken([shirt, zand, warmVest])), 'warm vest op dezelfde broek: wel', herken([shirt, zand, warmVest]).methode);
ok(een(herken([shirt, bruin, vest])), 'op heel donkerbruin zie je de ondertoon niet', herken([shirt, bruin, vest]).methode);
ok(pastBij('tonsurton', [shirt, zand, vest]) === 'nee' && pastBijPalet(['beige'], [zand, vest]) === 'nee', 'ook niet als je er zelf om vraagt');
ok(een(herken([shirt, zand, { ...vest, tint: undefined }])), 'zonder tag: rekenen zoals het was');
ok(ondertoon(st('x', 'boven', 'top', 'camel')) === 'warm' && ondertoon(st('x', 'boven', 'top', 'taupe')) === null, 'camel is altijd warm, taupe weet de naam niet');
ok(Math.abs(kleurVan(vest).licht - 0.455) < 0.02, 'de gemeten kleur gaat voor de naam');
const grijs = st('grijze broek', 'onder', 'pantalon', 'grijs', { hex: '#585f5f', toon: 'koel' });
const camel = st('camel trui', 'boven', 'trui', 'camel', null, 'fijn gebreid'), cognac = st('cognac vest', 'laag', 'vest', 'cognac', null, 'grof gebreid');
ok(herken([camel, grijs, cognac]).methode !== 'tonsurton', 'koel middengrijs is geen zachte steun onder warm bruin');
const marine = st('marine broek', 'onder', 'broek', 'marine', { hex: '#33456b', toon: 'koel' });
ok(!toonBotst([camel, marine]), 'camel met marine blijft mooi: twee families');

const ctx = { rapport: lees('rapport.json'), weer: 'fris' };
const regels = (...s) => maakOutfit({ boven: shirt, onder: s[0], laag: s[1] }, ctx).check;
const mis = regels(zand, vest);
ok(mis.problemen.some(p => p.regel === 'ondertoon' && p.zacht && /vest is koel, zandbroek warm/.test(p.tekst)), 'je ziet waarom het schuurt', JSON.stringify(mis.problemen));
ok(!regels(zand, warmVest).problemen.some(p => p.regel === 'ondertoon'), 'en anders niets');
const s = o => maakOutfit(o, ctx).score;
ok(s({ boven: shirt, onder: zand, laag: warmVest }) - s({ boven: shirt, onder: zand, laag: vest }) >= 5, 'het kost genoeg punten om niet voorgesteld te worden');
const fel = st('fel', 'boven', 'top', 'kobaltblauw', { hex: '#0047ab', toon: 'koel', kracht: 'helder' }), mat = st('mat', 'onder', 'rok', 'oudroze', { hex: '#c9a5a5', toon: 'koel', kracht: 'gedempt' });
ok(maakOutfit({ boven: fel, onder: mat }, ctx).check.problemen.some(p => p.regel === 'kracht'), 'helder naast gedempt: dat zegt hij');
process.exit(fout ? 1 : 0);
