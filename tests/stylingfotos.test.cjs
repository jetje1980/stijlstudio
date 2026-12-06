// "ja doe die foto mee naar de stylist en vermeld er dan bij dat het geld kost"
//
// Drie dingen moeten waar zijn: de foto's gaan echt mee in de aanvraag, er
// staat bij wat het kost, en je kunt het uitzetten.
// node tests/stylingfotos.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8779, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0;
const ok = (c, t, extra) => { console.log((c ? '✓ ' : '✗ ') + t + (!c && extra ? '  → ' + extra : '')); if (!c) fout++; };
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
const antwoord = t => JSON.stringify({ content: [{ type: 'text', text: t }] });
const WAAROM = '{"naam":"Zondag in de stad","waarom":"De rustige basis laat het accent spreken.","tip":"Stop de trui half in."}';

// Een voorstelkaart heeft geen item-id's in de DOM (de stukken dragen hun slot,
// niet hun id). Dus hangen de foto's aan élk stuk in de kast: dan heeft het
// voorstel ze, wat de motor ook kiest. Elk stuk krijgt één nuttige foto en één
// detailfoto, zodat de test ook ziet wat er NIET mee hoort te gaan.
const KAST = JSON.parse(fs.readFileSync(path.join(root, 'data/kast.json'), 'utf8'));

function staatMetFotos() {
  const items = {};
  KAST.forEach((i, n) => {
    const soort = n % 2 === 0 ? 'gestyled' : 'gedragen';
    items[i.id] = { fotos: [
      { id: 'f-' + n, url: `https://res.cloudinary.com/dhggari0g/image/upload/v1/${soort}-${n}.jpg`, soort },
      { id: 'd-' + n, url: `https://res.cloudinary.com/dhggari0g/image/upload/v1/detail-${n}.jpg`, soort: 'detail' },
    ] };
  });
  return JSON.stringify({ versie: 1, bijgewerkt: Date.now(), items, nieuw: [], weg: [], outfits: [],
    mappen: null, gedragen: {}, geheugen: {}, tassen: [], kennis: [], inspo: [], gekocht: [],
    instel: { stylingfotos: true } });
}

async function nieuweApp(b, lokaal, vragen) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.route(/functions\/v1\/claude/, async r => {
    vragen.push(JSON.parse(r.request().postData()));
    await r.fulfill({ status: 200, contentType: 'application/json', body: antwoord(WAAROM) });
  });
  await p.route(/functions\/v1\/griette-prive/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await p.route(/res\.cloudinary\.com/, r => r.fulfill({ status: 200, contentType: 'image/jpeg', body: JPG }));
  if (lokaal) await p.addInitScript(s => { try { localStorage.setItem('stijlstudio-v2', s); } catch (e) {} }, lokaal);
  return { p, errs };
}

