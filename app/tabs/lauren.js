// Lauren: haar kleding, op een eigen pagina onder Kast. Haar stukken staan in
// staat.lauren.stukken en dus nooit in app.kast(): ze tellen niet mee in jouw
// kast en komen niet in outfits, tassen of "Wat draag ik?".
import { esc, $, $$, tegel, stip, foto, blad, melding, chips, verklein, upload, extraFotos } from '../ui.js';
import { fotoVak } from './fotos.js';
import { kleurNamen } from '../kleur.js';
import { syncStatus } from '../opslag.js';

export const SOORTEN = ['trui', 'top', 'broek', 'jeans', 'rok', 'jurk', 'jas', 'schoenen', 'accessoire', 'overig'];
const filter = { soort: '', lijst: 'kast' };

// Waar een stuk nu is. `waar` is leeg zolang het in de kast hangt; `teKlein`
// staat daar los van, zodat een te klein stuk ook te koop kan. Een stuk gaat
// nooit echt weg uit de lijst, dus terugzetten kan altijd.
const LIJSTEN = [['kast', 'In de kast'], ['klein', 'Te klein'], ['vinted', 'Vinted'], ['verkocht', 'Verkocht'], ['weg', 'Weg']];
const lijstVan = i => i.waar || (i.teKlein ? 'klein' : 'kast');
const GEKOZEN = {
  kast: 'Hangt weer in de kast', klein: 'Staat bij Te klein', vinted: 'Staat bij Vinted', verkocht: 'Verkocht, mooi!', weg: 'Staat bij Weg',
};
// Er past maar weinig op een tegel: koos Lauren iets, dan ziet Jet alleen dat.
const labels = (i, kijken) => !kijken && (i.gekozen || {}).door === 'Lauren' ? '<span class="label">koos Lauren</span>'
  : (i.maat ? `<span class="label">${esc(i.maat)}</span>` : '') + (['verkocht', 'weg'].includes(i.waar) ? '' : '<span class="label foto-erbij">＋ foto</span>');
const vandaag = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

// Eén keuze op één stuk: 'terug', 'klein', 'past', 'vinted', 'verkocht' of 'weg'.
// `gekozen` onthoudt wie het koos, zodat Jet ziet wat Lauren deed.
export function kies(stuk, keuze, door) {
  if (keuze === 'klein') stuk.teKlein = true;
  else if (keuze === 'past') delete stuk.teKlein;
  else if (keuze === 'terug') delete stuk.waar;
  else stuk.waar = keuze;
  if (keuze === 'past') delete stuk.gekozen;
  else stuk.gekozen = { door, op: vandaag() };
  if (lijstVan(stuk) === 'kast') delete stuk.gekozen;
}

export const laurenStukken = app => ((app.staat().lauren || {}).stukken || []);
const datumNL = d => new Date(d + 'T12:00').toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
const euro = p => '€ ' + Number(p).toFixed(2).replace('.', ',');

// Eén plek die schrijft, zodat een lege staat (nog nooit iets voor Lauren) ook werkt.
const wijzig = (app, fn) => app.bij(s => { const l = (s.lauren ||= {}); l.stukken ||= []; fn(l); });

