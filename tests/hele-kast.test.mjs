// node tests/hele-kast.test.mjs
// Komt je hele kast langs, en klopt wat hij voorstelt? De look van de dag
// (elke dag een ander stuk centraal), wat onderweg is, sets, sieraden, weer.
import fs from 'fs';
import { zetHex, herken } from '../app/kleur.js';
import { stelVoor, dagLook, pasNieuw, maakOutfit, controleer, lot, laagVan } from '../app/engine.js';
import { isOnderweg, zonderOnderweg, netjes } from '../app/labels.js';
const kast = JSON.parse(fs.readFileSync('data/kast.json'));
const rapport = JSON.parse(fs.readFileSync('data/rapport.json'));
zetHex(JSON.parse(fs.readFileSync('data/kennis.json')).kleuren);
let fout = 0, goed = 0;
const ok = (c, t) => { if (c) goed++; else { fout++; console.log('✗', t); } };
const dag = n => new Date(Date.UTC(2026, 11, 26 + n)).toISOString().slice(0, 10);
const stuk = x => ({ id: x.naam, print: null, textuur: 'glad', pasvorm: 'recht', warmte: 2, formeel: 3, comfort: 3, seizoen: 'altijd', ...x });

// 1. veertig koude dagen
const ctx = { rapport, weer: 'koud' };
const looks = Array.from({ length: 40 }, (_, n) => dagLook(kast, ctx, dag(n)));
ok(looks.every(o => o && o.check.ok), 'elke dag een look die aan het rapport voldoet');
const sl = o => o.items.map(i => i.id).sort().join('|');
ok(new Set(looks.map(sl)).size >= 38, 'bijna elke dag een andere look: ' + new Set(looks.map(sl)).size);
const uniek = new Set(looks.flatMap(o => o.items.map(i => i.id)));
const eerst = new Set(stelVoor(kast, ctx, 8).flatMap(o => o.items.map(i => i.id)));
ok(uniek.size > eerst.size * 1.3, `meer van je kast: ${uniek.size} tegen ${eerst.size}`);
const vormen = new Set(looks.map(o => o.slots.heel ? 'heel' : o.slots.onder.soort));
ok(vormen.size >= 3, 'niet alleen jeans: ' + [...vormen]);
ok(new Set(looks.map(o => o.kleur.methode)).size >= 3, 'meer dan één kleurmanier');
ok(sl(dagLook(kast, ctx, dag(3))) === sl(looks[3]), 'zelfde dag, zelfde look (telefoon en laptop)');
ok(looks.every(o => !o.centraal || o.items.some(i => i.id === o.centraal.id)), 'het centrale stuk zit erin');

// 1b. elke look is als geheel af: één stuk wisselen (schoen, tas, jas) maakt hem niet veel beter
const winst = stelVoor(kast, ctx, 3).map(o => Math.max(...['schoen', 'tas', 'jas'].flatMap(r => kast.filter(i => i.rol === r && i !== o.slots[r]).map(i => {
  const n = maakOutfit({ ...o.slots, [r]: i }, ctx); return n.check.ok && n.kleur.methode === o.kleur.methode ? n.score - o.score : -9; }))));
ok(winst[0] <= 0.1, 'geen los stuk maakt de beste look nog beter: ' + winst.map(x => x.toFixed(1)));

// 2. "Andere" geeft echt iets anders, en wat je net droeg blijft hangen
const eerder = [];
for (let n = 0; n < 5; n++) eerder.push(dagLook(kast, ctx, dag(0), n, eerder));
ok(new Set(eerder.map(sl)).size === 5, 'vijf keer Andere is vijf looks');
ok(new Set(eerder.map(o => o.centraal && o.centraal.id)).size === 5, 'met vijf verschillende stukken centraal');
ok(eerder.every((o, n) => !n || !['boven', 'onder', 'heel', 'laag', 'jas'].some(r => o.slots[r] && o.slots[r] === eerder[n - 1].slots[r])), 'Andere deelt geen kleding met de vorige');
const recent = new Set([looks[0].centraal.id]);
ok(dagLook(kast, { ...ctx, recent }, dag(0)).centraal.id !== looks[0].centraal.id, 'net gedragen staat niet weer centraal');
ok(lot('a', 1) === lot('a', 1) && lot('a', 1) !== lot('a', 2), 'vast per dag, anders per dag');

