// "Zie het aan mij": een beeld van jou in deze look, naast de losse stukken.
// Het beeld maakt de Supabase-functie `aan-mij` (Google, met jouw sleutel op de
// server). Dat kost geld, dus alleen als jij tikt, en één keer per look: daarna
// staat het in `staat.beelden` ({id: de stukken, url, datum}) en in de fotomap.
// Je twee foto's staan in `staat.mij` ({gezicht, lijf}).
// Wat nog gemaakt wordt staat in `staat.mijBezig` ({id, nr, sinds}). De server
// legt het beeld onder dat nummer klaar, dus sluit je de app, dan haalt hij het
// de volgende keer alsnog op. Al je beelden staan op #outfits/aanmij.
import { esc, $, $$, foto, blad, melding, verklein, upload, eersteFoto, datum, collage } from './ui.js';
import { kluisPad, vraagFunctie } from './kluis.js';
import { lees, bij } from './opslag.js';
import { namen } from './outfitnaam.js';
import { chatgptBlad, omschrijf } from './chatgpt.js';
import { draagwijze } from './draagwijze.js';
import { stijlen } from './stijlen.js';
import { vanIds, toonBewaard } from './tabs/outfits.js';

export const KOST = '± 7 cent';
const NAMEN = { gezicht: 'Je gezicht', lijf: 'Van top tot teen' };
const VOLGORDE = ['heel', 'boven', 'onder', 'laag', 'jas', 'schoen', 'tas', 'accessoire'];
const bezig = new Set();
const looks = new Map();   // sleutel → stukken, van wat er nu in beeld staat
const inStijl = new Map(); // sleutel → de stijl waarin die look gemaakt is
const alsFoto = new Map(); // sleutel → hoe het op de nagemaakte foto gedragen wordt

const sleutel = items => items.map(i => i.id).sort().join('|');
const urlVan = id => (lees().beelden || []).find(b => b.id === id)?.url || '';
export const beeldVan = items => urlVan(sleutel(items));
export const aantalBeelden = () => (lees().beelden || []).length + (lees().mijBezig || []).filter(x => !urlVan(x.id)).length;
// Komt van buiten (main.js), om stukken terug te vinden bij een beeld.
let app = null;
export const zetApp = a => { app = a; };
// Alle stukken van een look, ook wat intussen uit je kast is.
const stukkenVan = id => {
  const alles = new Map(app.alles().map(i => [i.id, i]));
  return id.split('|').map(x => alles.get(x)).filter(Boolean);
};
const compleet = id => id.split('|').every(x => app.item(x));
const outfitVan = id => app.outfits().find(o => [...(o.items || [])].sort().join('|') === id);
const naamVan = (id, bezet) => outfitVan(id)?.naam || namen([{ id, items: stukkenVan(id) }], bezet)[id] || 'Jouw look';

// Badkleding slaan we over: daar maken we geen beelden van.
const kan = items => items.some(i => ['boven', 'heel', 'onder'].includes(i.rol)) && !items.some(i => i.rol === 'zwem');

const wacht = id => bezig.has(id) || (lees().mijBezig || []).some(x => x.id === id);
function blok(id) {
  const url = urlVan(id);
  if (wacht(id)) return '<div class="mij wacht" role="status">Ik trek het je aan… dit duurt ongeveer een halve minuut.</div>';
  if (url) return `<button class="mij beeld" data-mij="kijk" type="button" aria-label="Bekijk jezelf in deze look"><img src="${esc(foto(url, 900))}" alt="Jij in deze look"></button>`;
  return `<div class="mij keuze"><button class="chip" data-mij="maak" type="button">Zie het aan mij <span class="klein">${KOST}</span></button>
    <button class="chip" data-mij="chatgpt" type="button">Maak in ChatGPT <span class="klein">gratis</span></button></div>`;
}
// Om de stukken van een outfit heen: links de stukken, rechts jij.
export function metMij(items, stukken, stijl, zo) {
  if (!kan(items)) return stukken;
  const id = sleutel(items);
  looks.set(id, items); inStijl.set(id, stijl || ''); alsFoto.set(id, zo || null);
  return `<div class="look-rij${beeldVan(items) ? ' met' : ''}" data-look="${esc(id)}">${stukken}${blok(id)}</div>`;
}
function ververs(id) {
  $$('.look-rij').filter(r => r.dataset.look === id).forEach(r => {
    r.classList.toggle('met', !!urlVan(id));
    $('.mij', r).outerHTML = blok(id);
  });
  if ($('#mij-lijst')) tekenLijst();
}