// `kijken`: Lauren zelf, met haar eigen wachtwoord. Ze kan foto's en nieuwe
// stukken toevoegen en kiezen of iets te klein is, naar Vinted gaat, verkocht of
// weg is. Naam en maat aanpassen doet Jet. Ze heeft geen weg terug naar Jets kast. `uit` is haar uitlogknop.
export default function laurenPagina(el, app, { kijken = false, uit } = {}) {
  const opnieuw = () => laurenPagina(el, app, { kijken, uit });
  const alle = laurenStukken(app);
  const aantal = l => alle.filter(i => lijstVan(i) === l).length;
  if (!aantal(filter.lijst)) filter.lijst = 'kast';
  const basis = alle.filter(i => lijstVan(i) === filter.lijst), inKast = aantal('kast');
  const lijsten = LIJSTEN.filter(([l]) => l === 'kast' || aantal(l)).map(([l, t]) => [l, `${t} (${aantal(l)})`]);
  const soorten = SOORTEN.filter(s => basis.some(i => i.soort === s));
  if (!soorten.includes(filter.soort)) filter.soort = '';
  const lijst = basis.filter(i => !filter.soort || i.soort === filter.soort)
    .sort((a, b) => (b.besteld || '').localeCompare(a.besteld || ''));

  el.innerHTML = `
    ${kijken ? '' : '<p class="klein"><a href="#kast">← Kast</a></p>'}
    <div class="tab-kop"><div><h1>Lauren</h1><p class="sub">${inKast} ${inKast === 1 ? 'stuk' : 'stuks'}</p></div>
      <div class="rij">${kijken ? '<button class="chip" id="l-uit" type="button">Uitloggen</button>' : `<span class="sync">${esc(syncStatus)}</span>`}<button class="knop" id="l-nieuw" type="button">＋ Stuk</button></div></div>
    ${lijst.length ? '<p class="klein" style="margin:0 0 10px">Tik op een stuk voor foto\'s, of om te kiezen waar het heen gaat.</p>' : ''}
    ${soorten.length > 1 || lijsten.length > 1 ? `<div class="zoek">
      ${lijsten.length > 1 ? chips('l-lijst', lijsten, filter.lijst) : ''}
      ${soorten.length > 1 ? chips('l-soort', [['', 'Alles'], ...soorten.map(s => [s, s])], filter.soort) : ''}
    </div>` : ''}
    <div class="raster" id="l-raster">${lijst.map(i => tegel({ ...i, kleur: [i.kleur] }, labels(i, kijken))).join('')
      || `<p class="leeg-melding" style="grid-column:1/-1">${alle.length ? 'Er hangt nu niets in de kast.' : 'Hier komt de kleding van Lauren.'}</p>`}</div>
    ${kijken ? '' : toegangHtml(app)}`;

  $$('[data-chips="l-soort"] .chip', el).forEach(b => b.addEventListener('click', () => { filter.soort = b.dataset.w; opnieuw(); }));
  $$('[data-chips="l-lijst"] .chip', el).forEach(b => b.addEventListener('click', () => { filter.lijst = b.dataset.w; opnieuw(); }));
  if (kijken) $('#l-uit', el).addEventListener('click', uit);
  else koppelToegang(el, app);
  $('#l-nieuw', el).addEventListener('click', () => bewerk(app, null, opnieuw, kijken));
  $('#l-raster', el).addEventListener('click', e => { const t = e.target.closest('[data-item]'); if (t) detail(app, t.dataset.item, opnieuw, kijken); });
}

// Jet bepaalt met welk wachtwoord Lauren binnenkomt.
function toegangHtml(app) {
  const w = (app.staat().lauren || {}).wachtwoord || '';
  return `<details class="kaart" style="margin-top:18px"><summary class="klein">Zo komt Lauren erin</summary>
    <p class="klein" style="margin:8px 0">Lauren opent stijlstudio.app en vult dit wachtwoord in. Ze ziet dan alleen deze pagina, zonder prijzen. Ze kan foto's en nieuwe stukken toevoegen, en kiezen of iets te klein is, naar Vinted gaat, verkocht of weg is. Wat zij kiest, zie jij hier terug met “koos Lauren”. Alles is terug te zetten. Hoofdletters maken niet uit.</p>
    <div class="rij"><input class="veld" id="l-ww" value="${esc(w)}" placeholder="nog geen wachtwoord" autocomplete="off" style="flex:1">
      <button class="knop" id="l-ww-ok" type="button">Bewaren</button></div></details>`;
}
function koppelToegang(el, app) {
  $('#l-ww-ok', el).addEventListener('click', () => {
    const w = $('#l-ww', el).value.trim();
    wijzig(app, l => { l.wachtwoord = w; });
    melding(w ? 'Wachtwoord van Lauren bewaard' : 'Lauren kan er nu niet in');
  });
}