(async () => {
  const b = await chromium.launch();

  // 1. Met de schakelaar aan: de foto's gaan mee.
  {
    const vragen = [];
    const { p, errs } = await nieuweApp(b, staatMetFotos(), vragen);
    await p.goto('http://127.0.0.1:8779/#outfits/maak');
    await p.waitForSelector('#voorstellen .kaart', { timeout: 20000 });
    await p.click('#voorstellen .kaart:first-child [data-a="ai"]');
    await p.waitForTimeout(1200);
    const v = vragen[vragen.length - 1];
    const beelden = v.messages[0].content.filter(c => c.type === 'image');
    ok(beelden.length >= 1, 'er gaan beelden mee in de aanvraag', String(beelden.length));
    ok(beelden.length <= 3, 'hoogstens drie, want elke foto kost geld', String(beelden.length));
    ok(beelden.every(x => x.source.type === 'url'), 'als link, niet als megabytes base64', JSON.stringify(beelden.map(x => x.source.type)));
    ok(beelden.every(x => /c_limit,w_1200,h_1200/.test(x.source.url)),
      'verkleind naar 1200, waar de prijs op gerekend is', JSON.stringify(beelden.map(x => x.source.url.slice(40, 80))));
    const urls = beelden.map(x => x.source.url).join(' ');
    ok(beelden.length === 3, 'precies drie: de bovengrens wordt gehaald', String(beelden.length));
    ok(/gestyled|gedragen/.test(urls), 'de nuttige soorten gaan mee', urls);
    ok(!/detail-/.test(urls), 'een detailfoto van een stiksel niet — die helpt hier niet', urls);

    const tekst = v.messages[0].content.filter(c => c.type === 'text').map(c => c.text).join(' ');
    ok(/foto/.test(tekst) && /volgorde/.test(tekst), 'de stylist hoort welke foto bij welk stuk hoort', tekst.slice(-400));
    ok(/geen foto van deze outfit samen/.test(tekst),
      'en dat het losse stukken zijn, dus geen uitspraak over het geheel alsof hij dat zag', tekst.slice(-300));

    const p2 = await p.$eval('#voorstellen .kaart:first-child [data-waarom]', x => x.textContent);
    ok(/Zondag in de stad/.test(p2), 'het antwoord komt gewoon in beeld', p2.slice(0, 60));
    ok(/dollarcent/.test(p2), 'met wat het kostte erbij', p2.slice(-120));
    ok(/zag je foto/.test(p2), 'en welke foto\'s hij zag', p2.slice(-160));
    ok(errs.length === 0, 'geen fouten', errs.join(' | '));
    await p.close();
  }

  // 2. Met de schakelaar uit: geen foto's, en geen kosten.
  {
    const vragen = [];
    const uit = JSON.parse(staatMetFotos());
    uit.instel.stylingfotos = false;
    const { p } = await nieuweApp(b, JSON.stringify(uit), vragen);
    await p.goto('http://127.0.0.1:8779/#outfits/maak');
    await p.waitForSelector('#voorstellen .kaart', { timeout: 20000 });
    await p.click('#voorstellen .kaart:first-child [data-a="ai"]');
    await p.waitForTimeout(1200);
    const v = vragen[vragen.length - 1];
    ok(v.messages[0].content.filter(c => c.type === 'image').length === 0, 'geen beelden mee');
    const tekst = v.messages[0].content.map(c => c.text || '').join(' ');
    ok(!/volgorde/.test(tekst), 'en geen tekst over foto\'s die er niet zijn');
    const p2 = await p.$eval('#voorstellen .kaart:first-child [data-waarom]', x => x.textContent);
    ok(!/dollarcent/.test(p2), 'en geen kostenmelding', p2.slice(-80));
    await p.close();
  }

  // 3. De schakelaar staat in de app, met de prijs erbij, en werkt.
  {
    const vragen = [];
    const { p } = await nieuweApp(b, staatMetFotos(), vragen);
    await p.goto('http://127.0.0.1:8779/#stijl/kennis');
    await p.waitForSelector('#sf', { timeout: 15000 });
    const kaart = await p.evaluate(() => document.querySelector('.kaart:has(#sf)').textContent.replace(/\s+/g, ' '));
    ok(/Dat kost geld/.test(kaart), 'er staat dat het geld kost', kaart.slice(0, 80));
    ok(/dollarcent/.test(kaart), 'met een bedrag', kaart.slice(0, 400));
    ok(/1\.800 tokens/.test(kaart) && /\$2 per miljoen/.test(kaart),
      'en waar dat bedrag uit komt, zodat je het kunt narekenen', kaart.slice(0, 500));
    ok(await p.isChecked('#sf'), 'hij staat aan, want zij vroeg erom');
    await p.uncheck('#sf');
    await p.waitForTimeout(400);
    const na = await p.evaluate(() => JSON.parse(localStorage.getItem('stijlstudio-v2')).instel.stylingfotos);
    ok(na === false, 'uitzetten wordt bewaard', String(na));
    await p.close();
  }

  // 4. Zonder extra foto's verandert er niets aan de oude werking.
  {
    const vragen = [];
    const { p, errs } = await nieuweApp(b, null, vragen);
    await p.goto('http://127.0.0.1:8779/#outfits/maak');
    await p.waitForSelector('#voorstellen .kaart', { timeout: 20000 });
    await p.click('#voorstellen .kaart:first-child [data-a="ai"]');
    await p.waitForTimeout(1200);
    const v = vragen[vragen.length - 1];
    ok(v.messages[0].content.filter(c => c.type === 'image').length === 0, 'geen beelden als er geen foto\'s zijn');
    const p2 = await p.$eval('#voorstellen .kaart:first-child [data-waarom]', x => x.textContent);
    ok(/Zondag in de stad/.test(p2), 'en "Waarom?" werkt gewoon', p2.slice(0, 50));
    ok(errs.length === 0, 'geen fouten', errs.join(' | '));
    await p.close();
  }

  await b.close();
  server.close();
  console.log(fout ? '\n' + fout + ' fout' : '\nalles goed');
  process.exit(fout ? 1 : 0);
})();
