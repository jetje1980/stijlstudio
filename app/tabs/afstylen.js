// "Laat stylen door…" onder een bewaarde outfit: tik iemand aan die je volgt, en
// kies welke stukken blijven (je trui, je broek of allebei). De rest bouwt hij
// opnieuw op uit je hele kast, zoals diegene het zou doen: geen losse wissels op
// jouw look, want dan veranderen alleen de details (Jet, 28 dec 2026).
// Je eigen outfit verandert nooit; bewaren maakt er een extra look van.
// Rekenen (`rondom()` in engine.js), geen AI.
import { rondom, weerKlasse, outfitPastBijWeer } from '../engine.js';
import { stijlen, patronenIn, mistIn } from '../stijlen.js';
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
const KLEDING = ['boven', 'onder', 'heel', 'laag', 'jas'], KERN = ['boven', 'onder', 'heel'];
const stukkenVan = o => KLEDING.map(s => o.slots[s]).filter(Boolean);
const en = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l[l.length - 1];

// Een verkleedpak of bikini hoeft niemand af te stylen.
export function afstylenHtml(app, items) {
  const wie = stijlen(app.staat());
  if (!wie.length || items.some(i => i.verkleed || i.rol === 'zwem') || !items.some(i => KERN.includes(i.rol))) return '';
  return `<div class="speel" id="zoals"><h3>Laat stylen door…</h3>
    <div class="chips">${wie.map(s => `<button type="button" class="chip" data-zoals="${esc(s.id)}" aria-pressed="false">${esc(s.naam)}</button>`).join('')}</div>
    <div id="zoals-uit"></div></div>`;
}

