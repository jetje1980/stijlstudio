// "ook kon ik eerder nog meer foto's bij items toevoegen van bijv voorbeeld
//  hoe het is gestyled"
//
// Dat kon in de oude app en was bij de herbouw weggevallen. Deze test legt
// vast dat het er weer is, dat het soort meegaat, en dat het de sync in gaat —
// dus niet alleen op dit toestel blijft staan.
// node tests/item-fotos.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8775, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0;
const ok = (c, t, extra) => { console.log((c ? '✓ ' : '✗ ') + t + (!c && extra ? '  → ' + extra : '')); if (!c) fout++; };
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const uploads = [];
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.route(/api\.cloudinary\.com/, async r => {
    const body = r.request().postData() || '';
    uploads.push((body.match(/name="public_id"\r?\n\r?\n([^\r\n]+)/) || [])[1] || '?');
    await r.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ secure_url: 'https://res.cloudinary.com/dhggari0g/image/upload/v1/extra_' + uploads.length + '.jpg' }) });
  });
  await p.route(/res\.cloudinary\.com/, r => r.fulfill({ status: 200, contentType: 'image/jpeg', body: JPG }));

  await p.goto('http://127.0.0.1:8775/#kast');
  await p.waitForSelector('.tegel', { timeout: 15000 });
  const id = await p.$eval('.tegel', x => x.dataset.item);
  await p.click('.tegel');
  await p.waitForSelector('.blad h2', { timeout: 10000 });

  // 1. Het vak staat er, met de soorten om uit te kiezen.
  ok(await p.$('#extra-in') !== null, 'er is een knop om een foto toe te voegen');
  const soorten = await p.$$eval('[data-fsoort]', xs => xs.map(x => x.textContent));
  ok(soorten.length === 4, 'vier soorten foto', JSON.stringify(soorten));
  ok(/gestyled/.test(soorten.join(' ')), 'waaronder "zo gestyled" — waar zij om vroeg', JSON.stringify(soorten));
  const st0 = await p.$eval('#extra-st', x => x.textContent);
  ok(/Kies eerst/.test(st0), 'met uitleg dat je eerst het soort kiest', st0);

  // 2. Een foto toevoegen als "zo gestyled".
  const bestand = path.join(require('os').tmpdir(), 'extra-test.jpg');
  fs.writeFileSync(bestand, JPG);
  await p.setInputFiles('#extra-in', bestand);
  await p.waitForTimeout(1500);
  const na = await p.evaluate(i => {
    const s = JSON.parse(localStorage.getItem('stijlstudio-v2'));
    return (s.items[i] || {}).fotos || [];
  }, id);
  ok(na.length === 1, 'de foto staat bij het stuk', JSON.stringify(na));
  ok(na[0] && na[0].soort === 'gestyled', 'met het soort dat je koos', JSON.stringify(na[0]));
  ok(na[0] && /res\.cloudinary\.com/.test(na[0].url), 'als link, niet als data-url van megabytes', String(na[0] && na[0].url));
  ok(uploads.length === 1 && uploads[0].includes('griette-item-extra'), 'in een eigen map geüpload', JSON.stringify(uploads));
  ok(uploads[0].includes(id), 'met het stuk in de naam, zodat het bij elkaar blijft', uploads[0]);

  // 3. Hij is te zien, met zijn soort eronder.
  const zicht = await p.$$eval('.extra-fotos figure', xs => xs.map(x => ({ cap: x.querySelector('figcaption').textContent, src: x.querySelector('img').getAttribute('src') })));
  ok(zicht.length === 1, 'hij staat in beeld', JSON.stringify(zicht));
  ok(/zo gestyled/.test(zicht[0].cap), 'met het soort eronder', zicht[0].cap);
  ok(/c_limit,w_300/.test(zicht[0].src), 'klein ingeladen, niet op volle grootte', zicht[0].src);

  // 4. Een tweede foto met een ander soort.
  await p.click('[data-fsoort="detail"]');
  await p.setInputFiles('#extra-in', bestand);
  await p.waitForTimeout(1500);
  const twee = await p.evaluate(i => (JSON.parse(localStorage.getItem('stijlstudio-v2')).items[i] || {}).fotos || [], id);
  ok(twee.length === 2, 'twee foto\'s bij hetzelfde stuk', String(twee.length));
  ok(twee[1].soort === 'detail', 'met elk hun eigen soort', JSON.stringify(twee.map(x => x.soort)));
  ok(twee[0].id !== twee[1].id, 'en elk een eigen id');

  // 5. Weghalen werkt, en alleen die ene.
  await p.click('[data-fweg="0"]');
  await p.waitForTimeout(800);
  const over = await p.evaluate(i => (JSON.parse(localStorage.getItem('stijlstudio-v2')).items[i] || {}).fotos || [], id);
  ok(over.length === 1, 'één weggehaald laat de ander staan', JSON.stringify(over.map(x => x.soort)));
  ok(over[0].soort === 'detail', 'en wel de juiste', JSON.stringify(over));

  // 6. Het hoort bij het stuk, dus de hoofdfoto blijft wat hij was.
  const hoofd = await p.evaluate(i => (JSON.parse(localStorage.getItem('stijlstudio-v2')).items[i] || {}).foto, id);
  ok (hoofd === undefined, 'de hoofdfoto is niet aangeraakt', String(hoofd));

  // 7. Het staat in de staat die gesynchroniseerd wordt, dus niet alleen hier.
  const inStaat = await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('stijlstudio-v2'));
    return Object.values(s.items).some(o => Array.isArray(o.fotos) && o.fotos.length);
  });
  ok(inStaat, 'het zit in de staat die naar de opslag gaat');

  ok(errs.length === 0, 'geen fouten', errs.join(' | '));
  await b.close();
  server.close();
  console.log(fout ? '\n' + fout + ' fout' : '\nalles goed');
  process.exit(fout ? 1 : 0);
})();
