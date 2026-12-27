// De echte Supabase-functie `aan-mij`: wie mag een beeld maken, en wat gaat er naar OpenAI?
// node tests/aan-mij-functie.test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const bron = fs.readFileSync(new URL('../supabase/functions/aan-mij/index.ts', import.meta.url), 'utf8').replace(/^import "jsr:.*$/m, '');
const bestand = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'aan-mij-')), 'f.ts');
fs.writeFileSync(bestand, bron);
let fout = 0;
const ok = (c, t, x) => { console.log((c ? '✓ ' : '✗ ') + t + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); if (!c) fout++; };
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s });

const goed = { data: [{ b64_json: 'QUJD' }], usage: { input_tokens_details: { text_tokens: 400, image_tokens: 10000 }, output_tokens: 1372 } };
let kast = {}, naarAi = [], geeft = () => json(goed), opgehaald = [];
globalThis.fetch = async (url, o = {}) => {
  if (url.startsWith('https://api.openai.com/v1/images/edits')) { naarAi.push({ kop: o.headers, ...JSON.parse(o.body) }); return geeft(); }
  const pad = url.replace('http://x', '');
  if (pad === '/auth/v1/user') { const t = o.headers.Authorization.slice(7); return t === 'jet' ? json({ id: 'jet-id' }) : t === 'ander' ? json({ id: 'ander-id' }) : json({}, 401); }
  if (pad.startsWith('/rest/')) return json([{ user_id: 'jet-id' }]);
  const m = pad.match(/\/(aan-mij\/.+)$/);
  if (m) {
    if (o.method === 'POST') kast[m[1]] = Buffer.from(o.body).toString(); else if (o.method === 'DELETE') delete kast[m[1]];
    return m[1] in kast ? new Response(kast[m[1]]) : json({}, 400);
  }
  opgehaald.push(pad);
  return /weg/.test(pad) ? json({}, 404) : new Response(new Uint8Array(100000).fill(65));
};
let doe;
const env = { SUPABASE_URL: 'http://x', SUPABASE_SERVICE_ROLE_KEY: 's', GRIETTE_PRIVE_WACHTWOORD: 'geheim', OPENAI_API_KEY: 'sleutel' };
globalThis.Deno = { env: { get: k => env[k], toObject: () => ({ ...env }) }, serve: f => { doe = f; } };
console.error = () => {};
await import(pathToFileURL(bestand));
const vraag = async (b, headers = { authorization: 'Bearer jet' }) => { const r = await doe(new Request('http://x', { method: 'POST', headers, body: JSON.stringify(b) })); return { s: r.status, d: await r.json() }; };
const look = { gezicht: 'griette-inspo/griette_mij-gezicht_1', lijf: 'griette-inspo/griette_mij-lijf_1', stukken: [{ pad: 'griette-wardrobe/griette-wardrobe/griette_a', wat: 'Rode trui' }, { pad: '', wat: 'Riem, bruin' }] };

for (const [t, h] of [['niemand', {}], ['fout wachtwoord', { 'x-griette-wachtwoord': 'x' }], ['een vreemd account', { authorization: 'Bearer ander' }]])
  ok((await vraag(look, h)).s === 401 && !naarAi.length, t + ': geen beeld, en geen kosten');
