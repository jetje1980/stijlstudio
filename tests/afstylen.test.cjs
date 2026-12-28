// "Laat stylen door…" onder een bewaarde outfit: je kleding blijft, je
// eigen look verandert niet, en bij een reis kiest hij uit wat er meegaat.
// node tests/afstylen.test.cjs — start zelf een server op 8804, offline.
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8804, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0;
const ok = (w, t, extra = '') => { console.log(w ? '✓' : '✗', t, w ? '' : extra); if (!w) fout++; };
const kast = JSON.parse(fs.readFileSync(path.join(root, 'data/kast.json')));
const pak = (f, n = 1) => kast.filter(f).slice(0, n).map(i => i.id);
const [jeans] = pak(i => i.soort === 'jeans' && i.pasvorm === 'recht'), [trui] = pak(i => i.soort === 'trui' && i.rol === 'boven'), [schoen] = pak(i => i.soort === 'sneakers');
const tassen = pak(i => i.rol === 'tas', 2), [rood] = pak(i => i.soort === 'muts');
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Amsterdam' });
  const p = await c.newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', e => ok(false, 'paginafout: ' + e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.clock.setFixedTime(new Date('2026-12-28T09:00:00+01:00'));
  await p.goto('http://127.0.0.1:8804/'); await p.waitForSelector('#vandaag .stuk');
  await p.evaluate(({ items, mee }) => {
    const s = JSON.parse(localStorage.getItem('stijlstudio-v2'));
    s.influencers = [{ id: 'proef', recept: { naam: 'Proef', kern: 'k', tips: ['Haar afmaker: goud.'], draag: [{ zoek: [{ slot: ['boven'] }], hoe: 'alleen links ingestopt' }], kenmerken: [
      { deel: 'stylen', naam: 'Altijd een tas', weeg: 1.5, zoek: [{ slot: ['tas'] }] }, { deel: 'stof', naam: 'Een muts', weeg: 1.5, zoek: [{ slot: ['muts'] }] }] } }];
    s.mappen.push({ id: 'reis', naam: 'Reis', plan: { datum: '2026-12-31' } }, { id: 'thuis', naam: 'Thuis' });
    s.outfits.push({ id: 'o-reis', naam: 'Reislook', items, map: 'reis', ster: true }, { id: 'o-thuis', naam: 'Thuislook', items, map: 'thuis', ster: true });
    s.tasConcept = { dagen: [{ datum: '2026-12-31', temp: 5 }], moetMee: mee, thuis: [] };
    localStorage.setItem('stijlstudio-v2', JSON.stringify(s));
  }, { items: [trui, jeans, schoen], mee: [tassen[1], rood] });
  await p.goto('http://127.0.0.1:8804/?x=1#outfits'); await p.waitForSelector('[data-o="o-reis"]');
  const staat = () => p.evaluate(() => JSON.parse(localStorage.getItem('stijlstudio-v2')));
  const naam = id => kast.find(i => i.id === id).naam;
  const stukken = () => p.$$eval('[data-zoals-look] .stuk > span:not(.leeg)', x => x.map(e => e.textContent));

  await p.click('[data-o="o-reis"]'); await p.click('[data-zoals="proef"]'); await p.waitForSelector('[data-zoals-look]');
  const mee = await stukken();
  ok([trui, jeans].every(i => mee.includes(naam(i))), 'je trui en broek blijven', mee.join());
  ok(mee.includes(naam(tassen[1])) && mee.every(n => [trui, jeans, schoen, tassen[1], rood].map(naam).includes(n)), 'op reis alleen stukken die meegaan', mee.join());
  ok(/alleen links ingestopt/.test(await p.textContent('[data-zoals-hoe]')) && /goud/.test(await p.textContent('[data-zoals-hoe]')), 'met hoe je het draagt');
  ok(/Erbij:/.test(await p.textContent('[data-zoals-wissels]')), 'er staat wat er anders is');

  // Een stuk wisselen in deze versie raakt je eigen outfit niet.
  await p.click('[data-zoals-look] [data-slot="tas"]'); await p.waitForSelector('.blad [data-item]');
  await p.locator('.blad').last().locator('[data-item]').first().click(); await p.waitForTimeout(300);
  ok((await staat()).outfits.find(o => o.id === 'o-reis').items.join() === [trui, jeans, schoen].join(), 'je eigen outfit blijft zoals hij is, ook als je in deze versie wisselt');
  await p.click('[data-bron="kast"]');
  ok(await p.getAttribute('[data-bron="kast"]', 'aria-pressed') === 'true', 'je hele kast kan ook');
  const n = (await staat()).outfits.length, nu = await stukken();
  await p.click('[data-zoals-bewaar]');
  const na = (await staat()).outfits, nieuw = na[na.length - 1];
  ok(na.length === n + 1 && nieuw.naam === 'Reislook, zoals Proef' && nieuw.stijl === 'proef' && nieuw.map === 'reis' && nieuw.items.length === nu.length, 'bewaren maakt een extra look in dezelfde map', JSON.stringify(nieuw));
  await p.click('[data-zoals="proef"]');
  ok(!(await p.$('[data-zoals-look]')), 'nog eens tikken doet hem dicht');

  await p.goto('http://127.0.0.1:8804/?x=2#outfits'); await p.click('[data-o="o-thuis"]'); await p.click('[data-zoals="proef"]');
  ok(!(await p.$('[data-bron]')), 'geen reis: meteen je hele kast, zonder extra knoppen');
  await b.close(); server.close(); console.log(fout ? `${fout} fout` : 'alles goed'); process.exit(fout ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
