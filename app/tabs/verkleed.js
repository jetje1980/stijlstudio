// Verkleedkast: kleding voor themafeesten, op #kast/verkleed. Een stuk hoort
// hier als `verkleed` waar is. Het staat gewoon bij je stukken (staat.nieuw of
// data/kast.json), maar app.kast() laat het weg: het komt dus nooit in
// voorstellen, tassen of tellingen. Feestlooks die je bewaarde, vinden het nog
// wel, via app.metVerkleed().
import { esc, $, tegel, stip, blad, melding, verklein, upload } from '../ui.js';
import { formulier, koppel, leesFormulier } from '../labels.js';
import { kastFotoVak } from './fotos.js';
import { verplaats } from './beslissen.js';

const zet = (app, id, velden) => app.bij(s => { s.items[id] = { ...(s.items[id] || {}), ...velden }; });
export const naarVerkleedkast = (app, id) => zet(app, id, { verkleed: true });

export default function verkleedPagina(el, app) {
  const opnieuw = () => verkleedPagina(el, app);
  const lijst = app.verkleed();
  el.innerHTML = `
    <p class="klein"><a href="#kast">← Kast</a></p>
    <div class="tab-kop"><div><h1>Verkleedkast</h1><p class="sub">${lijst.length} ${lijst.length === 1 ? 'stuk' : 'stuks'} · niet in je gewone outfits</p></div>
      <button class="knop" id="v-nieuw" type="button">＋ Stuk</button></div>
    <div class="raster" id="v-raster">${lijst.map(i => tegel(i)).join('')
      || '<p class="leeg-melding" style="grid-column:1/-1">Nog leeg. Voeg iets toe, of tik in je kast op een stuk en kies Naar verkleedkast.</p>'}</div>`;
  $('#v-nieuw', el).addEventListener('click', () => bewerk(app, null, opnieuw));
  $('#v-raster', el).addEventListener('click', e => { const t = e.target.closest('[data-item]'); if (t) detail(app, t.dataset.item, opnieuw); });
}

export function detail(app, id, klaar = () => {}) {
  const i = app.item(id);
  if (!i) return;
  const looks = app.outfits().filter(o => o.items.includes(id));
  const rij = (kop, w) => w ? `<dt>${kop}</dt><dd>${w}</dd>` : '';
  const b = blad(`
    <img class="groot-foto" alt="" hidden>
    <h2>${esc(i.naam)}</h2>
    <div id="foto-vak"></div>
    ${i.beschrijving ? `<p class="klein">${esc(i.beschrijving)}</p>` : ''}
    <dl class="labels">
      ${rij('Maat', esc(i.maat))}
      ${rij('Kleur', i.kleur.map(k => stip(k) + ' ' + esc(k)).join(' &nbsp; '))}
      ${rij('In looks', looks.map(o => esc(o.naam)).join(', '))}
    </dl>
    <div class="rij" style="margin-top:16px">
      <button class="knop" data-a="bewerk" type="button">Aanpassen</button>
      <button class="knop licht" data-a="kast" type="button">Naar gewone kast</button>
    </div>
    <div class="rij" style="margin-top:8px">
      <button class="knop licht" data-a="vinted" type="button">Naar Vinted</button>
      <button class="knop licht" data-a="weg" type="button">Weg</button>
    </div>`, { opSluiten: klaar });
  kastFotoVak(app, id, b);
  b.addEventListener('click', e => {
    const a = e.target.closest('[data-a]'); if (!a) return;
    const w = a.dataset.a;
    if (w === 'bewerk') { b.sluit(); bewerk(app, i, klaar); return; }
    if (w === 'kast') {
      b.sluit();
      // Hier toegevoegd? Dan mist de stylist nog labels: eerst die invullen.
      if (i.rol === 'verkleed') { labels(app, i, klaar); return; }
      zet(app, id, { verkleed: false });
      melding('Hangt in je gewone kast'); klaar(); return;
    }
    if (!confirm(`${i.naam} ${w === 'weg' ? 'uit je verkleedkast halen' : 'naar Vinted'}? Terugzetten kan altijd bij Beslissen.`)) return;
    verplaats(app, id, w);
    b.sluit(); melding(w === 'weg' ? 'Staat bij Weg' : 'Staat bij Vinted'); klaar();
  });
}

