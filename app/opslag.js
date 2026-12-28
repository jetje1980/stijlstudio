// Alles wat jij verandert, in één staat: in de browser én in Supabase, zodat
// telefoon en laptop hetzelfde zien. De kast zelf komt uit de basisgegevens
// (haalBasis); in de staat staan alleen jouw aanpassingen daarop.

import { BASIS, SLEUTEL as PUBLIEK, token, ingelogd, start as startInloggen,
         stuurLink, verifieerCode, uitloggen, wie, haalGebruiker } from './inloggen.js';
import { samenvoegen, gelijk } from './samenvoegen.js';
export { stuurLink, verifieerCode, uitloggen, wie, haalGebruiker, ingelogd };

const SLEUTEL = 'stijlstudio-v2';
// Wat er online stond toen dit toestel het laatst keek of schreef. Daarmee zie
// je wat er sindsdien elders veranderde (op je laptop, of door je stylist), en
// voeg je dat samen in plaats van het te overschrijven.
const BASIS_SLEUTEL = SLEUTEL + '-basis';
let basis = null;
function zetBasis(b) {
  basis = b ? JSON.parse(JSON.stringify(b)) : null;
  try { b ? localStorage.setItem(BASIS_SLEUTEL, JSON.stringify(b)) : localStorage.removeItem(BASIS_SLEUTEL); } catch (e) {}
}
function bewaarLokaal() { try { localStorage.setItem(SLEUTEL, JSON.stringify(staat)); } catch (e) {} }
// Ingelogd? Dan praat de app rechtstreeks met de tabel, met jouw eigen token.
// Row level security laat je dan alleen je eigen rijen zien. Dat is de weg
// zonder wachtwoord.
const TABEL = BASIS + '/rest/v1/stijlstudio_data';
// Synchroniseren gaat via de poortwachter (Supabase-functie griette-prive),
// met een wachtwoord dat alleen op dit toestel en op de server staat. De
// tabel zelf staat open voor wie de publieke sleutel uit de pagina haalt; daar
// schrijven we dus niet rechtstreeks naar.
const POORT = 'https://osuqtfsxmquwqsbgzlqn.supabase.co/functions/v1/griette-prive';
const WW = 'stijlstudio-wachtwoord';

export function wachtwoord() { try { return localStorage.getItem(WW) || ''; } catch (e) { return ''; } }
export function zetWachtwoord(w) { try { w ? localStorage.setItem(WW, w) : localStorage.removeItem(WW); } catch (e) {} }

// Online lezen en schrijven als je ingelogd bent. Geen wachtwoord nodig: je
// token zegt wie je bent, en de database laat alleen jouw eigen rijen door.
async function viaLogin(actie, extra = {}, sleutel = SLEUTEL) {
  const t = await token();
  if (!t) return null;
  const koppen = { apikey: PUBLIEK, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' };
  if (actie === 'lees') {
    const r = await fetch(`${TABEL}?key=eq.${encodeURIComponent(sleutel)}&select=value&limit=1`, { headers: koppen });
    if (!r.ok) throw new Error('lezen gaf ' + r.status);
    const rijen = await r.json();
    return { value: rijen && rijen[0] ? rijen[0].value : null };
  }
  const r = await fetch(TABEL, {
    method: 'POST',
    headers: { ...koppen, Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ key: SLEUTEL, value: extra.value, updated_at: new Date().toISOString() }),
  });
  if (!r.ok) throw new Error('opslaan gaf ' + r.status + ': ' + (await r.text()).slice(0, 120));
  return { ok: true };
}

