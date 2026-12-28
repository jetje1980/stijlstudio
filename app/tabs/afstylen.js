// "Laat stylen door…" onder een bewaarde outfit: tik iemand aan die je volgt en
// je ziet jouw look met de afwerking van diegene. Je kleding blijft, alleen
// schoenen, tas en accessoires (en je jas) mogen anders, plus hoe je het draagt.
// Je eigen outfit verandert nooit; bewaren maakt er een extra look van.
// Rekenen (`afstylen()` in engine.js), geen AI.
import { afstylen, maakOutfit, weerKlasse, outfitPastBijWeer } from '../engine.js';
import { stijlen, patronenIn } from '../stijlen.js';
import { draagwijze } from '../draagwijze.js';
import { heeftPlan } from './plan.js';
import { outfitHtml, wissel } from './outfits.js';
import { esc, $, $$, melding } from '../ui.js';

// Hoort de look bij een reis, dan kies je uit wat er meegaat: wat je in je tas
// zette (als die over dezelfde dagen gaat) en wat in de andere looks zit.
export function kofferVan(app, o) {
  const map = app.mappen().find(m => m.id === o.map);
  if (!map || !heeftPlan(map) || !map.plan.datum) return null;
  const tas = app.staat().tasConcept || {};
  const dag = (tas.dagen || []).find(d => d.datum === map.plan.datum);
  const uitLooks = app.outfits().filter(x => x.map === o.map && !x.archief).flatMap(x => x.items);
  const thuis = dag ? tas.thuis || [] : [];
  const ids = uitLooks.concat(dag ? tas.moetMee || [] : []).filter(id => !thuis.includes(id));
  return { weer: weerKlasse(dag ? dag.temp : null, map.plan.datum), ids: new Set(ids) };
}

const WEER = ['koud', 'fris', 'mild', 'warm'];
const kleding = o => ['boven', 'onder', 'heel', 'laag'].map(s => o.slots[s]).filter(Boolean);
const en = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l[l.length - 1];

// Een verkleedpak of bikini hoeft niemand af te stylen.
export function afstylenHtml(app, items) {
  const wie = stijlen(app.staat());
  if (!wie.length || items.some(i => i.verkleed || i.rol === 'zwem') || !items.some(i => ['boven', 'onder', 'heel'].includes(i.rol))) return '';
  return `<div class="speel" id="zoals"><h3>Laat stylen door…</h3>
    <div class="chips">${wie.map(s => `<button type="button" class="chip" data-zoals="${esc(s.id)}" aria-pressed="false">${esc(s.naam)}</button>`).join('')}</div>
    <div id="zoals-uit"></div></div>`;
}

