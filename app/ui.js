// Kleine bouwstenen die elke tab gebruikt.
import { hex } from './kleur.js';
import { kluisPad, kluisLink, onbekend, inKluis } from './kluis.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// Het adres om te tonen: een tijdelijke link uit de afgesloten fotomap, en
// anders (oude foto's) Cloudinary, dat een verkleinde versie geeft.
export function foto(url, b = 360) {
  if (!url) return '';
  const link = kluisLink(url, b);
  if (link) return link;
  if (/^kluis:/.test(url)) return kluisPad(url) ? onbekend() : '';
  if (!/res\.cloudinary\.com/.test(url)) return url;
  return url.replace('/image/upload/', `/image/upload/f_auto,q_auto,c_limit,w_${b}/`);
}

// De voorbeeldfoto's uit je stijlrapport staan ook in de afgesloten fotomap.
export const rapportFoto = b => foto('kluis:griette-kennis/rapport-' + b.foto, 400);

export function stip(kleur, groot = 12) {
  return `<span class="stip" style="width:${groot}px;height:${groot}px;background:${hex(kleur)}" title="${esc(kleur)}"></span>`;
}

// Alle extra foto's van een stuk, en de foto die je als eerste ziet.
export const extraFotos = i => (i && Array.isArray(i.fotos) ? i.fotos.filter(f => f && f.url) : []);
export const eersteFoto = i => i.foto || (extraFotos(i)[0] || {}).url;

export function tegel(item, extra = '') {
  const f = foto(eersteFoto(item), 300);
  return `<button class="tegel" data-item="${esc(item.id)}" type="button">
    ${f ? `<img src="${esc(f)}" alt="" loading="lazy">` : `<span class="tegel-leeg" style="background:${hex(item.kleur[0])}"></span>`}
    <span class="tegel-naam">${esc(item.naam)}</span>${extra}
  </button>`;
}

// Een rijtje kleine foto's als voorproefje van een outfit.
export function collage(items, max = 6) {
  const rest = items.length - max;
  return `<div class="collage n${Math.min(items.length, max)}">${items.slice(0, max).map(i =>
    i.foto ? `<img src="${esc(foto(i.foto, 220))}" alt="" loading="lazy">` : `<span style="background:${hex(i.kleur[0])}"></span>`).join('')}
    ${rest > 0 ? `<em>+${rest}</em>` : ''}</div>`;
}

export function chips(naam, opties, gekozen, { meer = false } = {}) {
  return `<div class="chips" data-chips="${esc(naam)}">${opties.map(([w, label]) =>
    `<button type="button" class="chip${(meer ? (gekozen || []).includes(w) : gekozen === w) ? ' aan' : ''}" data-w="${esc(w)}">${label}</button>`).join('')}</div>`;
}

// De terugknop van je telefoon sluit het bovenste venster. Elk open venster
// is daarvoor één stap in de geschiedenis: {blad: 1}, {blad: 2}, … Sluit je met
// het kruisje, dan gaat die stap er ook weer af.
const vensters = [];
const stap = () => (history.state && history.state.blad) || 0;
const nogOpen = () => {
  // main.js haalt vensters weg als je naar een ander scherm gaat
  for (let n = vensters.length - 1; n >= 0; n--) if (!vensters[n].isConnected) vensters.splice(n, 1);
  return vensters.length;
};
// Teruggaan kost de telefoon heel even. Tik je in dat moment al door naar een
// ander scherm, dan zou je daarvan terugspringen: `onderweg` onthoudt dat scherm.
let onderweg = null;
const gelijk = () => {
  const te = stap() - nogOpen();
  if (te <= 0) return;
  const o = onderweg = { van: location.href, naar: '' };
  setTimeout(() => { if (onderweg === o) onderweg = null; }, 1000);
  history.go(-te);
};
if (typeof window !== 'undefined') {   // de rekentests laden dit bestand zonder browser
  if (stap()) history.replaceState(null, '');   // herladen met een venster open: dat is nu weg
  window.addEventListener('popstate', () => {
    if (onderweg && location.href !== onderweg.van) onderweg.naar = location.hash;
    else if (onderweg) {
      const { naar } = onderweg;
      onderweg = null;
      if (naar) { location.hash = naar; return; }
    }
    while (nogOpen() > stap()) vensters[vensters.length - 1].sluit();
    gelijk();
  });
}

// Onderblad dat over de pagina schuift. Geeft het element terug.
export function blad(html, { opSluiten } = {}) {
  const achter = document.createElement('div');
  achter.className = 'blad-achter';
  achter.innerHTML = `<div class="blad" role="dialog" aria-modal="true"><button class="blad-dicht" aria-label="Sluiten" type="button">×</button>${html}</div>`;
  document.body.appendChild(achter);
  document.body.classList.add('blad-open');
  requestAnimationFrame(() => achter.classList.add('open'));
  const sluit = () => {
    const plek = vensters.indexOf(achter);
    if (plek < 0) return;   // al dicht
    vensters.splice(plek, 1);
    achter.classList.remove('open');
    document.body.classList.toggle('blad-open', nogOpen() > 0);
    // Even wachten: soms gaat er meteen een ander venster of scherm open.
    setTimeout(gelijk, 0);
    setTimeout(() => achter.remove(), 250);
    opSluiten && opSluiten();
  };
  achter.addEventListener('click', e => { if (e.target === achter || e.target.closest('.blad-dicht')) sluit(); });
  achter.sluit = sluit;
  nogOpen();
  vensters.push(achter);
  if (stap() < vensters.length) history.pushState({ blad: vensters.length }, '');
  return achter;
}

let toastTimer;
// `actie`: { knop, doe } zet er een knop bij, bijvoorbeeld "Ongedaan maken".
export function melding(tekst, ms = 2600, actie) {
  let t = $('#melding');
  if (!t) { t = document.createElement('div'); t.id = 'melding'; document.body.appendChild(t); }
  t.textContent = tekst;
  t.classList.toggle('met-knop', !!actie);
  if (actie) {
    const k = document.createElement('button');
    k.type = 'button'; k.textContent = actie.knop;
    k.addEventListener('click', () => { t.classList.remove('zicht'); actie.doe(); });
    t.appendChild(k);
  }
  t.classList.add('zicht');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('zicht'), ms);
}

export function datum(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' });
}

export async function verklein(bestand, max = 1400) {
  const url = URL.createObjectURL(bestand);
  const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const s = Math.min(1, max / Math.max(im.width, im.height));
  const c = document.createElement('canvas');
  c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);   // doorzichtig wordt wit, niet zwart
  x.drawImage(im, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return c.toDataURL('image/jpeg', 0.85);
}

// Uploaden naar de afgesloten fotomap: groot, en een kleine voor de tegels.
// Een eigen naam per keer, zodat een nieuwe foto nooit de oude laat staan.
export async function upload(dataUrl, map, id) {
  const klein = await verklein(await (await fetch(dataUrl)).blob(), 700);
  return inKluis(`${map}/griette_${String(id).replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 90)}_${Date.now().toString(36)}`, dataUrl, klein);
}
