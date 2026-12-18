// Het outfitoverzicht: ⭐-outfits, rondjes van 10 en het archief.
// node tests/outfit-overzicht.test.cjs — start zelf een server op 8767, offline.
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8767, '127.0.0.1');
const { chromium } = require('playwright');
let goed = 0, fout = 0;
const ok = (c, t) => { c ? goed++ : fout++; console.log((c ? '✓ ' : '✗ ') + t); };
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.goto('http://127.0.0.1:8767/'); await p.waitForSelector('#vandaag .stuk', { timeout: 15000 }); await p.waitForTimeout(800);
  const tegels = () => p.$$eval('.outfit-tegel', x => x.length);
  const sub = () => p.$$eval('.tab-kop .sub', x => x[1].textContent);
  ok(await tegels() <= 12, 'eerst hooguit 12 kaarten');
  ok(/0 ⭐/.test(await sub()), 'nog geen ⭐-outfits: ' + await sub());
  ok(!!await p.$('#reizen-vraag'), 'vraag over voorbije reizen staat er');
  // reizen archiveren: de board-mappen staan aangevinkt
  await p.click('#reizen-ja'); await p.waitForSelector('#archiveer');
  const aan = await p.$$eval('.blad [data-m]', x => x.filter(y => y.checked).length);
  ok(aan === 4, `vier reismappen aangevinkt (${aan})`);
  await p.click('#archiveer'); await p.waitForTimeout(500);
  ok(!await p.$('#reizen-vraag'), 'de vraag komt niet terug');
  ok(/in je archief/.test(await sub()), 'archief geteld: ' + await sub());
  // rondje van 10
  await p.click('#rondje'); await p.waitForSelector('[data-r="ster"]');
  ok(/1 van 10/.test(await p.$eval('#rondje-in', x => x.textContent)), 'rondje begint bij 1 van 10');
  for (let i = 0; i < 10; i++) { await p.click(i < 3 ? '[data-r="ster"]' : i < 5 ? '[data-r="archief"]' : '[data-r="sla"]'); await p.waitForTimeout(60); }
  ok(/3 ⭐ erbij, 2 naar je archief/.test(await p.$eval('#rondje-in', x => x.textContent)), 'samenvatting na het rondje');
  await p.click('[data-r="klaar"]'); await p.waitForTimeout(500);
  ok(/^3 ⭐/.test(await sub()), 'overzicht telt 3 ⭐');
  ok(await tegels() === 3, 'en toont standaard alleen je ⭐-outfits');
  // archief: terughalen
  await p.click('[data-weergave] .chip[data-w="archief"]'); await p.waitForTimeout(300);
  const inArch = await tegels();
  ok(inArch >= 12, `archief laat outfits zien (${inArch})`);
  await p.click('[data-terug-map]'); await p.waitForTimeout(300);
  ok(await p.$$eval('[data-terug-map]', x => x.length) === 3, 'één reismap teruggehaald');
  // een favoriet uit- en weer aanzetten
  await p.click('[data-weergave] .chip[data-w="ster"]'); await p.waitForTimeout(300);
  await p.click('.outfit-tegel'); await p.waitForSelector('.blad [data-a="ster"]');
  await p.click('.blad [data-a="ster"]'); await p.waitForTimeout(200);
  await p.click('.blad-dicht'); await p.waitForTimeout(400);
  ok(/^2 ⭐/.test(await sub()), 'favoriet weghalen werkt');
  // blijft na herladen
  await p.reload(); await p.waitForSelector('#vandaag .stuk', { timeout: 15000 }); await p.waitForTimeout(500);
  ok(/^2 ⭐/.test(await sub()) && await tegels() === 2, 'na opnieuw openen nog steeds 2 ⭐');
  ok(!errs.length, 'geen fouten ' + errs.join(' | '));
  console.log(`\n${goed} goed, ${fout} fout`);
  await b.close(); server.close(); process.exit(fout ? 1 : 0);
})();