// `look()`: je outfit zoals hij nu in het venster staat.
export function koppelAfstylen(b, app, o, look, ctx) {
  const koffer = kofferVan(app, o);
  let wie = null, heleKast = !koffer, nu = null;

  const reken = () => {
    const uit = look();
    // Een zomerjurk in december rekent met het weer waar hij voor is.
    const klasse = koffer ? koffer.weer : ctx.weer;
    const weer = [klasse, ...WEER].find(w => outfitPastBijWeer(uit.items, w)) || klasse;
    const c = { rapport: ctx.rapport, geheugen: ctx.geheugen, weer, stijl: wie.recept, printMix: wie.recept.printMix };
    const bron = app.draagbaar(uit.items.map(i => i.id)).filter(i => heleKast || koffer.ids.has(i.id));
    nu = { ...afstylen(bron, uit, c), ctx: c, bron, zelf: false };
  };

  const teken = () => {
    $$('[data-zoals]', b).forEach(x => {
      const aan = !!wie && x.dataset.zoals === wie.id;
      x.classList.toggle('aan', aan); x.setAttribute('aria-pressed', aan);
    });
    const vak = $('#zoals-uit', b);
    if (!wie) { vak.innerHTML = ''; return; }
    const { outfit: n, wissels } = nu, blijft = kleding(n).map(i => i.naam);
    const hoe = draagwijze(n.slots, wie.recept).concat(wie.recept.tips.slice(0, 1));
    const herken = patronenIn(n, wie.recept, nu.ctx.weer).map(d => d.lijst[0].kenmerk.naam);
    const regel = w => !w.van ? `Erbij: <b>${esc(w.naar.naam)}</b>` : !w.naar ? `Laat weg: ${esc(w.van.naam)}` : `${esc(w.van.naam)} → <b>${esc(w.naar.naam)}</b>`;
    const keus = (k, t) => { const aan = heleKast === (k === 'kast'); return `<button type="button" class="chip${aan ? ' aan' : ''}" data-bron="${k}" aria-pressed="${aan}">${t}</button>`; };
    const zin = wissels.length || nu.zelf ? `Je ${en(blijft)} ${blijft.length > 1 ? 'blijven' : 'blijft'}.`
      : `${heleKast ? 'Je stukken kloppen al' : 'Met wat je meeneemt blijven je stukken zo'}. Het zit hem in hoe je het draagt.`;
    vak.innerHTML = `<div class="kaart" data-zoals-look>
      ${koffer ? `<div class="chips">${keus('koffer', 'Wat je meeneemt')}${keus('kast', 'Hele kast')}</div>` : ''}
      <p style="margin:4px 0 8px"><b>Zoals ${esc(wie.naam)}.</b> ${esc(zin)}</p>
      ${wissels.length && !nu.zelf ? `<ul class="tips" data-zoals-wissels>${wissels.map(w => `<li>${regel(w)}</li>`).join('')}</ul>` : ''}
      ${outfitHtml(n, { stijl: wie.id })}
      <p style="margin:12px 0 2px"><b>Zo draag je het</b></p>
      <ul class="tips" data-zoals-hoe>${hoe.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      ${herken.length ? `<p class="klein"><b>Typisch ${esc(wie.naam)}:</b> ${esc(herken.join(' · '))}</p>` : ''}
      <button class="knop vol" data-zoals-bewaar type="button">Bewaar als extra look</button>
      <p class="klein" style="margin:6px 0 0">Je eigen outfit blijft zoals hij is.</p></div>`;
  };

  const bewaar = () => {
    const n = nu.outfit;
    app.bij(s => {
      s.outfits.push({ id: 'o-' + Date.now().toString(36), naam: `${o.naam}, zoals ${wie.naam}`.slice(0, 80), items: n.items.map(i => i.id), stijl: wie.id, map: o.map || 'nieuw', methode: n.kleur.methode, ster: true,
        datum: new Date().toISOString().slice(0, 10), notitie: draagwijze(n.slots, wie.recept).join('. ') });
    });
    melding('Bewaard als extra look');
  };

  b.addEventListener('click', e => {
    const tik = s => e.target.closest(s), c = tik('[data-zoals]');
    if (c) {
      e.stopImmediatePropagation();
      wie = wie && wie.id === c.dataset.zoals ? null : stijlen(app.staat()).find(s => s.id === c.dataset.zoals);
      if (wie) reken();
      teken();
      if (wie) $('#zoals', b).scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }
    if (!tik('[data-zoals-look]')) return;
    // Wat je in deze versie aantikt, verandert je bewaarde outfit niet.
    const bron = tik('[data-bron]'), slot = tik('[data-slot]'), ok = tik('[data-zoals-bewaar]');
    if (bron || slot || ok) e.stopImmediatePropagation();
    if (bron) { heleKast = bron.dataset.bron === 'kast'; reken(); teken(); }
    if (slot) wissel(app, nu.outfit, slot.dataset.slot, n => { nu.outfit = n; nu.zelf = true; teken(); }, nu.ctx, heleKast ? null : nu.bron);
    if (ok) bewaar();
  });
  // Je wisselde iets in je eigen look: dan begint dit opnieuw.
  return () => { wie = null; nu = null; };
}
