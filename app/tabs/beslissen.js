// Beslissen: stukken waarvan je nog niet weet of ze blijven, plus wat eruit is.
// Vier lijsten op #kast/beslissen:
//   beslis — staat.beslissen: hele stukken, nog niet in je kast
//   vinted — staat.vinted: [{id, sinds, album}], album = foto's staan in Google Foto's
//   verkocht — staat.verkocht: [{id, datum}], op Vinted of ergens anders verkocht
//   weg    — staat.weg, zonder wat bij Vinted of Verkocht staat
// Wat eruit gaat, blijft bewaard (in de basis of staat.nieuw) en staat
// alleen in `weg`. Daardoor is terugzetten altijd één tik.
import { esc, $, $$, tegel, foto, blad, melding, datum, chips } from '../ui.js';
import { kastFotoVak } from './fotos.js';
import { verkoopVak, toonMist, verkoopLabel } from './vinted.js';

let lijst = 'beslis';

export const teBeslissen = app => app.staat().beslissen || [];
const bijVinted = app => app.staat().vinted || [];
const verkochtLijst = app => app.staat().verkocht || [];
const vandaag = () => new Date().toISOString().slice(0, 10);

const zonder = (l, id) => (l || []).filter(x => (x.id || x) !== id);
const uitBeslissen = (s, id) => {
  const i = (s.beslissen || []).find(x => x.id === id);
  if (!i) return;
  if (!s.nieuw.some(x => x.id === id)) s.nieuw.push(i);
  s.beslissen = zonder(s.beslissen, id);
};

// De enige plek die een stuk verplaatst: 'kast', 'verkleed', 'vinted',
// 'verkocht' of 'weg'. 'kast' laat een verkleedstuk in de verkleedkast.
export function verplaats(app, id, waarheen) {
  app.bij(s => {
    uitBeslissen(s, id);
    s.weg = zonder(s.weg, id);
    if (waarheen === 'verkleed') s.items[id] = { ...(s.items[id] || {}), verkleed: true };
    else if (waarheen !== 'kast') s.weg.push(id);
    const oud = (s.vinted || []).find(x => x.id === id);
    s.vinted = zonder(s.vinted, id);
    if (waarheen === 'vinted') s.vinted.push(oud || { id, sinds: vandaag(), album: false });
    const eerder = (s.verkocht || []).find(x => x.id === id);
    s.verkocht = zonder(s.verkocht, id);
    if (waarheen === 'verkocht') s.verkocht.push(eerder || { id, datum: vandaag() });
  });
}

