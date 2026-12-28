// "Maak in ChatGPT": alles klaarzetten en delen, de uitweg, en het beeld terugzetten bij je look.
// node tests/chatgpt.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8797, '127.0.0.1');
const { chromium } = require('playwright');
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
let fout = 0; const ok = (c, t, x) => { console.log((c ? '✓ ' : '✗ ') + t + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); if (!c) fout++; };
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (telefoon) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, ...(telefoon ? { userAgent: 'Mozilla/5.0 (Linux; Android 16) Chrome/140 Mobile' } : {}) });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await require('./fotomap.cjs')(p, ['griette-inspo/griette_g', 'griette-inspo/griette_l']);
    await p.route(/res\.cloudinary\.com/, r => r.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: JPG }));
    await p.addInitScript(tel => {
      window.gedeeld = []; window.gekopieerd = []; window.stuk = false;
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.gekopieerd.push(t); } } });
      navigator.canShare = () => tel;
      navigator.share = async d => { if (window.stuk) throw new DOMException('x', 'NotAllowedError'); window.gedeeld.push({ actief: navigator.userActivation.isActive, tekst: d.text, files: d.files.map(f => [f.name, f.type, f.size]) }); window.laatste = d.files; };
    }, !!telefoon);
    await p.goto('http://127.0.0.1:8797/'); await p.waitForSelector('#vandaag [data-mij="chatgpt"]');
    return p;
  };
  const p = await open(true);
  const staat = () => p.evaluate(() => JSON.parse(localStorage.getItem('stijlstudio-v2')));
  await p.click('#vandaag [data-mij="chatgpt"]'); await p.waitForSelector('[data-mijfoto="gezicht"]', { state: 'attached' });
  ok(true, 'zonder foto\'s van jezelf kies je die eerst');
  for (const k of ['gezicht', 'lijf']) {
    await p.setInputFiles(`[data-mijfoto="${k}"]`, { name: 'ik.jpg', mimeType: 'image/jpeg', buffer: JPG });
    await p.waitForFunction(x => JSON.parse(localStorage.getItem('stijlstudio-v2')).mij?.[x], k);
  }
  await p.click('#mij-klaar'); await p.waitForSelector('[data-g="deel"]');
  if (process.env.FOTO) { await p.waitForTimeout(500); await p.screenshot({ path: process.env.FOTO + '/gpt.png' }); }
  const hoe = await p.inputValue('#gpt-hoe');
  ok(hoe.length > 20, 'hoe je het draagt staat al ingevuld', hoe);
  await p.fill('#gpt-hoe', hoe + '\n- zonnebril in het haar');
  await p.click('[data-g="deel"]'); await p.waitForFunction(() => window.gedeeld.length);
  let g = (await p.evaluate(() => window.gedeeld))[0];
  const namen = await p.$$eval('#vandaag .stuk span', l => l.map(x => x.textContent));
  ok(g.files.length === 3 && g.files.every(f => f[1] === 'image/jpeg' && f[2] > 300) && g.actief, 'gezicht, lijf en één plaat met kleding, meteen na je tik', g);
  ok(namen.length > 1 && namen.every(n => g.tekst.includes(n)) && /Niet mooier, gladder/.test(g.tekst) && /Niet slanker/.test(g.tekst), 'alle stukken staan in de tekst', namen);
  ok(g.tekst.includes(hoe) && /zonnebril in het haar/.test(g.tekst) && /behalve wat bij de styling staat/.test(g.tekst), 'de styling gaat mee, met wat jij erbij schreef');
  ok((await p.evaluate(() => window.gekopieerd))[0] === g.tekst, 'de tekst staat ook op je klembord');
  await p.click('.gpt-uitweg summary'); await p.click('[data-g="een"]'); await p.waitForFunction(() => window.gedeeld.length === 2);
  g = (await p.evaluate(() => window.gedeeld))[1];
  ok(g.files.length === 1 && /drie genummerde vakken/.test(g.tekst) && /Vak 1 is mijn gezicht/.test(g.tekst) && /zonnebril in het haar/.test(g.tekst), 'uitweg: alles in één foto, met tekst die daarbij past');
  if (process.env.FOTO) fs.writeFileSync(process.env.FOTO + '/een.jpg', Buffer.from(await p.evaluate(async () => [...new Uint8Array(await window.laatste[0].arrayBuffer())])));
  await p.evaluate(() => { window.stuk = true; document.querySelector('.gpt-uitweg').open = false; });
  await p.click('[data-g="deel"]'); await p.waitForFunction(() => /Delen lukte niet/.test(document.querySelector('.blad [role="status"]').textContent) && document.querySelector('.gpt-uitweg').open);
  ok(true, 'lukt delen niet, dan staat de uitweg open');
  const downloads = []; p.on('download', d => downloads.push(d.suggestedFilename()));
  await p.click('[data-g="fotos"]'); await p.waitForTimeout(1800);
  ok(downloads.length === 3, 'de drie foto\'s bewaren', downloads);
  await p.setInputFiles('[data-terug]', { name: 'chatgpt.png', mimeType: 'image/png', buffer: JPG });
  await p.waitForSelector('#vandaag .look-rij.met .mij.beeld');
  ok((await staat()).beelden.length === 1, 'je beeld uit ChatGPT staat bij de look');
  await p.waitForTimeout(400); await p.click('#vandaag .mij.beeld'); await p.click('[data-k="chatgpt"]'); await p.waitForSelector('[data-g="deel"]');
  ok(true, 'ook vanaf een beeld kun je het in ChatGPT opnieuw maken');

  const q = await open(false);
  await q.evaluate(() => { const s = JSON.parse(localStorage.getItem('stijlstudio-v2')); s.mij = { gezicht: 'kluis:griette-inspo/griette_g', lijf: 'kluis:griette-inspo/griette_l' }; localStorage.setItem('stijlstudio-v2', JSON.stringify(s));
    const l = n => [`https://fotomap.test/griette-inspo/${n}.jpg`, `https://fotomap.test/griette-inspo/${n}.k.jpg`];
    localStorage.setItem('stijlstudio-fotolinks', JSON.stringify({ sinds: Date.now(), wie: 'jet', links: { 'griette-inspo/griette_g': l('griette_g'), 'griette-inspo/griette_l': l('griette_l') } })); });
  await q.reload(); await q.click('#vandaag [data-mij="chatgpt"]'); await q.waitForSelector('.gpt-uitweg[open]');
  ok(!await q.$('[data-g="deel"]'), 'op een computer: tekst en foto\'s los, met een link naar ChatGPT');
  await q.click('[data-g="tekst"]'); ok((await q.evaluate(() => window.gekopieerd)).length === 1, 'tekst kopiëren');

  // Een foto die blijft hangen: eerst zeggen dat het traag gaat, dan zonder die foto verder.
  const open2 = q.context(), z = await open2.newPage(); z.on('pageerror', e => errs.push(e.message));
  await z.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await require('./fotomap.cjs')(z, ['griette-inspo/griette_g', 'griette-inspo/griette_l']);
  let hangt = 'kleding', eerste = '';
  // Alle foto's van de kast hebben een link; één ervan geeft nooit antwoord.
  const paden = [...new Set(fs.readdirSync(root + '/data').filter(n => n.endsWith('.json')).flatMap(n => fs.readFileSync(`${root}/data/${n}`, 'utf8').match(/griette-[\w-]+\/[\w/-]+/g) || []).concat('griette-inspo/griette_g', 'griette-inspo/griette_l'))];
  await z.addInitScript(l => localStorage.setItem('stijlstudio-fotolinks', JSON.stringify({ sinds: Date.now(), wie: 'jet', links: Object.fromEntries(l.map(x => [x, [`https://fotomap.test/${x}.jpg`, `https://fotomap.test/${x}.k.jpg`]])) })), paden);
  await z.route(/fotomap\.test/, r => {
    const u = r.request().url(), naam = u.split('/').pop().split('.')[0], groot = !/\.k\./.test(u);
    if (hangt === 'gezicht' && naam === 'griette_g') return;
    if (hangt === 'kleding' && !/griette_[gl]$/.test(naam)) { if (groot) eerste ||= naam; if (eerste === naam) return; }
    r.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: JPG });
  });
  await z.goto('http://127.0.0.1:8797/'); await z.click('#vandaag [data-mij="chatgpt"]');
  await z.waitForFunction(() => /laadt traag/.test(document.querySelector('.blad [role="status"]')?.textContent), null, { timeout: 9000 });
  ok(/\d+ van \d+ foto's binnen/.test(await z.textContent('.blad [role="status"]')), 'duurt het lang, dan zie je hoever het is');
  await z.waitForSelector('.gpt-mist', { timeout: 25000 });
  if (process.env.FOTO) { await z.setViewportSize({ width: 390, height: 844 }); await z.waitForTimeout(400); await z.screenshot({ path: process.env.FOTO + '/mist.png' }); }
  const mist = await z.$$eval('.gpt-mist b', l => l.map(x => x.textContent));
  ok(mist.length === 1 && namen.includes(mist[0]) && await z.$('[data-g="fotos"]'), 'laadt een foto niet, dan staat erbij welke en kun je toch verder', mist);
  await z.fill('#gpt-hoe', 'mijn eigen regel'); hangt = '';
  await z.click('[data-g="opnieuw"]'); await z.waitForFunction(() => document.querySelector('[data-g="fotos"]') && !document.querySelector('.gpt-mist'));
  ok((await z.inputValue('#gpt-hoe')) === 'mijn eigen regel', 'opnieuw proberen haalt de foto alsnog, en wat jij typte blijft staan');
  // Een stuk dat net op een ander toestel is toegevoegd: geen link, en het oude adres laadt niet.
  const v = await open2.newPage(); v.on('pageerror', e => errs.push(e.message));
  await v.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await require('./fotomap.cjs')(v, paden);
  await v.addInitScript(l => { localStorage.setItem('stijlstudio-wachtwoord', 'test'); localStorage.setItem('stijlstudio-fotolinks', JSON.stringify({ sinds: Date.now(), wie: 'jet', links: l })); }, Object.fromEntries(['griette_g', 'griette_l'].map(n => ['griette-inspo/' + n, [`https://fotomap.test/griette-inspo/${n}.jpg`, `https://fotomap.test/griette-inspo/${n}.k.jpg`]])));
  await v.goto('http://127.0.0.1:8797/'); await v.click('#vandaag [data-mij="chatgpt"]'); await v.waitForSelector('[data-g="fotos"]', { timeout: 9000 });
  ok(!await v.$('.gpt-mist'), 'een net toegevoegd stuk zonder link krijgt er eerst een, en gaat gewoon mee', await v.$$eval('.gpt-mist b', l => l.map(x => x.textContent)));
  await z.click('.blad-dicht'); await z.waitForTimeout(400); hangt = 'gezicht'; await z.reload();
  await z.click('#vandaag [data-mij="chatgpt"]'); await z.waitForSelector('[data-g="opnieuw"]', { timeout: 30000 });
  if (process.env.FOTO) await z.screenshot({ path: process.env.FOTO + '/eigen.png' });
  ok(/je gezicht laadt niet/.test(await z.textContent('.blad [role="status"]')) && !await z.$('[data-g="fotos"]'), 'laadt je eigen foto niet, dan staat dat er met een knop');
  hangt = ''; await z.click('[data-g="opnieuw"]'); await z.waitForSelector('[data-g="fotos"]');
  ok(true, 'en daarna werkt het weer');
  ok(!errs.length, 'geen fouten in de app', errs);
  await b.close(); server.close();
  console.log(fout ? `\n${fout} fout` : '\nalles goed'); process.exit(fout ? 1 : 0);
})();