let r = await vraag(look);
ok(r.s === 200 && r.d.beeld === 'data:image/jpeg;base64,QUJD', 'Jet krijgt haar beeld', r);
ok((await vraag(look, { 'x-griette-wachtwoord': 'geheim' })).s === 200, 'met haar wachtwoord ook');
const g = naarAi[0], beelden = g.images, tekst = g.prompt;
ok(g.model === 'gpt-image-2.6-sunburst' && g.kop.Authorization === 'Bearer sleutel' && g.store === false && g.size === '1024x1536', 'het juiste model, en OpenAI bewaart het beeld niet om op door te gaan');
ok(beelden.length === 3 && beelden.every(x => x.image_url.startsWith('data:image/jpeg;base64,')) && beelden[0].image_url.length > 100000, 'gezicht, lijf en het stuk met foto gaan mee', beelden.length);
ok(/Image 3: Rode trui/.test(tekst) && /No photo: Riem, bruin/.test(tekst), 'elk stuk hoort bij het juiste beeld, zonder foto gaat het in woorden mee');
ok(opgehaald[0] === '/storage/v1/object/stijlstudio-fotos/griette-inspo/griette_mij-gezicht_1.jpg' && opgehaald.some(p => p.endsWith('griette_a.k.jpg')), 'jij groot, de kleding klein', opgehaald);
naarAi = [];
ok((await vraag({ ...look, gezicht: 'griette-lauren/griette_l' })).s === 400, "Laurens foto's kunnen niet mee");
ok((await vraag({ ...look, lijf: 'griette-inspo/../griette-lauren/x' })).s === 400, 'geen rare paden');
ok((await vraag({ ...look, lijf: 'griette-inspo/griette_weg' })).s === 400, 'een foto die weg is: dat zegt hij');
ok((await vraag({ ...look, stukken: [] })).s === 400 && !naarAi.length, 'een lege look kost niets');
await vraag({ ...look, stukken: Array.from({ length: 30 }, () => look.stukken[0]) });
ok(naarAi[0].images.length === 12, 'nooit meer dan tien stukken');
for (const [s, m, re] of [[401, 'Incorrect API key provided: sk-abc***xyz', /sleutel/], [429, 'You exceeded your current quota', /tegoed/], [403, 'Your organization must be verified to use the model', /wie je bent/], [400, 'rejected by the safety system', /niet maken/], [429, 'busy', /druk/], [500, 'x', /500/]]) {
  geeft = () => json({ error: { message: m } }, s); r = await vraag(look);
  ok(r.s === 502 && re.test(r.d.fout), `OpenAI zegt "${m}": ${r.d.fout}`, r);
}
geeft = () => json({ data: [] }); ok(/geen beeld/.test((await vraag(look)).d.fout), 'geen beeld terug: dat zegt hij');
geeft = () => json(goed); const nr = 'abc12345xyz';
ok(JSON.stringify((await vraag({ ophalen: nr })).d) === '{}', 'nog niet klaar: dat hoor je');
await vraag({ ...look, nr }); naarAi = [];
ok(kast['aan-mij/abc12345xyz.jpg'] === 'ABC' && (await vraag({ ophalen: nr })).d.beeld === 'data:image/jpeg;base64,QUJD' && !naarAi.length, 'het beeld ligt klaar, ophalen kost niets', kast);
ok((await vraag({ ophalen: nr }, {})).s === 401, 'alleen Jet kan het ophalen');
ok((await vraag({ klaar: '../griette-inspo/x' })).s === 400 && (await vraag({ ophalen: '../x/abcdefgh' })).s === 400, 'geen andere paden');
await vraag({ klaar: nr }); ok(!Object.keys(kast).length, 'daarna wordt het opgeruimd');
delete env.OPENAI_API_KEY; geeft = () => json(goed);
env['openai_api_key '] = ' "sleutel" '; naarAi = []; ok((await vraag(look)).s === 200 && naarAi[0].kop.Authorization === 'Bearer sleutel', 'een slordig ingevulde naam of sleutel werkt ook');
const nep = 'sk-proj-' + 'nep_Sleutel-123'.repeat(3);
env['openai_api_key '] = `curl "https://x" \\\n  -H 'Authorization: Bearer ${nep}' \\\n  -d '{"model": "x"}'`; naarAi = []; await vraag(look);
ok(naarAi[0]?.kop.Authorization === 'Bearer ' + nep, 'een heel voorbeeld geplakt: hij haalt de sleutel eruit');
let log = ''; console.error = (...x) => { log += x.join(' '); };
geeft = () => { throw new TypeError(`Invalid header value: "${nep}"`); }; r = await vraag(look);
geeft = () => json({ error: { message: 'fout met ' + nep } }, 500); const r2 = await vraag(look);
ok(log && !(log + JSON.stringify(r) + JSON.stringify(r2)).includes('nep_Sleutel'), 'de sleutel komt nooit in de logs of in een melding', log);
env['openai_api_key '] = 'zomaar wat tekst'; ok((await vraag(look)).s === 503, 'tekst zonder sleutel: duidelijke melding');
delete env['openai_api_key ']; r = await vraag(look); ok(r.s === 503 && /sleutel/.test(r.d.fout), 'zonder sleutel: duidelijke melding');
console.log(fout ? `\n${fout} fout` : '\nalles goed');
process.exit(fout ? 1 : 0);