// 2b. hij onthoudt wat je zag: nieuw eerst, dan wat je het langst niet zag
const info = (await import('../app/kleur.js')).info, hoofdkleur = (await import('../app/kleur.js')).hoofdkleur;
const versTrui = stuk({ id: 'nieuw-vers', naam: 'Verse trui', soort: 'trui', rol: 'boven', kleur: ['kobaltblauw'], textuur: 'fijn gebreid', warmte: 3, seizoen: 'winter', sinds: dag(0) });
const verseMuts = stuk({ id: 'nieuw-muts', naam: 'Verse muts', soort: 'muts', rol: 'accessoire', kleur: ['ecru'], textuur: 'pluizig', warmte: 3, seizoen: 'winter', sinds: dag(0) });
const metNieuw = kast.concat(versTrui, verseMuts), getoond = {}, reeks = [];
for (let n = 0; n < 20; n++) {
  const o = dagLook(metNieuw, { ...ctx, getoond, nieuw: pasNieuw(metNieuw, [versTrui, verseMuts], dag(n)) }, dag(n));
  getoond[dag(n)] = [...new Set([o.centraal.id, ...o.items.map(i => i.id)])];
  reeks.push(o);
}
const zagVoor = (id, n) => reeks.slice(0, n).some(o => o.items.some(i => i.id === id));
ok(zagVoor('nieuw-vers', 2), 'een nieuwe trui zie je binnen twee dagen');
ok(zagVoor('nieuw-muts', 4), 'een nieuwe muts binnen vier');
ok(reeks.filter(o => o.centraal.id === 'nieuw-vers').length === 1, 'en daarna is hij gewoon een van je stukken');
ok(reeks.every(o => o.check.ok), 'ook dan nooit een look tegen het rapport in');
ok(new Set(reeks.map(o => o.centraal.id)).size === 20, 'twintig dagen, twintig verschillende stukken centraal');
const famVan = o => info(hoofdkleur(o.centraal)).fam;
ok(reeks.filter((o, n) => n && famVan(o) === famVan(reeks[n - 1])).length <= 1, 'niet twee dagen dezelfde hoofdkleur');
ok(reeks.every((o, n) => !n || !['schoen', 'jas'].some(r => o.slots[r] && o.slots[r] === reeks[n - 1].slots[r])), 'niet twee dagen dezelfde jas of schoenen');
ok(sl(dagLook(metNieuw, { ...ctx, getoond, nieuw: [] }, dag(19))) === sl(dagLook(metNieuw, { ...ctx, getoond: { ...getoond, [dag(19)]: ['iets-anders'] }, nieuw: [] }, dag(19))), 'opnieuw openen op dezelfde dag geeft dezelfde look');
const klein = ['boven', 'boven', 'onder', 'schoen', 'jas'].map((rol, n) => stuk({ id: 'k' + n, naam: 'k' + n, rol, soort: { boven: 'trui', onder: 'jeans', schoen: 'sneakers', jas: 'jas' }[rol], kleur: [['ecru', 'donkerblauw', 'denimblauw', 'wit', 'camel'][n]], textuur: rol === 'onder' ? 'denim' : 'fijn gebreid', warmte: 3 }));
ok(dagLook(klein, { ...ctx, getoond: { [dag(0)]: klein.map(i => i.id) } }, dag(1)), 'met een kleine kast blijft er een look over');
const tijdId = 'nieuw-' + Date.parse(dag(-3) + 'T12:00:00Z').toString(36);
const rijtje = [{ id: 'nieuw-' + Date.parse(dag(-60) + 'T12:00:00Z').toString(36) }, { id: tijdId }, { id: 'nieuw-sjaal' }, { id: 'koop26-1' }, { id: 'oud', sinds: dag(-1) }];
ok(pasNieuw(rijtje, rijtje, dag(0)).join() === ['oud', 'nieuw-sjaal', tijdId].join(), 'pas nieuw: het nieuwste voorop, en alleen van de laatste drie weken');

// 3. onderweg en 'ruim'
ok(isOnderweg({ naam: 'Trui lila (onderweg)' }) && !isOnderweg({ naam: 'Trui lila' }), 'onderweg herkend');
ok(zonderOnderweg('Trui lila (onderweg)') === 'Trui lila', 'binnen: de naam zonder onderweg');
ok(netjes({ pasvorm: 'ruim' }).pasvorm === 'wijd' && netjes({ pasvorm: 'recht' }).pasvorm === 'recht', 'ruim telt als wijd');

// 4. lichte jeans is een rustige basis, geen accent
const jeans = stuk({ naam: 'jeans', soort: 'jeans', rol: 'onder', kleur: ['lichtblauw'], textuur: 'denim' });
const bruin = stuk({ naam: 'shirt', soort: 'top', rol: 'boven', kleur: ['bruin'] });
ok(herken([bruin, jeans]).methode === 'neutraal', 'bruin met lichte jeans is rustig neutraal');
ok(herken([bruin, { ...jeans, textuur: 'glad' }]).methode === 'accent', 'een lichtblauwe pantalon blijft een accent');

// 5. lagen onder je jas
const bont = stuk({ naam: 'bont', soort: 'jas', rol: 'jas', kleur: ['bruin'], textuur: 'pluizig', pasvorm: 'aansluitend', warmte: 3 });
const wijd = stuk({ naam: 'blazer', soort: 'blazer', rol: 'laag', kleur: ['donkerblauw'], pasvorm: 'wijd' });
const teddy = stuk({ naam: 'teddy', soort: 'teddy', rol: 'laag', kleur: ['ecru'], textuur: 'pluizig' });
const met = laag => maakOutfit({ boven: bruin, onder: jeans, laag, jas: bont }, { rapport, weer: 'koud' });
ok(!met(wijd).check.ok, 'wijde blazer onder een korte jas kan niet');
ok(!met(teddy).check.ok, 'pluizig onder pluizig kan niet');

