// "maak ook een verkleedkast met ijsschaatspakje, witte rolschaatsen, retro skipak etc"
// node tests/verkleed.test.cjs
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
  const url = 'http://127.0.0.1:8797/';
  const ids = plek => p.$$eval(plek + ' .tegel', x => x.map(y => y.dataset.item));
  const dicht = () => p.waitForSelector('.blad-achter', { state: 'detached' });

  await p.goto(url + '#kast'); await p.waitForSelector('#raster .tegel', { timeout: 15000 });
  const voor = (await ids('#raster')).length;
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('stijlstudio-v2'));
    const stuk = (id, naam, rol, soort) => ({ id, naam, soort, rol, kleur: ['paars'], textuur: 'glad', pasvorm: 'aansluitend', warmte: 1, formeel: 2, comfort: 3, seizoen: 'altijd', nagekeken: true, verkleed: true });
    s.nieuw.push(stuk('v-pak', 'Schaatspak', 'heel', 'co-ord'), stuk('v-rol', 'Witte rolschaatsen', 'verkleed', 'rolschaatsen'));
    s.mappen.push({ id: 'feest', naam: 'Feest', emoji: '🏅', plan: { lijst: [] } });
    s.outfits.push({ id: 'o-feest', naam: 'Kunstschaatsster', map: 'feest', ster: true, items: ['v-pak', 'oorbellen-goud'] });
    localStorage.setItem('stijlstudio-v2', JSON.stringify(s));
  });
  await p.goto(url + '?x=1#kast'); await p.waitForSelector('#raster .tegel');
  ok((await ids('#raster')).length === voor, 'verkleedkleding hangt niet in je gewone kast');

  // De motor krijgt app.kast(): daar mag niets van in zitten.
  const uit = await p.evaluate(async () => {
    const { app } = await import('./app/main.js');
    const { stelVoor, alternatieven } = await import('./app/engine.js');
    const ctx = { rapport: app.data.rapport, weer: 'mild', seed: 0 };
    const l = stelVoor(app.kast(), ctx, 60);
    return { n: l.length, mis: l.filter(o => o.items.some(i => i.verkleed)).length, item: !!app.item('v-pak') };
  });
  ok(uit.n > 0 && uit.mis === 0, 'komt niet in voorstellen', JSON.stringify(uit));
  ok(uit.item, 'maar is wel te vinden voor een bewaarde look');

  await p.click('a[href="#kast/verkleed"]'); await p.waitForSelector('#v-raster .tegel');
  ok((await ids('#v-raster')).join() === 'v-pak,v-rol', 'de verkleedkast toont ze wel');

  await p.click('#v-nieuw'); await p.fill('#v-naam', 'Hoed <b>veren</b>'); await p.click('#v-ok'); await dicht();
  let v = await ids('#v-raster');
  ok(v.length === 3 && /Hoed <b>veren<\/b>/.test(await p.textContent('#v-raster')), 'toevoegen kan zonder foto, naam als tekst');
  const hoed = v[2];
  await p.click(`[data-item="v-rol"]`); await p.click('[data-a="bewerk"]'); await p.fill('#v-maat', '38'); await p.click('#v-ok'); await dicht();
  await p.click(`[data-item="v-rol"]`);
  ok(/38/.test(await p.textContent('.blad-achter.open dl')), 'aanpassen blijft bewaard');
  await p.click('.blad-dicht'); await dicht();

  // De look blijft heel, ook bij opruimen.
  await p.goto(url + '?x=2#outfits/plan/feest'); await p.waitForSelector('text=Kunstschaatsster');
  await p.click('.outfit-tegel:has-text("Kunstschaatsster")'); await p.waitForSelector('#outfit-in');
  ok(/Schaatspak/.test(await p.textContent('#outfit-in')), 'je feestlook laat het pak nog zien');
  await p.goto(url + '?x=3#outfits'); await p.waitForSelector('#outfit-meer'); await p.click('#outfit-meer'); await p.click('#opruimen'); await p.waitForTimeout(400);
  ok(!/Kunstschaatsster/.test(await p.textContent('.blad-achter.open')), 'opruimen ziet hem niet als onvolledig');

  // Heen en terug.
  await p.goto(url + '?x=4#kast/verkleed'); await p.waitForSelector('#v-raster .tegel');
  await p.click('[data-item="v-pak"]'); await p.click('[data-a="kast"]'); await dicht();
  await p.click(`[data-item="${hoed}"]`); await p.click('[data-a="kast"]'); await p.waitForSelector('#v-labels');
  await p.selectOption('.labelform [name="soort"]', 'pet'); await p.click('#v-labels'); await dicht();
  await p.goto(url + '?x=5#kast'); await p.waitForSelector('#raster .tegel');
  let k = await ids('#raster');
  ok(k.length === voor + 2 && k.includes('v-pak') && k.includes(hoed), 'naar je gewone kast kan, een nieuw stuk eerst met labels');
  await p.click('#raster [data-item="v-pak"]'); await p.click('.blad-achter.open [data-a="verkleed"]'); await dicht();
  k = await ids('#raster');
  ok(k.length === voor + 1 && !k.includes('v-pak'), 'en vanuit de kast terug naar de verkleedkast');

  // Weg en weer terug: dan hangt het weer in de verkleedkast.
  await p.goto(url + '?x=6#kast/verkleed'); await p.waitForSelector('#v-raster .tegel');
  await p.click('[data-item="v-rol"]'); await p.click('[data-a="weg"]'); await dicht();
  ok(!(await ids('#v-raster')).includes('v-rol'), 'weghalen kan');
  await p.goto(url + '?x=7#kast/beslissen'); await p.waitForSelector('[data-w="weg"]'); await p.click('[data-w="weg"]');
  await p.click('[data-item="v-rol"]'); await p.click('.blad-achter.open [data-naar="kast"]'); await dicht();
  await p.goto(url + '?x=8#kast/verkleed'); await p.waitForSelector('#v-raster .tegel');
  ok((await ids('#v-raster')).includes('v-rol'), 'terugzetten brengt het terug in je verkleedkast');

  // Bij Beslissen kan een nieuw stuk er meteen heen.
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('stijlstudio-v2'));
    const stuk = id => ({ id, naam: 'Stuk ' + id, soort: 'top', rol: 'boven', kleur: ['geel'], textuur: 'glad', pasvorm: 'recht', warmte: 1, formeel: 2, comfort: 3, seizoen: 'altijd', maat: 'M', winkel: 'Zara', foto: 'icons/icon.svg' });
    s.beslissen = [stuk('b-1'), stuk('b-2')];
    localStorage.setItem('stijlstudio-v2', JSON.stringify(s));
  });
  await p.goto(url + '?x=9#kast/beslissen'); await p.waitForSelector('.beslis');
  // Met foto is de kolom met knoppen smal: geen knop mag eruit steken.
  const breed = await p.evaluate(() => Math.max(...[...document.querySelectorAll('.beslis')].flatMap(k => [...k.querySelectorAll('button')].map(b => b.getBoundingClientRect().right - k.getBoundingClientRect().right))));
  ok(breed < 0, 'de keuzes passen op een telefoon', String(breed));
  if (process.env.PLAATJE) await p.screenshot({ path: process.env.PLAATJE });
  await p.click('[data-id="b-1"] [data-naar="verkleed"]'); await p.click('[data-id="b-2"] [data-naar="weg"]');
  await p.click('[data-w="weg"]'); await p.click('[data-item="b-2"]'); await p.click('.blad-achter.open [data-naar="verkleed"]'); await dicht();
  await p.goto(url + '?x=10#kast/verkleed'); await p.waitForSelector('#v-raster .tegel');
  v = await ids('#v-raster');
  ok(v.includes('b-1') && v.includes('b-2'), 'vanuit Beslissen en Weg kan het naar je verkleedkast');
  await p.goto(url + '?x=11#kast'); await p.waitForSelector('#raster .tegel');
  k = await ids('#raster');
  ok(!k.includes('b-1') && !k.includes('b-2'), 'en dan hangt het niet in je gewone kast');

  ok(errs.length === 0, 'geen fouten', errs.join(' | '));
  await b.close(); server.close();
  console.log(fout ? '\n' + fout + ' fout' : '\nalles goed');
  process.exit(fout ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
