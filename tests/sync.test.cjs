// "ik weet mn wachtwoord niet en ik wil alle items op de opslag ipv op mn
//  telefoon"
//
// Hier zat een val: zodra je een wachtwoord invulde, duwde de app dit toestel
// over de opslag heen zonder te kijken wat daar stond. Is je telefoon
// leeggelopen en staat de opslag nog vol, dan was die vol wég.
// node tests/sync.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8771, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0;
const ok = (c, t, extra) => { console.log((c ? '✓ ' : '✗ ') + t + (!c && extra ? '  → ' + extra : '')); if (!c) fout++; };

// Een opslag die leeft: hij houdt vast wat de app erin schrijft, zodat de test
// kan zien of er iets overschreven is.
function maakPoort(beginwaarde) {
  const p = { waarde: beginwaarde, schrijfacties: 0, leesacties: 0, ww: [] };
  p.route = async r => {
    const body = JSON.parse(r.request().postData() || '{}');
    p.ww.push(r.request().headers()['x-griette-wachtwoord'] || '');
    if (body.actie === 'lees') { p.leesacties++; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ value: p.waarde }) }); }
    if (body.actie === 'schrijf') { p.schrijfacties++; p.waarde = body.value; return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); }
    return r.fulfill({ status: 400, contentType: 'application/json', body: '{"fout":"onbekende actie"}' });
  };
  return p;
}

// Een staat zoals de app hem bewaart, met telbare dingen erin.
const staat = (n, bijgewerkt, extra = {}) => JSON.stringify({
  versie: 1, bijgewerkt,
  items: Object.fromEntries(Array.from({ length: n }, (_, i) => ['it-' + i, { nagekeken: true }])),
  nieuw: [], weg: [], outfits: [], mappen: null, gedragen: {}, geheugen: {},
  tassen: [], kennis: [], inspo: [], gekocht: [], ...extra,
});

async function nieuweApp(b, poort, lokaal) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.route(/functions\/v1\/griette-prive/, poort.route);
  await p.route(/functions\/v1\/claude/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: '{}' }] }) }));
  await p.addInitScript(([s, w]) => {
    try {
      if (s) localStorage.setItem('stijlstudio-v2', s);
      if (w) localStorage.setItem('stijlstudio-wachtwoord', w);
    } catch (e) {}
  }, [lokaal.staat || '', lokaal.ww || '']);
  await p.goto('http://127.0.0.1:8771/#stijl/kennis');
  // Het wachtwoord is nu de terugvaloptie en zit in een dichtgeklapt vak:
  // inloggen met een mailtje staat voorop. Hier gaat het om die oude weg, dus
  // eerst openklappen.
  await p.waitForSelector('#ww', { state: 'attached', timeout: 15000 });
  await p.evaluate(() => { const d = document.querySelector('#ww').closest('details'); if (d) d.open = true; });
  await p.waitForSelector('#ww', { timeout: 15000 });
  return { p, errs };
}