async function poort(actie, extra = {}) {
  const r = await fetch(POORT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-griette-wachtwoord': wachtwoord() },
    body: JSON.stringify({ actie, tabel: 'stijl', key: SLEUTEL, ...extra }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.fout || 'opslag gaf ' + r.status);
  return d;
}

// De basisgegevens: je kast, stijlrapport, kennis en startoutfits. Die staan
// niet meer bij de site, maar in een eigen rij achter hetzelfde slot. De app
// leest ze alleen. Een kopie op dit toestel, zodat hij ook zonder internet opent.
const BASIS_RIJ = 'stijlstudio-basis', BASIS_KOPIE = 'stijlstudio-basisgegevens', BASIS_VERS = 12 * 3600e3;
const BASIS_DELEN = ['kast', 'rapport', 'kennis', 'outfits', 'rapport-outfits'];
export function vergeetBasis() { try { localStorage.removeItem(BASIS_KOPIE); } catch (e) {} }
async function basisOnline() {
  const d = (await viaLogin('lees', {}, BASIS_RIJ)) || (await poort('lees', { key: BASIS_RIJ }));
  const b = d.value && JSON.parse(d.value);
  if (!b || BASIS_DELEN.some(n => !b[n])) throw new Error('je kast staat nog niet online');
  try { localStorage.setItem(BASIS_KOPIE, JSON.stringify({ sinds: Date.now(), b })); } catch (e) { /* vol: dan volgende keer weer ophalen */ }
  return b;
}
// `nieuwer` krijgt de gegevens als er online iets anders stond dan in de kopie.
export async function haalBasis(nieuwer = () => {}) {
  let kopie = null;
  try { kopie = JSON.parse(localStorage.getItem(BASIS_KOPIE) || 'null'); } catch (e) { /* kapotte kopie */ }
  if (!kopie || !kopie.b || BASIS_DELEN.some(n => !kopie.b[n])) return basisOnline();
  if (Date.now() - kopie.sinds > BASIS_VERS) {
    basisOnline().then(b => { if (JSON.stringify(b) !== JSON.stringify(kopie.b)) nieuwer(b); }).catch(() => {});
  }
  return kopie.b;
}

export const leeg = () => ({
  versie: 1, bijgewerkt: 0,
  items: {},          // id → aanpassingen op een stuk (labels, nagekeken, naam)
  nieuw: [],          // stukken die je in de nieuwe app toevoegde
  weg: [],            // verwijderde stukken
  beslissen: [],      // stukken waarvan je nog kiest: kast, Vinted of weg
  vinted: [],         // {id, sinds, album}: te verkopen; staan ook in weg
  verkocht: [],       // {id, datum}: al verkocht; staan ook in weg
  outfits: null,      // null = nog niet overgenomen uit de startoutfits
  mappen: null,
  gedragen: {},       // datum → [ids]
  getoond: {},        // datum → [ids]: wat Vandaag liet zien, het centrale stuk voorop
  ingangen: {},       // {'stijl:tessa': 3}: wat je aantikt onder "Of liever…"
  geheugen: {},       // id → {weg, gekozen}: wat je wegwisselt of kiest
  tassen: [],
  kennis: [],         // jouw screenshots en notities
  inspo: [],          // inspiratiebeelden met bevestigde analyse
  reacties: [],       // {id, datum, oordeel, items, paar, reden, woorden}: wat je van een look vond
  inzichten: [],      // {id, reden, tekst, gelegenheid, van, status}: 'vermoeden', 'ja' of 'nee'; alleen 'ja' telt mee
  influencers: [],    // {id: Instagram-naam, notitie}: wie je volgt en wat jou aanspreekt
  beelden: [],        // {id: de stukken, url, datum}: jij in een look (aanmij.js)
  mijBezig: [],       // {id, nr, sinds}: beelden die nog gemaakt worden
  mij: {},            // {gezicht, lijf}: de twee foto's daarvoor
  gekocht: [],
  lauren: { stukken: [] }, // Laurens kleding (#kast/lauren), los van je eigen kast
  // Keuzes die geld kosten staan hier, zodat je ze kunt uitzetten. Je
  // stylingfoto's meesturen naar de stylist staat aan: zij vroeg erom, en bij
  // de knop staat wat het kost.
  instel: { stylingfotos: true },
  reizenGevraagd: false, // de vraag "voorbije reizen naar je archief?" is beantwoord
});

let staat = leeg();
let luisteraars = [];
let wachtrij = null;
let openstaand = false;   // hier staat iets dat nog niet online is
let laadFout = false;     // ophalen lukte niet: eerst opnieuw kijken, dan pas sturen
let bezig = false, laatstGekeken = 0;
export let syncStatus = 'alleen op dit toestel';
// Wanneer de opslag voor het laatst iets van jou kreeg, en hoe groot dat was.
// Puur om te kunnen laten zien wat er staat voordat je iets overschrijft.
export let opslagKant = null;

export const lees = () => staat;
export function bij(fn) {
  fn(staat);
  staat.bijgewerkt = Date.now();
  openstaand = true;
  try { localStorage.setItem(SLEUTEL, JSON.stringify(staat)); } catch (e) { console.warn('opslaan lukte niet', e); }
  clearTimeout(wachtrij);
  wachtrij = setTimeout(stuurNaarSupabase, 1500);
  luisteraars.forEach(l => l(staat));
}
export const luister = fn => luisteraars.push(fn);

// Is de opslag een eerdere versie van wat hier staat, of is het echt iets
// anders? Eerder betekent: alles wat daar staat, staat hier ook. Heeft de
// opslag stukken, outfits, tassen, inspiratie of kennis die dit toestel niet
// kent, dan zijn de twee uit elkaar gelopen en mag niemand voor jou kiezen.
function gelijkeAfkomst(hier, daar) {
  if (!daar) return true;
  const ids = (lijst, veld) => new Set((lijst || []).map(x => (x && x[veld]) || x));
  const onbekend = (a, b) => [...a].some(x => !b.has(x));
  if (onbekend(new Set(Object.keys(daar.items || {})), new Set(Object.keys(hier.items || {})))) return false;
  for (const veld of ['nieuw', 'tassen', 'inspo', 'kennis', 'gekocht', 'vinted', 'verkocht', 'inzichten']) {
    if (onbekend(ids(daar[veld], 'id'), ids(hier[veld], 'id'))) return false;
  }
  // Beslist op dit toestel? Dan staat het stuk nu in nieuw.
  if (onbekend(ids(daar.beslissen, 'id'), ids((hier.beslissen || []).concat(hier.nieuw || []), 'id'))) return false;
  if (onbekend(ids((daar.lauren || {}).stukken, 'id'), ids((hier.lauren || {}).stukken, 'id'))) return false;
  if (onbekend(new Set(Object.keys(daar.gedragen || {})), new Set(Object.keys(hier.gedragen || {})))) return false;
  return true;
}

export async function laad() {
  try {
    const lokaal = JSON.parse(localStorage.getItem(SLEUTEL) || 'null');
    if (lokaal) staat = { ...leeg(), ...lokaal };
    basis = JSON.parse(localStorage.getItem(BASIS_SLEUTEL) || 'null');
  } catch (e) { /* lege of geblokkeerde opslag: verder met leeg */ }
  // Net teruggekomen van een inloglink? Die wordt hier opgevangen.
  const link = startInloggen();
  if (link && link.fout) syncStatus = link.fout;
  if (!ingelogd() && !wachtwoord()) {
    syncStatus = link && link.fout ? link.fout : 'alleen op dit toestel — nog niet ingelogd';
    return staat;
  }
  laadFout = false;
  try {
    const d = (await viaLogin('lees')) || (await poort('lees'));
    const ver = d.value && JSON.parse(d.value);
    laatstGekeken = Date.now();
    opslagKant = { tel: telStaat(ver), staat: ver };
    const hierVeranderd = !basis || !gelijk(staat, basis);
    if (ver && basis && hierVeranderd && !gelijk(ver, basis)) {
      // Allebei iets veranderd sinds dit toestel het laatst keek: samenvoegen,
      // en het resultaat meteen weer online zetten.
      staat = { ...leeg(), ...samenvoegen(basis, staat, ver), bijgewerkt: Date.now() };
      bewaarLokaal();
      zetBasis(ver);
      mogenDuwen = true;
      syncStatus = 'samengevoegd';
      clearTimeout(wachtrij);
      wachtrij = setTimeout(stuurNaarSupabase, 300);
    } else if (ver && (ver.bijgewerkt > (staat.bijgewerkt || 0) || (basis && !hierVeranderd))) {
      staat = { ...leeg(), ...ver };
      bewaarLokaal();
      zetBasis(ver);
      mogenDuwen = true;
      syncStatus = 'gesynchroniseerd';
    } else if (ver && basis && gelijk(ver, basis)) {
      // Online staat nog wat dit toestel het laatst zag: alleen hier is iets
      // veranderd, dus dat mag gewoon omhoog.
      mogenDuwen = true;
      syncStatus = 'gesynchroniseerd';
    } else if (!ver) {
      // Er staat nog niets: dan valt er niets te verliezen en mag dit toestel
      // gewoon leidend zijn. Maar nog niet "gesynchroniseerd" noemen — dat is
      // pas waar als er ook echt iets is weggeschreven. Zo zie je het meteen
      // als de database nog niet klaarstaat voor inloggen.
      mogenDuwen = true;
      syncStatus = 'nog niets online — je eerste wijziging zet hem erop';
    } else if ((staat.bijgewerkt || 0) >= (ver.bijgewerkt || 0) && gelijkeAfkomst(staat, ver)) {
      // Dit toestel is even oud of nieuwer, en de opslag is een eerdere versie
      // hiervan: normaal doorwerken, de volgende wijziging gaat gewoon omhoog.
      //
      // Let op de >=: hier stond >, en dan viel het gewoonste geval van
      // allemaal — allebei precies gelijk, vlak na een synchronisatie — in het
      // vangnet voor twee uiteengelopen versies. Dan stond het automatisch
      // doorsturen stil en bleef een nieuw stuk op je toestel staan.
      mogenDuwen = true;
      zetBasis(ver);
      syncStatus = 'gesynchroniseerd';
    } else {
      // Beide kanten hebben iets dat de andere niet heeft. Niet zelf kiezen:
      // dat is precies hoe je werk kwijtraakt.
      mogenDuwen = false;
      syncStatus = 'twee versies — kies bij Stijl welke kant leidt';
    }
  } catch (e) { laadFout = true; syncStatus = nietOnline(e); }
  return staat;
}

// Automatisch doorsturen mag pas als de twee kanten één keer naast elkaar zijn
// gelegd. Anders overschrijft de eerste wijziging die je maakt na het invullen
// van een wachtwoord alles wat er in de opslag stond.
let mogenDuwen = false;
export const magAutomatischSyncen = () => mogenDuwen;
export function laatSyncenToe() { mogenDuwen = true; }

const nietOnline = e => `nog niet online bewaard (${e.message})`;

// Alles hoort online te staan, niet alleen op dit toestel. Lukt sturen niet
// (geen bereik), dan proberen we het vanzelf opnieuw: na een halve minuut, als
// er weer internet is, en als je de app wegklapt of weer opent. Bij het openen
// halen we ook op wat er op een ander toestel bij kwam.
async function bijwerken() {
  if (!ingelogd() && !wachtwoord()) return;
  if (laadFout) {
    await laad();
    if (laadFout) return;
    samengevoegdLuisteraars.forEach(l => l(staat));
  }
  if (openstaand) return stuurNaarSupabase();
  if (!mogenDuwen || !basis || bezig || Date.now() - laatstGekeken < 30000) return;
  try {
    const d = (await viaLogin('lees')) || (await poort('lees'));
    laatstGekeken = Date.now();
    if (openstaand || bezig) return;   // intussen iets veranderd: dat voegt zelf samen
    const ver = d.value && JSON.parse(d.value);
    if (!ver || gelijk(ver, basis)) return;
    staat = { ...leeg(), ...ver };
    bewaarLokaal();
    zetBasis(ver);
    syncStatus = 'gesynchroniseerd';
    samengevoegdLuisteraars.forEach(l => l(staat));
  } catch (e) { /* niets kwijt: hier was niets veranderd */ }
}
window.addEventListener('online', bijwerken);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') bijwerken();
  else if (openstaand && !laadFout) { clearTimeout(wachtrij); stuurNaarSupabase(); }
});

