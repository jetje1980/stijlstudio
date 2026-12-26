// Opstarten: data laden, jouw aanpassingen erover, en de juiste tab tonen.
import { zetHex } from './kleur.js';
import { zetRapport, zetInfluencers, zetInzichten } from './ai.js';
import { isOnderweg, netjes } from './labels.js';
import * as opslag from './opslag.js';
import { namen, isNietszeggend } from './outfitnaam.js';
import { $, $$, melding } from './ui.js';
import { lokaal, magErin, voordeur } from './slot.js';
import { zetApp, haalOp } from './aanmij.js';
import { laadLinks, naLinks, zetToegang } from './kluis.js';
import kastTab from './tabs/kast.js';
import outfitsTab, { vandaagTab } from './tabs/outfits.js';
import tasTab from './tabs/tas.js';
import stijlTab from './tabs/stijl.js';

const TABS = { vandaag: vandaagTab, kast: kastTab, outfits: outfitsTab, tas: tasTab, stijl: stijlTab };

export const app = {
  data: {},
  // De kast zoals hij nu is: basis + jouw aanpassingen + wat je toevoegde.
  // Zonder je verkleedkast: die doet niet mee in voorstellen, tassen en tellingen.
  kast() { return this.metVerkleed().filter(i => !i.verkleed); },
  // Waaruit de stylist kiest: je kast zonder wat nog onderweg is. Kies je zo'n
  // stuk zelf (`toch`), dan mag het wel.
  draagbaar(toch = []) { return this.kast().filter(i => !isOnderweg(i) || toch.includes(i.id)); },
  verkleed() { return this.metVerkleed().filter(i => i.verkleed); },
  // Alles wat je hebt, om een bewaarde (feest)look compleet te laten zien.
  metVerkleed() {
    const weg = new Set(opslag.lees().weg);
    return this.alles().filter(i => !weg.has(i.id));
  },
  // Ook wat eruit is (Vinted of weg), om het te laten zien en terug te zetten.
  alles() {
    const s = opslag.lees();
    return this.data.kast.concat(s.nieuw).map(i => netjes(s.items[i.id] ? { ...i, ...s.items[i.id] } : i));
  },
  item(id) { return this.metVerkleed().find(i => i.id === id); },
  outfits() { return opslag.lees().outfits || []; },
  mappen() { return opslag.lees().mappen || []; },
  bij: opslag.bij,
  staat: opslag.lees,
  // Hoe vaak en wanneer droeg je iets?
  draaglog() {
    const log = {};
    for (const [d, ids] of Object.entries(opslag.lees().gedragen)) for (const id of ids) (log[id] ||= []).push(d);
    for (const l of Object.values(log)) l.sort().reverse();
    return log;
  },
  onthoud(id, soort) {
    opslag.bij(s => { const g = (s.geheugen[id] ||= { weg: 0, gekozen: 0 }); g[soort]++; });
  },
  ga(hash) { location.hash = hash; },
  ververs() { toon(); },
};

