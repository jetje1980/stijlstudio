// De motor in de stijl van een influencer, op de echte kast.
// node tests/stijl.test.mjs
import fs from 'fs';
import { stelVoor, maakOutfit } from '../app/engine.js';
import { schoonRecept, kenmerkenIn, patronenIn, stijlPunten, heeftKern, stijlen } from '../app/stijlen.js';
import { isHogeLaars } from '../app/broek-schoen.js';
import { draagwijze } from '../app/draagwijze.js';
const lees = n => JSON.parse(fs.readFileSync(new URL(`../data/${n}.json`, import.meta.url)));
const kast = lees('kast'), rapport = lees('rapport');
let fout = 0;
const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) fout++; };

const recept = schoonRecept({ naam: 'Test', kern: 'k', prompt: 'p', printMix: true, kenmerken: [
  { naam: 'Jeans', moet: true, zoek: [{ slot: ['onder'], soort: ['jeans'] }] },
  { naam: 'Shirt', moet: true, zoek: [{ slot: ['boven'], soort: ['t-shirt', 'longsleeve'] }] },
  { naam: 'Riem', zoek: [{ soort: ['riem'] }] }] });
const ctx = { rapport, weer: 'mild', geheugen: {}, stijl: recept, printMix: true, inzichten: ['volume', 'opvallers'] };
const looks = stelVoor(kast, ctx, 30);
ok(looks.length >= 10, `genoeg keus (${looks.length})`);
ok(looks.every(o => heeftKern(o, recept)), 'elke look heeft wat altijd bij de stijl hoort');
ok(looks.slice(0, 10).filter(o => o.slots.riem).length >= 8, 'de riem komt erbij, ook als hij niets hoeft te redden');

// Wat je zelf koos hoeft niet aan het recept te voldoen; de rest wel.
const rok = kast.find(i => i.rol === 'onder' && i.soort === 'rok'), metRok = stelVoor(kast, { ...ctx, anker: [rok.id] }, 6);
ok(metRok.length && metRok.every(o => o.slots.onder.id === rok.id && ['t-shirt', 'longsleeve'].includes(o.slots.boven.soort)), 'je eigen rok staat vast, ook als de stijl jeans wil; het shirt blijft van de stijl');
ok(!heeftKern(metRok[0], recept) && heeftKern(metRok[0], recept, null, [rok.id]), 'dat geldt alleen voor het stuk dat je koos');

const laars = kast.find(isHogeLaars), jeans = kast.find(i => i.soort === 'jeans'), shirt = kast.find(i => i.soort === 't-shirt');
const look = { boven: shirt, onder: jeans, schoen: laars };
ok(maakOutfit(look, ctx).check.ok, 'in de stijl van een ander mogen hoge laarzen bij je jeans');
ok(!maakOutfit(look, { ...ctx, stijl: null }).check.ok, 'zonder stijl geldt je eigen regel gewoon');
const jassen = kast.filter(i => i.rol === 'jas'), blazer = kast.find(i => i.soort === 'blazer');
ok(!maakOutfit({ ...look, laag: blazer, jas: jassen[0] }, ctx).check.ok, 'twee jassen over elkaar blijft onzin');

ok(!schoonRecept(null) && !schoonRecept({ kenmerken: 'x' }) && !schoonRecept({ kenmerken: [{ naam: 'a', zoek: [{}] }] }), 'een kapot recept telt niet');
ok(schoonRecept({ kenmerken: [1, 2, 3].map(n => ({ naam: 'k' + n, moet: true, zoek: [{ soort: ['jeans'] }] })) }).kenmerken.filter(k => k.moet).length === 2, 'hoogstens twee harde eisen');
const hak = schoonRecept({ kenmerken: [{ naam: 'a', zoek: [{ woord: ['hak'] }] }, { naam: 'b', zoek: [{ soort: ['x'] }] }] });
ok(!kenmerkenIn({ slots: { onder: { naam: 'khaki broek', kleur: ['groen'] } } }, hak)[0].item, '"hak" zit niet in "khaki"');
ok(stijlen({ influencers: [{ id: 'a' }, { id: 'b', recept }] }).length === 1 && !stijlen({}).length, 'alleen wie een recept heeft doet mee');
const metDraag = schoonRecept({ ...recept, draag: [{ zoek: [{ slot: ['boven'] }], hoe: 'links ingestopt' }, { zoek: [], hoe: 'x' }, { zoek: [{ slot: ['onder'] }], hoe: 'laag op de heup' }] });
const tee = { naam: 'Tee', soort: 't-shirt', rol: 'boven', kleur: ['wit'], pasvorm: 'wijd' }, wijd = { naam: 'Jeans', soort: 'jeans', rol: 'onder', kleur: ['blauw'], pasvorm: 'wijd' };
ok(metDraag.draag.length === 2 && draagwijze({ boven: tee, onder: wijd }, metDraag).join() === 'Tee: links ingestopt,Jeans: laag op de heup', 'hoe je het draagt komt uit het recept');
ok(/half ingestopt/.test(draagwijze({ boven: tee, onder: wijd })[0]), 'zonder stijl een gewone manier van dragen');
ok(/over de schacht/.test(draagwijze({ boven: tee, onder: wijd, schoen: laars }, metDraag)[1]), 'bij hoge laarzen staat erbij dat je broek eroverheen valt');
const rustig = schoonRecept({ naam: 'Rustig', kern: 'k', prompt: 'p', keur: 'Is het rustig?', nooit: [{ slot: ['schoen'], soort: ['hakken'] }, { print: ['luipaard'] }, { soort: ['short'], weer: ['koud'] }], kenmerken: [
  { naam: 'Onder', moet: true, zoek: [{ slot: ['onder'], soort: ['jeans'] }, { slot: ['onder'], soort: ['short'], weer: ['warm'] }] },
  { naam: 'Effen', moet: true, zoek: [{ slot: ['boven'], print: ['geen'] }] },
  { naam: 'Pet', zoek: [{ soort: ['pet'] }] }] });
