// Bijhouden wat je draagt: vandaag met één tik, gisteren alsnog, en altijd
// terug te draaien. Alles staat in staat.gedragen: { '2026-12-26': [ids] }.
// Daar rekenen "Wat draag ik?" en de voorstellen mee.
import { esc, $, $$, tegel, collage, blad, melding } from '../ui.js';

// De datum bij jou, niet in Londen: anders telt na middernacht nog gisteren.
export function dag(verschil = 0, nu = new Date()) {
  const d = new Date(nu.getFullYear(), nu.getMonth(), nu.getDate() + verschil, 12);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const naamVan = d => d === dag() ? 'vandaag' : d === dag(-1) ? 'gisteren' : d;

const zet = (s, d, ids) => { if (ids.length) s.gedragen[d] = ids; else delete s.gedragen[d]; };

// Stukken erbij op een dag. `gekozen`: het was een hele look, dus onthoudt de
// stylist ook dat je deze stukken koos. Ongedaan maken haalt precies weg wat
// er nu bij kwam.
export function draag(app, ids, { d = dag(), gekozen = false, klaar } = {}) {
  const had = app.staat().gedragen[d] || [];
  const erbij = [...new Set(ids)].filter(id => !had.includes(id));
  if (!erbij.length) return melding(`Stond al bij ${naamVan(d)}`);
  app.bij(s => { zet(s, d, had.concat(erbij)); });
  if (gekozen) erbij.forEach(id => app.onthoud(id, 'gekozen'));
  melding(`Bijgehouden: ${naamVan(d)} gedragen`, 6000, { knop: 'Ongedaan maken', doe: () => {
    app.bij(s => {
      zet(s, d, (s.gedragen[d] || []).filter(id => !erbij.includes(id)));
      if (gekozen) for (const id of erbij) if (s.geheugen[id] && s.geheugen[id].gekozen > 0) s.geheugen[id].gekozen--;
    });
    melding('Teruggedraaid');
    klaar && klaar();
  } });
  klaar && klaar();
}

// ── Gisteren ────────────────────────────────────────────────────────────────
// Welke look zag je het laatst op Vandaag, en welke dag sloeg je over? Dat
// hoeft niet online: het is alleen een geheugensteun op dit toestel.
const GETOOND = 'stijlstudio-getoond', OVER = 'stijlstudio-gisteren-over';
const lees = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const schrijf = (k, w) => { try { localStorage.setItem(k, JSON.stringify(w)); } catch (e) { /* vol: dan geen geheugensteun */ } };

// Per dag, want vandaag mag de look van gisteren niet meteen overschrijven.
export function onthoudLook(ids) {
  const oud = lees(GETOOND) || {}, g = dag(-1);
  schrijf(GETOOND, { ...(oud[g] ? { [g]: oud[g] } : {}), [dag()]: ids });
}

export function dragenHtml(app) {
  const g = dag(-1), log = app.staat().gedragen;
  const nu = (log[dag()] || []).map(id => app.item(id)).filter(Boolean);
  const vandaag = nu.length ? `<div class="kaart dragen"><div class="dragen-look">${collage(nu)}</div>
    <div><b>Vandaag aan</b><br><span class="klein">${nu.length} ${nu.length === 1 ? 'stuk' : 'stuks'} bijgehouden</span></div>
    <button class="chip" data-d="pas" type="button">Aanpassen</button></div>` : '';
  if ((log[g] || []).length || lees(OVER) === g) return vandaag;
  const look = ((lees(GETOOND) || {})[g] || []).map(id => app.item(id)).filter(Boolean);
  return vandaag + `<div class="kaart dragen">${look.length ? `<div class="dragen-look">${collage(look)}</div>` : ''}
    <div><b>${look.length ? 'Had je dit gisteren aan?' : 'Wat had je gisteren aan?'}</b>
      <div class="rij">${look.length ? '<button class="knop" data-d="ja" type="button">Ja</button>' : ''}
        <button class="knop${look.length ? ' licht' : ''}" data-d="anders" type="button">${look.length ? 'Iets anders' : 'Kies'}</button></div></div>
    <button class="dragen-over" data-d="over" type="button" aria-label="Overslaan">×</button></div>`;
}

export function koppelDragen(plek, app, opnieuw) {
  plek.onclick = e => {
    const a = e.target.closest('[data-d]'); if (!a) return;
    const g = dag(-1);
    if (a.dataset.d === 'pas') kiesGedragen(app, dag(), opnieuw);
    if (a.dataset.d === 'anders') kiesGedragen(app, g, opnieuw);
    if (a.dataset.d === 'over') { schrijf(OVER, g); opnieuw(); }
    if (a.dataset.d === 'ja') draag(app, (lees(GETOOND) || {})[g].filter(id => app.item(id)), { d: g, gekozen: true, klaar: opnieuw });
  };
}

// Tik aan wat je droeg; wat aan staat, staat vooraan.
export function kiesGedragen(app, d, klaar) {
  const gekozen = new Set((app.staat().gedragen[d] || []).filter(id => app.item(id)));
  const had = gekozen.size, vooraan = new Set(gekozen);
  const kast = app.metVerkleed();
  const b = blad(`<h2>Wat had je ${esc(naamVan(d))} aan?</h2>
    <input class="veld" id="dr-z" type="search" placeholder="Zoek, bijv. jeans" autocomplete="off">
    <div class="raster" id="dr-r" style="margin-top:10px"></div>
    <div class="dragen-klaar"><button class="knop vol" id="dr-ok" type="button"></button></div>`);
  const knop = () => {
    const k = $('#dr-ok', b);
    k.textContent = gekozen.size ? `Bewaren (${gekozen.size})` : had ? 'Alles weghalen' : 'Tik aan wat je droeg';
    k.disabled = !gekozen.size && !had;
  };
  const teken = z => {
    const lijst = kast.filter(i => !z || [i.naam, i.soort, ...i.kleur].join(' ').toLowerCase().includes(z));
    $('#dr-r', b).innerHTML = lijst.filter(i => vooraan.has(i.id)).concat(lijst.filter(i => !vooraan.has(i.id))).map(i => tegel(i)).join('')
      || '<p class="leeg-melding" style="grid-column:1/-1">Niets gevonden.</p>';
    $$('#dr-r [data-item]', b).forEach(t => aan(t));
  };
  const aan = t => { const w = gekozen.has(t.dataset.item); t.classList.toggle('gekozen', w); t.setAttribute('aria-pressed', w); };
  teken(''); knop();
  $('#dr-z', b).addEventListener('input', e => teken(e.target.value.toLowerCase().trim()));
  $('#dr-r', b).addEventListener('click', e => {
    const t = e.target.closest('[data-item]'); if (!t) return;
    const id = t.dataset.item;
    if (gekozen.has(id)) gekozen.delete(id); else gekozen.add(id);
    aan(t); knop();
  });
  $('#dr-ok', b).addEventListener('click', () => {
    app.bij(s => { zet(s, d, [...gekozen]); });
    b.sluit(); melding(gekozen.size ? 'Bijgehouden' : 'Weggehaald');
    klaar && klaar();
  });
}
