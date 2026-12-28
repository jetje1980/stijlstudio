// Kleurtags blijven staan als je een label aanpast, en vervallen als je zelf
// een andere kleur kiest. node tests/kleurtags-formulier.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = http.createServer((q, r) => fs.readFile(path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': typen[path.extname(q.url.split('?')[0])] || 'text/html' }); r.end(d || ''); })).listen(8806, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0;
const ok = (w, t, extra = '') => { console.log(w ? 'ok  ' : 'FOUT', t, w ? '' : JSON.stringify(extra)); if (!w) fout++; };
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.goto('http://127.0.0.1:8806/'); await p.waitForSelector('#vandaag');
  const doe = (item, zet) => p.evaluate(async ([item, zet]) => {
    const kaart = JSON.parse(document.querySelector('script[type=importmap]').textContent).imports;
    const m = await import(Object.values(kaart).find(x => /\/labels\.js/.test(x)));
    const kl = (await (await fetch('/data/kennis.json')).json()).kleuren;
    const d = document.createElement('div'); d.innerHTML = m.formulier(item, kl); document.body.append(d); m.koppel(d);
    if (zet.kleur) d.querySelector('[name=kleur1]').value = zet.kleur;
    if (zet.toon) d.querySelector(`[data-veld=toon] [data-w=${zet.toon}]`).click();
    const uit = m.leesFormulier(d); d.remove(); return uit;
  }, [item, zet]);
  const tint = { hex: '#77666a', toon: 'koel', diepte: 'midden', kracht: 'gedempt', glans: 'mat', opvallend: 1, zeker: true };
  const vest = { naam: 'Vest', soort: 'vest', rol: 'laag', kleur: ['taupe'], textuur: 'pluizig', print: 'patroon', tint };
  let u = await doe(vest, {});
  ok(JSON.stringify(u.tint) === JSON.stringify(tint) && u.print === 'patroon', 'bewaren zonder iets te veranderen: alles blijft', u);
  u = await doe(vest, { toon: 'warm' });
  ok(u.tint.toon === 'warm' && u.tint.hex === '#77666a', 'zelf een andere toon: de rest blijft', u.tint);
  u = await doe(vest, { kleur: 'camel' });
  ok(u.kleur[0] === 'camel' && u.tint === null, 'zelf een andere kleur: de oude tags vervallen', u.tint);
  u = await doe({ ...vest, tint: undefined }, {});
  ok(!('tint' in u), 'een stuk zonder tags krijgt er geen', u);
  await b.close(); server.close(); process.exit(fout ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
