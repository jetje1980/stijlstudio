// "Lauren ziet de foto's niet. Ook kan ze nu nog bij de rest van de app.
//  Zet er een inlog op met wachtwoord."
// De echte functie (supabase/functions/lauren) draait hier niet; de nagebootste
// doet hetzelfde. node tests/slot.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const gevraagd = [];
const server = http.createServer((q, r) => {
  gevraagd.push(q.url);
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8787, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0;
const ok = (c, t, extra) => { console.log((c ? '✓ ' : '✗ ') + t + (!c && extra ? '  → ' + extra : '')); if (!c) fout++; };
const BASIS = JSON.stringify(Object.fromEntries(['kast', 'rapport', 'kennis', 'outfits', 'rapport-outfits'].map(n => [n, JSON.parse(fs.readFileSync(path.join(root, 'data', n + '.json')))])));
const basisVragen = [];
let basisStaat = true;
// Een echte hostnaam, want op 127.0.0.1 staat het slot open.
const SITE = 'http://stijl.test:8787/';

(async () => {
  const b = await chromium.launch({ args: ['--host-resolver-rules=MAP stijl.test 127.0.0.1'] });
  let laurenWw = 'geheim-l', online = true, bewaarLukt = true;
  const bewaard = [];
  const opServer = [{ id: 'lauren-1', naam: 'Roze trui', maat: '152', soort: 'trui', kleur: 'roze', foto: 'https://res.cloudinary.com/x/image/upload/v1/a.jpg' }];
  const toestel = async () => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await c.newPage();
    p.fouten = []; p.on('pageerror', e => p.fouten.push(e.message));
    p.on('dialog', d => d.accept());
    await p.route(/^https?:\/\/(?!stijl\.test)/, r => r.abort());
    const json = (r, b, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(b) });
    await p.route(/functions\/v1\/lauren/, r => {
      if (!online) return r.abort();
      if (r.request().method() === 'OPTIONS') return json(r, {});
      const v = JSON.parse(r.request().postData());
      if (v.actie && bewaarLukt) { if (v.actie === 'stuk') opServer.push(v.stuk); else if (v.actie === 'fotos') (opServer.find(x => x.id === v.id) || {}).fotos = v.fotos; else Object.assign(opServer.find(x => x.id === v.id), { teKlein: v.teKlein, waar: v.waar, gekozen: { door: 'Lauren', op: '2026-12-26' } }); }
      if (v.actie) { bewaard.push(v); return bewaarLukt ? json(r, { ok: true }) : json(r, { fout: 'x' }, 502); }
      return v.wachtwoord === laurenWw
        ? json(r, { stukken: opServer })
        : json(r, { fout: 'Dat wachtwoord klopt niet.' }, 401);
    });
    await p.route(/functions\/v1\/griette-prive/, r => {
      if (r.request().method() === 'OPTIONS') return json(r, {});
      return r.request().headers()['x-griette-wachtwoord'] === 'geheim-jet' ? (r.request().postDataJSON().key === 'stijlstudio-basis' && basisVragen.push(1), json(r, { value: r.request().postDataJSON().key === 'stijlstudio-basis' && basisStaat ? BASIS : null })) : json(r, { fout: 'Geen toegang tot deze opslag.' }, 401);
    });
    p.map = await require('./fotomap.cjs')(p, ['griette-lauren/griette_oud']);
    return p;
  };
  const erin = async (p, w) => { await p.fill('#slot-ww', w); await p.click('#slot-ok'); };

  // Een vreemd toestel
  let p = await toestel();
  gevraagd.length = 0;
  await p.goto(SITE + '#kast'); await p.waitForSelector('#slot-ww');
  ok(!(await p.isVisible('.tabs')), 'zonder wachtwoord: geen menu');
  ok(await p.$('.tegel') === null, 'en geen kast, ook niet via een directe link');
  ok(!gevraagd.some(u => /data\//.test(u)), 'de kast wordt niet eens geladen', gevraagd.join(' '));
  await erin(p, 'zomaar iets'); await p.waitForFunction(() => /klopt niet/.test(document.querySelector('#slot-st').textContent));
  ok(!(await p.evaluate(() => localStorage.getItem('stijlstudio-wachtwoord'))), 'fout wachtwoord: niet binnen, en niet bewaard');

  // Lauren
  await erin(p, 'geheim-l'); await p.waitForSelector('#l-raster .tegel');
  ok(/Roze trui/.test(await p.textContent('#l-raster')), 'Lauren ziet haar stukken');
  ok(/a\.jpg/.test(await p.$eval('#l-raster img', x => x.src)), 'met foto');
  ok(!(await p.isVisible('.tabs')) && await p.$('main a[href="#kast"]') === null, 'zonder weg naar de rest');
  ok(await p.$('#l-ww') === null, 'en zonder het wachtwoord te kunnen veranderen');
  ok(/＋ foto/.test(await p.textContent('#l-raster .tegel')) && await p.isVisible('#l-nieuw'), "op de pagina zelf staat dat ze foto's en stukken kan toevoegen");
  await p.click('#l-raster .tegel'); await p.waitForSelector('.blad h2');
  ok(await p.$('.blad [data-a="bewerk"]') === null, 'naam en maat aanpassen doet Jet');
  // Wel haar foto's: via de knop, met een nagebootste Cloudinary.
  const jpg = { name: 's.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64') };
  await p.setInputFiles('.blad [data-fsoort="gedragen"]', [jpg, jpg]);
  await p.waitForFunction(() => document.querySelectorAll('.extra-fotos figure').length === 3, null, { timeout: 8000 }).catch(() => {});
  const laatst = bewaard[bewaard.length - 1] || { fotos: [] };
  ok(p.map.vragen.length && p.map.vragen.every(v => v.lauren === 'geheim-l' && !v.kop['x-griette-wachtwoord']), "foto's vraagt ze met haar eigen wachtwoord");
  ok(p.map.uploads.length === 2 && laatst.fotos.every(f => /^kluis:griette-lauren\//.test(f.url)), 'en ze gaan naar haar map in de afgesloten opslag', p.map.uploads.join());
  ok(laatst.id === 'lauren-1' && laatst.fotos.length === 2 && laatst.fotos.every(f => f.soort === 'gedragen'), "maar ze kan er zelf spiegelselfies bij zetten", JSON.stringify(bewaard));
  await p.click('.blad-dicht'); await p.waitForTimeout(400);
  // Een nieuw stuk, en dat staat ook op een ander toestel.
  bewaard.length = 0;
  await p.click('#l-nieuw'); await p.fill('#l-naam', 'Blauwe jas'); await p.selectOption('#l-soort', 'jas');
  await p.setInputFiles('#l-foto', jpg); await p.waitForFunction(() => /klaar/.test(document.querySelector('#l-st').textContent));
  await p.click('#l-ok'); await p.waitForSelector('.blad [data-fsoort]'); await p.waitForTimeout(400);
  ok(bewaard.length === 1 && bewaard[0].actie === 'stuk' && bewaard[0].stuk.naam === 'Blauwe jas', 'een nieuw stuk gaat naar de server', JSON.stringify(bewaard));
  const q = await toestel();
  await q.goto(SITE); await q.waitForSelector('#slot-ww'); await erin(q, 'geheim-l'); await q.waitForSelector('#l-raster .tegel');
  ok(/Blauwe jas/.test(await q.textContent('#l-raster')), 'en staat ook op haar andere toestel');
  await q.click('#l-raster .tegel:has-text("Roze trui")'); await q.waitForSelector('.extra-fotos figure');
  ok((await q.$$('.extra-fotos figure')).length === 3, "net als de foto's die ze toevoegde");
  await q.context().close();
  await p.click('.blad-dicht'); await p.waitForTimeout(400);
  bewaarLukt = false;
  await p.click('#l-nieuw'); await p.fill('#l-naam', 'Mislukt'); await p.click('#l-ok'); await p.waitForTimeout(500);
  ok(!/Mislukt/.test(await p.textContent('#l-raster')), 'lukt bewaren niet, dan staat het stuk er ook niet');
  bewaarLukt = true; bewaard.length = 0;
  for (const h of ['#kast', '#outfits', '#stijl', '#vandaag']) {
    await p.goto(SITE + '?h=' + h.slice(1) + h); await p.waitForSelector('#l-raster .tegel');
    ok(await p.$eval('h1', x => x.textContent) === 'Lauren' && !(await p.isVisible('.tabs')), h + ' brengt haar ook op haar eigen pagina');
  }
  // Dezelfde keuzes als Jet, en altijd terug.
  const kiest = async k => { await p.click('#l-raster .tegel:has-text("Roze trui")'); await p.click(`.blad [data-a="${k}"]`); await p.waitForTimeout(500); };
  await kiest('vinted');
  ok(JSON.stringify(bewaard.map(({ wachtwoord, ...r }) => r)) === JSON.stringify([{ actie: 'keuze', id: 'lauren-1', teKlein: false, waar: 'vinted' }]), 'naar Vinted: alleen die keuze gaat naar de server', JSON.stringify(bewaard));
  ok(!/Roze trui/.test(await p.textContent('#l-raster')), 'en het stuk is uit haar kast');
  await p.reload(); await p.waitForSelector('#l-raster .tegel'); await p.click('[data-w="vinted"]');
  ok(/Roze trui/.test(await p.textContent('#l-raster')), 'na opnieuw openen staat het nog bij Vinted');
  bewaarLukt = false; await kiest('terug');
  await p.click('[data-w="vinted"]');
  ok(/Roze trui/.test(await p.textContent('#l-raster')), 'lukt terugzetten niet, dan blijft het bij Vinted staan');
  bewaarLukt = true; await kiest('terug');
  ok(/Roze trui/.test(await p.textContent('#l-raster')) && await p.$('[data-w="vinted"]') === null, 'en anders hangt het weer in de kast');
  bewaard.length = 0;
  // Foto's erbij: alleen dat veld van dat stuk gaat naar de server.
  const probeer = () => p.evaluate(async () => {
    const { laurenApp } = await import('./app/slot.js');
    const st = [{ id: 'lauren-1', naam: 'Roze trui' }, { id: 'lauren-2', naam: 'Jas' }];
    let hertekend = 0;
    const a = laurenApp(st, 'geheim-l', () => hertekend++);
    a.bij(s => { s.lauren.stukken[0].naam = 'Anders'; (s.lauren.stukken[0].fotos ||= []).push({ id: 'f1', url: 'https://res.cloudinary.com/dhggari0g/x.jpg', soort: 'spiegel' }); });
    await new Promise(k => setTimeout(k, 400));
    return { fotos: st[0].fotos.length, hertekend };
  });
  let u = await probeer();
  ok(bewaard.length === 1 && bewaard[0].id === 'lauren-1' && bewaard[0].fotos.length === 1 && !('naam' in bewaard[0]) && u.fotos === 1, 'Lauren kan een foto bij een stuk zetten, en verder niets', JSON.stringify(bewaard));
  bewaarLukt = false; u = await probeer();
  ok(u.fotos === 0 && u.hertekend === 1, 'lukt bewaren niet, dan doet haar scherm ook niet alsof', JSON.stringify(u));
  await p.reload(); await p.waitForSelector('#l-raster .tegel');

  online = false; await p.reload(); await p.waitForSelector('#l-raster .tegel');
  ok(true, 'zonder internet staat haar laatste lijst er nog');
  online = true; laurenWw = 'nieuw'; await p.reload(); await p.waitForSelector('#slot-ww');
  ok(/veranderd/.test(await p.textContent('#slot-st')), 'nieuw wachtwoord: opnieuw inloggen');
  ok(p.fouten.length === 0, 'geen fouten', p.fouten.join(' | '));

  // Jet
  p = await toestel();
  await p.goto(SITE); await p.waitForSelector('#slot-ww');
  gevraagd.length = 0;
  await erin(p, 'geheim-jet'); await p.waitForSelector('#vandaag .stuk', { timeout: 15000 });
  ok(await p.isVisible('.tabs'), 'Jet komt met haar eigen wachtwoord in de hele app');
  await p.reload(); await p.waitForSelector('#vandaag .stuk');
  ok(p.map.vragen.length === 1 && p.map.vragen[0].kop['x-griette-wachtwoord'] === 'geheim-jet', "en haar foto's komen met haar wachtwoord, één keer opgehaald", String(p.map.vragen.length));
  ok(await p.$('#slot-ww') === null, 'en hoeft het maar één keer in te vullen');
  ok(!gevraagd.some(u => /data\/|rapport\//.test(u)), 'niets van haar kast of rapport komt van de site zelf', gevraagd.join(' '));
  ok(basisVragen.length === 1, 'haar kast komt van achter het slot, daarna uit de kopie op haar toestel', String(basisVragen.length));
  await p.goto(SITE + '?k=2#kast'); await p.waitForSelector('.raster .tegel');
  await p.evaluate(() => { const k = JSON.parse(localStorage.getItem('stijlstudio-basisgegevens')); k.sinds = 0; k.b.kast = k.b.kast.slice(0, 5); localStorage.setItem('stijlstudio-basisgegevens', JSON.stringify(k)); });
  await p.reload();
  ok(await p.waitForFunction(() => document.querySelectorAll('.raster .tegel').length > 5, null, { timeout: 8000 }).then(() => true, () => false), 'een oude kopie wordt vanzelf bijgewerkt');
  // Staat de kast er niet, dan een duidelijke melding en geen leeg scherm.
  basisStaat = false;
  const z = await toestel();
  await z.goto(SITE); await z.waitForSelector('#slot-ww'); await erin(z, 'geheim-jet');
  ok(await z.waitForSelector('.leeg-melding', { timeout: 8000 }).then(async x => /kon niet starten/.test(await x.textContent()), () => false), 'zonder basisgegevens zegt de app dat');
  await z.context().close(); basisStaat = true;
  await p.goto(SITE + '?k=1#stijl/kennis'); await p.waitForSelector('#ww-toon');
  ok(!(await p.textContent('#scherm')).includes('geheim-jet'), 'haar wachtwoord staat niet zomaar in beeld');
  await p.click('#ww-toon');
  ok(await p.textContent('#ww-zicht') === 'geheim-jet', 'maar ze kan het wel opvragen');
  await p.click('#ww-toon');
  ok(!(await p.textContent('#scherm')).includes('geheim-jet'), 'en weer verbergen');
  await p.click('.tabs a[data-tab="kast"]'); await p.click('a[href="#kast/lauren"]');
  await p.click('summary:has-text("Zo komt Lauren erin")'); await p.fill('#l-ww', 'zeester'); await p.click('#l-ww-ok');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('stijlstudio-v2')).lauren.wachtwoord) === 'zeester', 'Jet kan Laurens wachtwoord veranderen');
  ok(p.fouten.length === 0, 'geen fouten', p.fouten.join(' | '));

  await b.close(); server.close();
  console.log(fout ? '\n' + fout + ' fout' : '\nalles goed');
  process.exit(fout ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
