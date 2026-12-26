// De stylist die leert, in de app: net niet, nee, en "Zo snap ik jou".
// node tests/leren.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8794, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) fout++; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const staat = () => p.evaluate(() => JSON.parse(localStorage.getItem('stijlstudio-v2')));
  const look = () => p.$$eval('#vandaag .stuk span', x => x.map(y => y.textContent).join());
  await p.goto('http://127.0.0.1:8794/'); await p.waitForSelector('#vandaag .stuk');

  let voor = await look();
  await p.click('[data-v="nee"]'); await p.waitForTimeout(500);
  ok(voor !== await look(), 'nee: meteen een andere look, zonder vragen');
  ok((await staat()).reacties[0].oordeel === 'nee', 'en hij onthoudt de combinatie');

  await p.click('[data-v="netniet"]'); await p.waitForSelector('[data-reden]');
  await p.fill('#woorden', 'xyz'); await p.click('#zelf button');
  ok(/snap nog niet/.test(await p.textContent('#praat')), 'snapt hij het niet, dan zegt hij dat');
  const id = await p.$eval('[data-reden]', x => x.dataset.reden);
  await p.click(`[data-reden="${id}"]`);
  ok(/Is dat het\?|Voelt het toch zo\?/.test(await p.textContent('#praat')), 'eerst snappen: ' + (await p.textContent('.bel:last-of-type')));
  ok(!((await staat()).inzichten || []).length, 'nog niets onthouden voordat je ja zegt');
  await p.click('[data-ja]'); await p.waitForSelector('#laat');
  let s = await staat();
  ok(s.inzichten.length === 1 && s.inzichten[0].status === 'ja' && s.inzichten[0].gelegenheid === 'gewoon', 'na "ja, precies" staat het inzicht erin');
  await p.click('[data-chips="geldt"] [data-w="altijd"]');
  s = await staat(); ok(s.inzichten.length === 1 && s.inzichten[0].gelegenheid === 'altijd', 'je kunt kiezen waar het voor geldt');
  const neem = await p.$('#neem'); voor = await look();
  if (neem) { await neem.click(); await p.waitForTimeout(400); ok(voor !== await look(), '"Deze" zet de nieuwe look op Vandaag'); } else await p.click('#laat');

  await p.click('[data-v="netniet"]'); await p.waitForSelector('[data-reden]');
  await p.click('[data-reden]:last-child');
  const punt = await p.$('[data-punt]');
  ok(!!punt, 'tegengas: ziet hij het niet, dan zegt hij één keer waarom');
  if (punt) await punt.click();

  await p.goto('http://127.0.0.1:8794/#stijl/smaak'); await p.waitForSelector('#snap .inzicht');
  await p.fill('#snap-t', 'Mouwen graag opgestroopt'); await p.click('#snap-zelf button');
  ok(await p.$$eval('.inzicht', x => x.length) === 2, 'zelf iets vertellen kan');
  await p.click('.inzicht [data-st="nee"]');
  ok(await p.$$eval('.inzicht', x => x.length) === 1, 'en weer weghalen');
  ok(!errs.length, 'geen fouten ' + errs.join(' | '));
  console.log(fout ? `${fout} fout` : 'alles goed'); await b.close(); server.close(); process.exit(fout ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