const bij = (weer, meer = {}) => stelVoor(kast, { rapport, weer, geheugen: {}, stijl: rustig, ...meer }, 30);
const koud = bij('koud'), warm = bij('warm');
ok(koud.length > 5 && warm.length > 5 && [...koud, ...warm].every(o => o.items.every(i => i.soort !== 'hakken' && i.print !== 'luipaard')), 'wat een stijl nooit pakt, komt niet langs');
ok([...koud, ...warm].every(o => !o.slots.boven.print), 'print "geen" is echt effen');
ok(koud.every(o => o.slots.onder.soort === 'jeans') && warm.some(o => o.slots.onder.soort === 'short'), 'de stijl volgt het weer: korte broek alleen als het warm is');
ok(warm.some(o => o.slots.muts?.soort === 'pet'), 'hoort een pet bij de stijl, dan mag hij mee');
const hakken = kast.find(i => i.soort === 'hakken');
ok(bij('warm', { anker: [hakken.id] }).some(o => o.items.includes(hakken)), 'je eigen vaste stuk mag altijd');

// Patronen: hoe het samen gaat, als voorkeur en nooit als eis.
const st = (id, rol, soort, kleur, meer = {}) => ({ id, naam: id, rol, soort, kleur: [kleur], pasvorm: 'recht', textuur: 'glad', ...meer });
const patroon = schoonRecept({ naam: 'P', kern: 'k', prompt: 'p', minder: [{ kleur: ['paars'] }], kenmerken: [
  { deel: 'kleur', naam: 'Rood bij rood', weeg: 1, samen: [[{ kleur: ['rood'] }], [{ kleur: ['rood'] }]] },
  { deel: 'kleur', naam: 'Kleur komt terug', weeg: 0.5, look: { terug: true } },
  { deel: 'vorm', naam: 'Wijd onder', weeg: 1, look: { volume: ['onder'] } },
  { deel: 'stylen', naam: 'Eén print', weeg: 1, look: { prints: [1, 1] } }] });
const look1 = { slots: { boven: st('trui', 'boven', 'trui', 'rood'), onder: st('broek', 'onder', 'broek', 'zwart', { pasvorm: 'wijd' }) } };
const look2 = { slots: { ...look1.slots, muts: st('muts', 'accessoire', 'muts', 'rood') } };
const raak = o => kenmerkenIn(o, patroon).filter(x => x.item).map(x => x.kenmerk.naam).join();
ok(patroon.kenmerken.length === 4 && raak(look1) === 'Wijd onder', 'een patroon van twee stukken heeft echt twee stukken nodig');
ok(raak(look2) === 'Rood bij rood,Kleur komt terug,Wijd onder', 'kleur die terugkomt en het silhouet worden herkend');
ok(stijlPunten(look2, patroon) === 6 + 0.5 * 0.5 * 6 + 6, 'per deel telt het sterkste patroon vol, het volgende half');
ok(stijlPunten({ slots: { ...look1.slots, tas: st('tas', 'tas', 'tas', 'paars') } }, patroon) < stijlPunten(look1, patroon) && heeftKern(look1, patroon), 'wat iemand zelden draagt kost punten, maar mag');
ok(patronenIn(look2, patroon).map(d => d.deel).join() === 'kleur,vorm', 'de uitleg staat per deel');
ok(schoonRecept({ kenmerken: [{ deel: 'kleur', naam: 'a', samen: [[{ kleur: ['rood'] }], [{}]] }, { naam: 'b', zoek: [{ soort: ['x'] }] }, { naam: 'c', zoek: [{ soort: ['y'] }] }] }).kenmerken.length === 2, 'een half patroon telt niet');
ok(kast.filter(i => i.rol === 'onder' && i.print).every(b => stelVoor(kast, { rapport, weer: 'mild', geheugen: {}, stijl: patroon, anker: [b.id] }, 6).length > 0), 'met patronen geeft elke broek met print een look');
process.exit(fout ? 1 : 0);
