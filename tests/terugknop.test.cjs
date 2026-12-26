// De terugknop van de telefoon: sluit het bovenste venster, en brengt je
// zonder venster gewoon een scherm terug. node tests/terugknop.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8764, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0;
const ok = (w, t) => { console.log(w ? 'ok  ' : 'FOUT', t); if (!w) fout++; };
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  p.on('pageerror', e => ok(false, 'paginafout: ' + e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const terug = async () => { await p.evaluate(() => history.back()); await p.waitForTimeout(450); };
  const rust = () => p.waitForTimeout(450);
  const vensters = () => p.$$eval('.blad-achter.open', x => x.length);
  const hash = () => p.evaluate(() => location.hash);
  await p.goto('http://127.0.0.1:8764/'); await p.waitForSelector('#vandaag .stuk');

  ok(await p.$$eval('#vandaag .knop', x => x.filter(k => k.checkVisibility()).length) === 3, 'Vandaag: drie antwoorden in beeld');
  await p.click('#vandaag .stuk'); await rust(); await terug();
  ok(await vensters() === 0 && await p.$('#vandaag .stuk'), 'terug op Vandaag sluit het venster en blijft in de app');

  await p.click('.tabs [data-tab="kast"]'); await p.waitForSelector('#raster .tegel');
  await p.evaluate(() => scrollTo(0, 3000)); await rust();
  await p.locator('#raster .tegel').nth(50).click(); await rust();
  const y = await p.evaluate(() => scrollY);
  ok(await p.$eval('.blad [data-a="maak"]', x => x.getBoundingClientRect().bottom < innerHeight), '"Outfit hiermee" staat meteen in beeld');
  await terug();
  ok(await vensters() === 0 && await hash() === '#kast', 'terug bij een stuk: je bent weer in je kast');
  ok(Math.abs(await p.evaluate(() => scrollY) - y) < 5, 'en op dezelfde plek in de lijst');

  // twee vensters over elkaar: één tegelijk
  await p.locator('#raster .tegel').nth(3).click(); await rust();
  await p.click('.blad [data-a="set"]'); await rust();
  ok(await vensters() === 2, 'twee vensters open');
  await terug();
  ok(await vensters() === 1, 'terug sluit alleen het bovenste');
  while (await vensters()) await terug();
  ok(await hash() === '#kast', 'nog steeds in de kast');

  // met het kruisje dicht: daarna doet terug weer gewoon een scherm terug
  await p.locator('#raster .tegel').nth(50).click(); await rust();
  await p.click('.blad-dicht'); await rust(); await terug();
  ok(await hash() !== '#kast' && await p.$('#vandaag'), 'na het kruisje gaat terug één scherm terug');

  // vanuit een venster naar een ander scherm, en weer terug
  await p.click('.tabs [data-tab="kast"]'); await p.waitForSelector('#raster .tegel');
  await p.locator('#raster .tegel').nth(3).click(); await rust();
  await p.click('.blad [data-a="maak"]'); await p.waitForSelector('#voorstellen .kaart', { timeout: 15000 });
  await terug();
  ok(await hash() === '#kast' && await vensters() === 0, 'vanuit "Outfit hiermee" terug naar je kast');
  await terug();
  ok(await p.$('#vandaag'), 'en nog een keer terug: Vandaag, zonder lege stap ertussen');
  // sluiten en meteen doortikken: je nieuwe scherm mag niet terugspringen
  for (let n = 0; n < 5; n++) {
    await p.evaluate(() => { location.hash = '#vandaag'; }); await p.waitForSelector('#vandaag .stuk'); await rust();
    await p.click('#vandaag .stuk'); await rust();
    await p.evaluate(() => { document.querySelector('.blad-dicht').click(); setTimeout(() => { location.hash = '#tas'; }, 0); });
    await rust();
    if (await hash() !== '#tas') { ok(false, 'meteen doortikken na sluiten: ' + await hash()); break; }
    if (n === 4) ok(true, 'meteen doortikken na sluiten: je blijft op het nieuwe scherm');
  }
  await b.close(); server.close(); process.exit(fout ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
