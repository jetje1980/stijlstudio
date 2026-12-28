// In de stijl van een influencer: de knop, wat eraan klopt, de stylist die kiest,
// en je eigen tekst voor de stylist.
// node tests/stijl.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8797, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0;
const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) fout++; };
const RECEPT = { naam: 'Tessa', kern: 'Stoer shirt op ruime jeans.', prompt: 'PROMPT-VAN-JET', keur: 'KEUR-VAN-TESSA', printMix: true, tips: ['Gouden oorringen.'], draag: [{ zoek: [{ slot: ['onder'] }], hoe: 'PLOOIT-OP-DE-SCHOEN' }], kenmerken: [
  { naam: 'Ruime jeans', moet: true, zoek: [{ soort: ['jeans'], pasvorm: ['wijd'] }] },
  { naam: 'Shirt', moet: true, zoek: [{ slot: ['boven'], soort: ['t-shirt', 'longsleeve'] }], tip: 'Half instoppen.' },
  { naam: 'Riem', weeg: 0.8, zoek: [{ soort: ['riem'] }], anders: 'Doe er een riem bij.' },
  { naam: 'Handschoenen', zoek: [{ woord: ['handschoen'] }], anders: 'Handschoenen heb je niet.' }] };

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  let laatste = '', antwoord = {};
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.route(/functions\/v1\/claude/, r => { laatste = JSON.stringify(r.request().postDataJSON()); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(antwoord) }] }) }); });
  await require('./fotomap.cjs')(p, ['griette-inspo/griette_g', 'griette-inspo/griette_l']);
  await p.route(/res\.cloudinary\.com/, r => r.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64') }));
  const staat = () => p.evaluate(() => JSON.parse(localStorage.getItem('stijlstudio-v2')));
  const zet = async (infl, inspo = []) => {
    await p.evaluate(([i, x]) => { const s = JSON.parse(localStorage.getItem('stijlstudio-v2')); s.influencers = i; s.inspo = x; localStorage.setItem('stijlstudio-v2', JSON.stringify(s)); }, [infl, inspo]);
    await p.reload(); await p.waitForSelector('#scherm h1, #scherm .chip');
  };
  await p.goto('http://127.0.0.1:8797/#vandaag'); await p.waitForSelector('[data-v="aan"]');
  ok(!await p.$('a[href^="#outfits/stijl"]'), 'zonder stijl staat er niets extra op Vandaag');

  await zet([{ id: 'tessa', notitie: '', recept: RECEPT }, { id: 'nieuwe', notitie: 'stoer' }, { id: 'kapot', recept: { kenmerken: 'x' } }], []);
  await p.waitForSelector('#liever [data-in="0"]');
  ok(/^Zoals Tessa/.test(await p.textContent('#liever [data-in="0"] span')), 'onder je look staat een ingang naar Tessa');
  await p.click('#liever [data-in="0"]'); await p.waitForSelector('a[href="#outfits/stijl/tessa"]');
  await p.click('a[href="#outfits/stijl/tessa"]'); await p.waitForSelector('[data-stijl-uitleg]');
  ok(await p.$eval('[data-chips="stijl"] .aan', x => x.textContent) === 'Tessa', 'vanaf die look naar meer Tessa, en Tessa staat aan');
  ok(await p.$$eval('[data-chips="stijl"] .chip', x => x.length) === 2, 'alleen wie een goed recept heeft krijgt een knop');
  const uitleg = await p.$$eval('[data-stijl-uitleg]', x => x.map(y => y.textContent));
  ok(uitleg.length && uitleg.every(t => /Ruime jeans/.test(t) && /Shirt/.test(t)), 'wat altijd bij de stijl hoort zit in elke look');
  ok(uitleg.every(t => /Riem:|Doe er een riem|Handschoenen heb je niet/.test(t)), 'en je ziet wat er nog mist');

  antwoord = { nr: 3, naam: 'Stoer met hak', waarom: 'Omdat het schuurt.', tip: 'Mouwen op.', mist: null };
  await p.click('#stijl-kies'); await p.waitForSelector('[data-waarom] .bron');
  ok(/Stoer met hak/.test(await p.textContent('[data-n="0"] [data-waarom]')), 'de keuze van de stylist komt bovenaan');
  ok(/PROMPT-VAN-JET/.test(laatste) && /gelden hier NIET/.test(laatste), 'de prompt gaat mee, en je eigen stijlregels zijn losgelaten');
  ok(/KEUR-VAN-TESSA/.test(laatste), 'de stylist let op wat bij deze stijl hoort');
  await p.click('[data-n="0"] [data-a="bewaar"]');
  const bew = (await staat()).outfits.slice(-1)[0];
  if (process.env.LOG) console.log(bew);
  ok(bew.naam === 'Tessa: Stoer met hak' && bew.stijl === 'tessa', 'bewaard onder een naam die je terugvindt');
  // "Maak in ChatGPT" beschrijft ook hoe je het draagt, bij een voorstel en bij je bewaarde look
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('stijlstudio-v2')); s.mij = { gezicht: 'kluis:griette-inspo/griette_g', lijf: 'kluis:griette-inspo/griette_l' }; localStorage.setItem('stijlstudio-v2', JSON.stringify(s));
    const l = n => [`https://fotomap.test/griette-inspo/${n}.jpg`, `https://fotomap.test/griette-inspo/${n}.k.jpg`];
    localStorage.setItem('stijlstudio-fotolinks', JSON.stringify({ sinds: Date.now(), wie: 'jet', links: { 'griette-inspo/griette_g': l('griette_g'), 'griette-inspo/griette_l': l('griette_l') } })); });
  await p.reload(); await p.waitForSelector('[data-stijl-uitleg]');
  const gpt = async plek => { await p.click(plek + ' [data-mij="chatgpt"]'); await p.waitForSelector('#gpt-hoe'); return p.inputValue('#gpt-hoe'); };
  ok(/PLOOIT-OP-DE-SCHOEN/.test(await gpt('[data-n="0"]')), 'de tekst voor ChatGPT zegt hoe Tessa het draagt');
  ok(/Zo is het gestyled[\s\S]*PLOOIT-OP-DE-SCHOEN/.test(await p.inputValue('.gpt-uitweg textarea')), 'en dat zit in de hele tekst');
  if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO + '/gpt-stijl.png' });
  await p.goto('http://127.0.0.1:8797/#outfits'); await p.reload(); await p.waitForSelector('#scherm h1');
  await p.click('.outfit-tegel:has-text("Tessa: Stoer met hak")'); await p.waitForSelector('#outfit-in [data-mij="chatgpt"]');
  ok(/PLOOIT-OP-DE-SCHOEN/.test(await gpt('#outfit-in')), 'ook bij de look die je bewaarde');
  await p.goto('http://127.0.0.1:8797/#outfits/stijl/tessa'); await p.reload(); await p.waitForSelector('#stijl-kies');
  await p.click('#stijl-kies'); antwoord = { nr: 99 }; await p.waitForTimeout(300);
  if (await p.$('#stijl-kies:not([disabled])')) await p.click('#stijl-kies');
  await p.waitForFunction(() => /lukte niet/.test(document.querySelector('#stijl-st').textContent));
  ok(true, 'een onzinnig antwoord breekt niets');
  await p.click('[data-chips="stijl"] .chip[data-w=""]'); await p.waitForSelector('[data-n="0"]');
  ok(!await p.$('[data-stijl-uitleg]'), 'met "Mezelf" is alles weer gewoon');

  await p.goto('http://127.0.0.1:8797/#stijl'); await p.click('[data-chips="deel"] .chip[data-w="inspiratie"]'); await p.click('#influencers summary');
  ok(!await p.$('[data-stijl="nieuwe"]') && !await p.$('a[href="#outfits/stijl/nieuwe"]'), 'wie nog geen recept heeft, krijgt geen knop');
  await p.click('[data-stijl="tessa"]'); await p.fill('#st-prompt', 'Mijn eigen woorden'); await p.click('#st-ok');
  ok((await staat()).influencers[0].recept.prompt === 'Mijn eigen woorden', 'je past de tekst voor de stylist zelf aan');
  ok(!errs.length, 'geen fouten' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); server.close(); process.exit(fout ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