const opVolgorde = id => [...(looks.get(id) || stukkenVan(id))].sort((a, b) => VOLGORDE.indexOf(a.rol) - VOLGORDE.indexOf(b.rol));
// Zelf in ChatGPT laten maken (gratis), en het beeld daarna hier terugzetten.
function inChatgpt(id) {
  const mij = lees().mij || {};
  if (!mij.gezicht || !mij.lijf) return fotosKiezen(() => inChatgpt(id), 'Zet het klaar voor ChatGPT');
  const stijl = inStijl.get(id) || outfitVan(id)?.stijl, recept = stijlen(lees()).find(x => x.id === stijl)?.recept;
  const { slots } = vanIds(app, id.split('|'), { rapport: app.data.rapport });
  chatgptBlad({ items: opVolgorde(id), mij, hoe: draagwijze(slots, recept, alsFoto.get(id) || outfitVan(id)?.zo || {}), terug: async f => { await zetBeeld(id, f); ververs(id); } });
}
async function maak(id) {
  if (wacht(id)) return;
  const { gezicht, lijf } = lees().mij || {};
  if (!gezicht || !lijf) return fotosKiezen(() => maak(id));
  const items = opVolgorde(id);
  const nr = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  bij(s => { s.mijBezig = (s.mijBezig || []).filter(x => x.id !== id).concat({ id, nr, sinds: Date.now() }); });
  bezig.add(id); ververs(id);
  try {
    const d = await vraagFunctie('aan-mij', {
      nr, gezicht: kluisPad(gezicht), lijf: kluisPad(lijf),
      stukken: items.map(i => ({ pad: kluisPad(eersteFoto(i)), wat: omschrijf(i) })),
    });
    await bewaarBeeld(id, nr, d.beeld);
  } catch (e) {
    // Verbinding weg (telefoon op slot, geen bereik)? De server maakt het
    // gewoon af. Dan halen we het straks op, in plaats van opnieuw betalen.
    if (e.name === 'TypeError') { bezig.delete(id); ververs(id); return haalOp(); }
    nietMeerBezig(nr);
    melding('Dat lukte niet: ' + e.message, 6000);
  }
  bezig.delete(id); ververs(id);
}
const nietMeerBezig = nr => bij(s => { s.mijBezig = (s.mijBezig || []).filter(x => x.nr !== nr); });
async function zetBeeld(id, blob) {
  const url = await upload(await verklein(blob, 1600), 'griette-kaarten', 'aan-mij');
  bij(s => { s.beelden = (s.beelden || []).filter(b => b.id !== id).concat({ id, url, datum: new Date().toISOString().slice(0, 10) }); });
}
async function bewaarBeeld(id, nr, beeld) {
  await zetBeeld(id, await (await fetch(beeld)).blob());
  nietMeerBezig(nr);
  vraagFunctie('aan-mij', { klaar: nr }).catch(() => {});   // opruimen mag misgaan
}

