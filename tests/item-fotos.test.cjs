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
  p.on('dialog', d => d.accept());
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const map = await require('./fotomap.cjs')(p), uploads = map.uploads;
  await p.route(/res\.cloudinary\.com/, r => r.fulfill({ status: 200, contentType: 'image/jpeg', body: JPG }));

  await p.goto('http://127.0.0.1:8775/#kast');
  await p.waitForSelector('.tegel', { timeout: 15000 });
  const id = await p.$eval('.tegel', x => x.dataset.item);
  await p.click('.tegel');
  await p.waitForSelector('.blad h2', { timeout: 10000 });

  // 1. Het vak staat er, met de soorten om uit te kiezen.
  ok(await p.$('[data-fsoort]') !== null, 'er is een knop om een foto toe te voegen');
  const soorten = await p.$$eval('[data-fsoort]', xs => xs.map(x => x.parentElement.textContent));
  ok(['eigen foto', 'winkelfoto', 'spiegelselfie'].every((w, n) => soorten[n].includes(w)), 'eigen, winkel en spiegelselfie staan vooraan', JSON.stringify(soorten));
  ok(/gestyled/.test(soorten.join(' ')), 'waaronder "zo gestyled" — waar zij om vroeg', JSON.stringify(soorten));
  const st0 = await p.$eval('[data-fst]', x => x.textContent);
  ok(/eigen foto.*Vinted/.test(st0), 'zegt dat er voor Vinted nog een eigen foto mist', st0);

  // 2. Een foto toevoegen als "zo gestyled".
  const bestand = path.join(require('os').tmpdir(), 'extra-test.jpg');
  fs.writeFileSync(bestand, JPG);
  await p.setInputFiles('[data-fsoort="gestyled"]', bestand);
  await p.waitForTimeout(1500);
  const na = await p.evaluate(i => {
    const s = JSON.parse(localStorage.getItem('stijlstudio-v2'));
    return (s.items[i] || {}).fotos || [];
  }, id);
  ok(na.length === 1, 'de foto staat bij het stuk', JSON.stringify(na));
  ok(na[0] && na[0].soort === 'gestyled', 'met het soort dat je koos', JSON.stringify(na[0]));
  ok(na[0] && /^kluis:griette-item-extra\//.test(na[0].url), 'als adres in de afgesloten map, niet als data-url van megabytes', String(na[0] && na[0].url));
  ok(uploads.length === 1 && uploads[0].includes('griette-item-extra'), 'in een eigen map geüpload', JSON.stringify(uploads));
  ok(uploads[0].includes(id), 'met het stuk in de naam, zodat het bij elkaar blijft', uploads[0]);

  // 3. Hij is te zien, met zijn soort eronder.
  const zicht = await p.$$eval('.extra-fotos figure', xs => xs.map(x => ({ cap: x.querySelector('figcaption').textContent, src: x.querySelector('img').getAttribute('src') })));
  ok(zicht.length === 2 && zicht[0].cap === 'hoofdfoto', 'hij staat in beeld, naast de hoofdfoto', JSON.stringify(zicht));
  ok(/zo gestyled/.test(zicht[1].cap), 'met het soort eronder', zicht[1].cap);
  ok(/\.k\.jpg$/.test(zicht[1].src), 'klein ingeladen, niet op volle grootte', zicht[1].src);

  // 4. Een tweede foto met een ander soort.
  await p.setInputFiles('[data-fsoort="detail"]', bestand);
  await p.waitForTimeout(1500);
  const twee = await p.evaluate(i => (JSON.parse(localStorage.getItem('stijlstudio-v2')).items[i] || {}).fotos || [], id);
  ok(twee.length === 2, 'twee foto\'s bij hetzelfde stuk', String(twee.length));
  ok(twee[1].soort === 'detail', 'met elk hun eigen soort', JSON.stringify(twee.map(x => x.soort)));
  ok(twee[0].id !== twee[1].id, 'en elk een eigen id');

  // 5. Weghalen werkt, en alleen die ene.
  await p.click('[data-fweg]');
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

  // 8. Geen maximum: twaalf eigen foto's in één keer, voor Vinted.
  const eigen = () => p.evaluate(i => JSON.parse(localStorage.getItem('stijlstudio-v2')).items[i].fotos.filter(f => f.soort === 'eigen'), id);
  await p.setInputFiles('[data-fsoort="eigen"]', Array(12).fill(bestand));
  await p.waitForFunction(() => document.querySelectorAll('.extra-fotos figure').length === 14, null, { timeout: 15000 }).catch(() => {});
  const e12 = await eigen();
  ok(e12.length === 12 && new Set(e12.map(f => f.id)).size === 12, "twaalf eigen foto's in één keer, elk een eigen id", String(e12.length));
  ok(!/Vinted/.test(await p.$eval('[data-fst]', x => x.textContent)), 'dan is de Vinted-melding weg');
  await p.click('.extra-fotos figure:nth-child(3) [data-fkijk]');
  ok(/fotomap\.test\/griette-item-extra\/[^.]+\.jpg$/.test(await p.$eval('.blad .groot-foto', x => x.src)), 'een tik laat de foto groot zien', await p.$eval('.blad .groot-foto', x => x.src));

  // Ook als het stuk al bij Vinted staat: juist dan heb je eigen foto's nodig.
  await p.click('.blad [data-a="vinted"]'); await p.waitForTimeout(500);
  await p.goto('http://127.0.0.1:8775/#kast/beslissen');
  await p.click('[data-chips="b-lijst"] [data-w="vinted"]'); await p.click(`.raster [data-item="${id}"]`);
  await p.setInputFiles('.blad [data-fsoort="eigen"]', bestand); await p.waitForTimeout(800);
  ok((await eigen()).length === 13, 'bij Vinted kun je er nog een eigen foto bij zetten', String((await eigen()).length));

  // 8b. Een foto van een ander toestel: eerst een leeg vakje, dan de links.
  const kf = await p.evaluate(async () => {
    const { foto } = await import('./app/ui.js');
    const k = await import('./app/kluis.js');
    const url = 'kluis:griette-lauren/griette_elders';
    const voor = foto(url, 300);
    window.__klaar = () => foto(url, 300);
    return { voor, oud: foto('https://res.cloudinary.com/dhggari0g/image/upload/v1/griette-wardrobe/griette_onbekend.jpg', 300), pad: k.kluisPad('https://res.cloudinary.com/dhggari0g/image/upload/v12/griette-lauren/griette_a.jpg') };
  });
  ok(kf.voor.startsWith('data:image/svg'), 'een foto zonder link geeft een leeg vakje, geen fout', kf.voor);
  ok(/c_limit,w_300.*griette_onbekend/.test(kf.oud) && kf.pad === 'griette-lauren/griette_a', 'een oude foto die nog niet verhuisd is, blijft te zien', JSON.stringify(kf));

  // 9. Mislukt uploaden: dat staat er, en er komt niets bij.
  map.fout = 'te groot';
  await p.setInputFiles('[data-fsoort="eigen"]', bestand); await p.waitForTimeout(800);
  ok(/niet toegevoegd: te groot/.test(await p.$eval('[data-fst]', x => x.textContent)) && (await eigen()).length === 13, 'een mislukte foto wordt gemeld');
  map.fout = '';

  // 10. Bij Lauren werkt het hetzelfde, ook bij een stuk zonder hoofdfoto.
  await p.click('.blad-dicht'); await p.waitForTimeout(400);
  await p.goto('http://127.0.0.1:8775/#kast/lauren'); await p.click('#l-nieuw');
  await p.fill('#l-naam', 'Trui'); await p.click('#l-ok'); await p.waitForSelector('.blad [data-fsoort]'); await p.waitForTimeout(400);
  for (const s of ['eigen', 'winkel', 'gedragen']) { await p.setInputFiles(`[data-fsoort="${s}"]`, bestand); await p.waitForTimeout(500); }
  const lf = await p.evaluate(() => JSON.parse(localStorage.getItem('stijlstudio-v2')).lauren.stukken[0].fotos);
  ok(lf.map(f => f.soort).join() === 'eigen,winkel,gedragen', "Lauren: de drie soorten foto's staan bij haar stuk", JSON.stringify(lf));
  ok(uploads.slice(-3).every(u => u.startsWith('griette-lauren/')), 'in haar eigen map', uploads.slice(-3).join());
  ok(await p.$('#l-raster .tegel img') !== null, 'zonder hoofdfoto staat de eerste foto op de tegel');

  ok(errs.length === 0, 'geen fouten', errs.join(' | '));
  await b.close();
  server.close();
  console.log(fout ? '\n' + fout + ' fout' : '\nalles goed');
  process.exit(fout ? 1 : 0);
})();
