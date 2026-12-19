// Drie versies samenvoegen: basis, hier en daar. node tests/samenvoegen.test.mjs
import { samenvoegen, gelijk } from '../app/samenvoegen.js';
let goed = 0, fout = 0;
const ok = (c, t) => { c ? goed++ : (fout++, console.log('✗', t)); };

const b = { bijgewerkt: 1, items: { a: { naam: 'A' } }, outfits: [{ id: 1, naam: 'een' }, { id: 2, naam: 'twee' }], weg: ['x'] };
ok(gelijk(samenvoegen(b, b, b), b), 'niets veranderd: niets veranderd');
ok(gelijk({ a: 1, b: 2 }, { b: 2, a: 1 }), 'volgorde van sleutels telt niet (Postgres husselt ze)');

const hier = structuredClone(b); hier.outfits.push({ id: 3, naam: 'hier' }); hier.items.a.maat = 'S';
const daar = structuredClone(b); daar.outfits.push({ id: 4, naam: 'daar' }); daar.items.b = { naam: 'B' }; daar.weg.push('y');
let s = samenvoegen(b, hier, daar);
ok(s.outfits.map(o => o.id).join() === '1,2,4,3', 'outfits van beide kanten, online-volgorde eerst: ' + s.outfits.map(o => o.id));
ok(s.items.a.maat === 'S' && s.items.b.naam === 'B', 'stukken van beide kanten');
ok(s.weg.join() === 'x,y', 'weg van de andere kant komt mee');

const h2 = structuredClone(b); h2.outfits = h2.outfits.filter(o => o.id !== 2);
const d2 = structuredClone(b); d2.outfits[0].naam = 'een (hernoemd)';
s = samenvoegen(b, h2, d2);
ok(s.outfits.length === 1 && s.outfits[0].naam === 'een (hernoemd)', 'hier weggehaald blijft weg, daar hernoemd komt mee');

const h3 = structuredClone(b); h3.items.a.naam = 'hier';
const d3 = structuredClone(b); d3.items.a.naam = 'daar';
ok(samenvoegen(b, h3, d3).items.a.naam === 'hier', 'zelfde veld aan twee kanten anders: dit toestel wint');

// zonder basis (eerste keer na de update): alles van beide kanten bewaren
s = samenvoegen(undefined, hier, daar);
ok(s.outfits.length === 4 && s.items.b && s.items.a.maat === 'S', 'zonder basis: niets kwijt');

// lijsten zonder id (zoals de dagen van een tas) worden niet gemengd
const bt = { dagen: [{ naam: 'za' }] }, ht = { dagen: [{ naam: 'za' }, { naam: 'zo' }] }, dt = { dagen: [{ naam: 'vr' }] };
ok(samenvoegen(bt, ht, dt).dagen.length === 2, 'lijst zonder id: dit toestel wint in zijn geheel');
console.log(`${goed} goed, ${fout} fout`);
process.exit(fout ? 1 : 0);
