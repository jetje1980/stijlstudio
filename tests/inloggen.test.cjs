// "kun je wachtwoord eraf halen zodat alles online opgeslagen wordt?"
//
// Inloggen met een mailtje in plaats van een wachtwoord. Deze test loopt de
// hele weg na met een nagebootste Supabase: link aanvragen, terugkomen van de
// mail, online lezen en schrijven met je eigen token, verlopen tokens
// verversen, en uitloggen.
// node tests/inloggen.test.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': typen[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(8783, '127.0.0.1');
const { chromium } = require('playwright');
let fout = 0;
const ok = (c, t, extra) => { console.log((c ? '✓ ' : '✗ ') + t + (!c && extra ? '  → ' + extra : '')); if (!c) fout++; };

const staat = (n, bijgewerkt) => JSON.stringify({ versie: 1, bijgewerkt,
  items: Object.fromEntries(Array.from({ length: n }, (_, i) => ['it-' + i, {}])),
  nieuw: [], weg: [], outfits: [], mappen: null, gedragen: {}, geheugen: {},
  tassen: [], kennis: [], inspo: [], gekocht: [], instel: { stylingfotos: true } });

// Een Supabase die doet wat de echte doet, maar niets verstuurt.
function maakSupabase(opt = {}) {
  const sb = { otp: [], tokens: [], codes: [], rijen: opt.rij || null, schrijfacties: 0, leesacties: 0,
    geziene: [], toegangGeweigerd: 0 };
  sb.route = async r => {
    const url = r.request().url();
    const body = JSON.parse(r.request().postData() || '{}');
    const kop = r.request().headers();
    const json = (b, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });

    if (/\/auth\/v1\/otp/.test(url)) {
      sb.otp.push({ body, redirect: decodeURIComponent((url.match(/redirect_to=([^&]+)/) || [])[1] || '') });
      if (opt.otpFout) return json({ msg: opt.otpFout }, opt.otpStatus || 400);
      return json({});
    }
    if (/\/auth\/v1\/token/.test(url)) {
      sb.tokens.push(body);
      if (opt.verversFout) return json({ error: 'invalid_grant' }, 400);
      return json({ access_token: 'nieuw-token', refresh_token: 'nieuwe-verver', expires_in: 3600,
        user: { email: 'test@voorbeeld.nl' } });
    }
    if (/\/auth\/v1\/verify/.test(url)) {
      sb.codes.push(body);
      if (body.token !== '123456') return json({ msg: 'Token has expired or is invalid' }, 403);
      return json({ access_token: 'code-token', refresh_token: 'code-verver', expires_in: 3600,
        user: { email: body.email } });
    }
    if (/\/auth\/v1\/user/.test(url)) return json({ email: 'test@voorbeeld.nl' });

    if (/\/rest\/v1\/stijlstudio_data/.test(url)) {
      // Zonder geldig token mag er niets: dat is wat RLS in het echt doet.
      const bearer = (kop.authorization || '').replace('Bearer ', '');
      sb.geziene.push(bearer);
      if (!bearer || bearer === 'verlopen-token') { sb.toegangGeweigerd++; return json({ message: 'JWT expired' }, 401); }
      if (r.request().method() === 'POST') { sb.schrijfacties++; sb.rijen = body.value; return json([], 201); }
      sb.leesacties++;
      return json(sb.rijen ? [{ value: sb.rijen }] : []);
    }
    return json({});
  };
  return sb;
}

async function app(b, sb, lokaal = {}) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.route(/osuqtfsxmquwqsbgzlqn\.supabase\.co/, sb.route);
  await p.addInitScript(([s, sessie]) => {
    try {
      if (s) localStorage.setItem('stijlstudio-v2', s);
      if (sessie) localStorage.setItem('stijlstudio-sessie', sessie);
    } catch (e) {}
  }, [lokaal.staat || '', lokaal.sessie || '']);
  return { p, errs };
}
const sessieNu = (extra = {}) => JSON.stringify({ access_token: 'geldig-token', refresh_token: 'verver',
  verloopt: Math.floor(Date.now() / 1000) + 3600, email: 'test@voorbeeld.nl', ...extra });

