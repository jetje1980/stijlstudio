// Inloggen met een mailtje. Geen wachtwoord om te onthouden: je typt één keer
// je e-mailadres, klikt op de link die je krijgt, en dit toestel blijft
// ingelogd. Zolang je ingelogd bent staat je kast online, en kan niemand
// anders erbij — ook niet wie de publieke sleutel uit deze pagina haalt, want
// je eigen rijen zijn met row level security aan jouw account gebonden.
//
// Met de hand geschreven in plaats van een bibliotheek van buiten: het is
// zestig regels, de app heeft verder geen enkele afhankelijkheid, en zo blijft
// na te lezen wat er precies gebeurt.
export const BASIS = 'https://osuqtfsxmquwqsbgzlqn.supabase.co';
export const SLEUTEL = 'sb_publishable_6T-JJKX10RgLkWGwBwYaxg_gFANhdHS';
const BEWAAR = 'stijlstudio-sessie';
// Een beetje voor het verlopen alvast verversen, zodat een opslag midden in
// het werk niet op een verlopen token stuit.
const MARGE = 120;

let sessie = null;
let verversBezig = null;

function uitOpslag() {
  try { return JSON.parse(localStorage.getItem(BEWAAR) || 'null'); } catch (e) { return null; }
}
function naarOpslag(s) {
  sessie = s;
  try { s ? localStorage.setItem(BEWAAR, JSON.stringify(s)) : localStorage.removeItem(BEWAAR); } catch (e) {}
}

const nu = () => Math.floor(Date.now() / 1000);
export const ingelogd = () => !!(sessie && sessie.refresh_token);
export const wie = () => (sessie && sessie.email) || '';

function bewaarAntwoord(d) {
  if (!d || !d.access_token) return null;
  naarOpslag({
    access_token: d.access_token,
    refresh_token: d.refresh_token,
    verloopt: nu() + (Number(d.expires_in) || 3600),
    email: (d.user && d.user.email) || (sessie && sessie.email) || '',
  });
  return sessie;
}

// Het mailtje aanvragen. `create_user: false`: er hoort maar één account te
// zijn, en een typefout in je adres mag er geen tweede maken.
export async function stuurLink(email) {
  const terug = location.origin + location.pathname;
  const r = await fetch(`${BASIS}/auth/v1/otp?redirect_to=${encodeURIComponent(terug)}`, {
    method: 'POST',
    headers: { apikey: SLEUTEL, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: String(email || '').trim(), create_user: false, gotrue_meta_security: {} }),
  });
  if (!r.ok) {
    const d = await r.json().catch(() => ({}));
    const melding = d.msg || d.error_description || d.message || '';
    if (/signups not allowed|not found|invalid/i.test(melding) || r.status === 422) {
      throw new Error('Dat adres kent Supabase niet. Kijk of het goed gespeld is — het moet het adres zijn waarmee je account is gemaakt.');
    }
    if (r.status === 429) throw new Error('Je hebt net al een link aangevraagd. Wacht even en probeer het dan opnieuw.');
    throw new Error(melding || ('inloggen gaf ' + r.status));
  }
  return true;
}

// De code van zes cijfers uit de mail. Dit is de weg die niet kan misgaan:
// er komt geen omleiding aan te pas, dus het maakt niet uit of je mail in een
// eigen venster opent of in je browser. Je typt de code hier over en je bent
// ingelogd in déze app.
export async function verifieerCode(email, code) {
  const cijfers = String(code || '').replace(/\D/g, '');
  if (cijfers.length < 6) throw new Error('Een code is zes cijfers.');
  const r = await fetch(`${BASIS}/auth/v1/verify`, {
    method: 'POST',
    headers: { apikey: SLEUTEL, 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'email', email: String(email || '').trim(), token: cijfers }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const melding = d.msg || d.error_description || d.message || '';
    if (/expired/i.test(melding)) throw new Error('Die code is verlopen. Vraag een nieuwe aan.');
    if (/invalid/i.test(melding)) throw new Error('Die code klopt niet. Kijk of je hem goed hebt overgetypt — hij staat in de laatste mail.');
    throw new Error(melding || ('inloggen gaf ' + r.status));
  }
  const uit = bewaarAntwoord(d);
  if (!uit) throw new Error('Er kwam geen sessie terug.');
  if (sessie && !sessie.email) naarOpslag({ ...sessie, email: String(email || '').trim() });
  return uit;
}

// Terug van de mail: Supabase hangt de sessie achter een # in de adresbalk.
// Die halen we eraf, zodat je tokens niet in je geschiedenis blijven staan.
export function vangLinkOp() {
  const hash = location.hash.startsWith('#') ? location.hash.slice(1) : '';
  if (!hash || !/access_token=|error=/.test(hash)) return null;
  const p = new URLSearchParams(hash);
  const schoon = () => history.replaceState(null, '', location.pathname + location.search);
  if (p.get('error') || p.get('error_description')) {
    schoon();
    const beschrijving = p.get('error_description') || p.get('error');
    return { fout: /expired|invalid/i.test(beschrijving)
      ? 'Die link werkte niet meer. Ze zijn kort geldig en maar één keer te gebruiken — vraag een nieuwe aan.'
      : decodeURIComponent(beschrijving.replace(/\+/g, ' ')) };
  }
  const uit = bewaarAntwoord({
    access_token: p.get('access_token'),
    refresh_token: p.get('refresh_token'),
    expires_in: p.get('expires_in'),
  });
  schoon();
  return uit ? { ok: true } : null;
}

async function ververs() {
  if (verversBezig) return verversBezig;
  verversBezig = (async () => {
    const r = await fetch(`${BASIS}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { apikey: SLEUTEL, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: sessie.refresh_token }),
    });
    if (!r.ok) {
      // De sessie is echt voorbij: weggooien, zodat de app vraagt om opnieuw
      // in te loggen in plaats van te blijven hangen op iets dat niet werkt.
      naarOpslag(null);
      throw new Error('Je bent uitgelogd. Vraag een nieuwe link aan.');
    }
    return bewaarAntwoord(await r.json());
  })().finally(() => { verversBezig = null; });
  return verversBezig;
}

// Een geldig token, of niets als je niet ingelogd bent.
export async function token() {
  if (!sessie) return '';
  if (sessie.verloopt - MARGE > nu()) return sessie.access_token;
  if (!sessie.refresh_token) return '';
  await ververs();
  return sessie ? sessie.access_token : '';
}

export function uitloggen() { naarOpslag(null); }

// Wie ben ik volgens Supabase? Alleen om je adres te kunnen tonen.
export async function haalGebruiker() {
  const t = await token();
  if (!t) return null;
  const r = await fetch(`${BASIS}/auth/v1/user`, { headers: { apikey: SLEUTEL, Authorization: 'Bearer ' + t } });
  if (!r.ok) return null;
  const d = await r.json();
  if (d && d.email && sessie) naarOpslag({ ...sessie, email: d.email });
  return d;
}

// Bij het starten: eerst kijken of we net van een maillink komen, anders wat
// er bewaard stond.
export function start() {
  sessie = uitOpslag();
  const uit = vangLinkOp();
  return uit;
}