// Beelden die klaarkwamen terwijl de app dicht was. Is er na vijf minuten nog
// niets, dan is het maken mislukt en kun je het opnieuw proberen.
const TE_LAAT = 5 * 60e3;
let straks = null, haalt = false;
export async function haalOp() {
  clearTimeout(straks);
  if (haalt) return;
  haalt = true;
  let nog = false;
  for (const { id, nr, sinds } of [...(lees().mijBezig || [])]) {
    if (bezig.has(id)) continue;
    bezig.add(id); ververs(id);
    let wacht = false;
    try {
      const { beeld } = await vraagFunctie('aan-mij', { ophalen: nr });
      if (beeld) { await bewaarBeeld(id, nr, beeld); melding('Je beeld is klaar.'); }
      else if (Date.now() - sinds > TE_LAAT) { nietMeerBezig(nr); melding('Een beeld van jou is niet gelukt. Probeer het nog eens.', 5000); }
      else wacht = true;
    } catch (e) { wacht = true; }
    bezig.delete(id);
    if (wacht) nog = true; else ververs(id);
  }
  haalt = false;
  if (nog) straks = setTimeout(haalOp, 10000);
}
globalThis.document?.addEventListener('visibilitychange', () => { if (app && document.visibilityState === 'visible') haalOp(); });

function kijk(id) {
  const o = outfitVan(id), heel = compleet(id), weg = stukkenVan(id).filter(i => !app.item(i.id));
  const opLijst = !!$('#mij-lijst');
  const b = blad(`<h2>${opLijst ? esc(naamVan(id)) : 'Zo staat het jou'}</h2><img class="groot-foto" src="${esc(foto(urlVan(id), 1200))}" alt="Jij in deze look">
    ${opLijst ? `<div class="stukken">${stukkenVan(id).map(i => `<div class="stuk">${i.foto ? `<img src="${esc(foto(i.foto, 300))}" alt="" loading="lazy">` : ''}<span>${esc(i.naam)}</span></div>`).join('')}</div>` : ''}
    ${weg.length ? `<p class="klein">Niet meer in je kast: ${esc(weg.map(i => i.naam).join(', '))}.</p>` : ''}
    <div class="rij" style="margin:10px 0">${o ? '<button class="knop" data-k="open" type="button">Open deze outfit</button>'
      : heel ? '<button class="knop" data-k="bewaar" type="button">Bewaar bij mijn outfits</button>' : ''}
      ${opLijst ? '' : '<button class="knop licht" data-k="alle" type="button">Al mijn beelden</button>'}</div>
    <p class="klein">Nagemaakt beeld: hoe iets echt valt, kan anders zijn.</p>
    <div class="rij">${heel ? `<button class="knop licht" data-k="opnieuw" type="button">Opnieuw maken (${KOST})</button>
      <button class="knop licht" data-k="chatgpt" type="button">Maak in ChatGPT</button>` : ''}
      <button class="knop licht" data-k="fotos" type="button">Andere foto's van mij</button>
      <button class="knop licht" data-k="weg" type="button">Weghalen</button></div>`);
  b.addEventListener('click', e => {
    const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return;
    b.sluit();
    if (k === 'opnieuw') maak(id);
    if (k === 'chatgpt') inChatgpt(id);
    if (k === 'fotos') fotosKiezen();
    if (k === 'alle') location.hash = '#outfits/aanmij';
    if (k === 'open') toonBewaard(app, o.id, () => { if ($('#mij-lijst')) tekenLijst(); });
    if (k === 'bewaar') bewaar(id);
    if (k === 'weg') {
      const oud = lees().beelden.find(x => x.id === id);
      bij(s => { s.beelden = s.beelden.filter(x => x.id !== id); }); ververs(id);
      melding('Weggehaald', 6000, { knop: 'Ongedaan maken', doe: () => { bij(s => { if (!s.beelden.some(x => x.id === id)) s.beelden.push(oud); }); ververs(id); } });
    }
  });
}
function bewaar(id) {
  const uit = vanIds(app, id.split('|'), { rapport: app.data.rapport });
  const naam = naamVan(id, app.outfits().map(x => x.naam));
  bij(s => {
    if (!s.mappen.some(m => m.id === 'nieuw')) s.mappen.unshift({ id: 'nieuw', naam: 'Nieuw', emoji: '✨' });
    s.outfits.push({ id: 'o-' + Date.now().toString(36), naam, items: uit.items.map(i => i.id), map: 'nieuw', methode: uit.kleur.methode, ster: true, datum: new Date().toISOString().slice(0, 10) });
  });
  uit.items.forEach(i => app.onthoud(i.id, 'gekozen'));
  melding('Bewaard bij je outfits');
  ververs(id);
}

