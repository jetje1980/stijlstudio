// De echte Supabase-functie `lauren`, met een nagebootste tabel eronder.
// node tests/lauren-functie.test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const bron = fs.readFileSync(new URL('../supabase/functions/lauren/index.ts', import.meta.url), 'utf8').replace(/^import "jsr:.*$/m, '');
const bestand = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lauren-')), 'f.ts');
fs.writeFileSync(bestand, bron);
let fout = 0;
const ok = (c, t, x) => { console.log((c ? '✓ ' : '✗ ') + t + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); if (!c) fout++; };

const rij = { updated_at: 'v0', value: JSON.stringify({ items: { a: 1 }, lauren: { wachtwoord: 'Zee', stukken: [{ id: 'lauren-een', naam: 'Trui', prijs: 12 }] } }) };
let botsing = 0, n = 0;
globalThis.fetch = async (url, o = {}) => {
  if (o.method !== 'PATCH') return new Response(JSON.stringify([rij]));
  // Jets app schrijft net tussendoor
  if (botsing-- > 0) { const s = JSON.parse(rij.value); s.jet = 'ook'; rij.value = JSON.stringify(s); rij.updated_at = 'jet' + ++n; }
  if (!url.includes('updated_at=eq.' + rij.updated_at)) return new Response('[]');
  rij.value = JSON.parse(o.body).value; rij.updated_at = 'v' + ++n;
  return new Response('[{}]');
};
let doe;
globalThis.Deno = { env: { get: k => k === 'SUPABASE_URL' ? 'http://x' : 'sleutel' }, serve: f => { doe = f; } };
await import(pathToFileURL(bestand));
const vraag = async b => {
  const r = await doe(new Request('http://x', { method: 'POST', body: JSON.stringify({ wachtwoord: ' zee ', ...b }) }));
  return { s: r.status, d: await r.json() };
};
const nu = () => JSON.parse(rij.value);
const F = 'https://res.cloudinary.com/dhggari0g/a.jpg';

ok((await vraag({ wachtwoord: 'fout', actie: 'stuk', stuk: {} })).s === 401, 'zonder goed wachtwoord niets');
let r = await vraag({});
ok(r.d.stukken.length === 1 && !('prijs' in r.d.stukken[0]), 'lijst zonder prijzen', r.d);
botsing = 1;
r = await vraag({ actie: 'stuk', stuk: { id: 'lauren-nieuw1', naam: ' Rok ', soort: 'rok', kleur: 'roze', maat: '152', foto: F, prijs: 99, teKlein: true } });
ok(r.s === 200 && nu().lauren.stukken.length === 2, 'nieuw stuk staat online', r);
ok(nu().jet === 'ook' && nu().items.a === 1, 'wat Jet tegelijk bewaarde blijft staan');
ok(!('prijs' in nu().lauren.stukken[1]) && nu().lauren.stukken[1].naam === 'Rok', 'alleen de toegestane velden');
await vraag({ actie: 'stuk', stuk: { id: 'lauren-een', naam: 'Gekaapt', soort: 'trui' } });
ok(nu().lauren.stukken[0].naam === 'Trui', 'een bestaand stuk wordt nooit overschreven');
const slecht = [
  ['vreemd adres', { id: 'lauren-abcd', naam: 'x', soort: 'rok', foto: 'https://kwaad.nl/a.jpg' }],
  ['raar id', { id: 'jet-1', naam: 'x', soort: 'rok' }],
  ['geen naam', { id: 'lauren-abcd', naam: ' ', soort: 'rok' }],
];
for (const [t, stuk] of slecht) ok((await vraag({ actie: 'stuk', stuk })).s === 400, 'geweigerd: ' + t);
r = await vraag({ actie: 'fotos', id: 'lauren-nieuw1', fotos: [{ id: 'f1', url: F, soort: 'eigen' }] });
ok(r.s === 200 && nu().lauren.stukken[1].fotos.length === 1, "foto's bij dat stuk", r);
ok((await vraag({ actie: 'fotos', id: 'lauren-weg', fotos: [] })).s === 404, 'stuk dat weg is: dat zegt hij');
const een = () => nu().lauren.stukken[0];
r = await vraag({ actie: 'keuze', id: 'lauren-een', teKlein: true, waar: 'vinted', naam: 'Gekaapt', prijs: 0 });
ok(r.s === 200 && een().waar === 'vinted' && een().teKlein && een().gekozen.door === 'Lauren', 'keuze: naar Vinted, met wie het koos', een());
ok(een().naam === 'Trui' && een().prijs === 12, 'de rest van het stuk blijft zoals het was', een());
ok((await vraag({})).d.stukken[0].waar === 'vinted', 'en Lauren krijgt haar keuze terug te zien');
await vraag({ actie: 'keuze', id: 'lauren-een', teKlein: false, waar: '' });
ok(!('waar' in een()) && !('teKlein' in een()) && !('gekozen' in een()), 'terugzetten maakt het weer een gewoon stuk', een());
ok((await vraag({ actie: 'keuze', id: 'lauren-een', teKlein: false, waar: 'wissen' })).s === 400, 'iets anders kiezen kan niet');
ok((await vraag({ actie: 'keuze', id: 'lauren-weg', teKlein: false, waar: 'weg' })).s === 404, 'een stuk dat er niet is ook niet');
console.log(fout ? `\n${fout} fout` : '\nalles goed');
process.exit(fout ? 1 : 0);