(async () => {
  const b = await chromium.launch();

  // 1. Niet ingelogd: het inlogveld staat er, en de app zegt waar je staat.
  {
    const sb = maakSupabase();
    const { p, errs } = await app(b, sb);
    await p.goto('http://127.0.0.1:8783/#stijl/kennis');
    await p.waitForSelector('#mail', { timeout: 15000 });
    const kaart = await p.evaluate(() => document.querySelector('.kaart:has(#mail)').textContent.replace(/\s+/g, ' '));
    ok(/Geen wachtwoord nodig/.test(kaart), 'er staat dat je geen wachtwoord nodig hebt', kaart.slice(0, 90));
    ok(/nog niet ingelogd/.test(kaart), 'en waar je nu staat', kaart.slice(0, 140));
    ok(await p.$('#ww') !== null, 'het wachtwoord blijft als terugvaloptie bestaan');
    ok(errs.length === 0, 'geen fouten', errs.join(' | '));
    await p.close();
  }

  // 2. Een link aanvragen stuurt het goede verzoek.
  {
    const sb = maakSupabase();
    const { p } = await app(b, sb);
    await p.goto('http://127.0.0.1:8783/#stijl/kennis');
    await p.waitForSelector('#mail');
    await p.fill('#mail', 'test@voorbeeld.nl');
    await p.click('#mail-ok');
    await p.waitForTimeout(700);
    ok(sb.otp.length === 1, 'er is één aanvraag gedaan', String(sb.otp.length));
    ok(sb.otp[0].body.email === 'test@voorbeeld.nl', 'met jouw adres', JSON.stringify(sb.otp[0].body));
    ok(sb.otp[0].body.create_user === false,
      'en zonder nieuw account aan te maken, zodat een typefout geen tweede kast maakt');
    ok(/127\.0\.0\.1:8783/.test(sb.otp[0].redirect), 'de link komt terug op deze pagina', sb.otp[0].redirect);
    const st = await p.$eval('#mail-st', x => x.textContent);
    ok(/Kijk in je mail/.test(st), 'en je leest wat je nu moet doen', st);
    ok(/zes cijfers/.test(st), 'namelijk: typ de zes cijfers over', st);
    ok(await p.isVisible('#code-vak'), 'en het codeveld verschijnt meteen');
    await p.close();
  }

  // 2b. De code overtypen logt je in — zonder omleiding, dus het maakt niet
  //     uit in welk venster je mail opent. Dit is de weg die niet kan misgaan.
  {
    const sb = maakSupabase({ rij: staat(146, 1761650721338) });
    const { p, errs } = await app(b, sb);
    await p.goto('http://127.0.0.1:8783/#stijl/kennis');
    await p.waitForSelector('#mail');
    await p.fill('#mail', 'test@voorbeeld.nl');
    await p.click('#mail-ok');
    await p.waitForTimeout(600);
    await p.fill('#code', '123456');
    await p.waitForTimeout(2500);
    ok(sb.codes.length === 1, 'de code is gecontroleerd bij Supabase', JSON.stringify(sb.codes));
    ok(sb.codes[0].type === 'email', 'als e-mailcode', JSON.stringify(sb.codes[0]));
    ok(sb.codes[0].email === 'test@voorbeeld.nl', 'met je adres erbij');
    const bewaard = await p.evaluate(() => JSON.parse(localStorage.getItem('stijlstudio-sessie') || 'null'));
    ok(bewaard && bewaard.access_token === 'code-token', 'je bent ingelogd', JSON.stringify(bewaard));
    ok(bewaard && bewaard.email === 'test@voorbeeld.nl', 'en de app weet wie je bent');
    ok(errs.length === 0, 'geen fouten', errs.join(' | '));
    await p.close();
  }

  // 2c. Zes cijfers vol = vanzelf inloggen, en een foute code zegt het netjes.
  {
    const sb = maakSupabase();
    const { p } = await app(b, sb);
    await p.goto('http://127.0.0.1:8783/#stijl/kennis');
    await p.waitForSelector('#mail');
    await p.fill('#mail', 'test@voorbeeld.nl');
    await p.click('#mail-ok');
    await p.waitForTimeout(600);
    await p.fill('#code', '999999');
    await p.waitForTimeout(1500);
    const st = await p.$eval('#code-st', x => x.textContent);
    ok(/klopt niet|verlopen/.test(st), 'een foute code geeft een begrijpelijke melding', st);
    ok(!/403|invalid/i.test(st), 'zonder technische brokstukken', st);
    ok(await p.evaluate(() => localStorage.getItem('stijlstudio-sessie')) === null, 'en je bent niet ingelogd');
    // Letters eruit, en niet langer dan zes.
    await p.fill('#code', '');
    await p.type('#code', 'ab12cd34ef');
    const inhoud = await p.inputValue('#code');
    ok(/^\d{1,6}$/.test(inhoud), 'het veld houdt alleen cijfers over', inhoud);
    await p.close();
  }

  // 3. Terugkomen van de mail: de sessie wordt opgepakt en uit de adresbalk gehaald.
  {
    const sb = maakSupabase({ rij: staat(146, 1761650721338) });
    const { p } = await app(b, sb);
    await p.goto('http://127.0.0.1:8783/#access_token=vers-token&refresh_token=vers-verver&expires_in=3600&token_type=bearer');
    await p.waitForTimeout(2500);
    const bewaard = await p.evaluate(() => JSON.parse(localStorage.getItem('stijlstudio-sessie') || 'null'));
    ok(bewaard && bewaard.access_token === 'vers-token', 'de sessie is bewaard', JSON.stringify(bewaard));
    ok(bewaard && bewaard.refresh_token === 'vers-verver', 'met de verversleutel erbij');
    const hash = await p.evaluate(() => location.hash);
    ok(!/access_token/.test(hash), 'en het token staat niet meer in de adresbalk', hash);
    ok(sb.leesacties >= 1, 'de kast is meteen online gelezen', String(sb.leesacties));
    ok(sb.geziene.some(t => t === 'vers-token'), 'met jouw eigen token, niet met de publieke sleutel',
      JSON.stringify(sb.geziene));
    const n = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('stijlstudio-v2')).items).length);
    ok(n === 146, 'en de 146 stukken staan op dit toestel', String(n));
    await p.close();
  }

  // 4. Een link die niet meer werkt, zegt dat in gewone taal.
  {
    const sb = maakSupabase();
    const { p } = await app(b, sb);
    await p.goto('http://127.0.0.1:8783/#error=access_denied&error_description=Email+link+is+invalid+or+has+expired');
    await p.waitForTimeout(2000);
    await p.evaluate(() => { location.hash = '#stijl/kennis'; });
    await p.waitForTimeout(800);
    const kaart = await p.evaluate(() => (document.querySelector('.kaart:has(#mail)') || {}).textContent || '');
    ok(/werkte niet meer|nieuwe aan/.test(kaart), 'er staat dat de link verlopen is', kaart.slice(0, 160));
    const hash = await p.evaluate(() => location.hash);
    ok(!/error=/.test(hash), 'en de fout staat niet meer in de adresbalk', hash);
    await p.close();
  }

  // 5. Ingelogd: een wijziging gaat vanzelf online, met jouw token.
  {
    const sb = maakSupabase({ rij: staat(3, 1000) });
    const { p } = await app(b, sb, { sessie: sessieNu(), staat: staat(5, Date.now()) });
    await p.goto('http://127.0.0.1:8783/#stijl/kennis');
    await p.waitForTimeout(1800);
    const voor = sb.schrijfacties;
    await p.evaluate(async () => {
      const o = await import('/app/opslag.js');
      o.bij(s => { s.gekocht.push({ id: 'x', naam: 'test' }); });
    });
    await p.waitForTimeout(2500);
    ok(sb.schrijfacties > voor, 'de wijziging is online gezet', String(sb.schrijfacties));
    ok(sb.geziene.every(t => t !== ''), 'nooit zonder token', JSON.stringify(sb.geziene.slice(0, 3)));
    const sy = await p.evaluate(async () => (await import('/app/opslag.js')).syncStatus);
    ok(sy === 'gesynchroniseerd', 'en de status klopt', sy);
    const kaart = await p.evaluate(() => (document.querySelector('.kaart:has(#uitloggen)') || {}).textContent || '');
    ok(/ingelogd/.test(kaart), 'de app zegt dat je ingelogd bent', kaart.replace(/\s+/g, ' ').slice(0, 140));
    ok(/test@voorbeeld\.nl/.test(kaart), 'met je adres erbij', kaart.replace(/\s+/g, ' ').slice(0, 140));
    await p.close();
  }

  // 6. Een verlopen token wordt ververst zonder dat jij er iets van merkt.
  {
    const sb = maakSupabase({ rij: staat(7, 1000) });
    const verlopen = JSON.stringify({ access_token: 'verlopen-token', refresh_token: 'verver',
      verloopt: Math.floor(Date.now() / 1000) - 60, email: 'test@voorbeeld.nl' });
    const { p } = await app(b, sb, { sessie: verlopen });
    await p.goto('http://127.0.0.1:8783/#stijl/kennis');
    await p.waitForTimeout(2500);
    ok(sb.tokens.length >= 1, 'er is een nieuw token gehaald', String(sb.tokens.length));
    ok(sb.tokens[0].refresh_token === 'verver', 'met de verversleutel', JSON.stringify(sb.tokens[0]));
    ok(sb.geziene.includes('nieuw-token'), 'en daarmee is de kast gelezen', JSON.stringify(sb.geziene));
    ok(sb.toegangGeweigerd === 0, 'het verlopen token is nooit gebruikt', String(sb.toegangGeweigerd));
    await p.close();
  }

  // 7. Is de sessie echt voorbij, dan word je netjes uitgelogd.
  {
    const sb = maakSupabase({ verversFout: true });
    const verlopen = JSON.stringify({ access_token: 'verlopen-token', refresh_token: 'oud',
      verloopt: Math.floor(Date.now() / 1000) - 60, email: 'test@voorbeeld.nl' });
    const { p } = await app(b, sb, { sessie: verlopen });
    await p.goto('http://127.0.0.1:8783/#stijl/kennis');
    await p.waitForTimeout(2500);
    const sessie = await p.evaluate(() => localStorage.getItem('stijlstudio-sessie'));
    ok(sessie === null, 'de kapotte sessie is opgeruimd', String(sessie));
    await p.waitForSelector('#mail', { timeout: 10000 });
    ok(true, 'en je krijgt weer een inlogveld te zien');
    await p.close();
  }

  // 8. Uitloggen laat je kast online staan.
  {
    const sb = maakSupabase({ rij: staat(9, 1000) });
    const { p } = await app(b, sb, { sessie: sessieNu(), staat: staat(9, 2000) });
    await p.goto('http://127.0.0.1:8783/#stijl/kennis');
    await p.waitForSelector('#uitloggen', { timeout: 15000 });
    p.on('dialog', d => d.accept());
    await p.click('#uitloggen');
    await p.waitForTimeout(800);
    ok(await p.evaluate(() => localStorage.getItem('stijlstudio-sessie')) === null, 'de sessie is weg');
    ok(sb.rijen !== null, 'maar je kast staat nog online');
    ok(await p.$('#mail') !== null, 'en je kunt opnieuw inloggen');
    await p.close();
  }

  // 9. Een onbekend adres geeft een begrijpelijke melding.
  {
    const sb = maakSupabase({ otpFout: 'Signups not allowed for otp', otpStatus: 422 });
    const { p } = await app(b, sb);
    await p.goto('http://127.0.0.1:8783/#stijl/kennis');
    await p.waitForSelector('#mail');
    await p.fill('#mail', 'fout@voorbeeld.nl');
    await p.click('#mail-ok');
    await p.waitForTimeout(700);
    const st = await p.$eval('#mail-st', x => x.textContent);
    ok(/kent Supabase niet|goed gespeld/.test(st), 'je leest wat er mis is', st);
    ok(!/422|Signups/.test(st), 'zonder technische brokstukken', st);
    await p.close();
  }

  await b.close();
  server.close();
  console.log(fout ? '\n' + fout + ' fout' : '\nalles goed');
  process.exit(fout ? 1 : 0);
})();
