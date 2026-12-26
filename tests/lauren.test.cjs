// "maak een aparte subpagina voor de kleding van Lauren"
// Haar stukken staan op #kast/lauren en komen nooit in jouw kast terecht.
// node tests/lauren.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8779, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0;
const ok = (c, t, extra) => { console.log((c ? '✓ ' : '✗ ') + t + (!c && extra ? '  → ' + extra : '')); if (!c) fout++; };

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => d.accept());
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const stukken = () => p.evaluate(() => JSON.parse(localStorage.getItem('stijlstudio-v2')).lauren.stukken);
  const tegels = () => p.$$eval('#l-raster .tegel', x => x.map(y => y.textContent.replace(/\s+/g, ' ').trim()));
  const voegToe = async (naam, maat, soort) => {
    await p.click('#l-nieuw'); await p.waitForSelector('#l-naam');
    await p.fill('#l-naam', naam); await p.fill('#l-maat', maat); await p.selectOption('#l-soort', soort);
    await p.click('#l-ok'); await p.waitForTimeout(400);
    // Je staat meteen bij de foto's van het nieuwe stuk.
    ok(await p.isVisible('.blad [data-fsoort="eigen"] >> xpath=..'), naam + ": door naar de foto's");
    await p.click('.blad-dicht'); await p.waitForTimeout(400);
  };

  await p.goto('http://127.0.0.1:8779/#kast');
  await p.waitForSelector('#raster .tegel', { timeout: 15000 });
  const kastVoor = await p.$$eval('#raster .tegel', x => x.length);
  await p.click('a[href="#kast/lauren"]');
  await p.waitForSelector('#l-nieuw');
  ok(await p.$eval('h1', x => x.textContent) === 'Lauren', 'Kast heeft een link naar Laurens pagina');
  ok((await tegels()).length === 0, 'die begint leeg');

  await voegToe('Gestreepte <b>trui</b>', '152', 'trui');
  await voegToe('Wijde jeans', '146-152', 'jeans');
  ok((await stukken()).length === 2, 'twee stukken bewaard');
  ok((await tegels()).some(t => /Gestreepte <b>trui<\/b>/.test(t) && /152/.test(t)), 'met naam (als tekst) en maat op de tegel', JSON.stringify(await tegels()));

  await p.click('[data-chips="l-soort"] [data-w="jeans"]');
  ok((await tegels()).length === 1, 'filteren op soort');
  await p.click('#l-raster .tegel'); await p.waitForSelector('[data-a="klein"]');
  await p.click('[data-a="klein"]'); await p.waitForTimeout(400);
  ok((await tegels()).length === 1 && /trui/.test((await tegels())[0]), 'te klein: weg uit de gewone lijst');
  await p.click('[data-w="klein"]');
  ok(/jeans/.test((await tegels())[0]), 'en terug te vinden onder Te klein');

  await p.click('#l-raster .tegel'); await p.waitForSelector('[data-a="bewerk"]');
  await p.click('[data-a="bewerk"]'); await p.waitForSelector('#l-naam');
  await p.fill('#l-maat', '158'); await p.click('#l-ok'); await p.waitForTimeout(400);
  const j = (await stukken()).find(x => x.soort === 'jeans');
  ok(j.maat === '158' && j.teKlein === true, 'aanpassen houdt de rest vast', JSON.stringify(j));

  await p.click('.tabs a[data-tab="kast"]'); await p.waitForSelector('#raster .tegel');
  ok(await p.$$eval('#raster .tegel', x => x.length) === kastVoor, 'jouw eigen kast is even groot gebleven');

  await p.goto('http://127.0.0.1:8779/?x=1#kast/lauren'); await p.waitForSelector('#l-raster .tegel');
  ok((await tegels()).length === 1, 'staat er nog na opnieuw openen');
  await p.click('#l-raster .tegel'); await p.waitForSelector('[data-a="weg"]');
  await p.click('[data-a="weg"]'); await p.waitForTimeout(400);
  ok((await stukken()).length === 2 && (await tegels()).length === 0, 'weg: uit de kast, maar niet gewist');
  const naar = async (lijst, knop) => {
    await p.click(`[data-chips="l-lijst"] [data-w="${lijst}"]`); await p.click('#l-raster .tegel');
    await p.click(`.blad [data-a="${knop}"]`); await p.waitForTimeout(400);
  };
  const trui = async () => (await stukken()).find(x => x.soort === 'trui');
  await naar('weg', 'vinted');
  ok((await trui()).waar === 'vinted', 'van Weg naar Vinted');
  await naar('vinted', 'verkocht');
  ok((await trui()).waar === 'verkocht' && (await trui()).gekozen.door === 'Jet', 'en verkocht, met wie het koos');
  await naar('verkocht', 'terug');
  ok(!('waar' in await trui()) && !('gekozen' in await trui()) && (await tegels()).length === 1, 'terugzetten kan altijd');
  await naar('klein', 'vinted');
  await naar('vinted', 'terug');
  const jeans = (await stukken()).find(x => x.soort === 'jeans');
  ok(jeans.teKlein && !jeans.waar, 'een te klein stuk van Vinted terug staat weer bij Te klein', JSON.stringify(jeans));

  ok(errs.length === 0, 'geen fouten', errs.join(' | '));
  await b.close(); server.close();
  console.log(fout ? '\n' + fout + ' fout' : '\nalles goed');
  process.exit(fout ? 1 : 0);
})();
