// Bijhouden wat je draagt: vandaag, gisteren alsnog, aanpassen en ongedaan
// maken. node tests/dragen.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8782, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0;
const ok = (w, t, extra = '') => { console.log(w ? 'ok  ' : 'FOUT', t, w ? '' : extra); if (!w) fout++; };
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Amsterdam' });
  const p = await c.newPage();
  p.on('pageerror', e => ok(false, 'paginafout: ' + e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const url = 'http://127.0.0.1:8782/';
  const open = async tijd => { await p.clock.setFixedTime(new Date(tijd)); await p.goto(url + '?t=' + Math.random()); await p.waitForSelector('#vandaag .stuk'); };
  const log = d => p.evaluate(x => JSON.parse(localStorage.getItem('stijlstudio-v2')).gedragen[x], d);
  const gekozen = () => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('stijlstudio-v2')).geheugen).reduce((n, g) => n + g.gekozen, 0));
  const undo = () => p.click('#melding.zicht button');

  await open('2027-03-10T09:00:00+01:00');
  ok(/Wat had je gisteren aan/.test(await p.textContent('#dragen')), 'geen look van gisteren bekend: de open vraag');
  await p.click('#dragen [data-d="over"]');
  ok(!(await p.textContent('#dragen')).trim(), 'overslaan haalt de vraag weg');

  const aantal = await p.$$eval('#vandaag .stuk', x => x.length);
  await p.click('#vandaag [data-v="aan"]');
  ok((await log('2027-03-10')).length === aantal && await gekozen() === aantal, 'Vandaag aan: de hele look staat erin');
  ok(/Vandaag aan/.test(await p.textContent('#dragen')), 'en je ziet het bovenaan');
  await undo();
  ok(await log('2027-03-10') === undefined && await gekozen() === 0 && !(await p.textContent('#dragen')).trim(), 'ongedaan maken haalt alles weer weg');

  await p.click('#vandaag [data-v="aan"]');
  await p.click('#dragen [data-d="pas"]'); await p.waitForSelector('.blad-achter.open #dr-r .gekozen');
  await p.click('#dr-r .gekozen'); await p.click('#dr-ok'); await p.waitForTimeout(400);
  ok((await log('2027-03-10')).length === aantal - 1, 'aanpassen: één stuk eraf');
  await p.click('#dragen [data-d="pas"]'); await p.waitForSelector('.blad-achter.open');
  while (await p.$('#dr-r .gekozen')) await p.click('#dr-r .gekozen');
  await p.click('#dr-ok'); await p.waitForTimeout(400);
  ok(await log('2027-03-10') === undefined, 'alles weghalen kan ook');

  // de volgende dag: de look die je gisteren zag
  const look = await p.$$eval('#vandaag .stuk', x => x.length);
  await open('2027-03-11T08:00:00+01:00');
  ok(/Had je dit gisteren aan/.test(await p.textContent('#dragen')), 'de volgende dag vraagt hij naar de look van gisteren');
  await open('2027-03-11T08:05:00+01:00');
  await p.click('#dragen [data-d="ja"]');
  ok((await log('2027-03-10') || []).length === look, 'ja: gisteren staat erin, ook na opnieuw openen');
  ok(await log('2027-03-11') === undefined, 'en niet bij vandaag');
  await undo();
  ok(/Had je dit gisteren aan/.test(await p.textContent('#dragen')) && await log('2027-03-10') === undefined, 'ongedaan maken: de vraag staat er weer');
  await p.click('#dragen [data-d="anders"]'); await p.waitForSelector('.blad-achter.open');
  ok(await p.$eval('#dr-ok', x => x.disabled), 'niets gekozen: nog niet te bewaren');
  await p.fill('#dr-z', 'jeans'); await p.click('#dr-r .tegel'); await p.fill('#dr-z', 'sneaker'); await p.click('#dr-r .tegel');
  await p.click('#dr-ok'); await p.waitForTimeout(400);
  ok((await log('2027-03-10')).length === 2 && !(await p.textContent('#dragen')).trim(), 'iets anders: twee stukken uit twee zoekopdrachten');

  // vlak na middernacht is het hier al de volgende dag
  await open('2027-03-12T00:30:00+01:00');
  await p.click('#vandaag [data-v="aan"]');
  ok((await log('2027-03-12') || []).length > 0 && await log('2027-03-11') === undefined, 'om half een telt de nieuwe dag');

  await p.goto(url + '#kast'); await p.waitForSelector('#raster .tegel'); await p.click('#raster .tegel');
  const n = (await log('2027-03-12')).length;
  await p.click('.blad [data-a="vandaag"]'); await undo();
  ok((await log('2027-03-12')).length === n, 'bij een los stuk: erbij en weer eraf');
  await b.close(); server.close(); process.exit(fout ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
