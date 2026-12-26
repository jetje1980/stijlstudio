// Stijl › Kleur: "Probeer" en een rijtje kleuren aantikken.
// node tests/kleur-proberen.test.cjs — start zelf een server op 8791.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8791, '127.0.0.1');
let fout = 0;
const check = (ok, wat) => { console.log((ok ? '✓ ' : '✗ ') + wat); if (!ok) fout++; };
const url = 'http://127.0.0.1:8791/';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const fouten = []; p.on('pageerror', e => fouten.push(e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const naarKleur = async () => {
    await p.goto(url + '#stijl'); await p.waitForSelector('[data-chips="deel"]');
    await p.click('[data-chips="deel"] .chip[data-w="kleur"]'); await p.waitForSelector('[data-palet]');
  };
  const aantal = () => p.$eval('#voorstellen', x => +(x.textContent.match(/van (\d+) looks/) || [0, 0])[1]);
  const klaar = () => p.waitForSelector('#voorstellen .kaart', { timeout: 30000 });

  // Eerst een oude keuze laten staan: die mag niet meedoen
  await p.goto(url + '#outfits/maak'); await klaar();
  await p.click('.bijsturen summary');
  await p.click('[data-chips="kleur"] .chip[data-w="rood"]'); await klaar();

  for (const m of ['split', 'tonsurton', 'analoog', 'accent', 'mono', 'colorblock']) {
    await naarKleur();
    await p.click(`[data-probeer="${m}"]`); await klaar();
    const n = await aantal();
    check(n >= 18, `${m}: ${n} looks`);
    check(await p.$$eval('#voorstellen [data-n]', x => x.length) === 6, `${m}: zes per keer`);
  }
  check(!/rood/.test(await p.$eval('.bijsturen summary span', x => x.textContent)), 'de oude keuze "rood" telt niet meer mee');
  const zin = await p.$eval('[data-klopt]', x => x.textContent);
  check(/Kleur .*Vorm /.test(zin), 'er staat waarom het klopt: ' + zin);

  await naarKleur();
  const paletten = await p.$$eval('[data-palet]', x => x.map(y => y.dataset.palet));
  check(paletten.length >= 12, `${paletten.length} rijtjes kleuren om aan te tikken`);
  let leeg = 0, aangevuld = 0; const uitleggen = [];
  for (const pal of paletten) {
    await naarKleur();
    await p.click(`[data-palet="${pal}"]`); await klaar();
    if (!await aantal()) { leeg++; console.log('  leeg:', pal); }
    uitleggen.push(await p.$eval('#voorstellen', x => [...x.querySelectorAll('.stuk span')].map(y => y.textContent).join()));
    const u = await p.$('[data-uitleg]');
    if (u) { aangevuld++; console.log('  ', pal, '→', await u.textContent()); }
  }
  check(new Set(uitleggen).size > 6, 'elk rijtje krijgt zijn eigen uitkomst');
  check(leeg === 0, 'elk rijtje geeft looks');
  check(aangevuld < paletten.length, `${paletten.length - aangevuld} rijtjes lukken helemaal in die kleuren`);
  await p.click('#palet-weg'); await klaar();
  check(!await p.$('#palet-weg'), 'kleuren loslaten kan');
  check(!fouten.length, 'geen fouten ' + fouten.join(' | '));
  await b.close(); server.close(); process.exit(fout ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