function labels(app, i, klaar) {
  const b = blad(`<h2>Naar je gewone kast</h2><p class="sub">Kijk de labels even na, dan kan ik er outfits mee maken.</p>
    ${formulier(i, app.data.kennis.kleuren)}
    <button class="knop vol" id="v-labels" type="button" style="margin-top:16px">In mijn kast</button>`);
  koppel(b);
  $('#v-labels', b).addEventListener('click', () => {
    zet(app, i.id, { ...leesFormulier(b), nagekeken: true, verkleed: false });
    b.sluit(); melding('Hangt in je gewone kast'); klaar();
  });
}

// Nieuw stuk, of een bestaand stuk aanpassen. Een foto mag later.
function bewerk(app, i, klaar) {
  const kleuren = app.data.kennis.kleuren.map(k => k.naam);
  const keuze = (id, opties, w) => `<select class="veld" id="${id}">${opties.map(o => `<option value="${esc(o)}"${o === (w || '') ? ' selected' : ''}>${esc(o || '—')}</option>`).join('')}</select>`;
  const id = i ? i.id : 'nieuw-' + Date.now().toString(36);
  let url = i ? i.foto || null : null, bezig = false;
  const b = blad(`<h2>${i ? 'Aanpassen' : 'Nieuw in je verkleedkast'}</h2>
    <label class="lab">Foto (mag leeg)</label><input class="veld" type="file" accept="image/*" id="v-foto"><p class="klein" id="v-st"></p>
    <label class="lab">Naam</label><input class="veld" id="v-naam" value="${esc(i ? i.naam : '')}" placeholder="bijv. hoed met veren">
    <label class="lab">Maat (mag leeg)</label><input class="veld" id="v-maat" value="${esc(i ? i.maat || '' : '')}">
    <label class="lab">Kleur</label><div class="rij">${keuze('v-kleur1', kleuren, i ? i.kleur[0] : 'zwart')}${keuze('v-kleur2', [''].concat(kleuren), i ? i.kleur[1] : '')}</div>
    <label class="lab">Notitie (mag leeg)</label><textarea class="veld" id="v-tekst" rows="2">${esc(i ? i.beschrijving || '' : '')}</textarea>
    <button class="knop vol" id="v-ok" type="button" style="margin-top:16px">Bewaren</button>`);
  const st = $('#v-st', b), ok = $('#v-ok', b);
  $('#v-foto', b).addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f || bezig) return;
    bezig = ok.disabled = true; st.textContent = 'Foto uploaden…';
    // Een eigen naam per upload: anders laat Cloudinary de oude foto staan.
    try { url = await upload(await verklein(f), 'griette-wardrobe', `${id}_${Date.now().toString(36)}`); st.textContent = 'Foto staat klaar.'; }
    catch (err) { st.textContent = 'Uploaden lukte niet: ' + err.message; }
    bezig = ok.disabled = false;
  });
  ok.addEventListener('click', () => {
    const naam = $('#v-naam', b).value.trim();
    if (!naam) { melding('Geef het een naam'); return; }
    // Een derde kleur past niet in dit formulier, maar gaat niet verloren.
    const kleur = [...new Set([$('#v-kleur1', b).value, $('#v-kleur2', b).value, ...(i ? i.kleur.slice(2) : [])].filter(Boolean))];
    const velden = { naam, maat: $('#v-maat', b).value.trim(), kleur, beschrijving: $('#v-tekst', b).value.trim(), foto: url };
    if (i) zet(app, id, velden);
    else app.bij(s => { s.nieuw.push({ id, ...velden, verkleed: true, rol: 'verkleed', soort: 'verkleed', textuur: 'glad', pasvorm: 'recht', warmte: 2, formeel: 1, comfort: 3, seizoen: 'altijd', nagekeken: true }); });
    b.sluit(); melding('Bewaard'); klaar();
  });
}