export default function beslissenPagina(el, app) {
  const opnieuw = () => beslissenPagina(el, app);
  const perId = new Map(app.alles().map(i => [i.id, i]));
  const beslis = teBeslissen(app);
  const vinted = bijVinted(app).filter(v => perId.has(v.id));
  const verkocht = verkochtLijst(app).filter(v => perId.has(v.id));
  const elders = new Set(vinted.concat(verkocht).map(v => v.id));
  const weg = [...new Set(app.staat().weg)].filter(id => perId.has(id) && !elders.has(id)).reverse();
  const album = (app.staat().instel || {}).vintedAlbum || '';

  const kaart = i => `<div class="kaart beslis" data-id="${esc(i.id)}">
    ${i.foto ? `<img src="${esc(foto(i.foto, 400))}" alt="" loading="lazy">` : ''}
    <div><h4>${esc(i.naam)}</h4>
      <p class="klein">${[i.winkel, i.maat && 'maat ' + i.maat, i.besteld && 'besteld ' + new Date(i.besteld + 'T12:00').toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' })].filter(Boolean).map(esc).join(' · ')}</p>
      <button class="knop vol" data-naar="kast" type="button">In mijn kast</button>
      <div class="rij"><button class="knop licht" data-naar="vinted" type="button">Vinted</button><button class="knop licht" data-naar="weg" type="button">Weg</button></div>
      <div class="rij"><button class="knop licht" data-naar="verkleed" type="button">Verkleedkast</button><button class="knop licht" data-naar="verkocht" type="button">Al verkocht</button></div></div></div>`;
  const leeg = t => `<p class="leeg-melding" style="grid-column:1/-1">${t}</p>`;

  el.innerHTML = `
    <p class="klein"><a href="#kast">← Kast</a></p>
    <h1>Blijft het of gaat het weg?</h1>
    ${chips('b-lijst', [['beslis', `Nog beslissen (${beslis.length})`], ['vinted', `Vinted (${vinted.length})`], ['verkocht', `Verkocht (${verkocht.length})`], ['weg', `Weg (${weg.length})`]], lijst)}
    ${lijst === 'beslis' ? (beslis.map(kaart).join('') || leeg('Niets te beslissen. Wil je iets uit je kast doen? Tik daar op het stuk en kies Naar Vinted, Al verkocht of Weg.'))
    : lijst === 'vinted' ? `<p class="klein">Deze stukken wil je verkopen. Ze doen niet meer mee in je outfits. Tik op een stuk om aan te vullen wat nog mist.${/^https:\/\/photos\.google\.com\//.test(album) ? ` <a href="${esc(album)}" target="_blank" rel="noopener">Open je Vinted-album</a>` : ''}</p>
      <div class="raster">${vinted.map(v => tegel(perId.get(v.id), `<span class="label">${esc(verkoopLabel(perId.get(v.id), v.album))}</span>`)).join('') || leeg('Nog niets voor Vinted.')}</div>`
    : lijst === 'verkocht' ? `<p class="klein">Verkocht, op Vinted of ergens anders. Tik op een stuk als het toch niet klopt.</p>
      <div class="raster">${verkocht.slice().reverse().map(v => tegel(perId.get(v.id))).join('') || leeg('Nog niets verkocht.')}</div>`
    : `<p class="klein">Uit je kast. Tik op een stuk om het terug te zetten.</p>
      <div class="raster">${weg.map(id => tegel(perId.get(id))).join('') || leeg('Nog niets weggedaan.')}</div>`}`;

  $$('[data-chips="b-lijst"] .chip', el).forEach(b => b.addEventListener('click', () => { lijst = b.dataset.w; opnieuw(); }));
  $$('[data-naar]', el).forEach(b => b.addEventListener('click', () => {
    const naar = b.dataset.naar;
    verplaats(app, b.closest('[data-id]').dataset.id, naar);
    melding({ kast: 'Hangt in je kast', verkleed: 'Hangt in je verkleedkast', vinted: 'Staat bij Vinted', verkocht: 'Staat bij Verkocht', weg: 'Staat bij Weg' }[naar]);
    opnieuw();
  }));
  $$('.raster [data-item]', el).forEach(t => t.addEventListener('click', () => eruit(app, perId.get(t.dataset.item), vinted.find(v => v.id === t.dataset.item), verkocht.some(v => v.id === t.dataset.item), opnieuw)));
}

// Een stuk dat eruit is: terugzetten, of doorschuiven tussen Vinted, Verkocht en Weg.
function eruit(app, i, v, isVerkocht, klaar) {
  const b = blad(`<img class="groot-foto" alt="" hidden>
    <h2>${esc(i.naam)}</h2>
    <div id="foto-vak"></div>
    ${v ? `<p class="klein">Bij Vinted sinds ${esc(datum(v.sinds))}. ${v.album ? "De foto's staan in je Vinted-album." : "De foto's staan nog niet in je Vinted-album."}</p><div id="verkoop-vak"></div>` : ''}
    ${i.verkleed ? `<button class="knop${v ? ' licht' : ''} vol" data-naar="kast" data-zeg="Hangt weer in je verkleedkast" type="button"${v ? ' style="margin-top:24px"' : ''}>Terug in mijn verkleedkast</button>`
      : `<button class="knop${v ? ' licht' : ''} vol" data-naar="kast" type="button"${v ? ' style="margin-top:24px"' : ''}>Terug in mijn kast</button>
    <button class="knop licht vol" data-naar="verkleed" data-zeg="Hangt in je verkleedkast" type="button" style="margin-top:8px">Naar verkleedkast</button>`}
    <div class="rij" style="margin-top:8px">
      ${v ? '' : '<button class="knop licht" data-naar="vinted" data-zeg="Staat bij Vinted" type="button">Naar Vinted</button>'}
      ${isVerkocht ? '' : '<button class="knop licht" data-naar="verkocht" data-zeg="Verkocht, mooi!" type="button">Verkocht</button>'}
      ${v || isVerkocht ? '<button class="knop licht" data-naar="weg" data-zeg="Staat bij Weg" type="button">Weg</button>' : ''}</div>`);
  const vak = $('#verkoop-vak', b);
  kastFotoVak(app, i.id, b, v ? { verkoop: true, na: () => { toonMist(vak, app, i.id, v.album); klaar(); } } : {});
  if (v) verkoopVak(vak, app, i.id, v.album, klaar);
  $$('[data-naar]', b).forEach(k => k.addEventListener('click', () => {
    verplaats(app, i.id, k.dataset.naar);
    b.sluit(); melding(k.dataset.zeg || 'Hangt weer in je kast'); klaar();
  }));
}