// `look()`: je outfit zoals hij nu in het venster staat.
export function koppelAfstylen(b, app, o, look, ctx) {
  const koffer = kofferVan(app, o);
  let wie = null, heleKast = true, nu = null, vast = null;

  const reken = () => {
    const uit = look();
    vast = vast || new Set(KERN.map(s => uit.slots[s]).filter(Boolean).map(i => i.id));
    // Een zomerjurk in december rekent met het weer waar hij voor is.
    const klasse = koffer ? koffer.weer : ctx.weer, blijft = stukkenVan(uit).filter(i => vast.has(i.id));
    const weer = [klasse, ...WEER].find(w => outfitPastBijWeer(blijft, w)) || klasse;
    const c = { rapport: ctx.rapport, geheugen: ctx.geheugen, weer, stijl: wie.recept, printMix: wie.recept.printMix, anker: [...vast] };
    const bron = app.draagbaar(uit.items.map(i => i.id)).filter(i => heleKast || koffer.ids.has(i.id) || vast.has(i.id));
    nu = { looks: rondom(bron, c, 3), n: 0, ctx: c, bron, uit, blijft };
  };

  const teken = () => {
    $$('[data-zoals]', b).forEach(x => {
      const aan = !!wie && x.dataset.zoals === wie.id;
      x.classList.toggle('aan', aan); x.setAttribute('aria-pressed', aan);
    });
    const vak = $('#zoals-uit', b);
    if (!wie) { vak.innerHTML = ''; return; }
    if (!nu) { vak.innerHTML = `<p class="klein">${esc(wie.naam)} kijkt in je kast…</p>`; return; }
    const knop = (data, aan, t) => `<button type="button" class="chip${aan ? ' aan' : ''}" ${data} aria-pressed="${!!aan}">${esc(t)}</button>`;
    const n = nu.looks[nu.n];
    const bovenaan = `<p class="klein" style="margin:0 0 4px"><b>Dit blijft</b>, tik aan of uit</p>
      <div class="chips" data-blijft>${stukkenVan(nu.uit).map(i => knop(`data-vast="${esc(i.id)}"`, vast.has(i.id), i.naam)).join('')}</div>
      ${koffer ? `<p class="klein" style="margin:8px 0 4px"><b>Kiezen uit</b></p><div class="chips">${knop('data-bron="kast"', heleKast, 'Hele kast')}${knop('data-bron="koffer"', !heleKast, 'Wat je meeneemt')}</div>` : ''}`;
    if (!n) {
      vak.innerHTML = `<div class="kaart" data-zoals-look>${bovenaan}<p>Met deze stukken lukt ${esc(wie.naam)} geen hele look. Laat er een los${heleKast ? '' : ', of kies uit je hele kast'}.</p></div>`;
      return;
    }
    const hoe = draagwijze(n.slots, wie.recept).concat(wie.recept.tips.slice(0, 1));
    const mist = mistIn(n, wie.recept, nu.ctx.weer);
    const herken = patronenIn(n, wie.recept, nu.ctx.weer).map(d => d.lijst[0].kenmerk.naam);
    vak.innerHTML = `<div class="kaart" data-zoals-look>${bovenaan}
      <p style="margin:12px 0 8px" data-zoals-zin><b>Zoals ${esc(wie.naam)}</b>, opnieuw opgebouwd rond je ${esc(en(nu.blijft.map(i => i.naam)))}.</p>
      ${outfitHtml(n, { stijl: wie.id })}
      ${nu.looks.length > 1 ? `<button class="knop licht vol" data-zoals-meer type="button">Nog een look (${nu.n + 1} van ${nu.looks.length})</button>` : ''}
      <p style="margin:12px 0 2px"><b>Zo draag je het</b></p>
      <ul class="tips" data-zoals-hoe>${hoe.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      ${herken.length ? `<p class="klein"><b>Typisch ${esc(wie.naam)}:</b> ${esc(herken.join(' · '))}</p>` : ''}
      ${mist.length ? `<p class="klein" data-zoals-mist><b>Mist nog:</b> ${esc(mist.map(k => k.naam).join(' · '))}. ${vast.size > 1 ? 'Laat een stuk los, dan kom je dichterbij.' : 'Dat lukt niet met dit stuk en wat je hebt.'}</p>` : ''}
      <button class="knop vol" data-zoals-bewaar type="button">Bewaar als extra look</button>
      <p class="klein" style="margin:6px 0 0">Je eigen outfit blijft zoals hij is.</p></div>`;
  };
  // Eerst laten zien dat er iets gebeurt: op een telefoon duurt het passen even.
  let beurt = 0;
  const opnieuw = () => {
    const ik = ++beurt;
    nu = null; teken();
    setTimeout(() => { if (ik === beurt && wie && b.isConnected) { reken(); teken(); } }, 30);
  };

  const bewaar = () => {
    const n = nu.looks[nu.n];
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
      if (wie) opnieuw(); else { beurt++; teken(); }
      if (wie) $('#zoals', b).scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }
    if (!tik('[data-zoals-look]')) return;
    // Wat je in deze versie aantikt, verandert je bewaarde outfit niet.
    const bron = tik('[data-bron]'), slot = tik('[data-slot]'), ok = tik('[data-zoals-bewaar]'), v = tik('[data-vast]'), meer = tik('[data-zoals-meer]');
    if (bron || slot || ok || v || meer) e.stopImmediatePropagation();
    if (bron) { heleKast = bron.dataset.bron === 'kast'; opnieuw(); }
    if (v) {
      const id = v.dataset.vast;
      if (!vast.has(id)) vast.add(id);
      else if (vast.size === 1) return melding('Laat minstens één stuk staan');
      else vast.delete(id);
      opnieuw();
    }
    if (meer) { nu.n = (nu.n + 1) % nu.looks.length; teken(); }
    if (slot) wissel(app, nu.looks[nu.n], slot.dataset.slot, n => { nu.looks[nu.n] = n; teken(); }, nu.ctx, heleKast ? null : nu.bron);
    if (ok) bewaar();
  });
  // Je wisselde iets in je eigen look: dan begint dit opnieuw.
  return () => { wie = null; nu = null; vast = null; beurt++; };
}
