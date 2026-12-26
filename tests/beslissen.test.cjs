// "dan in de app mij vragen toevoegen of weggooien of vinted verkoop"
// node tests/beslissen.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8781, '127.0.0.1');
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
  const kaarten = () => p.$$eval('.beslis h4', x => x.map(y => y.textContent));
  const url = 'http://127.0.0.1:8781/';
  const kies = (naam, naar) => p.locator('.beslis', { hasText: naam }).locator(`[data-naar="${naar}"]`).click();
  const kastIds = () => p.$$eval('#raster .tegel', x => x.map(y => y.dataset.item));

  await p.goto(url + '#kast'); await p.waitForSelector('#raster .tegel', { timeout: 15000 });
  const voor = (await kastIds()).length;
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('stijlstudio-v2'));
    const stuk = (id, naam) => ({ id, naam, soort: 'top', rol: 'boven', kleur: ['geel'], textuur: 'glad', pasvorm: 'recht', warmte: 1, formeel: 2, comfort: 3, seizoen: 'zomer', maat: 'M', winkel: 'Zara', besteld: '2025-06-10' });
    s.beslissen = [stuk('nieuw-a', 'Gele <b>top</b>'), stuk('nieuw-b', 'Short taupe'), stuk('nieuw-c', 'Sweatshirt')];
    localStorage.setItem('stijlstudio-v2', JSON.stringify(s));
  });
  await p.goto(url + '?x=1#kast'); await p.waitForSelector('#raster .tegel');
  ok((await kastIds()).length === voor, 'wat je nog moet beslissen hangt niet in je kast');
  ok(/\(3\)/.test(await p.textContent('a[href="#kast/beslissen"]')), 'Kast laat zien dat er drie wachten');
  await p.click('a[href="#kast/beslissen"]'); await p.waitForSelector('.beslis');
  ok((await kaarten()).join() === 'Gele <b>top</b>,Short taupe,Sweatshirt', 'drie kaarten, naam als tekst', (await kaarten()).join());

  await kies('Gele', 'kast'); await kies('Short', 'vinted'); await kies('Sweatshirt', 'weg');
  let s = await staat();
  ok(s.beslissen.length === 0 && s.nieuw.length === 3, 'alles beslist, niets kwijt');
  ok(s.weg.join() === 'nieuw-b,nieuw-c' && s.vinted.map(v => v.id).join() === 'nieuw-b', 'Vinted en weg staan goed', JSON.stringify([s.weg, s.vinted]));

  await p.click('.tabs a[data-tab="kast"]'); await p.waitForSelector('#raster .tegel');
  let ids = await kastIds();
  ok(ids.length === voor + 1 && ids.includes('nieuw-a'), 'alleen de gele top is erbij in je kast');

  // vanuit de kast
  const eerste = ids[0], tweede = ids[1], derde = ids[2];
  for (const [id, a] of [[eerste, 'vinted'], [tweede, 'weg'], [derde, 'verkocht']]) {
    await p.click(`#raster [data-item="${id}"]`); await p.click(`.blad-achter.open [data-a="${a}"]`);
    await p.waitForSelector('.blad-achter', { state: 'detached' });
  }
  ids = await kastIds();
  ok(!ids.includes(eerste) && !ids.includes(tweede) && !ids.includes(derde), 'elk stuk in je kast kan naar Vinted, verkocht of weg');
  s = await staat();
  ok(s.vinted.some(v => v.id === eerste) && !s.vinted.some(v => v.id === tweede) && s.verkocht.map(v => v.id).join() === derde, 'en komt in de goede lijst');

  await p.goto(url + '?x=2#kast/beslissen'); await p.waitForSelector('[data-chips="b-lijst"]');
  await p.click('[data-w="vinted"]');
  ok(await p.locator('.raster .tegel').count() === 2, 'Vinted-lijst staat er nog na opnieuw openen');
  await p.click(`[data-item="${eerste}"]`); await p.click('.blad-achter.open [data-naar="kast"]');
  await p.waitForSelector('.blad-achter', { state: 'detached' });
  await p.click('[data-item="nieuw-b"]'); await p.click('.blad-achter.open [data-naar="verkocht"]');
  await p.waitForSelector('.blad-achter', { state: 'detached' });
  s = await staat();
  ok(s.vinted.length === 0 && s.weg.includes('nieuw-b') && s.verkocht.some(v => v.id === 'nieuw-b') && !s.weg.includes(eerste), 'terugzetten en verkocht kloppen', JSON.stringify([s.weg, s.vinted]));
  await p.click('[data-w="verkocht"]');
  ok(await p.locator('.raster .tegel').count() === 2, 'Verkocht laat beide verkochte stukken zien');
  await p.click(`[data-item="${derde}"]`); await p.click('.blad-achter.open [data-naar="kast"]');
  await p.waitForSelector('.blad-achter', { state: 'detached' });
  s = await staat();
  ok(!s.weg.includes(derde) && s.verkocht.length === 1, 'toch niet verkocht: weer in de kast');
  await p.click('[data-w="weg"]');
  ok(await p.locator('.raster .tegel').count() === 2, 'Weg laat zien wat eruit is');

  ok(errs.length === 0, 'geen fouten', errs.join(' | '));
  await b.close(); server.close();
  console.log(fout ? '\n' + fout + ' fout' : '\nalles goed');
  process.exit(fout ? 1 : 0);
})();
