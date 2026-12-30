// Losse stukken in een plan of gelegenheid: tik op een stuk en combineer het met
// alleen wat je mee hebt; vastzetten, wisselen, erbij en bewaren in het plan.
// node tests/koffer.test.cjs — start zelf een server op 8817, offline.
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8817, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0;
const ok = (w, t, extra = '') => { console.log(w ? '✓' : '✗', t, w ? '' : extra); if (!w) fout++; };
const kast = JSON.parse(fs.readFileSync(path.join(root, 'data/kast.json')));
const pak = (f, n = 1) => kast.filter(f).slice(0, n).map(i => i.id);
const [jeans] = pak(i => i.soort === 'jeans' && i.pasvorm === 'recht'), truien = pak(i => i.soort === 'trui' && i.rol === 'boven', 3), [broek] = pak(i => i.soort === 'broek' || i.soort === 'pantalon');
const schoenen = pak(i => i.soort === 'sneakers', 2), [tas] = pak(i => i.rol === 'tas'), jassen = pak(i => i.rol === 'jas' && i.warmte >= 3, 2), [muts] = pak(i => i.soort === 'muts');
const [thuis] = pak(i => i.soort === 'rok');
const looks = [truien[0], jeans, schoenen[0]], mee = [truien[1], truien[2], broek, schoenen[1], tas, ...jassen, muts, thuis];
const magMee = new Set(looks.concat(mee).filter(i => i !== thuis));
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Amsterdam' });
  const p = await c.newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', e => ok(false, 'paginafout: ' + e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.clock.setFixedTime(new Date('2026-12-30T09:00:00+01:00'));
  await p.goto('http://127.0.0.1:8817/'); await p.waitForSelector('#vandaag .stuk');
  await p.evaluate(({ looks, mee, thuis }) => {
    const s = JSON.parse(localStorage.getItem('stijlstudio-v2'));
    s.mappen.push({ id: 'reis', naam: 'Reis', plan: { datum: '2026-12-31' } }, { id: 'etentje', naam: 'Etentje' });
    s.outfits.push({ id: 'o-reis', naam: 'Reislook', items: looks, map: 'reis', ster: true }, { id: 'o-eten', naam: 'Eetlook', items: looks, map: 'etentje', ster: true });
    s.tasConcept = { dagen: [{ datum: '2026-12-31', temp: 5 }], moetMee: mee, thuis: [thuis] };
    localStorage.setItem('stijlstudio-v2', JSON.stringify(s));
  }, { looks, mee, thuis });
  const staat = () => p.evaluate(() => JSON.parse(localStorage.getItem('stijlstudio-v2')));
  const naam = id => kast.find(i => i.id === id).naam, namen = new Set([...magMee].map(naam));
  const stukken = () => p.$$eval('[data-combi] .stuk > span:not(.leeg)', x => x.map(e => e.textContent));

  await p.goto('http://127.0.0.1:8817/?x=1#outfits/plan/reis'); await p.waitForSelector('[data-losse]');
  ok(!!(await p.$('[data-o="o-reis"]')) && !(await p.$('#koffer')), 'je looks staan vooraan');
  await p.click('[data-losse="1"]');
  const ids = await p.$$eval('#koffer [data-item]', x => x.map(e => e.dataset.item));
  ok(ids.length === magMee.size && ids.every(i => magMee.has(i)), 'losse stukken: je looks en je tas samen, zonder wat je thuis laat', ids.join());
  ok((await p.textContent('[data-losse="1"]')).includes(`(${magMee.size})`), 'met het aantal erbij');

  await p.click(`#koffer [data-item="${truien[1]}"]`); await p.waitForSelector('[data-combi] .stuk');
  const een = await stukken();
  ok(een.includes(naam(truien[1])) && een.every(n => namen.has(n)), 'een combinatie met dit stuk, alleen uit wat je mee hebt', een.join());
  await p.click('[data-doe="meer"]');
  const twee = await stukken();
  ok(twee.includes(naam(truien[1])) && twee.join() !== een.join(), 'andere combinatie is echt een andere', twee.join());

  // Nog een stuk vastzetten: dat blijft dan in elke combinatie.
  const houd = await p.$eval('[data-houd][aria-pressed="false"]', x => x.dataset.houd);
  await p.click(`[data-houd="${houd}"]`);
  ok((await stukken()).includes(naam(houd)) && (await stukken()).includes(naam(truien[1])), 'wat je vastzet blijft staan');
  await p.click(`[data-houd="${houd}"]`); await p.click(`[data-houd="${truien[1]}"]`);
  ok(await p.getAttribute(`[data-houd="${truien[1]}"]`, 'aria-pressed') === 'true', 'minstens één stuk blijft altijd vast');

  // Wisselen kan alleen met wat je mee hebt.
  await p.click('[data-combi] [data-slot="schoen"]'); await p.waitForSelector('.blad:has-text("Uit wat je mee hebt")');
  const keus = await p.locator('.blad').last().locator('[data-item]').evaluateAll(x => x.map(e => e.dataset.item));
  ok(keus.length && keus.every(i => magMee.has(i)) && !/Uit je kast/.test(await p.locator('.blad').last().textContent()), 'wisselen: niets uit je kast thuis', keus.join());
  await p.locator('.blad').last().locator('[data-item]').first().click(); await p.waitForTimeout(350);
  ok((await stukken()).includes(naam(keus[0])), 'het gekozen stuk staat erin');
  await p.click('[data-doe="erbij"]'); await p.waitForTimeout(100);
  ok(await p.locator('.blad').last().locator('[data-item]').evaluateAll((x, m) => x.length > 0 && x.every(e => m.includes(e.dataset.item)), [...magMee]) && !(await p.$('#se-z')), 'stuk erbij: ook alleen wat je mee hebt');
  await p.locator('.blad').last().locator('.blad-dicht').click(); await p.waitForTimeout(350);

  const n = (await staat()).outfits.length;
  await p.click('[data-doe="bewaar"]');
  const na = (await staat()).outfits, nieuw = na[na.length - 1];
  ok(na.length === n + 1 && nieuw.map === 'reis' && nieuw.ster && nieuw.naam && nieuw.items.includes(truien[1]), 'bewaren zet hem als look in dit plan', JSON.stringify(nieuw));
  await p.click('[data-doe="bewaar"]');
  ok((await staat()).outfits.length === n + 1, 'twee keer bewaren geeft geen dubbele');
  ok(!!(await p.$(`[data-al="${nieuw.id}"]`)), 'en hij staat bij de looks met dit stuk');
  await p.locator('.blad-dicht').first().click(); await p.waitForTimeout(350);
  ok(!!(await p.$('#koffer')), 'dicht: je staat weer bij je losse stukken');
  await p.click('[data-losse=""]');
  ok(!!(await p.$(`[data-o="${nieuw.id}"]`)), 'de nieuwe look staat bij je looks');

  // Een gelegenheid zonder datum: alleen wat in de looks daar zit.
  await p.goto('http://127.0.0.1:8817/?x=2#outfits/plan/etentje'); await p.click('[data-losse="1"]');
  const eet = await p.$$eval('#koffer [data-item]', x => x.map(e => e.dataset.item));
  ok(eet.slice().sort().join() === looks.slice().sort().join(), 'een gewone gelegenheid: de stukken uit de looks daar', eet.join());
  await p.click(`#koffer [data-item="${jeans}"]`);
  ok(!!(await p.$('[data-al="o-eten"]')), 'en je ziet in welke look een stuk al zit');
  // Een pluizige wijde trui met alleen wijde broeken mee: toch looks, ook met je T-shirt eronder.
  await p.evaluate(({ jas, schoen }) => {
    const s = JSON.parse(localStorage.getItem('stijlstudio-v2')), st = (id, o) => ({ id, print: null, warmte: 2, comfort: 4, formeel: 2, seizoen: 'altijd', nagekeken: true, ...o });
    s.nieuw.push(st('w-trui', { naam: 'Wijde trui', rol: 'boven', soort: 'trui', kleur: ['crème'], pasvorm: 'wijd', textuur: 'pluizig', warmte: 3 }),
      st('w-jeans', { naam: 'Wijde jeans', rol: 'onder', soort: 'jeans', kleur: ['lichtblauw'], pasvorm: 'wijd', taille: 'hoog', textuur: 'denim' }),
      st('w-shirt', { naam: 'Wit shirt', rol: 'boven', soort: 't-shirt', kleur: ['wit'], pasvorm: 'recht', textuur: 'glad', warmte: 1 }));
    s.mappen.push({ id: 'wijd', naam: 'Wijd', plan: { datum: '2027-01-05' } });
    s.outfits.push({ id: 'o-wijd', naam: 'Wijdlook', items: ['w-trui', 'w-jeans', 'w-shirt', schoen, jas], map: 'wijd', ster: true });
    localStorage.setItem('stijlstudio-v2', JSON.stringify(s));
  }, { jas: kast.find(i => i.rol === 'jas' && i.warmte >= 3 && i.pasvorm === 'wijd' && i.textuur !== 'pluizig' && !i.print).id, schoen: schoenen[0] });
  await p.goto('http://127.0.0.1:8817/?x=3#outfits/plan/wijd'); await p.click('[data-losse="1"]');
  await p.click('#koffer [data-item="w-trui"]'); await p.waitForSelector('[data-combi] .stuk');
  const wijd = await stukken();
  ok(['Wijde trui', 'Wijde jeans', 'Wit shirt'].every(n => wijd.includes(n)), 'wijde trui, wijde jeans en een wit T-shirt eronder kan gewoon', wijd.join());
  ok(/Wijd op wijd/.test(await p.textContent('[data-combi]')), 'met erbij hoe je hem draagt');
  await b.close(); server.close(); console.log(fout ? `${fout} fout` : 'alles goed'); process.exit(fout ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
