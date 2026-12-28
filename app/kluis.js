// De afgesloten fotomap. Foto's staan niet meer openbaar: in je gegevens staat
// alleen "kluis:map/naam", en de Supabase-functie `fotos` geeft daar een
// tijdelijke link bij, alleen aan wie binnen is. Een link werkt drie dagen.
//
// Oude adressen (Cloudinary) in je gegevens hoeven niet omgeschreven: hetzelfde
// pad staat ook in de kluis. Zolang daar nog geen link voor is, valt foto()
// terug op het oude adres.
import { BASIS, token } from './inloggen.js';

const KOPIE = 'stijlstudio-fotolinks';
const VERS = 12 * 3600e3, GELDIG = 60 * 3600e3;   // ruim binnen de drie dagen
const LEEG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 3 4'/%3E";
let links = {}, sinds = 0, lauren = '', laatst = 0, bezig = null, straks = null;
const luisteraars = [];
export const naLinks = fn => luisteraars.push(fn);
// Jets wachtwoord komt van buiten (main.js): opslag.js heeft een venster nodig,
// en dit bestand draait via ui.js ook mee in de tests zonder browser.
let wachtwoord = () => '';
export const zetToegang = fn => { wachtwoord = fn; };

const PAD = /^(?:kluis:|https:\/\/res\.cloudinary\.com\/dhggari0g\/image\/upload\/(?:v\d+\/)?)(griette-.+?)(?:\.(?:jpe?g|png|webp|heic))?$/i;
export const kluisPad = url => (PAD.exec(url || '') || [])[1] || '';

// De link bij een adres. null = geen kluisfoto, of (nog) geen link.
export function kluisLink(url, breed) {
  const l = links[kluisPad(url)];
  return l ? l[breed <= 400 ? 1 : 0] : null;
}
// Een kluisfoto zonder link: op een ander toestel toegevoegd. Nieuwe links halen.
export function onbekend() {
  if (!straks) straks = setTimeout(() => { straks = null; laadLinks(true); }, Math.max(500, laatst + 30000 - Date.now()));
  return LEEG;
}

const vraag = body => vraagFunctie('fotos', body);
// Een Supabase-functie die alleen voor jou (of Lauren) opengaat.
export async function vraagFunctie(naam, body) {
  const kop = { 'Content-Type': 'application/json' };
  if (!lauren) {
    if (wachtwoord()) kop['x-griette-wachtwoord'] = wachtwoord();
    const t = await token().catch(() => '');
    if (t) kop.Authorization = 'Bearer ' + t;
  }
  const r = await fetch(`${BASIS}/functions/v1/${naam}`, { method: 'POST', headers: kop, body: JSON.stringify(lauren ? { ...body, lauren } : body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.fout || `${naam === 'fotos' ? 'de fotomap' : 'de server'} gaf ${r.status}`);
  return d;
}
const wie = () => lauren ? 'lauren' : 'jet';
function bewaar() { try { localStorage.setItem(KOPIE, JSON.stringify({ sinds, links, wie: wie() })); } catch (e) { /* vol: dan volgende keer opnieuw ophalen */ } }

// Lauren komt binnen met haar eigen wachtwoord en ziet alleen haar eigen map.
export const alsLauren = w => { lauren = w; };
export function vergeet() { links = {}; sinds = 0; lauren = ''; try { localStorage.removeItem(KOPIE); } catch (e) { /* geen opslag */ } }

// Links ophalen. Zijn ze nog goed, dan wacht je nergens op.
export async function laadLinks(nu = false) {
  if (!sinds) {
    try { const k = JSON.parse(localStorage.getItem(KOPIE) || 'null'); if (k && k.wie === wie() && Date.now() - k.sinds < GELDIG) ({ links, sinds } = k); } catch (e) { /* kapotte kopie */ }
  }
  if (!nu && Date.now() - sinds < VERS) return;
  const halen = bezig ||= (async () => {
    laatst = Date.now();
    try {
      if (!lauren && !wachtwoord() && !(await token().catch(() => ''))) return;
      const nieuw = (await vraag({ actie: 'links' })).links;
      links = nieuw; sinds = Date.now(); bewaar();
      luisteraars.forEach(l => l());
    } catch (e) { console.warn('fotolinks:', e.message); }
  })().finally(() => { bezig = null; });
  // Eerste keer: even wachten, anders zie je lege vakjes. Maar niet eindeloos.
  if (!sinds) await Promise.race([halen, new Promise(k => setTimeout(k, 6000))]);
}
// Nu nieuwe links halen en daar even op wachten, voor als een foto niet laadt.
export function verseLinks(ms = 6000) {
  laadLinks(true);
  return Promise.race([bezig, new Promise(k => setTimeout(k, ms))]);
}
globalThis.document?.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && sinds) laadLinks(); });

// Bewaart een foto (groot en klein, als data-url) en geeft het adres terug.
export async function inKluis(pad, groot, klein) {
  const d = await vraag({ actie: 'bewaar', pad, groot, klein });
  links[d.pad] = d.link; bewaar();
  return 'kluis:' + d.pad;
}