// Al je beelden bij elkaar, de nieuwste eerst.
export function mijTab(el) {
  el.innerHTML = `<div class="tab-kop"><div><h1>Zo staat het mij</h1><p class="sub">Tik op een beeld voor de stukken.</p></div>
    <a class="knop licht" href="#outfits">← Outfits</a></div><div class="outfit-lijst" id="mij-lijst"></div>`;
  tekenLijst();
}
function tekenLijst() {
  const maken = (lees().mijBezig || []).filter(x => !urlVan(x.id));
  $('#mij-lijst').innerHTML = maken.map(x => `<div class="outfit-tegel">${collage(stukkenVan(x.id))}<div class="mij wacht" role="status">Je beeld wordt gemaakt…</div></div>`).join('')
    + [...(lees().beelden || [])].reverse().map(b => `<button class="outfit-tegel mij-tegel" data-mij="kijk" data-look="${esc(b.id)}" type="button">
      <img src="${esc(foto(b.url, 400))}" alt="" loading="lazy"><b>${esc(naamVan(b.id))}</b>
      <span class="klein">${esc(datum(b.datum))}${outfitVan(b.id) ? ' · bij je outfits' : ''}</span></button>`).join('')
    || '<div class="leeg-melding" style="grid-column:1/-1"><p>Nog geen beelden. Tik bij een look op "Zie het aan mij".</p></div>';
}

// Twee foto's van jou: één keer kiezen, daarna altijd dezelfde.
function fotosKiezen(klaar, knop = `Maak het beeld (${KOST})`) {
  const b = blad('<h2>Twee foto\'s van jou</h2><p class="sub">Kies recente foto\'s waar je jezelf goed op vindt staan. Ze gaan met de foto\'s van je kleding naar Google of ChatGPT, alleen als jij een beeld laat maken.</p><div id="mij-fotos"></div>');
  const plek = $('#mij-fotos', b);
  const teken = (st = '') => {
    const mij = lees().mij || {};
    plek.innerHTML = `<div class="twee">${Object.entries(NAMEN).map(([k, l]) => `<label class="mij-kies">${mij[k] ? `<img src="${esc(foto(mij[k], 400))}" alt="">` : '<span class="mij-leeg">＋</span>'}<b>${l}</b>
        <span class="klein">${mij[k] ? 'Tik voor een andere' : 'Kies een foto'}</span><input type="file" accept="image/*" data-mijfoto="${k}"></label>`).join('')}</div>
      <p class="klein" role="status">${esc(st)}</p>
      ${mij.gezicht && mij.lijf ? `<button class="knop vol" id="mij-klaar" type="button">${klaar ? knop : 'Klaar'}</button>` : ''}`;
    $$('[data-mijfoto]', plek).forEach(v => v.addEventListener('change', async () => {
      if (!v.files[0]) return;
      $$('input', plek).forEach(x => { x.disabled = true; });
      $('[role="status"]', plek).textContent = 'Foto bewaren…';
      try {
        const url = await upload(await verklein(v.files[0], 1600), 'griette-inspo', 'mij-' + v.dataset.mijfoto);
        bij(s => { s.mij = { ...s.mij, [v.dataset.mijfoto]: url }; });
        teken();
      } catch (e) { teken('Deze foto bewaren lukte niet: ' + (e.message || 'ik kan hem niet lezen')); }
    }));
    $('#mij-klaar', plek)?.addEventListener('click', () => { b.sluit(); klaar && klaar(); });
  };
  teken();
}

// Eén plek voor de tik, zodat de knop overal werkt waar een outfit staat. Vóór
// de schermen zelf, anders zien die het als een tik op de outfit.
globalThis.document?.addEventListener('click', e => {
  const k = e.target.closest?.('[data-mij]'); if (!k) return;
  e.stopPropagation(); e.preventDefault();
  const id = k.closest('[data-look]').dataset.look;
  ({ kijk, maak, chatgpt: inChatgpt })[k.dataset.mij](id);
}, true);