async function stuurNaarSupabase() {
  if (!ingelogd() && !wachtwoord()) return;
  if (laadFout) { await bijwerken(); if (laadFout) { opnieuwProberen(); luisteraars.forEach(l => l(staat)); } return; }
  // Eén tegelijk; wat er intussen bij komt, gaat er direct achteraan.
  if (bezig) { clearTimeout(wachtrij); wachtrij = setTimeout(stuurNaarSupabase, 500); return; }
  if (!mogenDuwen) {
    syncStatus = 'nog niet gekoppeld — kies eerst welke kant leidt';
    luisteraars.forEach(l => l(staat));
    return;
  }
  try {
    bezig = true;
    // Eerst kijken wat er nu online staat. Veranderde daar iets sinds dit
    // toestel het laatst keek (je laptop, je stylist), dan voegen we dat
    // samen. Zonder deze stap overschreef je telefoon het gewoon.
    let samen = false;
    if (basis) {
      const d = (await viaLogin('lees')) || (await poort('lees'));
      const ver = d.value && JSON.parse(d.value);
      if (ver && !gelijk(ver, basis)) {
        staat = { ...leeg(), ...samenvoegen(basis, staat, ver), bijgewerkt: Date.now() };
        bewaarLokaal();
        samen = true;
      }
    }
    const online = { value: JSON.stringify(staat) };
    openstaand = false;
    if (!(await viaLogin('schrijf', online))) await poort('schrijf', online);
    // De basis is wat er verstuurd is, niet wat er nu staat: tikte je tijdens
    // het versturen iets aan, dan zou dat anders als "al online" tellen.
    zetBasis(JSON.parse(online.value));
    laatstGekeken = Date.now();
    syncStatus = samen ? 'samengevoegd' : 'gesynchroniseerd';
    if (samen) samengevoegdLuisteraars.forEach(l => l(staat));
  } catch (e) { openstaand = true; syncStatus = nietOnline(e); opnieuwProberen(); }
  bezig = false;
  luisteraars.forEach(l => l(staat));
}
function opnieuwProberen() { clearTimeout(wachtrij); wachtrij = setTimeout(stuurNaarSupabase, 30000); }
// Kwam er bij het opslaan iets van elders bij? Dan mag het scherm opnieuw.
const samengevoegdLuisteraars = [];
export const naSamenvoegen = fn => samengevoegdLuisteraars.push(fn);

