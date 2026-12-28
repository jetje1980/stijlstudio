// Je influencers: wie je volgt, en wat jou bij die persoon aanspreekt. Instagram
// laat een app niet meekijken, dus alles wat de stylist hier leert komt uit de
// screenshots die jij toevoegt. Staan in staat.influencers als {id, notitie};
// id is de Instagram-naam. Bij een beeld staat hij in `van`.
import { smaakVan } from '../engine.js';
import { schoonRecept, DELEN } from '../stijlen.js';
import { esc, $, $$, blad } from '../ui.js';

const lijst = app => app.staat().influencers || [];

// Een naam, @naam of een link naar een profiel: altijd de kale naam. Een link
// naar één bericht zegt niet van wie het is.
export function accountUit(tekst) {
  let t = String(tekst || '').trim();
  const link = t.match(/instagram\.com\/([^/?#\s]+)/i);
  if (link) t = link[1];
  t = t.replace(/^@/, '').toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(t) && !(link && ['p', 'reel', 'reels', 'stories', 'explore', 'share', 'tv'].includes(t)) ? t : null;
}

// Staat de naam op de screenshot, en volg je die persoon, dan hoort het beeld erbij.
export const herkenVan = (app, account) => {
  const id = accountUit(account);
  return id && lijst(app).some(x => x.id === id) ? id : null;
};

export const vanKeuze = (app, x) => lijst(app).length ? `<select class="veld" data-van="${esc(x.id)}" aria-label="Van wie is dit" style="margin-top:6px"><option value="">Van wie?</option>${lijst(app).map(i => `<option value="${esc(i.id)}"${x.van === i.id ? ' selected' : ''}>@${esc(i.id)}</option>`).join('')}</select>` : '';

const top = (sm, veld, n) => Object.entries(sm[veld]).filter(([, w]) => w >= 0.25).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);

function kaart(app, i) {
  const beelden = (app.staat().inspo || []).filter(x => x.van === i.id && x.status !== 'archief');
  const sm = smaakVan(beelden);
  const zie = sm ? [...top(sm, 'soort', 3), ...top(sm, 'fam', 2)] : [];
  const recept = schoonRecept(i.recept);
  return `<div class="kaart"><div class="moment-kop"><a href="https://www.instagram.com/${encodeURIComponent(i.id)}/" target="_blank" rel="noopener"><b>@${esc(i.id)}</b></a>
      <span class="klein">${beelden.length ? `${beelden.length} beeld${beelden.length > 1 ? 'en' : ''}` : 'nog geen beelden'}</span></div>
    ${zie.length ? `<p class="klein" style="margin:4px 0 0"><b>Ik zie:</b> ${zie.map(esc).join(', ')}</p>` : ''}
    ${i.notitie ? `<p class="klein" style="margin:4px 0 0"><b>Wat jij mooi vindt:</b> ${esc(i.notitie)}</p>` : ''}
    ${recept ? `<p class="klein" style="margin:4px 0 0">${esc(recept.kern)}</p>
      <a class="knop vol" href="#outfits/stijl/${encodeURIComponent(i.id)}" style="margin-top:8px;text-align:center">Maak een ${esc(recept.naam || i.id)}-look</a>` : ''}
    <div class="rij" style="margin-top:8px">${recept ? `<button class="chip" data-stijl="${esc(i.id)}" type="button">Stijl bekijken</button>` : ''}<label class="chip">＋ Screenshots<input type="file" accept="image/*" multiple data-inf-in="${esc(i.id)}" hidden></label>
      <button class="chip" data-inf="${esc(i.id)}" type="button">${i.notitie ? 'Aanpassen' : 'Wat vind je mooi?'}</button></div></div>`;
}

export function influencersHtml(app) {
  const alle = lijst(app);
  return `<details id="influencers" style="margin-top:14px"><summary><b>Mijn influencers${alle.length ? ` (${alle.length})` : ''}</b></summary>
    <p class="klein">Ik kan niet zelf op Instagram meekijken. Voeg je hier een screenshot toe, dan leer ik wat jou bij die persoon aanspreekt.</p>
    ${alle.map(i => kaart(app, i)).join('')}
    <form id="inf-nieuw" class="rij" style="flex-wrap:nowrap;margin-top:10px"><input class="veld" id="inf-naam" placeholder="naam of profiellink" autocapitalize="none" autocorrect="off" aria-label="Naam of link van Instagram" style="flex:1;min-width:0"><button class="knop licht" type="submit" style="flex:none">Voeg toe</button></form>
    <p class="klein" id="inf-st" role="status"></p></details>`;
}

// `opnieuw` tekent de pagina opnieuw, `voegBeelden` zet screenshots erbij.
let open = false;
export function koppelInfluencers(el, app, opnieuw, voegBeelden) {
  const d = $('#influencers', el);
  d.open = open;
  d.addEventListener('toggle', () => { open = d.open; });
  $('#inf-nieuw', el).addEventListener('submit', e => {
    e.preventDefault();
    const id = accountUit($('#inf-naam', el).value);
    const zeg = t => { $('#inf-st', el).textContent = t; };
    if (!id) return zeg('Dit herken ik niet als naam. Plak de link van het profiel, of typ de naam.');
    if (lijst(app).some(x => x.id === id)) return zeg(`@${id} staat er al in.`);
    app.bij(s => { (s.influencers ||= []).push({ id, notitie: '' }); });
    opnieuw();
  });
  $$('[data-inf-in]', el).forEach(k => k.addEventListener('change', () => voegBeelden([...k.files], k.dataset.infIn)));
  $$('[data-inf]', el).forEach(k => k.addEventListener('click', () => bewerk(app, k.dataset.inf, opnieuw)));
  $$('[data-stijl]', el).forEach(k => k.addEventListener('click', () => {
    const i = lijst(app).find(x => x.id === k.dataset.stijl);
    stijlBlad(app, i.id, schoonRecept(i.recept), opnieuw);
  }));
  $$('[data-van]', el).forEach(k => k.addEventListener('change', () => {
    app.bij(s => { s.inspo.find(y => y.id === k.dataset.van).van = k.value || null; });
    opnieuw();
  }));
}

// Wat de app van deze stijl weet. De tekst voor de stylist mag je zelf aanpassen;
// met de kenmerken zoekt de motor in je kast.
function stijlBlad(app, id, recept, klaar) {
  const b = blad(`<h2>De stijl van ${esc(recept.naam || '@' + id)}</h2>
    <p class="waarom">${esc(recept.kern)}</p>
    <label class="lab">Hier zoek ik op in je kast</label>
    ${[...Object.entries(DELEN), [undefined, '']].map(([deel, naam]) => [naam, recept.kenmerken.filter(k => k.deel === deel)]).filter(([, l]) => l.length).map(([naam, l]) => `${naam ? `<p class="klein" style="margin:8px 0 0"><b>${esc(naam)}</b></p>` : ''}<ul class="tips">${l.map(k => `<li>${esc(k.naam)}${k.moet ? ' <span class="klein">(altijd)</span>' : ''}</li>`).join('')}</ul>`).join('')}
    <label class="lab" for="st-prompt">Dit krijgt de stylist mee</label>
    <textarea class="veld" id="st-prompt" rows="12" maxlength="4000">${esc(recept.prompt)}</textarea>
    <p class="klein">Bij deze knop laat ik je eigen stijlregels los. Alles komt wel uit je kast.</p>
    <button class="knop vol" id="st-ok" type="button" style="margin-top:14px">Bewaar</button>`);
  $('#st-ok', b).addEventListener('click', () => {
    app.bij(s => { s.influencers.find(x => x.id === id).recept = { ...recept, prompt: $('#st-prompt', b).value.trim() }; });
    b.sluit(); klaar();
  });
}

function bewerk(app, id, klaar) {
  const i = lijst(app).find(x => x.id === id);
  const b = blad(`<h2>@${esc(id)}</h2>
    <label class="lab" for="inf-not">Wat vind je hier mooi aan?</label>
    <textarea class="veld" id="inf-not" rows="3" placeholder="bijv. rustige kleuren met één stoer ding">${esc(i.notitie || '')}</textarea>
    <button class="knop vol" id="inf-ok" type="button" style="margin-top:14px">Bewaar</button>
    <button class="knop licht vol" id="inf-weg" type="button" style="margin-top:8px">Haal uit mijn lijst</button>`);
  $('#inf-ok', b).addEventListener('click', () => {
    app.bij(s => { s.influencers.find(x => x.id === id).notitie = $('#inf-not', b).value.trim(); });
    b.sluit(); klaar();
  });
  $('#inf-weg', b).addEventListener('click', () => {
    if (!confirm(`@${id} uit je lijst halen? De screenshots blijven staan.`)) return;
    app.bij(s => { s.influencers = s.influencers.filter(x => x.id !== id); });
    b.sluit(); klaar();
  });
}
