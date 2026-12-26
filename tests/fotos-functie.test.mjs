// De echte Supabase-functie `fotos`: wie mag bij welke foto's?
// node tests/fotos-functie.test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const bron = fs.readFileSync(new URL('../supabase/functions/fotos/index.ts', import.meta.url), 'utf8').replace(/^import "jsr:.*$/m, '');
const bestand = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fotos-')), 'f.ts');
fs.writeFileSync(bestand, bron);
let fout = 0;
const ok = (c, t, x) => { console.log((c ? '✓ ' : '✗ ') + t + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); if (!c) fout++; };

const map = new Map([['griette-wardrobe/griette_a.jpg', 1], ['griette-wardrobe/griette_a.k.jpg', 1], ['griette-lauren/griette_l.jpg', 1], ['griette-lauren/griette_l.k.jpg', 1]]);
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
globalThis.fetch = async (url, o = {}) => {
  const pad = url.replace('http://x', '');
  if (pad.startsWith('/rest/')) return json([{ user_id: 'jet-id', value: JSON.stringify({ lauren: { wachtwoord: 'Zee' } }) }]);
  if (pad === '/auth/v1/user') { const t = o.headers.Authorization.slice(7); return t === 'jet' ? json({ id: 'jet-id' }) : t === 'ander' ? json({ id: 'ander-id' }) : json({}, 401); }
  if (pad.startsWith('/storage/v1/object/list/')) {
    const { prefix } = JSON.parse(o.body);
    return json([...map.keys()].filter(k => k.startsWith(prefix) && !k.slice(prefix.length).includes('/')).map(k => ({ id: k, name: k.slice(prefix.length) })));
  }
  if (pad.startsWith('/storage/v1/object/sign/')) return json(JSON.parse(o.body).paths.map(p => ({ path: p, signedURL: map.has(p) ? '/object/sign/' + p + '?token=t' : null })));
  const p = pad.replace('/storage/v1/object/stijlstudio-fotos/', '');
  if (map.has(p)) return json({}, 409);
  map.set(p, o.body.length); return json({});
};
let doe;
globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: 'http://x', SUPABASE_SERVICE_ROLE_KEY: 's', GRIETTE_PRIVE_WACHTWOORD: 'geheim' })[k] }, serve: f => { doe = f; } };
await import(pathToFileURL(bestand));
const vraag = async (b, headers = {}) => { const r = await doe(new Request('http://x', { method: 'POST', headers, body: JSON.stringify(b) })); return { s: r.status, d: await r.json() }; };
const JPG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
const jet = { 'x-griette-wachtwoord': 'geheim' };

for (const [t, h, b] of [['niemand', {}, {}], ['fout wachtwoord', { 'x-griette-wachtwoord': 'x' }, {}], ['een vreemd account', { authorization: 'Bearer ander' }, {}], ['een verlopen login', { authorization: 'Bearer oud' }, {}], ['fout wachtwoord voor Lauren', {}, { lauren: 'x' }]])
  ok((await vraag({ actie: 'links', ...b }, h)).s === 401, t + ': geen links');
let r = await vraag({ actie: 'links' }, jet);
ok(Object.keys(r.d.links).sort().join() === 'griette-lauren/griette_l,griette-wardrobe/griette_a', 'Jet met wachtwoord ziet alles', r.d);
ok(r.d.links['griette-wardrobe/griette_a'].length === 2, 'een grote en een kleine per foto');
ok((await vraag({ actie: 'links' }, { authorization: 'Bearer jet' })).s === 200, 'Jet ingelogd ook');
r = await vraag({ actie: 'links', lauren: ' zee' });
ok(Object.keys(r.d.links).join() === 'griette-lauren/griette_l', "Lauren ziet alleen haar eigen foto's", r.d);
r = await vraag({ actie: 'bewaar', lauren: 'zee', pad: 'griette-lauren/griette_nieuw', groot: JPG, klein: JPG });
ok(r.s === 200 && r.d.link.length === 2 && map.has('griette-lauren/griette_nieuw.jpg'), 'Lauren kan een foto bewaren', r);
ok((await vraag({ actie: 'bewaar', lauren: 'zee', pad: 'griette-wardrobe/griette_x1', groot: JPG, klein: JPG })).s === 400, 'maar niet in Jets map');
ok((await vraag({ actie: 'bewaar', pad: 'griette-lauren/../geheim', groot: JPG, klein: JPG }, jet)).s === 400, 'geen rare paden');
ok((await vraag({ actie: 'bewaar', pad: 'griette-lauren/griette_p', groot: 'data:image/jpeg;base64,PHN2Zz4=', klein: JPG }, jet)).s === 400, 'alleen echte jpegs');
ok((await vraag({ actie: 'bewaar', pad: 'griette-wardrobe/griette_a', groot: JPG, klein: JPG }, jet)).s === 502 && map.get('griette-wardrobe/griette_a.jpg') === 1, 'een bestaande foto wordt nooit overschreven');
console.log(fout ? `\n${fout} fout` : '\nalles goed');
process.exit(fout ? 1 : 0);