// Telefoons houden oude code een tijdje vast. index.html draagt een
// versienummer (tools/versie.py); staat er online een nieuwere, dan laden we
// die meteen in plaats van met de oude verder te werken.
const VERSIE = (document.querySelector('meta[name="versie"]') || {}).content || '0';
// Een nieuwe versie online? Dan herladen. Lukt dat niet meteen (de server
// geeft vlak na een update soms nog even de oude pagina), dan nog één keer,
// en anders een balk om zelf te tikken. Ook als je de app weer opent.
async function nieuwsteVersie() {
  try {
    const html = await (await fetch('./?nocache=' + Date.now(), { cache: 'no-store' })).text();
    const online = (html.match(/<meta name="versie" content="([^"]+)"/) || [])[1];
    if (!online || online <= VERSIE) return;
    const keer = +(sessionStorage.getItem('herladen-' + online) || 0);
    const laad = () => location.replace(location.pathname + '?v=' + online + '&t=' + Date.now() + location.hash);
    if (keer < 2) { sessionStorage.setItem('herladen-' + online, keer + 1); return setTimeout(laad, keer * 3000); }
    if (document.querySelector('.nieuwe-versie')) return;
    const b = document.createElement('button');
    b.className = 'nieuwe-versie'; b.type = 'button';
    b.textContent = 'Er is een nieuwe versie. Tik om te laden.';
    b.addEventListener('click', laad);
    document.body.appendChild(b);
  } catch (e) { /* offline: verder met wat we hebben */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') nieuwsteVersie(); });

async function uitMap() {
  const namen = ['kast', 'rapport', 'kennis', 'outfits', 'rapport-outfits'];
  const delen = await Promise.all(namen.map(n => fetch(`data/${n}.json`).then(r => r.json())));
  return Object.fromEntries(namen.map((n, i) => [n, delen[i]]));
}

async function start() {
  nieuwsteVersie();
  // laad() leest meteen wie er ingelogd is; het ophalen loopt nog door.
  const geladen = opslag.laad();
  if (!magErin()) { await geladen; return voordeur($('#scherm')); }
  document.body.classList.remove('dicht');
  await geladen;
  const zetBasis = b => {
    app.data = { kast: b.kast, rapport: b.rapport, kennis: b.kennis, rapportOutfits: b['rapport-outfits'], startOutfits: b.outfits };
    zetHex(b.kennis.kleuren);
    zetRapport(b.rapport);
    zetInzichten(() => app.staat().inzichten || []);
    zetInfluencers(() => app.staat().influencers || []);
  };
  // Op je eigen computer (de tests) uit de map data/, anders van achter het slot.
  zetBasis(lokaal ? await uitMap() : await opslag.haalBasis(b => {
    zetBasis(b);
    if (!document.querySelector('.blad-achter')) toon();
  }));
  const { kast, startOutfits: outfits } = app.data;
  zetToegang(opslag.wachtwoord);
  await laadLinks();
  // Eerste keer: je bestaande outfits en draaglog overnemen.
  if (!opslag.lees().outfits) {
    opslag.bij(s => {
      s.outfits = outfits.outfits;
      s.mappen = outfits.mappen;
      for (const [d, ids] of Object.entries(outfits.gedragen || {})) s.gedragen[d] = ids;
    });
  }
  // Eenmalig (18-12-2026, Jets keuze): haar voorbije reizen naar het archief.
  // Terug te halen onder 🗄 Archief. Daarna vraagt de app het niet meer.
  if (!opslag.lees().reizenGevraagd) {
    const reizen = ['board-1775844024992', 'board-1775928890504', 'board-1779042790077', 'board-1784383500712', 'parijs'];
    opslag.bij(s => {
      s.reizenGevraagd = true;
      for (const m of s.mappen || []) if (reizen.includes(m.id)) m.archief = true;
    });
  }
  // Eenmalige reparatie: een khaki broek stond als hakken in de kast ("hak" in
  // kHAKi). Wie dat stuk al had nagekeken, had die fout ook in de eigen labels.
  opslag.bij(s => {
    for (const [id, o] of Object.entries(s.items)) {
      const basis = kast.find(i => i.id === id);
      if (basis && o.soort === 'hakken' && basis.rol !== 'schoen') {
        for (const k of ['soort', 'rol', 'formeel', 'comfort', 'print']) delete o[k];
      }
    }
  });
  // Eenmalig (26-12-2026, Jets keuze): "Vandaag — Werkdag" krijgt een naam
  // waaraan je de look herkent. De oude blijft bewaard als `oudeNaam`.
  if (!opslag.lees().namenGemaakt) {
    const alle = app.outfits(), stil = alle.filter(o => isNietszeggend(o.naam));
    const nieuw = namen(stil.map(o => ({ id: o.id, items: o.items.map(id => app.item(id)).filter(Boolean) })),
      alle.filter(o => !stil.includes(o)).map(o => o.naam));
    opslag.bij(s => {
      s.namenGemaakt = true;
      for (const o of s.outfits) if (nieuw[o.id]) { o.oudeNaam = o.naam; o.naam = nieuw[o.id]; }
    });
  }
  let mis = false;
  opslag.luister(() => {
    const el = $('.sync'); if (el) el.textContent = opslag.syncStatus;
    const nu = /^nog niet online/.test(opslag.syncStatus);
    if (nu && !mis) melding('Nog niet online bewaard. Ik probeer het vanzelf opnieuw.', 5000);
    mis = nu;
  });
  // Kwam er bij het opslaan iets van elders bij (je laptop, je stylist)? Dan
  // het scherm opnieuw, behalve als je net iets open hebt staan.
  opslag.naSamenvoegen(() => { if (!document.querySelector('.blad-achter')) toon(); });
  // Foto's van een ander toestel: zodra de links er zijn, laten zien.
  naLinks(() => { if (!document.querySelector('.blad-achter') && document.querySelector('img[src^="data:image/svg"]')) toon(); });
  window.addEventListener('hashchange', toon);
  zetApp(app);
  toon();
  haalOp();
}

let huidig = null;
function toon() {
  // De app opent bij Vandaag: het voorstel voor vandaag.
  const [tab, ...rest] = (location.hash.slice(1) || 'vandaag').split('/');
  const t = TABS[tab] ? tab : 'vandaag';
  $$('.tabs a').forEach(a => a.classList.toggle('aan', a.dataset.tab === t));
  const scherm = $('#scherm');
  // Een open venster hoort bij het vorige scherm: weg ermee, zonder het
  // vorige scherm opnieuw te tekenen.
  $$('.blad-achter').forEach(b => b.remove());
  document.body.classList.remove('blad-open');
  if (huidig !== t) window.scrollTo(0, 0);
  huidig = t;
  TABS[t](scherm, app, rest.map(decodeURIComponent));
}

start().catch(e => {
  console.error(e);
  $('#scherm').innerHTML = `<p class="leeg-melding">De app kon niet starten: ${e.message}</p>`;
});
