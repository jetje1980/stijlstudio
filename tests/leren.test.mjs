// De stylist die leert: redenen uit een look, en wat een inzicht met de score doet.
// node tests/leren.test.mjs
import fs from 'fs';
import { zetHex } from '../app/kleur.js';
import { maakOutfit, stelVoor } from '../app/engine.js';
import { gezien, vermoeden, uitWoorden, strijdig, onthoudInzicht, redenenVoor, paar } from '../app/leren.js';
const lees = f => JSON.parse(fs.readFileSync(new URL('../data/' + f, import.meta.url)));
const kast = lees('kast.json'), rapport = lees('rapport.json'); zetHex(lees('kennis.json').kleuren);
let fout = 0; const ok = (c, t, x = '') => { console.log((c ? '✓ ' : '✗ ') + t, c ? '' : x); if (!c) fout++; };
const st = (id, rol, soort, kleur, m = {}) => ({ id, naam: m.naam || id, rol, soort, kleur: [kleur], textuur: 'glad', pasvorm: 'recht', warmte: 2, formeel: 2, comfort: 4, seizoen: 'heel jaar', ...m });
const ctx = { rapport, weer: 'koud' };

const rok = maakOutfit({ boven: st('leren top', 'boven', 'topje', 'zwart', { textuur: 'leer' }), onder: st('rood rokje', 'onder', 'rok', 'rood', { lengte: 'mini' }) }, ctx);
ok(['opvallers', 'bloot', 'hard'].every(r => gezien(rok).some(x => x.id === r)), 'rood rokje met leren top: twee opvallers, bloot, niets zachts', JSON.stringify(gezien(rok)));
ok(uitWoorden('blote gekke onaffe combi', rok)[0] === 'opvallers' || uitWoorden('blote gekke onaffe combi', rok).length > 0, 'je eigen woorden worden een reden', uitWoorden('blote gekke onaffe combi', rok));
ok(/rood rokje|Rood rokje/i.test(vermoeden(rok, 'opvallers', ['bloot'])), 'hij noemt de stukken: ' + vermoeden(rok, 'opvallers', ['bloot', 'hard']));
const kleurig = maakOutfit({ boven: st('roze trui', 'boven', 'trui', 'roze', { textuur: 'grof gebreid' }), onder: st('rode broek', 'onder', 'pantalon', 'rood') }, ctx);
ok(!gezien(kleurig).some(x => x.id === 'opvallers'), 'rood met roze is één kleurverhaal, geen gevecht');
ok(vermoeden(kleurig, 'bloot') === null, 'wat er niet is, beweert hij niet');

const s = {};
onthoudInzicht(s, { reden: 'bloot', tekst: 'x', gelegenheid: 'gewoon', status: 'vermoeden' });
ok(!redenenVoor(s).length, 'een vermoeden telt nog niet mee');
onthoudInzicht(s, { reden: 'bloot', tekst: 'x', gelegenheid: 'gewoon' });
ok(redenenVoor(s)[0] === 'bloot' && s.inzichten.length === 1, 'bevestigd telt wel, en staat er één keer');
ok(!redenenVoor(s, 'podium').length, 'gewone dag geldt niet op het podium');

for (const weer of ['koud', 'mild']) for (const r of ['volume', 'opvallers', 'hard', 'zit']) {
  const c = { rapport, weer, dag: 5 };
  const voor = stelVoor(kast, c, 12), na = stelVoor(kast, { ...c, inzichten: [r] }, 12);
  const n = l => l.filter(o => strijdig(o, [r]).length).length;
  ok(na.length >= 6 && (n(na) < n(voor) || n(voor) === 0), `${weer} ${r}: ${n(voor)} → ${n(na)} van ${na.length} looks waar het wringt`);
}
const eerst = stelVoor(kast, { rapport, weer: 'mild' }, 1)[0];
ok(paar(stelVoor(kast, { rapport, weer: 'mild', nee: [paar(eerst)] }, 1)[0]) !== paar(eerst), 'na "nee" komt dezelfde combinatie niet bovenaan terug');
console.log(fout ? `${fout} fout` : 'alles goed'); process.exit(fout ? 1 : 0);
