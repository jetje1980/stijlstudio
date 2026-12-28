// Een afstyltip onder elke look: op Vandaag en bij een bewaarde outfit zonder
// eigen tip. Een geschreven tip ("Afstylen: …" in de notitie) gaat voor.
// node tests/afstyltip.test.cjs — start zelf een server op 8806, offline.
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8806, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0;
const ok = (w, t, extra = '') => { console.log(w ? '✓' : '✗', t, w ? '' : extra); if (!w) fout++; };
const kast = JSON.parse(fs.readFileSync(path.join(root, 'data/kast.json')));
const pak = f => kast.find(f).id;
const items = [pak(i => i.soort === 'trui' && i.rol === 'boven'), pak(i => i.soort === 'jeans'), pak(i => i.soort === 'sneakers')];
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Amsterdam' });
  const p = await c.newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', e => ok(false, 'paginafout: ' + e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.clock.setFixedTime(new Date('2026-12-28T09:00:00+01:00'));
  await p.goto('http://127.0.0.1:8806/'); await p.waitForSelector('#vandaag .stuk');
  const tipV = await p.textContent('#vandaag [data-afstyl]').catch(() => '');
  ok(/^Afstylen:/.test(tipV) && tipV.length > 20, 'Vandaag heeft een afstyltip', tipV);
  console.log('  voorbeeld Vandaag:', tipV);
  await p.evaluate(items => {
    const s = JSON.parse(localStorage.getItem('stijlstudio-v2'));
    s.outfits.push({ id: 'o-zonder', naam: 'Zonder tip', items, ster: true }, { id: 'o-met', naam: 'Met tip', items, ster: true, notitie: 'Trui los.\nAfstylen: mijn eigen tip.' });
    localStorage.setItem('stijlstudio-v2', JSON.stringify(s));
  }, items);
  await p.goto('http://127.0.0.1:8806/?x=1#outfits'); await p.click('[data-o="o-zonder"]'); await p.waitForSelector('#outfit-in h2');
  const tipB = await p.textContent('#outfit-in [data-afstyl]').catch(() => '');
  ok(/^Afstylen:/.test(tipB), 'bewaarde outfit zonder tip krijgt er een', tipB);
  console.log('  voorbeeld bewaard:', tipB);
  await p.goto('http://127.0.0.1:8806/?x=2#outfits'); await p.click('[data-o="o-met"]'); await p.waitForSelector('#outfit-in h2');
  const tekst = await p.textContent('#outfit-in');
  ok(/mijn eigen tip/.test(tekst) && !(await p.$('#outfit-in [data-afstyl]')), 'een eigen tip gaat voor, geen tweede erbij');
  await b.close(); server.close();
  console.log(fout ? `${fout} fout` : 'alles goed'); process.exit(fout ? 1 : 0);
})();
