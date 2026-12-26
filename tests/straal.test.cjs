// "Hier straal ik": foto's van jezelf als inspiratie. Nooit in je kast, en
// alleen een gewone dag stuurt je dagelijkse voorstellen.
// node tests/straal.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8791, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0;
const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) fout++; };
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
const foto = name => ({ name, mimeType: 'image/jpeg', buffer: JPG });

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  let kapot = false;
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.route(/functions\/v1\/claude/, r => kapot ? r.fulfill({ status: 500, body: '{}' }) : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: JSON.stringify({
    samenvatting: 'Lila pak met fuchsia top.', stukken: [{ wat: 'lila blazer', soort: 'blazer', kleur: ['lavendel'] }, { wat: 'lila pantalon', soort: 'pantalon', kleur: ['lavendel'] }],
    methode: 'mono', sferen: ['klassiek'], stoerLief: null, printMix: false, ideeen: ['mouwen oprollen'] }) }] }) }));
  await require('./fotomap.cjs')(p);
  const staat = () => p.evaluate(() => JSON.parse(localStorage.getItem('stijlstudio-v2')));
  const smaak = () => p.$$eval('.bron', x => x.some(y => /jouw smaak nu/.test(y.textContent)));

  await p.goto('http://127.0.0.1:8791/#kast'); await p.waitForSelector('.raster .tegel');
  const kast = await p.$$eval('.raster .tegel', x => x.length);
  await p.goto('http://127.0.0.1:8791/#stijl'); await p.click('[data-chips="deel"] .chip[data-w="inspiratie"]');
  await p.waitForSelector('#straal-in', { state: 'attached' });
  await p.setInputFiles('#straal-in', [foto('a.jpg'), foto('b.jpg')]);
  await p.waitForFunction(() => document.querySelectorAll('[data-gel]').length === 2 && document.querySelectorAll('[data-na]').length === 2);
  let s = await staat();
  ok(s.inspo.length === 2 && s.inspo.every(x => x.map === 'jij' && x.status === 'bevestigd'), 'twee foto\'s in één keer, zonder ze één voor één te checken');
  ok(!await p.$('#ck-ok'), 'geen checkvenster ervoor');
  ok(!(s.nieuw || []).length, 'er komt niets bij in je kast');
  ok(!await smaak(), 'zonder gelegenheid stuurt een foto je dagelijkse smaak niet');

  await p.selectOption('[data-gel] >> nth=0', 'podium');
  ok(!await smaak(), 'podium stuurt je dagelijkse smaak niet');
  await p.selectOption('[data-gel] >> nth=0', 'dag');
  ok(await smaak(), 'een gewone dag wel');
  ok((await staat()).inspo.some(x => x.gelegenheid === 'dag'), 'de gelegenheid is bewaard');

  await p.click('[data-na] >> nth=0'); await p.waitForSelector('.bs-mits, .blad h2', { timeout: 15000 });
  ok(true, '"Maak na" werkt met een foto van jezelf');
  await p.goto('http://127.0.0.1:8791/?2#kast'); await p.waitForSelector('.raster .tegel');
  ok(await p.$$eval('.raster .tegel', x => x.length) === kast, 'je kast is nog even groot');

  kapot = true;
  await p.goto('http://127.0.0.1:8791/?3#stijl'); await p.click('[data-chips="deel"] .chip[data-w="inspiratie"]'); await p.waitForSelector('#straal-in', { state: 'attached' });
  await p.setInputFiles('#straal-in', [foto('c.jpg')]);
  await p.waitForSelector('[data-lees]', { timeout: 20000 });
  kapot = false;
  await p.click('[data-lees]'); await p.waitForFunction(() => document.querySelectorAll('[data-na]').length === 3);
  ok(true, 'mislukt lezen kan opnieuw');
  await p.click('[data-weg] >> nth=0'); ok((await staat()).inspo.length === 2, 'een foto eruit halen kan');
  ok(!errs.length, 'geen fouten' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); server.close(); process.exit(fout ? 1 : 0);
})();