(async () => {
  const b = await chromium.launch();

  // 1. Het geval van vandaag: de opslag staat vol, deze telefoon is leeg.
  {
    const poort = maakPoort(staat(146, 1761650721338));
    const { p, errs } = await nieuweApp(b, poort, { staat: '' });
    const voor = poort.waarde;
    await p.fill('#ww', 'nieuwwachtwoord');
    await p.click('#ww-ok');
    await p.waitForTimeout(600);
    const st = await p.$eval('#ww-st', x => x.textContent);
    ok(/wachtwoord werkt/.test(st), 'het zegt dat het wachtwoord werkt', st);
    ok(/kijk eerst/.test(st), 'en dat je eerst moet kijken welke kant meer heeft', st);
    ok(poort.schrijfacties === 0, 'er is nog NIETS naar de opslag geschreven', poort.schrijfacties + ' schrijfacties');
    ok(poort.waarde === voor, 'de opslag staat er nog precies zo');

    const keus = await p.$eval('#ww-keus', x => x.textContent);
    ok(/Op dit toestel/.test(keus) && /In de opslag/.test(keus), 'beide kanten staan naast elkaar', keus.slice(0, 120));
    ok(/146 stukken/.test(keus), 'met hoeveel er in de opslag staat', keus.slice(0, 200));
    ok(/laatst gewijzigd/.test(keus), 'en wanneer het voor het laatst veranderde');
    ok(/overschrijft de andere kant/.test(keus), 'met de waarschuwing wat kiezen doet');
    const knoppen = await p.$$eval('#ww-keus .knop', xs => xs.map(x => x.textContent));
    ok(knoppen.length === 2, 'twee knoppen: elke kant apart', JSON.stringify(knoppen));
    ok(errs.length === 0, 'geen fouten', errs.join(' | '));
    await p.close();
  }

  // 2. "De opslag wint" haalt haar 146 stukken terug.
  {
    const poort = maakPoort(staat(146, 1761650721338));
    const { p } = await nieuweApp(b, poort, { staat: '' });
    await p.fill('#ww', 'ww'); await p.click('#ww-ok'); await p.waitForTimeout(600);
    p.on('dialog', d => d.accept());
    await p.click('#sy-omlaag');
    await p.waitForTimeout(1200);
    const n = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('stijlstudio-v2')).items).length);
    ok(n === 146, 'de 146 stukken uit de opslag staan nu op dit toestel', String(n));
    ok(poort.schrijfacties === 0, 'en er is niets overschreven in de opslag', String(poort.schrijfacties));
    await p.close();
  }

  // 3. "Dit toestel wint" doet het andersom, maar alleen na bevestigen.
  {
    const poort = maakPoort(staat(146, 1761650721338));
    const { p } = await nieuweApp(b, poort, { staat: staat(3, Date.now()) });
    await p.fill('#ww', 'ww'); await p.click('#ww-ok'); await p.waitForTimeout(600);
    // Eerst weigeren: dan hoort er niets te gebeuren.
    p.once('dialog', d => d.dismiss());
    await p.click('#sy-omhoog');
    await p.waitForTimeout(400);
    ok(poort.schrijfacties === 0, 'afwijzen van de vraag laat de opslag staan', String(poort.schrijfacties));
    p.on('dialog', d => d.accept());
    await p.click('#sy-omhoog');
    await p.waitForTimeout(800);
    // Eén of twee: de app zet bij het opstarten een wijziging in de wachtrij
    // (een eenmalige reparatie in de labels). Die wachtrij werd tegengehouden
    // zolang er niet gekozen was, en mag nu wél, dus kan er een tweede
    // schrijfactie met dezelfde inhoud achteraan komen. Dat is geen fout.
    ok(poort.schrijfacties >= 1, 'na bevestigen gaat het wel omhoog', String(poort.schrijfacties));
    const n = Object.keys(JSON.parse(poort.waarde).items).length;
    ok(n === 3, 'en dan staat er wat dit toestel had', String(n));
    await p.close();
  }

  // 4. Een lege opslag: dan valt er niets te verliezen en mag het gewoon omhoog.
  {
    const poort = maakPoort(null);
    const { p } = await nieuweApp(b, poort, { staat: staat(5, Date.now()) });
    await p.fill('#ww', 'ww'); await p.click('#ww-ok'); await p.waitForTimeout(900);
    const st = await p.$eval('#ww-st', x => x.textContent);
    ok(poort.schrijfacties >= 1, 'het gaat meteen omhoog', String(poort.schrijfacties));
    ok(/was leeg/.test(st), 'en er staat waarom dat mocht', st);
    const keus = await p.$eval('#ww-keus', x => x.textContent.trim());
    ok(keus === '', 'geen keuze nodig', keus);
    await p.close();
  }

  // 5. Een wijziging tijdens "twee versies" mag de opslag niet stil overschrijven.
  {
    const poort = maakPoort(staat(146, 1761650721338));
    const { p } = await nieuweApp(b, poort, { staat: staat(3, Date.now()), ww: 'ww' });
    await p.waitForTimeout(1500);
    const status = await p.$eval('#ww-st, .kaart', x => x.textContent);
    // Iets veranderen in de app en wachten tot de automatische sync zou gaan.
    await p.evaluate(() => {
      const m = document.querySelector('#ww');
      return m && true;
    });
    const voor = poort.waarde;
    await p.evaluate(async () => {
      const o = await import('/app/opslag.js');
      o.bij(s => { s.gekocht.push({ id: 'x', naam: 'test' }); });
    });
    await p.waitForTimeout(2500);
    ok(poort.waarde === voor, 'de opslag is niet stil overschreven', 'veranderd');
    const sy = await p.evaluate(async () => (await import('/app/opslag.js')).syncStatus);
    ok(/niet gekoppeld|twee versies/.test(sy), 'de status zegt dat er nog gekozen moet worden', sy);
    await p.close();
  }

  // 6. Normaal geval: de opslag is een eerdere versie van dit toestel. Dan
  //    gewoon doorwerken, zonder gezeur.
  {
    const nu = Date.now();
    const poort = maakPoort(staat(3, nu - 100000));
    const { p } = await nieuweApp(b, poort, { staat: staat(5, nu), ww: 'ww' });
    await p.waitForTimeout(1200);
    const sy = await p.evaluate(async () => (await import('/app/opslag.js')).syncStatus);
    ok(sy === 'gesynchroniseerd', 'die loopt zonder keuze door', sy);
    const voor = poort.schrijfacties;
    await p.evaluate(async () => {
      const o = await import('/app/opslag.js');
      o.bij(s => { s.gekocht.push({ id: 'x', naam: 'test' }); });
    });
    await p.waitForTimeout(2500);
    ok(poort.schrijfacties > voor, 'en een wijziging gaat gewoon naar de opslag', String(poort.schrijfacties));
    await p.close();
  }

  // 6b. Het gewoonste geval van allemaal: je hebt net gesynchroniseerd, dus
  //     beide kanten zijn precies gelijk. Dan moet een nieuw stuk er vanzelf
  //     heen. Dit ging mis: gelijk is niet "nieuwer", dus viel het in het
  //     vangnet voor twee uiteengelopen versies en stond de sync stil.
  {
    const zelfdeTijd = 1765000000000;
    const poort = maakPoort(staat(146, zelfdeTijd));
    const { p } = await nieuweApp(b, poort, { staat: staat(146, zelfdeTijd), ww: 'ww' });
    await p.waitForTimeout(1500);
    const sy = await p.evaluate(async () => (await import('/app/opslag.js')).syncStatus);
    ok(sy === 'gesynchroniseerd', 'allebei gelijk heet gewoon gesynchroniseerd', sy);
    const voor = poort.schrijfacties;
    await p.evaluate(async () => {
      const o = await import('/app/opslag.js');
      o.bij(s => { s.nieuw.push({ id: 'nieuw-stuk', naam: 'Roze Puma' }); });
    });
    await p.waitForTimeout(2500);
    ok(poort.schrijfacties > voor, 'een nieuw stuk gaat vanzelf naar de opslag', String(poort.schrijfacties));
    ok(/nieuw-stuk/.test(poort.waarde || ''), 'en staat er ook echt in',
      (poort.waarde || '').slice(0, 80));
    // En weghalen net zo goed.
    const voor2 = poort.schrijfacties;
    await p.evaluate(async () => {
      const o = await import('/app/opslag.js');
      o.bij(s => { s.weg.push('it-0'); });
    });
    await p.waitForTimeout(2500);
    ok(poort.schrijfacties > voor2, 'en een stuk weghalen ook', String(poort.schrijfacties));
    ok(/it-0/.test(JSON.parse(poort.waarde || '{}').weg ? JSON.stringify(JSON.parse(poort.waarde).weg) : ''),
      'het weggehaalde stuk staat als weggehaald in de opslag');
    await p.close();
  }

  // 7. Zonder wachtwoord zegt de app eerlijk waar je staat.
  {
    const poort = maakPoort(staat(146, 1761650721338));
    const { p } = await nieuweApp(b, poort, { staat: staat(3, Date.now()) });
    const sy = await p.evaluate(async () => (await import('/app/opslag.js')).syncStatus);
    ok(/alleen op dit toestel/.test(sy), 'status: alleen op dit toestel', sy);
    ok(/nog niet ingelogd/.test(sy), 'met de reden erbij', sy);
    const uitleg = await p.$eval('details:has(#ww)', x => x.textContent);
    ok(/niet meer\?/.test(uitleg) || /niet terug te halen/.test(uitleg), 'en hoe je een nieuw wachtwoord instelt', uitleg.slice(0, 200));
    ok(/niets mee kwijt/.test(uitleg), 'met de belofte dat je er niets mee kwijtraakt', uitleg.slice(0, 400));
    await p.close();
  }

  // 8. De app staat open, en ondertussen zet je stylist iets in de opslag.
  //    Daarna tik je zelf iets aan. Vroeger overschreef je telefoon dan wat de
  //    stylist erin zette; nu voegt hij het samen.
  {
    const t = 1766000000000;
    const begin = staat(5, t, { outfits: [{ id: 'oud', naam: 'Oud', items: [] }, { id: 'weg-ermee', naam: 'Mag weg', items: [] }] });
    const poort = maakPoort(begin);
    const { p, errs } = await nieuweApp(b, poort, { staat: begin, ww: 'ww' });
    await p.waitForTimeout(1500);
    // de stylist (andere kant) voegt een outfit toe en zet een maat bij een stuk
    const daar = JSON.parse(poort.waarde);
    daar.outfits.push({ id: 'van-stylist', naam: 'Kerstlook', items: ['it-1'] });
    daar.items['it-2'] = { nagekeken: true, maat: 'M' };
    daar.bijgewerkt = t + 5000;
    poort.waarde = JSON.stringify(daar);
    // jij, op je telefoon die nog open stond: een outfit erbij en een weg
    await p.evaluate(async () => {
      const o = await import('/app/opslag.js');
      o.bij(s => { s.outfits.push({ id: 'van-telefoon', naam: 'Mijn look', items: [] }); s.outfits = s.outfits.filter(x => x.id !== 'weg-ermee'); });
    });
    await p.waitForTimeout(2800);
    const nu = JSON.parse(poort.waarde);
    const ids = nu.outfits.map(o => o.id);
    ok(ids.includes('van-stylist'), 'de outfit van de stylist blijft staan', ids.join(','));
    ok(ids.includes('van-telefoon'), 'jouw nieuwe outfit staat er ook', ids.join(','));
    ok(!ids.includes('weg-ermee'), 'wat jij weghaalde blijft weg', ids.join(','));
    ok(nu.items['it-2'] && nu.items['it-2'].maat === 'M', 'de maat van de stylist is er nog');
    const lokaal = await p.evaluate(() => JSON.parse(localStorage.getItem('stijlstudio-v2')).outfits.map(o => o.id));
    ok(lokaal.includes('van-stylist'), 'en je telefoon heeft hem nu ook', lokaal.join(','));
    // Bij de volgende keer opstarten: online is gelijk aan wat de telefoon
    // laatst schreef, dus gewoon gesynchroniseerd.
    await p.reload(); await p.waitForTimeout(1500);
    const sy = await p.evaluate(async () => (await import('/app/opslag.js')).syncStatus);
    ok(sy === 'gesynchroniseerd', 'na opnieuw openen gewoon gesynchroniseerd', sy);
    ok(!errs.length, 'geen fouten', errs.join(' | '));
    await p.close();
  }

  // 9. Telefoon een tijd dicht geweest met een wijziging die nog niet online
  //    stond, en intussen veranderde de opslag: bij opstarten samenvoegen.
  {
    const t = 1767000000000;
    const begin = staat(5, t, { outfits: [{ id: 'a', naam: 'A', items: [] }] });
    const hier = JSON.parse(begin); hier.outfits.push({ id: 'hier', naam: 'Hier', items: [] }); hier.bijgewerkt = t + 1000;
    const daar = JSON.parse(begin); daar.outfits.push({ id: 'daar', naam: 'Daar', items: [] }); daar.bijgewerkt = t + 2000;
    const poort = maakPoort(JSON.stringify(daar));
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await p.route(/functions\/v1\/griette-prive/, poort.route);
    await p.addInitScript(([h, bs]) => { if (!sessionStorage.getItem('gezet')) { localStorage.setItem('stijlstudio-v2', h); localStorage.setItem('stijlstudio-v2-basis', bs); localStorage.setItem('stijlstudio-wachtwoord', 'ww'); sessionStorage.setItem('gezet', '1'); } }, [JSON.stringify(hier), begin]);
    await p.goto('http://127.0.0.1:8771/#kast'); await p.waitForTimeout(2500);
    const ids = JSON.parse(poort.waarde).outfits.map(o => o.id);
    ok(ids.includes('hier') && ids.includes('daar') && ids.includes('a'), 'bij opstarten allebei de kanten bewaard', ids.join(','));
    await p.close();
  }

  // 9. "alles moet in database staan en niet op telefoon alleen"
  {
    const nu = Date.now(), poort = maakPoort(staat(3, nu));
    const { p } = await nieuweApp(b, poort, { staat: staat(3, nu), ww: 'ww' });
    await p.waitForTimeout(2500);
    const o = f => p.evaluate(f);
    const zicht = v => p.evaluate(v => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    const online = () => JSON.parse(poort.waarde).gekocht.map(x => x.id).join();
    let hoe = r => r.abort();
    await p.route(/functions\/v1\/griette-prive/, r => hoe(r));
    await o(async () => (await import('/app/opslag.js')).bij(s => { s.gekocht.push({ id: 'offline' }); }));
    await p.waitForTimeout(2000);
    ok(/^nog niet online/.test(await o(async () => (await import('/app/opslag.js')).syncStatus)), 'zonder internet zegt hij dat het nog niet online staat');
    hoe = poort.route;
    await o(() => { window.dispatchEvent(new Event('online')); }); await p.waitForTimeout(800);
    ok(online() === 'offline', 'weer internet: het gaat vanzelf alsnog', online());
    await o(async () => (await import('/app/opslag.js')).bij(s => { s.gekocht.push({ id: 'weg' }); }));
    await zicht('hidden'); await p.waitForTimeout(500);
    ok(online() === 'offline,weg', 'app wegklappen stuurt het meteen', online());
    // Iets veranderen terwijl het vorige nog onderweg is.
    hoe = async r => { await new Promise(k => setTimeout(k, 700)); return poort.route(r); };
    await o(async () => { const m = await import('/app/opslag.js'); m.bij(s => { s.gekocht.push({ id: 'een' }); }); setTimeout(() => m.bij(s => { s.gekocht.push({ id: 'twee' }); }), 2500); });
    await p.waitForTimeout(7500);
    ok(online() === 'offline,weg,een,twee', 'een wijziging tijdens het versturen raakt niet kwijt', online());
    // Een ander toestel zet er iets bij; hier verschijnt het bij het openen.
    const v = JSON.parse(poort.waarde); v.gekocht.push({ id: 'laptop' }); v.bijgewerkt = Date.now(); poort.waarde = JSON.stringify(v);
    await o(() => { const e = Date.now.bind(Date); Date.now = () => e() + 60000; }); await zicht('visible'); await p.waitForTimeout(1800);
    ok((await o(async () => (await import('/app/opslag.js')).lees().gekocht.map(x => x.id).join())).endsWith('laptop'), 'wat op een ander toestel bij kwam, staat er bij het openen');
    await p.close();
  }

  await b.close();
  server.close();
  console.log(fout ? '\n' + fout + ' fout' : '\nalles goed');
  process.exit(fout ? 1 : 0);
})();