// Hoeveel zit er in een staat? Om twee kanten naast elkaar te kunnen zetten
// zonder één van de twee te openen. Zo zie je of de opslag meer of minder
// heeft dan dit toestel, voordat je kiest.
export function telStaat(s) {
  if (!s) return null;
  return {
    stukken: Object.keys(s.items || {}).length + (s.nieuw || []).length,
    nieuw: (s.nieuw || []).length,
    weg: (s.weg || []).length,
    outfits: (s.outfits || []).length,
    tassen: (s.tassen || []).length,
    inspo: (s.inspo || []).length,
    kennis: (s.kennis || []).length,
    gedragen: Object.keys(s.gedragen || {}).length,
    gekocht: (s.gekocht || []).length,
    bijgewerkt: s.bijgewerkt || 0,
  };
}

// Wat er in de opslag staat ophalen zónder het toe te passen. Kijken mag altijd;
// overschrijven is een keuze die jij maakt.
export async function bekijkOpslag() {
  const d = (await viaLogin('lees')) || (await poort('lees'));
  const ver = d.value ? JSON.parse(d.value) : null;
  opslagKant = { tel: telStaat(ver), staat: ver };
  return opslagKant;
}

// Na het instellen van een wachtwoord: kijken of het werkt, en kijken wat er
// staat. Hiervoor duwde dit meteen jouw toestel over de opslag heen, zonder te
// vergelijken — en dat is precies het moment waarop je dat niet wil. Is je
// telefoon leeggelopen en staat de opslag nog vol, dan was die vol weg.
export async function probeerSync() {
  const kant = await bekijkOpslag();
  return {
    status: 'wachtwoord werkt',
    opslag: kant.tel,
    hier: telStaat(staat),
    // Leeg aan de kant van de opslag: dan is er niets om kwijt te raken en kan
    // het gewoon omhoog.
    veiligOmhoog: !kant.tel,
  };
}

