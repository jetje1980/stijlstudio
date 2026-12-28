// Wat een advertentie op Vinted nodig heeft, per stuk dat bij Vinted staat.
// Merk en maat horen bij het stuk zelf (`staat.items[id].merk` en `.maat`), de
// rest staat in `staat.items[id].verkoop`:
//   {staat, bak, prijs, onder, link, sinds}
// `prijs` op het stuk zelf blijft wat Jet er ooit voor betaalde.
// De app zet zelf niets op Vinted: dat gebeurt pas na Jets ok.
import { esc, $, extraFotos, melding, datum } from '../ui.js';

export const VERKOOP_FOTOS = [
  ['achterkant', 'achterkant'],
  ['merklabel', 'merklabel'],
  ['waslabel', 'waslabel'],
  ['vlekje', 'vlekje'],
];

// De woorden die Vinted zelf gebruikt.
export const STATEN = ['Nieuw met prijskaartje', 'Nieuw zonder prijskaartje', 'Heel goed', 'Goed', 'Heeft wat gebreken'];

const VELDEN = [['merk', 'merk'], ['maat', 'maat'], ['staat', 'staat'], ['bak', 'nummer'], ['prijs', 'vraagprijs']];
// Een winkel als Zara is ook het merk; bij een warenhuis klopt dat niet, dus
// het is een voorzet in het veld en telt pas als Jet bewaart.
const waarde = (i, k) => (k === 'merk' || k === 'maat' ? i[k] : (i.verkoop || {})[k]);

// Wat er nog mist, in woorden. `album`: de foto's staan in Google Foto's, dan
// hoeven ze niet ook nog in de app.
export function watMist(i, album) {
  const mist = VELDEN.filter(([k]) => !waarde(i, k)).map(([, l]) => l);
  if (!album) {
    const soorten = new Set(extraFotos(i).map(f => f.soort));
    for (const [k, l] of [['eigen', 'foto voorkant'], ['achterkant', 'foto achterkant'], ['merklabel', 'foto merklabel'], ['waslabel', 'foto waslabel']]) {
      if (!soorten.has(k)) mist.push(l);
    }
  }
  return mist;
}

export function verkoopLabel(i, album) {
  if ((i.verkoop || {}).link) return 'online';
  const n = watMist(i, album).length;
  return n ? `mist nog ${n}` : 'compleet';
}

// "12,50" → 12.5; leeg of onleesbaar → null
export const bedrag = t => {
  const s = String(t || '').replace(/[€\s]/g, '').replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(s) && +s > 0 ? +s : null;
};
const alsBedrag = n => (n ? (Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ',')) : '');
export const vintedLink = t => {
  try {
    const u = new URL(String(t).trim());
    return u.protocol === 'https:' && /^(www\.)?vinted\.([a-z]{2,3}|co\.uk)$/.test(u.hostname) ? u.origin + u.pathname : null;
  } catch (e) { return null; }
};

export function verkoopVak(vak, app, id, album, klaar = () => {}) {
  const i = app.alles().find(x => x.id === id) || {}, v = i.verkoop || {};
  vak.innerHTML = `<h3>Voor de advertentie</h3>
    <p class="klein" data-mist role="status"></p>
    ${vintedLink(v.link) ? `<p class="klein"><a href="${esc(vintedLink(v.link))}" target="_blank" rel="noopener">Bekijk de advertentie</a>${v.sinds ? `, online sinds ${esc(datum(v.sinds))}` : ''}</p>` : ''}
    <form class="labelform">
      <label class="lab" for="v-merk">Merk</label><input class="veld" id="v-merk" name="merk" value="${esc(i.merk || i.winkel || '')}">
      <label class="lab" for="v-maat">Maat</label><input class="veld" id="v-maat" name="maat" value="${esc(i.maat || '')}">
      <label class="lab" for="v-staat">Staat</label><select class="veld" id="v-staat" name="staat"><option value="">Kies…</option>${STATEN.map(s => `<option${s === v.staat ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>
      <label class="lab" for="v-bak">Nummer van het briefje</label><input class="veld" id="v-bak" name="bak" value="${esc(v.bak || '')}">
      <label class="lab" for="v-prijs">Vraagprijs in euro</label><input class="veld" id="v-prijs" name="prijs" inputmode="decimal" value="${esc(alsBedrag(v.prijs))}">
      <label class="lab" for="v-onder">Laagste prijs die je accepteert</label><input class="veld" id="v-onder" name="onder" inputmode="decimal" value="${esc(alsBedrag(v.onder))}">
      <label class="lab" for="v-link">Link naar de advertentie</label><input class="veld" id="v-link" name="link" inputmode="url" value="${esc(v.link || '')}">
      <p class="klein" data-fout role="alert"></p>
      <button class="knop vol" type="submit">Bewaren</button>
    </form>`;
  const f = $('form', vak);
  toonMist(vak, app, id, album);
  f.addEventListener('submit', e => {
    e.preventDefault();
    const t = Object.fromEntries([...new FormData(f)].map(([k, w]) => [k, String(w).trim()]));
    const prijs = bedrag(t.prijs), onder = bedrag(t.onder), link = t.link ? vintedLink(t.link) : null;
    const fout = t.prijs && !prijs ? 'De vraagprijs snap ik niet. Vul bijvoorbeeld 12,50 in.'
      : t.onder && !onder ? 'De laagste prijs snap ik niet. Vul bijvoorbeeld 10 in.'
      : prijs && onder && onder > prijs ? 'De laagste prijs is hoger dan de vraagprijs.'
      : t.link && !link ? 'Dit is geen link naar Vinted.' : '';
    $('[data-fout]', vak).textContent = fout;
    if (fout) return;
    app.bij(s => {
      const oud = (s.items[id] || {}).verkoop || {};
      const sinds = link ? (oud.link === link && oud.sinds) || new Date().toISOString().slice(0, 10) : null;
      s.items[id] = { ...(s.items[id] || {}), merk: t.merk, maat: t.maat, verkoop: { ...oud, staat: t.staat, bak: t.bak, prijs, onder, link, sinds } };
    });
    melding('Bewaard');
    verkoopVak(vak, app, id, album, klaar);
    klaar();
  });
}

export function toonMist(vak, app, id, album) {
  const p = $('[data-mist]', vak); if (!p) return;
  const mist = watMist(app.alles().find(x => x.id === id) || {}, album);
  p.textContent = mist.length ? `Mist nog: ${mist.join(', ')}.` : 'Alles is er voor een advertentie.';
}
