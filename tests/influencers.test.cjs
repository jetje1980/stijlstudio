// Mijn influencers: wie je volgt, welke screenshots erbij horen, en wat jou aanspreekt.
// node tests/influencers.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8793, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0;
const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) fout++; };
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
const foto = name => ({ name, mimeType: 'image/jpeg', buffer: JPG });

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  let account = null, laatste = null;
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.route(/functions\/v1\/claude/, r => { laatste = r.request().postDataJSON(); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: JSON.stringify({
    samenvatting: 'Wijde witte jeans met camel jas.', account, stukken: [{ wat: 'witte jeans', soort: 'jeans', kleur: ['wit'] }, { wat: 'camel jas', soort: 'jas', kleur: ['camel'] }],
    methode: 'neutraal', sferen: ['cosy'], stoerLief: null, printMix: false, ideeen: [] }) }] }) }); });
  await require('./fotomap.cjs')(p);
  const staat = () => p.evaluate(() => JSON.parse(localStorage.getItem('stijlstudio-v2')));
  const voeg = async t => { await p.fill('#inf-naam', t); await p.click('#inf-nieuw button'); };

  await p.goto('http://127.0.0.1:8793/#stijl'); await p.click('[data-chips="deel"] .chip[data-w="inspiratie"]');
  await p.click('#influencers summary');
  await voeg('https://www.instagram.com/MmeQueenB/?igsh=abc');
  ok((await staat()).influencers[0].id === 'mmequeenb', 'een link van een profiel wordt een naam');
  await voeg('@tanjakvl');
  ok((await staat()).influencers.length === 2 && await p.$eval('#influencers', d => d.open), '@naam kan ook, en de lijst blijft open');
  await voeg('https://www.instagram.com/p/XYZ/'); await voeg('tanjakvl');
  ok((await staat()).influencers.length === 2, 'een link naar één bericht of een dubbele naam komt er niet in');
  ok(/staat er al/.test(await p.textContent('#inf-st')), 'en je ziet waarom');

  await p.setInputFiles('[data-inf-in="mmequeenb"]', [foto('a.jpg')]);
  await p.click('#ck-ok'); await p.waitForSelector('[data-van]');
  ok((await staat()).inspo[0].van === 'mmequeenb', 'een screenshot bij een persoon hoort bij die persoon');
  ok(/1 beeld/.test(await p.textContent('#influencers')) && /jeans/.test(await p.textContent('#influencers')), 'je ziet wat de app bij die persoon vaak ziet');

  account = 'Tanjakvl';
  await p.setInputFiles('#inspo-in', [foto('b.jpg')]); await p.click('#ck-ok'); await p.waitForFunction(() => document.querySelectorAll('[data-van]').length === 2);
  ok((await staat()).inspo[1].van === 'tanjakvl', 'staat de naam op de screenshot, dan gaat het vanzelf');
  account = 'iemandanders';
  await p.setInputFiles('#inspo-in', [foto('c.jpg')]); await p.click('#ck-ok'); await p.waitForFunction(() => document.querySelectorAll('[data-van]').length === 3);
  let x = (await staat()).inspo[2];
  ok(!x.van, 'wie je niet volgt, wordt niet geraden');
  await p.selectOption(`[data-van="${x.id}"]`, 'tanjakvl');
  ok((await staat()).inspo[2].van === 'tanjakvl', 'zelf kiezen kan ook');

  await p.click('[data-inf="tanjakvl"]'); await p.fill('#inf-not', 'Rustig met één ding dat knalt'); await p.click('#inf-ok');
  ok((await staat()).influencers[1].notitie === 'Rustig met één ding dat knalt', 'wat jou aanspreekt wordt bewaard');
  if (process.env.SHOT) { await p.waitForTimeout(500); await p.locator('#influencers').scrollIntoViewIfNeeded(); await p.screenshot({ path: process.env.SHOT }); }
  await p.setInputFiles('#inspo-in', [foto('d.jpg')]); await p.click('#ck-ok');
  ok(/@tanjakvl: Rustig met één ding/.test(laatste.system[0].text), 'en de stylist krijgt het mee');
  await p.waitForSelector('[data-inf="tanjakvl"]'); await p.click('[data-inf="tanjakvl"]'); await p.click('#inf-weg');
  await p.waitForFunction(() => !document.querySelector('[data-inf="tanjakvl"]'));
  const s = await staat();
  ok(s.influencers.length === 1 && s.inspo.length === 4, 'uit je lijst halen laat de screenshots staan');
  ok(!errs.length, 'geen fouten' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); server.close(); process.exit(fout ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