// 5b. nooit twee jassen: een blazer of bodywarmer telt als jas
const trui = stuk({ naam: 'trui', soort: 'trui', rol: 'boven', kleur: ['ecru'], textuur: 'fijn gebreid' });
const wol = stuk({ naam: 'wollen jas', soort: 'jas', rol: 'jas', kleur: ['camel'], materiaal: 'wol', warmte: 3 });
const strak = stuk({ naam: 'nette blazer', soort: 'blazer', rol: 'laag', kleur: ['donkerblauw'] });
const vest = stuk({ naam: 'vest', soort: 'vest', rol: 'laag', kleur: ['ecru'], textuur: 'fijn gebreid', pasvorm: 'kort' });
const lagen = (boven, laag, jas) => maakOutfit({ boven, onder: jeans, laag, jas }, { rapport, weer: 'koud' }).check.problemen.filter(p => !p.zacht && p.regel === 'laagjes');
ok(lagen(trui, strak, wol).length && lagen(bruin, strak, wol).length, 'blazer met een jas erover kan niet');
ok(!lagen(trui, strak, null).length && !lagen(trui, null, wol).length, 'trui met één jas kan wel');
ok(!lagen(bruin, vest, wol).length, 'top, vest en jas mag');
const gilet = x => stuk({ naam: 'gilet', soort: 'gilet', rol: 'laag', ...x });
ok(laagVan(gilet({ textuur: 'glad' })) === 'buiten' && laagVan(gilet({ textuur: 'pluizig' })) === 'midden', 'bodywarmer is jas, gebreid gilet niet');
ok(laagVan(stuk({ naam: 'Kort ruitjasje', soort: 'jas', rol: 'laag' })) === 'buiten' && laagVan({ ...trui, laagje: 'buiten' }) === 'buiten', 'soort en je eigen keuze tellen');
const jassen = o => o.items.filter(i => laagVan(i) === 'buiten').length;
for (const weer of ['koud', 'fris', 'mild']) {
  const os = Array.from({ length: 30 }, (_, n) => dagLook(kast, { rapport, weer }, dag(n))).concat(stelVoor(kast, { rapport, weer }, 8));
  ok(os.every(o => jassen(o) <= 1), 'hooguit één jas bij ' + weer);
}
const blazers = kast.filter(i => i.soort === 'blazer');
ok(blazers.length && blazers.every(b => stelVoor(kast, { rapport, weer: 'fris', anker: [b.id] }, 1).every(o => jassen(o) === 1)), 'kies je een blazer, dan is dat de jas');
ok(blazers.some(b => stelVoor(kast, { rapport, weer: 'fris', anker: [b.id] }, 1).length), 'en er komt een look uit');

// 5c. mouwloos op een minirokje is te bloot als het fris is
const mini = stuk({ naam: 'rood rokje', soort: 'rok', rol: 'onder', lengte: 'mini', kleur: ['rood'], textuur: 'grof gebreid' });
const leer = stuk({ naam: 'leren top', soort: 'top', rol: 'boven', kleur: ['bordeaux'], textuur: 'leer', mouw: 'geen' });
const bloot = (boven, weer, x = {}) => maakOutfit({ boven, onder: mini, laag: vest, ...x }, { rapport, weer }).check.problemen.find(p => p.regel === 'bloot');
ok(bloot(leer, 'koud') && !bloot(leer, 'koud').zacht, 'leren topje met minirokje: niet bij kou, ook niet met een vest erover');
ok(!bloot(trui, 'koud') && !bloot(leer, 'warm') && bloot(leer, 'mild').zacht, 'met een trui wel, en in de zomer ook');
ok(maakOutfit({ boven: trui, onder: mini }, { rapport, weer: 'koud' }).check.tips.some(t => /maillot/.test(t)), 'rokje in de kou: maillot erbij');

// 6. sieraden en winterlaarzen
const sier = kast.filter(i => i.soort === 'sieraad' && i.textuur === 'metaal');
if (sier.length) ok(looks.some(o => o.slots.sieraad), 'sieraden doen mee');
const met2 = kast.concat(stuk({ naam: 'Bruine sneeuwlaarzen', soort: 'laarzen', rol: 'schoen', hoogte: 'enkel', kleur: ['bruin'], warmte: 3 }));
ok(!stelVoor(met2, { rapport, weer: 'mild' }, 30).some(o => /sneeuw/.test(o.slots.schoen.naam)), 'geen sneeuwlaarzen bij mild weer');

// 7. een set zoekt zijn andere helft op
const set = kast.map(i => i.id === 'custom-1775584606181' || i.id === 'custom-1775584579591' ? { ...i, set: 's1' } : i);
const s = stelVoor(set, { rapport, weer: 'koud', anker: ['custom-1775584579591'] }, 1)[0];
ok(s && s.items.some(i => i.id === 'custom-1775584606181'), 'de Sezane-rok met de Sezane-trui');

console.log(fout ? `${fout} fout, ${goed} goed` : `✓ hele kast: ${goed} goed`);
process.exit(fout ? 1 : 0);