// Jouw toestel naar de opslag. Expliciet, want dit overschrijft wat daar staat.
export async function duwNaarOpslag() {
  const online = { value: JSON.stringify(staat) };
  if (!(await viaLogin('schrijf', online))) await poort('schrijf', online);
  zetBasis(JSON.parse(online.value));
  syncStatus = 'gesynchroniseerd';
  opslagKant = { tel: telStaat(staat), staat: staat };
  luisteraars.forEach(l => l(staat));
  return telStaat(staat);
}

// De opslag naar dit toestel. Ook expliciet, en ook met dezelfde waarschuwing
// de andere kant op: wat je hier hebt en daar niet, is daarna weg.
export async function haalUitOpslag() {
  const kant = opslagKant && opslagKant.staat ? opslagKant : await bekijkOpslag();
  if (!kant.staat) throw new Error('er staat niets in de opslag');
  staat = { ...leeg(), ...kant.staat };
  try { localStorage.setItem(SLEUTEL, JSON.stringify(staat)); } catch (e) {}
  zetBasis(kant.staat);
  syncStatus = 'gesynchroniseerd';
  luisteraars.forEach(l => l(staat));
  return telStaat(staat);
}

// Eén bestand met alles, als vangnet.
export function exporteer() {
  const blob = new Blob([JSON.stringify(staat)], { type: 'application/json' });
  return new File([blob], `stijlstudio-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
}
