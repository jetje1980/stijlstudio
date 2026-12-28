// Klopt de look als geheel: kleurverdeling, stijl, stof en vorm samen.
import fs from 'fs';
import { zetHex } from '../app/kleur.js';
import { geheel, geheelKost, samen, net } from '../app/geheel.js';
import { verhouding, tweedeDeel } from '../app/vorm.js';
import { maakOutfit, dagLook } from '../app/engine.js';
const rapport = JSON.parse(fs.readFileSync('data/rapport.json')), kast = JSON.parse(fs.readFileSync('data/kast.json'));
zetHex(JSON.parse(fs.readFileSync('data/kennis.json')).kleuren);
let goed = 0, fout = 0;
const ok = (x, t, e = '') => { x ? goed++ : (fout++, console.log('✗', t, e)); };
let nr = 0;
const st = (rol, soort, kleur, x = {}) => ({ id: 's' + nr++, naam: `${kleur} ${soort}`, rol, soort, kleur: [].concat(kleur), textuur: 'glad', pasvorm: 'recht', formeel: 3, warmte: 2, comfort: 4, seizoen: 'altijd', ...x });
const look = slots => ({ slots, items: Object.values(slots) });
const broek = (k, x) => st('onder', 'broek', k, x), top = (k, x) => st('boven', 'longsleeve', k, { textuur: 'fijn gebreid', ...x });
const schoen = (k, x) => st('schoen', 'sneakers', k, x), tas = (k, x) => st('tas', 'tas', k, x);

// kleur: een roze broek weegt zwaarder dan een roze tasje
const deel = (l, g) => (geheel(l).delen.find(d => d[0] === g) || [0, 0])[1];
const rust = { boven: top('beige'), schoen: schoen('wit') };
const metBroek = look({ ...rust, onder: broek('roze'), tas: tas('bruin') }), metTas = look({ ...rust, onder: broek('bruin'), tas: tas('roze') });
ok(deel(metBroek, 'roze') > 0.4 && deel(metTas, 'roze') < 0.12, 'roze broek is hoofdkleur, roze tas een accent', [deel(metBroek, 'roze'), deel(metTas, 'roze')]);
ok(geheel(metTas).kleur === 1 && geheel(metBroek).kleur === 1, 'allebei goed: 60/30/10 is geen harde regel');
// losse eindjes
const drie = look({ ...rust, onder: broek('bruin'), schoen: schoen('roze'), tas: tas('geel'), muts: st('accessoire', 'muts', 'groen') });
ok(geheel(drie).kleur < 0.5 && /nergens terugkomen/.test(geheel(drie).wringt[0].tekst), 'drie losse kleurtjes wringt');
const echo = look({ boven: top('roze'), onder: broek('bruin'), schoen: schoen('roze'), tas: tas('bruin') });
ok(geheel(echo).kleur === 1, 'een kleur die terugkomt klopt juist');
const bijna = look({ ...rust, onder: broek('bruin'), schoen: schoen('oranje-rood'), sjaal: st('accessoire', 'sjaal', 'bordeaux') });
ok(geheel(bijna).kleur < 1, 'koraal en bordeaux zijn geen echo van elkaar');
ok(geheelKost(drie, {}) > geheelKost(metTas, {}) + 3, 'en dat scheelt in de score');
// tweede kleur
ok(tweedeDeel(top(['zwart', 'goud'])) <= 0.05, 'gouden knoopjes zijn bijna niets');
ok(tweedeDeel(top(['marine', 'wit'], { print: 'streep' })) > tweedeDeel(top(['marine', 'wit'], { tint: { hex: '#112233', hex2: '#ffffff' } })), 'een streep weegt meer dan een halsrandje');
ok(verhouding([top(['marine', 'donkerblauw'], { tint: { hex: '#112233' } })]).delen.length === 1, 'een nuance is geen tweede kleur');
// stijl
const jog = broek('grijs', { naam: 'Wijde joggingbroek' }), pump = st('schoen', 'hakken', 'rood', { textuur: 'glans', formeel: 5 });
ok(net(jog) < 1.5 && net(pump) >= 4.5, 'joggingbroek is sportief, ook als de kast "3" zegt');
ok(geheel(look({ boven: top('wit'), onder: jog, schoen: pump })).stijl <= 0.5, 'pump onder een joggingbroek wringt');
ok(geheel(look({ boven: top('wit'), onder: jog, schoen: schoen('wit') })).stijl === 1, 'sneakers eronder niet');
ok(geheel(look({ boven: top('wit'), onder: broek('zwart', { textuur: 'glans', formeel: 4 }), schoen: schoen('wit') })).stijl === 1, 'sneakers onder een nette broek mag');
// stof en vorm
ok(geheel(look({ boven: top('wit'), onder: broek('zand', { textuur: 'linnen' }), jas: st('jas', 'jas', 'bruin', { textuur: 'pluizig', warmte: 3 }) })).stof < 1, 'linnen onder bont wringt');
ok(geheel(look({ boven: top('wit', { pasvorm: 'wijd', soort: 'trui', textuur: 'pluizig' }), onder: broek('zand', { pasvorm: 'wijd', textuur: 'denim' }) })).vorm < 1, 'pluizige wijde trui op een wijde broek: je taille verdwijnt');
ok(geheel(look({ boven: top('wit', { pasvorm: 'wijd' }), onder: broek('zand', { pasvorm: 'wijd', textuur: 'denim' }) })).vorm === 1, 'een dun shirt stop je half in, dat mag');
ok(geheel(look({ boven: top('wit', { pasvorm: 'wijd', set: 'a' }), onder: broek('wit', { pasvorm: 'wijd', set: 'a' }) })).vorm === 1, 'een set mag dat');
// het zwakste onderdeel telt dubbel
ok(geheelKost(look({ boven: top('wit'), onder: jog, schoen: pump }), {}) >= 4, 'goede kleuren maken een botsende stijl niet goed');
// uitleg
const s = samen(drie, {});
ok(!s.goed && ['Kleur', 'Stijl', 'Vorm', 'Stof'].every(k => s.regels.some(r => r.k === k)) && s.regels[0].wringt.length, 'uitleg per onderdeel, met wat er wringt');
ok(Math.abs(s.kleuren.reduce((t, k) => t + k.deel, 0) - 100) < 12, 'aandelen tellen op tot ongeveer 100');
// op de echte kast: de look van de dag heeft geen zwakke kant
const g = {}, zwak = [];
for (let d = 0; d < 12; d++) {
  const dag = new Date(Date.UTC(2026, 11, 28 + d)).toISOString().slice(0, 10), o = dagLook(kast, { rapport, weer: d % 2 ? 'koud' : 'mild', getoond: g }, dag);
  g[dag] = o.items.map(i => i.id); const x = geheel(o); if (Math.min(x.kleur, x.stijl, x.stof, x.vorm) < 0.5) zwak.push(x.wringt.map(w => w.tekst).join(' '));
}
ok(zwak.length <= 1, 'look van de dag klopt als geheel', zwak);
console.log(`${goed} goed, ${fout} fout`); process.exit(fout ? 1 : 0);
