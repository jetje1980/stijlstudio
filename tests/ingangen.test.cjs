// "Of liever…" op Vandaag: een stijl, een stuk of een kleur aantikken geeft een
// look in die richting. node tests/ingangen.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8802, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0;
const ok = (w, t, extra = '') => { console.log(w ? 'ok  ' : 'FOUT', t, w ? '' : extra); if (!w) fout++; };
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Amsterdam' });
  const p = await c.newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', e => ok(false, 'paginafout: ' + e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.clock.setFixedTime(new Date('2027-01-11T09:00:00+01:00'));
  await p.goto('http://127.0.0.1:8802/'); await p.waitForSelector('#vandaag .stuk');
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('stijlstudio-v2'));
    s.influencers = [{ id: 'proef', recept: { naam: 'Proef', kern: 'k', kenmerken: [
      { naam: 'Jeans', moet: true, zoek: [{ slot: ['onder'], soort: ['jeans'] }] }, { naam: 'Shirt', zoek: [{ slot: ['boven'], soort: ['t-shirt', 'longsleeve'] }] }] } }];
    localStorage.setItem('stijlstudio-v2', JSON.stringify(s));
  });
  await p.reload(); await p.waitForSelector('#liever [data-in="2"]');
  const staat = () => p.evaluate(() => JSON.parse(localStorage.getItem('stijlstudio-v2')));
  const look = () => p.$$eval('#vandaag .stuk > span', x => x.map(e => e.textContent).join('|'));
  const drie = () => p.$$eval('.liever button span', x => x.map(e => e.textContent));
  const tik = async n => { await p.click(`#liever [data-in="${n}"]`); await p.waitForFunction(k => document.querySelector(`#liever [data-in="${k}"]`)?.getAttribute('aria-pressed') === 'true', n); };

  ok(await p.$$eval('#speel .chips', x => x.length) === 3 && !(await p.$('#speel .chip.aan')), 'spelen staat er altijd, met kleur, sfeer en influencers elk op een eigen rij');
  ok(await p.evaluate(() => document.querySelector('#vandaag').compareDocumentPosition(document.querySelector('#speel')) & 4 && document.querySelector('#speel').compareDocumentPosition(document.querySelector('.liever')) & 4), 'direct onder je look, boven Of liever');
  await p.waitForTimeout(4000);   // een kleur die niets oplevert is dan al vervangen
  const eerste = await look(), d1 = await drie();
  ok(d1.length === 3 && /^Zoals Proef/.test(d1[0]) && /^Met je /.test(d1[1]), 'een stijl, een stuk en een kleur', JSON.stringify(d1));
  ok(!(await p.$('#vandaag [data-v="andere"]')) && !/Zin in/.test(await p.textContent('#vandaag')), 'de oude links zijn weg');
  if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO, fullPage: true });

  await p.click('#vandaag [data-v="speel"]'); await p.waitForTimeout(900);
  ok(await p.$eval('#speel', e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.top < 500; }), 'bovenaan je look brengt één tik je bij het spelen');

  // Spelen zonder eerst iets te kiezen: het stuk van vandaag blijft, tot je het loslaat.
  const klaar = () => p.waitForFunction(() => !document.querySelector('#liever').dataset.bezig && document.querySelector('#speel') && !/Even zoeken/.test(document.querySelector('#speel').textContent));
  const chip = async w => { await p.click(`#speel [data-w="${w}"]`); await klaar(); };
  const aan = () => p.$$eval('#speel .chip.aan', x => x.map(e => e.dataset.w));
  const vast = await p.$eval('.speel-vast', x => x.textContent.match(/^Je (.*) blijft\./)[1]);
  ok(eerste.includes(vast), 'er staat bij welk stuk blijft', vast);
  const uit = { ja: 0, fout: [] };
  for (const w of ['accent', 'tonsurton', 'accent', 'cosy', 'cosy', '@proef']) {
    const voor = await look(), was = await aan(); await chip(w);
    const nu = await aan(), zin = await p.textContent('[data-speelzin]');
    if (/lukt bij dit weer niet/.test(zin)) { if (await look() !== voor || nu.join() !== was.join() || !/Zet het stuk los/.test(zin)) uit.fout.push(w); }
    else if (nu.length) { uit.ja++; if (!(await look()).includes(vast)) uit.fout.push(w); }
    else if (await look() !== eerste) uit.fout.push('uit ' + w);
  }
  ok(uit.ja && !uit.fout.length, 'meteen spelen: je stuk blijft erin, of hij zegt eerlijk dat het niet lukt', JSON.stringify(uit));
  await p.click('.speel-vast'); await klaar();
  ok(/Alles mag anders/.test(await p.textContent('.speel-vast')), 'los te zetten');
  if (!(await aan()).includes('@proef')) await chip('@proef');
  ok((await aan()).includes('@proef') && /Zoals Proef/.test(await p.textContent('[data-waaromdit]')), 'los: een look zoals je influencer', JSON.stringify(await aan()));
  await p.click('#speel [data-in="terug"]'); await p.waitForTimeout(200);
  ok(await look() === eerste && !(await aan()).length, 'terug: je eerste look, niets aangetikt');
  ok(JSON.stringify(await drie()) === JSON.stringify(d1), 'Of liever blijft hetzelfde terwijl je speelt');

  const stuk = await p.$eval('.liever [data-in="1"] span', x => x.firstChild.textContent.replace('Met je ', '').replace('…', '').slice(0, 14));
  await tik(1);
  const l1 = await look();
  ok(l1 !== eerste && l1.includes(stuk), 'met je stuk: het zit erin', stuk + ' / ' + l1);
  await p.click('#liever [data-in="1"]'); await p.waitForTimeout(200);
  ok(await look() !== l1 && (await look()).includes(stuk), 'nog eens tikken: een andere look met dat stuk');
  ok(JSON.stringify(await drie()) === JSON.stringify(d1), 'de drie blijven staan terwijl je kijkt');
  const voorNee = await look();
  await p.click('#vandaag [data-v="nee"]'); await p.waitForTimeout(200);
  ok(await look() !== voorNee && (await look()).includes(stuk), 'nee: de volgende in dezelfde richting');

  // Verder spelen: het stuk blijft vast, kleur en stijl tik je erbij.
  const speel = async w => {
    await p.click(`#speel [data-w="${w}"]`);
    await p.waitForFunction(() => !document.querySelector('#liever').dataset.bezig && document.querySelector('#speel') && !/Even zoeken/.test(document.querySelector('#speel').textContent));
    return { aan: await p.$$eval('#speel .chip.aan', x => x.map(e => e.dataset.w)), look: await look(), zin: await p.textContent('[data-speelzin]'), dood: await p.$$eval('#speel .lukt-niet', x => x.map(e => e.dataset.w)) };
  };
  ok((await p.$$('#vandaag [data-samen] .samen-balk i')).length >= 2 && !(await p.$eval('#vandaag [data-samen]', e => e.open)), 'onder de look staat of het samen klopt, dicht');
  await p.click('#vandaag [data-samen] summary');
  const uitleg = await p.textContent('#vandaag [data-samen]');
  ok(['Kleur', 'Stijl', 'Vorm'].every(k => uitleg.includes(k)) && /[0-9]+%/.test(uitleg), 'open: kleur met aandeel, stijl en vorm');
  ok((await p.$$('#speel .chip')).length === 12, 'spelen: zes kleurmanieren, vijf sferen en je influencer');
  const tel = { ja: 0, nee: 0, fout: [] };
  for (const w of ['mono', 'tonsurton', 'accent', 'analoog', 'split', 'colorblock']) {
    const voor = await look(), u = await speel(w);
    if (u.aan.includes(w)) { tel.ja++; if (!u.look.includes(stuk) || u.zin) tel.fout.push(w); }
    else { tel.nee++; if (u.look !== voor || !/lukt bij dit weer niet mooi/.test(u.zin) || !u.dood.includes(w)) tel.fout.push(w); }
  }
  ok(tel.ja && !tel.fout.length, 'een kleurmanier: met je stuk erin, of eerlijk dat het niet lukt', JSON.stringify(tel));
  const nuAan = await p.$$eval('#speel .chip.aan', x => x.map(e => e.dataset.w));
  if (nuAan[0] !== 'accent') await speel('accent');
  const cosy = await speel('cosy');
  ok(cosy.aan.join() === 'accent,cosy' && cosy.look.includes(stuk) && /Neutraal \+ accent en Comfy/.test(await p.textContent('[data-waaromdit]')), 'kleur en stijl samen', JSON.stringify(cosy));
  if (process.env.FOTO2) await p.screenshot({ path: process.env.FOTO2, fullPage: true });
  await p.click('#liever [data-in="volgende"]'); await p.waitForTimeout(200);
  const nog = await look();
  ok(nog !== cosy.look && nog.includes(stuk) && (await p.$$('#speel .chip.aan')).length === 2, 'nog zo een: een andere look, zelfde keuze');
  await speel('accent');
  const los = await speel('cosy');
  ok(!los.aan.length && los.look.includes(stuk) && los.look === l1, 'weer uitgetikt: gewoon met je stuk', JSON.stringify(los));

  await tik(0);
  ok((await aan()).join() === '@proef' && !(await p.$('.speel-vast')), 'bij een stijl staat die al aan in het rijtje');
  ok(/Zoals Proef/.test(await p.textContent('[data-waaromdit]')), 'in een stijl: dat staat erboven');
  await p.waitForTimeout(4000);   // de kleur wordt op de achtergrond geprobeerd
  await tik(2);
  ok((await staat()).ingangen.stuk === 1 && (await staat()).ingangen['stijl:proef'] === 1, 'hij onthoudt wat je aantikt', JSON.stringify((await staat()).ingangen));
  await p.click('#liever [data-in="terug"]'); await p.waitForTimeout(200);
  ok(await look() === eerste, 'terug naar je eerste look');
  await p.click('#liever [data-in="ronde"]'); await p.waitForTimeout(200);
  const d2 = await drie();
  ok(d2[1] !== d1[1] && d2[2] !== d1[2] && await look() === eerste, 'andere drie: nieuwe ingangen, je look blijft', JSON.stringify(d2));
  await b.close(); server.close(); process.exit(fout ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
