// node tests/hele-kast.test.mjs
// Komt je hele kast langs, en klopt wat hij voorstelt? De look van de dag
// (elke dag een ander stuk centraal), wat onderweg is, sets, sieraden, weer.
import fs from 'fs';
import { zetHex, herken } from '../app/kleur.js';
import { stelVoor, dagLook, maakOutfit, controleer, lot } from '../app/engine.js';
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

// 2. "Andere" geeft echt iets anders, en wat je net droeg blijft hangen
const eerder = [];
for (let n = 0; n < 5; n++) eerder.push(dagLook(kast, ctx, dag(0), n, eerder));
ok(new Set(eerder.map(sl)).size === 5, 'vijf keer Andere is vijf looks');
ok(new Set(eerder.map(o => o.centraal && o.centraal.id)).size === 5, 'met vijf verschillende stukken centraal');
ok(eerder.every((o, n) => !n || !['boven', 'onder', 'heel', 'laag', 'jas'].some(r => o.slots[r] && o.slots[r] === eerder[n - 1].slots[r])), 'Andere deelt geen kleding met de vorige');
const recent = new Set([looks[0].centraal.id]);
ok(dagLook(kast, { ...ctx, recent }, dag(0)).centraal.id !== looks[0].centraal.id, 'net gedragen staat niet weer centraal');
ok(lot('a', 1) === lot('a', 1) && lot('a', 1) !== lot('a', 2), 'vast per dag, anders per dag');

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
