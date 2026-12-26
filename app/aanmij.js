// "Zie het aan mij": een beeld van jou in deze look, naast de losse stukken.
// Het beeld maakt de Supabase-functie `aan-mij` (Google, met jouw sleutel op de
// server). Dat kost geld, dus alleen als jij tikt, en één keer per look: daarna
// staat het in `staat.beelden` ({id: de stukken, url, datum}) en in de fotomap.
// Je twee foto's staan in `staat.mij` ({gezicht, lijf}).
import { esc, $, $$, foto, blad, melding, verklein, upload, eersteFoto } from './ui.js';
import { kluisPad, vraagFunctie } from './kluis.js';
import { lees, bij } from './opslag.js';

export const KOST = '± 7 cent';
const NAMEN = { gezicht: 'Je gezicht', lijf: 'Van top tot teen' };
const VOLGORDE = ['heel', 'boven', 'onder', 'laag', 'jas', 'schoen', 'tas', 'accessoire'];
const bezig = new Set();
const looks = new Map();   // sleutel → stukken, van wat er nu in beeld staat

const sleutel = items => items.map(i => i.id).sort().join('|');
export const beeldVan = items => (lees().beelden || []).find(b => b.id === sleutel(items))?.url || '';

// Badkleding slaan we over: daar maken we geen beelden van.
const kan = items => items.some(i => ['boven', 'heel', 'onder'].includes(i.rol)) && !items.some(i => i.rol === 'zwem');

function blok(id) {
  const url = beeldVan(looks.get(id));
  if (bezig.has(id)) return '<div class="mij wacht" role="status">Ik trek het je aan… dit duurt ongeveer een halve minuut.</div>';
  if (url) return `<button class="mij beeld" data-mij="kijk" type="button" aria-label="Bekijk jezelf in deze look"><img src="${esc(foto(url, 900))}" alt="Jij in deze look"></button>`;
  return `<button class="mij chip" data-mij="maak" type="button">Zie het aan mij <span class="klein">${KOST}</span></button>`;
}
// Om de stukken van een outfit heen: links de stukken, rechts jij.
export function metMij(items, stukken) {
  if (!kan(items)) return stukken;
  const id = sleutel(items);
  looks.set(id, items);
  return `<div class="look-rij${beeldVan(items) ? ' met' : ''}" data-look="${esc(id)}">${stukken}${blok(id)}</div>`;
}
function ververs(id) {
  $$('.look-rij').filter(r => r.dataset.look === id).forEach(r => {
    r.classList.toggle('met', !!beeldVan(looks.get(id)));
    $('.mij', r).outerHTML = blok(id);
  });
}

async function maak(id) {
  if (bezig.has(id)) return;
  const { gezicht, lijf } = lees().mij || {};
  if (!gezicht || !lijf) return fotosKiezen(() => maak(id));
  const items = [...looks.get(id)].sort((a, b) => VOLGORDE.indexOf(a.rol) - VOLGORDE.indexOf(b.rol));
  bezig.add(id); ververs(id);
  try {
    const d = await vraagFunctie('aan-mij', {
      gezicht: kluisPad(gezicht), lijf: kluisPad(lijf),
      stukken: items.map(i => ({ pad: kluisPad(eersteFoto(i)), wat: [i.naam, i.soort, (i.kleur || []).join(' en '), i.print, i.materiaal].filter(Boolean).join(', ') })),
    });
    const url = await upload(await verklein(await (await fetch(d.beeld)).blob(), 1600), 'griette-kaarten', 'aan-mij');
    bij(s => { s.beelden = (s.beelden || []).filter(b => b.id !== id).concat({ id, url, datum: new Date().toISOString().slice(0, 10) }); });
  } catch (e) { melding('Dat lukte niet: ' + e.message, 6000); }
  bezig.delete(id); ververs(id);
}

function kijk(id) {
  const b = blad(`<h2>Zo staat het jou</h2><img class="groot-foto" src="${esc(foto(beeldVan(looks.get(id)), 1200))}" alt="Jij in deze look">
    <p class="klein">Nagemaakt beeld: hoe iets echt valt, kan anders zijn.</p>
    <div class="rij"><button class="knop licht" data-k="opnieuw" type="button">Opnieuw maken (${KOST})</button>
      <button class="knop licht" data-k="fotos" type="button">Andere foto's van mij</button>
      <button class="knop licht" data-k="weg" type="button">Weghalen</button></div>`);
  b.addEventListener('click', e => {
    const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return;
    b.sluit();
    if (k === 'opnieuw') maak(id);
    if (k === 'fotos') fotosKiezen();
    if (k === 'weg') { bij(s => { s.beelden = s.beelden.filter(x => x.id !== id); }); ververs(id); }
  });
}

// Twee foto's van jou: één keer kiezen, daarna altijd dezelfde.
function fotosKiezen(klaar) {
  const b = blad('<h2>Twee foto\'s van jou</h2><p class="sub">Kies recente foto\'s waar je jezelf goed op vindt staan. Ze gaan met de foto\'s van je kleding naar Google om het beeld te maken.</p><div id="mij-fotos"></div>');
  const plek = $('#mij-fotos', b);
  const teken = (st = '') => {
    const mij = lees().mij || {};
    plek.innerHTML = `<div class="twee">${Object.entries(NAMEN).map(([k, l]) => `<label class="mij-kies">${mij[k] ? `<img src="${esc(foto(mij[k], 400))}" alt="">` : '<span class="mij-leeg">＋</span>'}<b>${l}</b>
        <span class="klein">${mij[k] ? 'Tik voor een andere' : 'Kies een foto'}</span><input type="file" accept="image/*" data-mijfoto="${k}"></label>`).join('')}</div>
      <p class="klein" role="status">${esc(st)}</p>
      ${mij.gezicht && mij.lijf ? `<button class="knop vol" id="mij-klaar" type="button">${klaar ? `Maak het beeld (${KOST})` : 'Klaar'}</button>` : ''}`;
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
  const id = k.closest('.look-rij').dataset.look;
  k.dataset.mij === 'kijk' ? kijk(id) : maak(id);
}, true);
