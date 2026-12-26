// "Zie het aan mij" in de app: twee foto's kiezen, beeld maken, terugzien op Vandaag en op de kaart.
// node tests/aan-mij.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8796, '127.0.0.1');
const { chromium } = require('playwright');
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
let fout = 0; const ok = (c, t, x) => { console.log((c ? '✓ ' : '✗ ') + t + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); if (!c) fout++; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await require('./fotomap.cjs')(p);
  const vragen = []; let mis = '';
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  await p.route(/functions\/v1\/aan-mij$/, async r => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors });
    vragen.push(r.request().postDataJSON()); await new Promise(k => setTimeout(k, 400));
    r.fulfill({ status: mis ? 502 : 200, contentType: 'application/json', headers: cors, body: JSON.stringify(mis ? { fout: mis } : { beeld: 'data:image/jpeg;base64,' + JPG.toString('base64') }) });
  });
  const staat = () => p.evaluate(() => JSON.parse(localStorage.getItem('stijlstudio-v2')));
  await p.goto('http://127.0.0.1:8796/'); await p.waitForSelector('#vandaag [data-mij="maak"]');
  ok(/cent/.test(await p.textContent('#vandaag [data-mij]')), 'op de knop staat wat het kost');

  await p.click('#vandaag [data-mij]'); await p.waitForSelector('[data-mijfoto="gezicht"]', { state: 'attached' });
  ok(!vragen.length && !await p.$('#mij-klaar'), 'eerst twee foto\'s van jezelf, er is nog niets gemaakt');
  ok(/Google/.test(await p.textContent('.blad')), 'er staat bij dat je foto\'s naar Google gaan');
  for (const k of ['gezicht', 'lijf']) {
    await p.setInputFiles(`[data-mijfoto="${k}"]`, { name: 'ik.jpg', mimeType: 'image/jpeg', buffer: JPG });
    await p.waitForFunction(x => JSON.parse(localStorage.getItem('stijlstudio-v2')).mij?.[x], k);
  }
  await p.click('#mij-klaar'); await p.waitForSelector('#vandaag .mij.wacht');
  ok(true, 'je ziet dat hij bezig is');
  await p.waitForSelector('#vandaag .look-rij.met .mij.beeld img');
  const v = vragen[0], s = await staat();
  ok(vragen.length === 1 && /^griette-inspo\/griette_mij-gezicht/.test(v.gezicht) && /mij-lijf/.test(v.lijf) && v.stukken.length > 1 && v.stukken.every(x => x.wat), 'jouw foto\'s en alle stukken gaan mee', v);
  ok(s.beelden.length === 1 && /^kluis:griette-kaarten\/griette_aan-mij/.test(s.beelden[0].url), 'het beeld staat in je eigen fotomap', s.beelden);

  await p.click('[data-v="andere"]'); await p.waitForTimeout(500);
  ok(await p.$('#vandaag [data-mij="maak"]') && !await p.$('#vandaag .look-rij.met'), 'een andere look heeft nog geen beeld');
  await p.reload(); await p.waitForSelector('#vandaag .look-rij.met');
  ok(vragen.length === 1, 'opnieuw openen: het beeld staat er nog en kost niets');

  // de kaart: jij rechts
  const [kaart] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => { document.querySelector('#vandaag .meer').open = true; document.querySelector('[data-v="kaart"]').click(); })]);
  ok(fs.statSync(await kaart.path()).size > 10000, 'de kaart met jou erop lukt');

  await p.click('#vandaag .mij.beeld'); await p.waitForSelector('[data-k="opnieuw"]');
  ok(/Nagemaakt/.test(await p.textContent('.blad')), 'groot bekijken, met erbij dat het nagemaakt is');
  mis = 'Je tegoed bij Google is op, of betalen staat nog niet aan.';
  await p.click('[data-k="opnieuw"]'); await p.waitForFunction(() => /tegoed/.test(document.querySelector('#melding')?.textContent || ''));
  ok(await p.$('#vandaag .look-rij.met') && vragen.length === 2, 'lukt opnieuw maken niet, dan blijft je oude beeld en zie je waarom');
  await p.click('#vandaag .mij.beeld'); await p.click('[data-k="weg"]'); await p.waitForSelector('#vandaag [data-mij="maak"]');
  ok(!(await staat()).beelden.length, 'weghalen kan ook');
  await p.goto('http://127.0.0.1:8796/#outfits/maak'); await p.waitForSelector('#voorstellen [data-mij]');
  ok(true, 'ook bij een nieuwe outfit staat de knop');
  ok(!errs.length, 'geen fouten in de app', errs);
  await b.close(); server.close();
  console.log(fout ? `\n${fout} fout` : '\nalles goed'); process.exit(fout ? 1 : 0);
})();
