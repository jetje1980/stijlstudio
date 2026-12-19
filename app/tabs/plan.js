// Plannen: een feest, een etentje of een uitje waar je je looks voor
// verzamelt. Een plan is een map (gelegenheid) met wat extra's: een datum, een
// link naar het hele plan (bijv. een Claude-doc met rollen, spelen en
// draaiboek), een korte notitie en een lijstje om af te vinken. De looks zijn
// gewoon outfits in die map.
import { esc, $, $$, blad, melding } from '../ui.js';
import { markdown } from '../markdown.js';

export const heeftPlan = m => !!(m && m.plan);
const vandaag = () => new Date().toISOString().slice(0, 10);
const datumNL = d => new Date(d + 'T12:00:00').toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
export function overHoeveel(datum) {
  if (!datum) return '';
  const n = Math.round((new Date(datum + 'T12:00:00') - new Date(vandaag() + 'T12:00:00')) / 864e5);
  return n === 0 ? 'vandaag' : n === 1 ? 'morgen' : n > 1 ? `over ${n} dagen` : n === -1 ? 'gisteren' : `${-n} dagen geleden`;
}
// Alleen links naar het web; geen javascript: of iets anders in een href.
const veiligeLink = u => /^https:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '';

// De kaart bovenaan als je een plan open hebt.
export function planKaart(m, aantalLooks) {
  const p = m.plan, lijst = p.lijst || [], link = veiligeLink(p.link);
  const klaar = lijst.filter(x => x.klaar).length;
  return `<div class="kaart plan-kaart" id="plan-kaart">
    <div class="moment-kop"><h3 style="margin:0">${esc(`${m.emoji || ''} ${m.naam}`)}</h3>
      <button class="chip" id="plan-bewerk" type="button">Bewerken</button></div>
    ${p.datum ? `<p class="klein" style="margin:2px 0 6px">${esc(datumNL(p.datum))} · ${esc(overHoeveel(p.datum))}</p>` : ''}
    ${p.notitie ? `<p style="margin:6px 0">${esc(p.notitie)}</p>` : ''}
    ${p.tekst ? `<details class="plan-tekst" id="plan-tekst"><summary>Lees het plan</summary><div class="md">${markdown(p.tekst)}</div></details>` : ''}
    ${link ? `<p style="margin:6px 0"><a href="${esc(link)}" target="_blank" rel="noopener">Open het hele plan ↗</a></p>` : ''}
    ${lijst.length ? `<p class="klein" style="margin:10px 0 4px"><b>Nog regelen</b> · ${klaar} van ${lijst.length} klaar</p>
      <ul class="paklijst klikbaar">${lijst.map(x => `<li><input type="checkbox" data-plan-punt="${esc(x.id)}"${x.klaar ? ' checked' : ''} aria-label="${esc(x.tekst)}"><span>${esc(x.tekst)}</span></li>`).join('')}</ul>` : ''}
    <p class="klein" style="margin:10px 0 0">${aantalLooks ? `${aantalLooks} look${aantalLooks > 1 ? 's' : ''} hieronder.` : 'Nog geen looks.'} Een outfit zet je erbij via de outfit zelf: "Naar map of plan".</p>
  </div>`;
}

export function koppelPlan(el, app, m, opnieuw) {
  $$('[data-plan-punt]', el).forEach(c => c.addEventListener('change', () => {
    app.bij(s => { const x = s.mappen.find(y => y.id === m.id); const punt = x && x.plan && (x.plan.lijst || []).find(y => y.id === c.dataset.planPunt); if (punt) punt.klaar = c.checked; });
    opnieuw();
  }));
  const bw = $('#plan-bewerk', el);
  if (bw) bw.addEventListener('click', () => planBlad(app, m, opnieuw));
}

// Nieuw plan, of een bestaand plan bewerken.
export function planBlad(app, bestaand, klaar) {
  const p = (bestaand && bestaand.plan) || {};
  const b = blad(`<h2>${bestaand ? 'Plan bewerken' : 'Nieuw plan'}</h2>
    <p class="sub">Een feest, etentje of uitje. Je looks komen eronder, en je vinkt af wat je nog moet regelen.</p>
    <label class="lab">Naam</label><input class="veld" id="pl-naam" value="${esc(bestaand ? bestaand.naam : '')}" placeholder="bijv. Themafeest oud en nieuw">
    <div class="rij" style="margin-top:8px"><div style="flex:0 0 80px"><label class="lab">Emoji</label><input class="veld" id="pl-emoji" value="${esc(bestaand ? bestaand.emoji || '' : '🎉')}" maxlength="4"></div>
      <div style="flex:1"><label class="lab">Datum</label><input class="veld" type="date" id="pl-datum" value="${esc(p.datum || '')}"></div></div>
    <label class="lab">Link naar het hele plan (mag leeg)</label><input class="veld" id="pl-link" type="url" value="${esc(p.link || '')}" placeholder="https://…">
    <label class="lab">In het kort (mag leeg)</label><textarea class="veld" id="pl-notitie" rows="3">${esc(p.notitie || '')}</textarea>
    <label class="lab">Het plan zelf (mag leeg; kopjes met #, vet met **, lijstjes met -)</label><textarea class="veld" id="pl-tekst" rows="8">${esc(p.tekst || '')}</textarea>
    <label class="lab">Nog regelen, één per regel (mag leeg)</label><textarea class="veld" id="pl-lijst" rows="4">${esc((p.lijst || []).map(x => x.tekst).join('\n'))}</textarea>
    <button class="knop vol" id="pl-ok" type="button" style="margin-top:14px">${bestaand ? 'Bewaren' : 'Maak het plan'}</button>`, { opSluiten: klaar });
  $('#pl-ok', b).addEventListener('click', () => {
    const naam = $('#pl-naam', b).value.trim();
    if (!naam) { melding('Geef je plan een naam'); return; }
    const link = $('#pl-link', b).value.trim();
    if (link && !veiligeLink(link)) { melding('Een link begint met https://'); return; }
    const oud = new Map((p.lijst || []).map(x => [x.tekst, x]));
    const lijst = $('#pl-lijst', b).value.split('\n').map(t => t.trim()).filter(Boolean)
      .map((t, n) => oud.get(t) || { id: 'p-' + Date.now().toString(36) + n, tekst: t, klaar: false });
    const plan = { datum: $('#pl-datum', b).value || null, link: link || null, notitie: $('#pl-notitie', b).value.trim() || null, tekst: $('#pl-tekst', b).value.trim() || null, lijst };
    const emoji = $('#pl-emoji', b).value.trim() || '🎉';
    let id = bestaand && bestaand.id;
    app.bij(s => {
      s.mappen = s.mappen || [];
      if (id) { const m = s.mappen.find(x => x.id === id); if (m) Object.assign(m, { naam, emoji, plan }); }
      else { id = 'plan-' + Date.now().toString(36); s.mappen.unshift({ id, naam, emoji, plan }); }
    });
    b.sluit(); melding(bestaand ? 'Plan bewaard' : 'Plan gemaakt');
    if (klaar) klaar(id);
  });
}

// Voor Vandaag: wat komt eraan in de komende twee weken?
export function komendePlannen(app) {
  const nu = vandaag(), tot = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  return (app.mappen() || []).filter(m => heeftPlan(m) && !m.archief && m.plan.datum && m.plan.datum >= nu && m.plan.datum <= tot)
    .sort((a, c) => a.plan.datum.localeCompare(c.plan.datum));
}