function detail(app, id, klaar, kijken) {
  const i = laurenStukken(app).find(x => x.id === id);
  if (!i) return;
  const rij = (kop, w) => w ? `<dt>${kop}</dt><dd>${w}</dd>` : '';
  const knop = (a, t, extra = ' licht') => `<button class="knop${extra}" data-a="${a}" type="button">${t}</button>`;
  const g = i.gekozen;
  const b = blad(`
    <img class="groot-foto" alt="" hidden>
    <h2>${esc(i.naam)}</h2>
    ${lijstVan(i) === 'kast' ? '' : `<p class="klein">${LIJSTEN.find(l => l[0] === lijstVan(i))[1]}${g ? `, gekozen door ${esc(g.door)} op ${esc(datumNL(g.op))}` : ''}.</p>`}
    ${i.waar ? knop('terug', i.teKlein ? 'Terug naar Te klein' : 'Terug in de kast', ' vol') : ''}
    <div class="rij" style="margin:12px 0;flex-wrap:wrap">
      ${i.waar ? '' : i.teKlein ? knop('past', 'Past toch nog') : knop('klein', 'Te klein')}
      ${i.waar === 'vinted' ? '' : knop('vinted', 'Naar Vinted')}
      ${i.waar === 'verkocht' ? '' : knop('verkocht', i.waar === 'vinted' ? 'Verkocht' : 'Al verkocht')}
      ${i.waar === 'weg' ? '' : knop('weg', 'Weg')}
      ${kijken ? '' : knop('bewerk', 'Aanpassen')}
    </div>
    <div id="foto-vak"></div>
    <dl class="labels">
      ${rij('Maat', esc(i.maat))}
      ${rij('Kleur', i.kleur && stip(i.kleur) + ' ' + esc(i.kleur))}
      ${rij('Soort', esc(i.soort))}
      ${rij('Winkel', esc(i.winkel))}
      ${rij('Besteld', i.besteld && esc(datumNL(i.besteld)))}
      ${rij('Prijs', i.prijs ? esc(euro(i.prijs)) : '')}
    </dl>`);
  fotoVak($('#foto-vak', b), {
    id, map: 'griette-lauren', groot: $('.groot-foto', b),
    stuk: () => laurenStukken(app).find(x => x.id === id),
    wijzig: fn => { wijzig(app, l => { const x = l.stukken.find(y => y.id === id); if (x) x.fotos = fn(extraFotos(x)); }); klaar(); },
  });
  b.addEventListener('click', e => {
    const a = e.target.closest('[data-a]'); if (!a) return;
    if (a.dataset.a === 'bewerk') { b.sluit(); bewerk(app, i, klaar); return; }
    let nu = 'kast';
    wijzig(app, l => {
      const x = l.stukken.find(y => y.id === id); if (!x) return;
      kies(x, a.dataset.a, kijken ? 'Lauren' : 'Jet'); nu = lijstVan(x);
    });
    b.sluit(); melding(GEKOZEN[nu]); klaar();
  });
}

// Nieuw stuk, of een bestaand stuk aanpassen.
function bewerk(app, i, klaar, kijken) {
  const kleuren = kleurNamen();
  if (i && i.kleur && !kleuren.includes(i.kleur)) kleuren.unshift(i.kleur);
  const keuze = (id, opties, w) => `<select class="veld" id="${id}">${opties.map(o => `<option${o === w ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  const id = i ? i.id : 'lauren-' + Date.now().toString(36);
  let url = i ? i.foto || null : null, bezig = false;
  const b = blad(`<h2>${i ? 'Aanpassen' : 'Nieuw stuk voor Lauren'}</h2>
    <label class="lab">Foto (mag leeg)</label><input class="veld" type="file" accept="image/*" id="l-foto"><p class="klein" id="l-st"></p>
    <label class="lab">Naam</label><input class="veld" id="l-naam" value="${esc(i ? i.naam : '')}">
    <div class="rij"><div style="flex:1"><label class="lab">Maat</label><input class="veld" id="l-maat" value="${esc(i ? i.maat || '' : '')}" placeholder="bijv. 152"></div>
      <div style="flex:1"><label class="lab">Winkel</label><input class="veld" id="l-winkel" value="${esc(i ? i.winkel || '' : '')}"></div></div>
    <div class="rij"><div style="flex:1"><label class="lab">Soort</label>${keuze('l-soort', SOORTEN, i ? i.soort : 'trui')}</div>
      <div style="flex:1"><label class="lab">Kleur</label>${keuze('l-kleur', kleuren, i ? i.kleur : 'zwart')}</div></div>
    <button class="knop vol" id="l-ok" type="button" style="margin-top:16px">Bewaren</button>`);
  const st = $('#l-st', b), ok = $('#l-ok', b);
  $('#l-foto', b).addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f || bezig) return;
    bezig = ok.disabled = true; st.textContent = 'Foto uploaden…';
    // Een eigen naam per upload: anders laat Cloudinary de oude foto staan.
    try { url = await upload(await verklein(f), 'griette-lauren', `${id}_${Date.now().toString(36)}`); st.textContent = 'Foto staat klaar.'; }
    catch (err) { st.textContent = 'Uploaden lukte niet: ' + err.message; }
    bezig = ok.disabled = false;
  });
  ok.addEventListener('click', () => {
    const naam = $('#l-naam', b).value.trim();
    if (!naam) { melding('Geef het een naam'); return; }
    const nieuw = { naam, maat: $('#l-maat', b).value.trim(), winkel: $('#l-winkel', b).value.trim(), soort: $('#l-soort', b).value, kleur: $('#l-kleur', b).value, foto: url };
    wijzig(app, l => {
      const x = l.stukken.find(y => y.id === id);
      if (x) Object.assign(x, nieuw); else l.stukken.push({ id, ...nieuw });
    });
    b.sluit(); melding('Bewaard'); klaar();
    // Net nieuw? Dan meteen door naar de foto's van dat stuk.
    if (!i) detail(app, id, klaar, kijken);
  });
}
