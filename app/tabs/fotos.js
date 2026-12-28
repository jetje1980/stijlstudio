// Meer foto's bij een stuk, voor jouw kast én voor Laurens pagina. Zoveel als
// je wilt, elk met een soort. Een foto is {id, url, soort}; de volgorde in de
// lijst is de volgorde waarin je ze toevoegde. `foto` op het stuk zelf blijft
// de vaste hoofdfoto, want die staat overal als miniatuur.
//
// Vinted wil foto's die je zelf maakte. Daarom is "eigen foto" een apart soort,
// en geen losse vlag: straks is `soort === 'eigen'` genoeg om een advertentie
// te vullen.
import { esc, $, $$, foto, verklein, upload, extraFotos } from '../ui.js';
import { VERKOOP_FOTOS } from './vinted.js';

export const FOTO_SOORTEN = [
  ['eigen', 'eigen foto'],
  ['winkel', 'winkelfoto'],
  ['gedragen', 'spiegelselfie'],
  ['gestyled', 'zo gestyled'],
  ['detail', 'detail'],
];
const OUD = { plat: 'plat gelegd' };   // niet meer te kiezen, wel nog te tonen
export const soortLabel = s => (FOTO_SOORTEN.concat(VERKOOP_FOTOS).find(([k]) => k === s) || [, OUD[s] || 'extra'])[1];

// Groot genoeg voor een advertentie, klein genoeg om op 4G te versturen.
const MAX = 2000;

// Tekent het vak in `vak` en houdt het zelf bij, zonder het blad te sluiten.
//   stuk()      → het stuk zoals het nu is
//   wijzig(fn)  → bewaart de lijst: fn krijgt de foto's en geeft de nieuwe terug
//   soorten     → welke knoppen er staan (bij Vinted ook achterkant en labels)
//   groot       → de grote foto in het blad, waar een tik de foto toont
export function fotoVak(vak, { id, map, stuk, wijzig, groot, soorten = FOTO_SOORTEN }) {
  let bezig = false;
  const teken = (tekst = '') => {
    const i = stuk() || {}, f = extraFotos(i);
    const plaatje = (url, label, weg = '') => `<figure><button class="extra-kijk" data-fkijk="${esc(url)}" type="button" aria-label="Bekijk ${esc(label)}"><img src="${esc(foto(url, 300))}" alt="" loading="lazy"></button>
      <figcaption>${esc(label)}</figcaption>${weg}</figure>`;
    vak.innerHTML = `
      ${f.length ? `<div class="extra-fotos">
        ${i.foto ? plaatje(i.foto, 'hoofdfoto') : ''}
        ${f.map(x => plaatje(x.url, soortLabel(x.soort), `<button class="chip" data-fweg="${esc(x.id)}" type="button" aria-label="Deze foto weghalen">×</button>`)).join('')}
      </div>` : ''}
      <div class="rij wrap" style="margin-top:10px">
        ${soorten.map(([k, l]) => `<label class="chip extra-toe">＋ ${esc(l)}<input type="file" accept="image/*" multiple data-fsoort="${k}"></label>`).join('')}
      </div>
      <p class="klein" data-fst style="margin:6px 0 0" role="status">${esc(tekst || (f.some(x => x.soort === 'eigen') ? '' : 'Nog geen eigen foto. Die heb je nodig als je dit op Vinted zet.'))}</p>`;
    if (groot) {
      const url = i.foto || (f[0] || {}).url;
      groot.hidden = !url;
      if (url) groot.src = foto(url, 900);
    }
    $$('[data-fkijk]', vak).forEach(k => k.addEventListener('click', () => {
      if (!groot) return;
      groot.src = foto(k.dataset.fkijk, 900);
      groot.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }));
    $$('[data-fweg]', vak).forEach(k => k.addEventListener('click', () => {
      if (bezig || !confirm('Deze foto weghalen?')) return;
      wijzig(l => l.filter(x => x.id !== k.dataset.fweg));
      teken();
    }));
    $$('[data-fsoort]', vak).forEach(k => k.addEventListener('change', () => voegToe([...k.files], k.dataset.fsoort)));
  };

  async function voegToe(files, soort) {
    if (bezig || !files.length) return;
    bezig = true;
    $$('[data-fsoort]', vak).forEach(k => { k.disabled = true; });
    const st = $('[data-fst]', vak);
    let gelukt = 0, fout = '';
    for (const [n, f] of files.entries()) {
      st.textContent = files.length > 1 ? `Foto ${n + 1} van ${files.length} uploaden…` : 'Foto uploaden…';
      try {
        const fid = 'f-' + Date.now().toString(36) + n;
        const url = await upload(await verklein(f, MAX), map, `${id}_${fid}`);
        wijzig(l => [...l, { id: fid, url, soort }]);
        gelukt++;
      } catch (err) { fout = err.message || 'dit bestand kan ik niet lezen'; }
    }
    bezig = false;
    // Niet stil mislukken: anders denk je dat de foto erbij staat.
    const mis = files.length - gelukt;
    teken(mis ? `${mis} van ${files.length} foto${files.length === 1 ? '' : "'s"} niet toegevoegd: ${fout}` : '');
  }
  teken();
}

// Hetzelfde vak voor een stuk uit jouw kast, ook als het al bij Vinted of Weg staat.
// Met `verkoop` staan de foto's voor de advertentie vooraan; `na` hoort elke wijziging.
export const kastFotoVak = (app, id, b, { verkoop = false, na = () => {} } = {}) => fotoVak($('#foto-vak', b), {
  id, map: 'griette-item-extra', groot: $('.groot-foto', b),
  stuk: () => app.alles().find(x => x.id === id),
  soorten: verkoop ? [FOTO_SOORTEN[0], ...VERKOOP_FOTOS, FOTO_SOORTEN[4]] : FOTO_SOORTEN,
  wijzig: fn => { app.bij(s => { (s.items[id] ||= {}).fotos = fn(extraFotos({ ...s.nieuw.find(x => x.id === id), ...s.items[id] })); }); na(); },
});
