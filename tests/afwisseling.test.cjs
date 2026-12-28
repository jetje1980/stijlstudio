// Vandaag onthoudt wat je zag: nieuw eerst, elke dag een andere kleur, en
// opnieuw openen geeft dezelfde look. node tests/afwisseling.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8801, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0;
const ok = (w, t, extra = '') => { console.log(w ? 'ok  ' : 'FOUT', t, w ? '' : extra); if (!w) fout++; };
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Amsterdam' });
  const p = await c.newPage();
  p.on('pageerror', e => ok(false, 'paginafout: ' + e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const open = async dag => { await p.clock.setFixedTime(new Date(dag + 'T09:00:00+01:00')); await p.goto('http://127.0.0.1:8801/?t=' + Math.random()); await p.waitForSelector('#vandaag .stuk'); };
  const staat = () => p.evaluate(() => JSON.parse(localStorage.getItem('stijlstudio-v2')));
  const look = () => p.$$eval('#vandaag .stuk > span', x => x.map(e => e.textContent).join('|'));
  const regel = () => p.textContent('#vandaag [data-waaromdit]');

  await open('2027-01-11');
  const eerste = await look(), s1 = await staat();
  ok((s1.getoond['2027-01-11'] || []).length >= 4, 'de look van vandaag wordt onthouden');
  await open('2027-01-11');
  ok(await look() === eerste, 'opnieuw openen: dezelfde look');
  ok(!(await p.$('#vandaag .stuk .nieuw')), 'niets nieuws: geen label');

  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('stijlstudio-v2'));
    s.nieuw.push({ id: 'nieuw-proef', naam: 'Kobalt proeftrui', soort: 'trui', rol: 'boven', kleur: ['kobaltblauw'], print: null, textuur: 'fijn gebreid', pasvorm: 'recht', warmte: 3, formeel: 3, comfort: 5, seizoen: 'winter', nagekeken: true, sinds: '2027-01-11' });
    s.getoond['2026-09-01'] = ['oud'];
    localStorage.setItem('stijlstudio-v2', JSON.stringify(s));
  });
  const dagen = [];
  for (const d of ['2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15']) {
    await open(d);
    dagen.push({ look: await look(), regel: await regel(), label: await p.$$eval('#vandaag .stuk .nieuw', x => x.map(e => e.parentNode.textContent).join()) });
  }
  ok(new Set(dagen.map(d => d.look)).size === 4, 'vier dagen, vier looks');
  const vers = dagen.filter(d => /Kobalt proeftrui/.test(d.look));
  ok(vers.length === 1 && dagen.indexOf(vers[0]) < 4, 'de nieuwe trui komt binnen vier dagen, en daarna niet meteen weer', JSON.stringify(dagen, null, 1));
  ok(/Nieuw in je kast: Kobalt proeftrui/.test(vers[0]?.regel || '') && /Kobalt proeftrui.*nieuw/.test(vers[0]?.label || ''), 'met het label nieuw en waarom', JSON.stringify(vers));
  ok(dagen.some(d => /Gisteren begon ik met .+, vandaag met /.test(d.regel)), 'en hij zegt welke kleur het gisteren was');
  ok(!(await staat()).getoond['2026-09-01'], 'wat langer dan honderd dagen terug is, wordt opgeruimd');
  const voor = (await staat()).getoond['2027-01-15'].length;
  await p.click('#liever [data-in="0"]'); await p.waitForSelector('#liever [data-in="terug"]');
  ok((await staat()).getoond['2027-01-15'].length > voor, 'wat je doortikt telt ook als gezien');
  await b.close(); server.close(); process.exit(fout ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
