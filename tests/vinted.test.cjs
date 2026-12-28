// Merk, maat, staat, nummer, prijs, foto's en link bij een stuk dat naar Vinted gaat.
// node tests/vinted.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8797, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0;
const ok = (c, t, extra) => { console.log((c ? '✓ ' : '✗ ') + t + (!c && extra ? '  → ' + extra : '')); if (!c) fout++; };

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => d.accept());
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const staat = () => p.evaluate(() => JSON.parse(localStorage.getItem('stijlstudio-v2')));
  const map = await require('./fotomap.cjs')(p);
  const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
  const url = 'http://127.0.0.1:8797/';
  await p.goto(url + '#kast'); await p.waitForSelector('#raster .tegel', { timeout: 15000 });
  const id = await p.$eval('#raster .tegel', x => x.dataset.item);
  await p.click(`#raster [data-item="${id}"]`);
  ok(await p.$('.blad-achter.open [data-fsoort="merklabel"]') === null, 'in de gewone kast geen extra knoppen');
  await p.click('.blad-achter.open [data-a="vinted"]'); await p.waitForSelector('.blad-achter', { state: 'detached' });
  await p.goto(url + '?x=1#kast/beslissen'); await p.waitForSelector('[data-chips="b-lijst"]');
  await p.click('[data-w="vinted"]');
  const label = () => p.textContent('.raster .tegel .label');
  ok(await label() === 'mist nog 9', 'de tegel telt wat er mist', await label());
  await p.click(`.raster [data-item="${id}"]`);
  const mist = () => p.textContent('[data-mist]');
  const vul = (n, w) => p.fill(`#verkoop-vak [name="${n}"]`, w);
  const bewaar = () => p.click('#verkoop-vak [type="submit"]');
  await vul('merk', 'Zara <b>'); await vul('maat', 'M'); await p.selectOption('#v-staat', 'Heel goed'); await vul('bak', '12');
  await vul('prijs', 'veel'); await bewaar();
  ok(/snap ik niet/.test(await p.textContent('[data-fout]')) && !((await staat()).items[id] || {}).verkoop, 'een prijs die geen getal is wordt niet bewaard');
  await vul('prijs', '12,50'); await vul('onder', '20'); await bewaar();
  ok(/hoger/.test(await p.textContent('[data-fout]')), 'laagste prijs boven de vraagprijs kan niet');
  await vul('onder', '10'); await vul('link', 'https://vinted.nl.nep.com/items/1'); await bewaar();
  ok(/geen link/.test(await p.textContent('[data-fout]')), 'alleen een echte Vinted-link');
  await vul('link', ''); await bewaar();
  let i = (await staat()).items[id];
  ok(i.merk === 'Zara <b>' && i.maat === 'M' && i.verkoop.prijs === 12.5 && i.verkoop.onder === 10 && i.verkoop.bak === '12', 'alles bewaard bij het stuk', JSON.stringify(i));
  ok(/^Mist nog: foto voorkant, foto achterkant, foto merklabel, foto waslabel\.$/.test(await mist()), 'alleen de foto\'s missen nog', await mist());
  const bestand = path.join(require('os').tmpdir(), 'vinted-test.jpg'); fs.writeFileSync(bestand, JPG);
  for (const k of ['eigen', 'achterkant', 'merklabel', 'waslabel']) {
    await p.setInputFiles(`[data-fsoort="${k}"]`, bestand);
    await p.waitForFunction(([x, s]) => ((JSON.parse(localStorage.getItem('stijlstudio-v2')).items[x] || {}).fotos || []).some(f => f.soort === s), [id, k]);
  }
  ok(/Alles is er/.test(await mist()), 'met de foto\'s is alles er', await mist());
  if (process.env.PLAAT) await p.locator('.blad-achter.open').screenshot({ path: process.env.PLAAT });
  if (process.env.PLAAT) { await p.waitForTimeout(3500); await p.locator('.blad-achter.open h3').evaluate(x => x.scrollIntoView()); await p.screenshot({ path: process.env.PLAAT.replace('.png', '2.png') }); }
  await vul('link', 'https://www.vinted.nl/items/123-top?referrer=x'); await bewaar();
  i = (await staat()).items[id];
  ok(i.verkoop.link === 'https://www.vinted.nl/items/123-top' && /^\d{4}-/.test(i.verkoop.sinds), 'link bewaard met datum');
  ok(await label() === 'online', 'en de tegel zegt online', await label());
  await p.click('.blad-achter.open [data-naar="kast"]'); await p.waitForSelector('.blad-achter', { state: 'detached' });
  i = (await staat()).items[id];
  ok(i.verkoop.bak === '12' && !(await staat()).weg.includes(id), 'terug in de kast, gegevens blijven');
  // foto's in Google Foto's tellen ook
  await p.evaluate(x => { const s = JSON.parse(localStorage.getItem('stijlstudio-v2')); s.items[x].fotos = []; s.items[x].verkoop.link = null; s.weg.push(x); s.vinted = [{ id: x, sinds: '2026-12-28', album: true }]; localStorage.setItem('stijlstudio-v2', JSON.stringify(s)); }, id);
  await p.goto(url + '?x=2#kast/beslissen'); await p.waitForSelector('[data-chips="b-lijst"]'); await p.click('[data-w="vinted"]');
  ok(await label() === 'compleet', 'foto\'s in het album: compleet', await label());

  ok(errs.length === 0, 'geen fouten', errs.join(' | '));
  await b.close(); server.close();
  console.log(fout ? '\n' + fout + ' fout' : '\nalles goed');
  process.exit(fout ? 1 : 0);
})();
