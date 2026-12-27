// "Maak na": de foto links, jouw stukken rechts, stuk voor stuk. Het rekenwerk staat
// in namaak.js. Wat je zelf anders kiest, en wat de stylist koos toen hij naar je
// kastfoto's keek, staat bij het beeld in `na`: { vast, anders, tips, mist, gekeken }.
import { naMaken, gedragenZo } from '../namaak.js';
import { silhouetZin, stofZin, verhoudingZin, stukkenKleurZin } from '../vorm.js';
import { METHODEN, kleurNamen } from '../kleur.js';
import { SOORT_ROL } from '../labels.js';
import { kiesOpBeeld, LEES_VERSIE } from '../ai.js';
import { laadBeeld } from '../kaart.js';
import { esc, $, $$, stip, foto, eersteFoto, blad, melding, tegel } from '../ui.js';
import { outfitHtml, vandaagBijhouden, SLOT_NAAM } from './outfits.js';

const GRAAD = { zelfde: ['goed', 'Dit heb je'], lijkt: ['bijna', 'Lijkt erop'], anders: ['ver', 'Komt het dichtst'] };
const beeldVan = (app, id) => (app.staat().inspo || []).find(y => y.id === id);
const plaatje = i => { const f = i && foto(eersteFoto(i), 300); return f ? `<img src="${esc(f)}" alt="" loading="lazy">` : `<span class="leeg">${i ? stip(i.kleur[0], 26) : '–'}</span>`; };

// `leesOpnieuw(klaar)`: het beeld nog eens laten lezen (inspo.js).
export function naMakenBlad(app, id, { leesOpnieuw } = {}) {
  const b = blad('<div data-na-in></div>');
  let r, stylist = '';
  const reken = () => {
    const x = beeldVan(app, id);
    r = naMaken(app.kast(), x.analyse, { rapport: app.data.rapport, geheugen: app.staat().geheugen }, x.na?.vast || {});
    return x;
  };
  const bewaarNa = f => app.bij(s => { const y = s.inspo.find(z => z.id === id); y.na = f(y.na || {}, y); });

  const rij = (g, x) => {
    const [klas, tekst] = g.item ? GRAAD[g.graad] : ['mist', 'Heb je niet'];
    const zelf = x.na?.zelf?.includes(String(g.n)), oog = !zelf && x.na?.anders?.[g.n];
    const anders = oog ? [oog] : g.anders;
    return `<button class="na-stuk" data-n="${g.n}" type="button">${plaatje(g.item)}<span>
      <span class="klein">${esc(g.stuk.wat || g.stuk.soort)}</span>
      <b>${g.item ? esc(g.item.naam) : g.opties.length ? 'Weggelaten' : 'Niets dat erop lijkt'}</b>
      <span class="na-graad ${klas}">${tekst}</span>${g.item && anders.length ? `<span class="klein"> ${esc(anders.join(' · '))}</span>` : ''}
      ${g.straks ? `<span class="klein" style="display:block">Straks beter: ${esc(g.straks.naam)}</span>` : ''}</span><i>↻</i></button>`;
  };

  const teken = () => {
    const x = reken(), a = x.analyse, d = r.doel || {}, na = x.na || {};
    const kleding = r.gevonden, raak = kleding.filter(g => g.item && g.graad !== 'anders').length;
    const oud = a.versie !== LEES_VERSIE;
    const zo = gedragenZo(r.gevonden);
    $('[data-na-in]', b).innerHTML = `<h2>Zo bouw je hem na</h2>
    <div class="na-kop"><img src="${esc(foto(x.beeld, 600))}" alt="De foto die je namaakt"><div>
      <p style="margin:0 0 6px"><b>${raak} van de ${kleding.length} stukken</b> heb je, of iets wat er echt op lijkt.</p>
      ${(a.sleutel || []).length ? `<p class="klein" style="margin:0 0 6px"><b>Dit maakt de look:</b> ${esc(a.sleutel.join(', '))}</p>` : `<p class="klein" style="margin:0 0 6px">${esc(a.samenvatting || '')}</p>`}
      ${na.mist ? `<p class="klein" style="margin:0"><b>Maakt het verschil:</b> ${esc(na.mist)}</p>` : ''}</div></div>
    ${oud && leesOpnieuw ? `<div class="kaart" style="margin-top:10px"><p class="klein" style="margin:0 0 8px">Deze foto las ik nog op de oude manier. Lees ik hem opnieuw, dan kijk ik ook naar lengte, hals, laagjes en hoe alles gedragen wordt. Kost een paar cent.</p>
      <button class="knop licht" data-doe="lees" type="button">Lees de foto opnieuw</button></div>` : ''}
    <h3>Stuk voor stuk</h3>
    <p class="klein" style="margin:0 0 4px">Tik op een stuk om iets anders te kiezen.</p>
    ${kleding.map(g => rij(g, x)).join('')}
    ${r.exact && r.exact.erbij.length ? `<p class="klein" style="margin:12px 0 2px">Niet te zien op de foto, dus kies ik iets rustigs:</p>${r.exact.erbij.map(e => `<button class="na-stuk" data-erbij="${e.slot}" type="button">${plaatje(e.item)}<span><span class="klein">${esc(SLOT_NAAM[e.slot])}</span><b>${esc(e.item.naam)}</b></span><i>↻</i></button>`).join('')}` : ''}
    <div class="rij" style="margin-top:12px"><button class="knop licht" data-doe="kijk" type="button">Laat de stylist meekijken</button></div>
    <p class="klein" data-stylist role="status" style="margin:6px 0 0">${esc(stylist || (na.gekeken ? 'De stylist legde je kastfoto\'s al naast dit beeld.' : 'Die legt je kastfoto\'s naast dit beeld en kiest op het oog. Kost een paar cent.'))}</p>
    ${r.exact ? `<h3>De hele look</h3><div class="kaart" data-look-na="exact">${outfitHtml(r.exact, { zo })}
      ${(na.tips || []).length || Object.keys(zo).length ? `<h4 style="margin:12px 0 0">Zo draag je hem, net als op de foto</h4><ul class="tips">${r.gevonden.filter(g => g.item && zo[g.item.id]).map(g => `<li>${esc(g.item.naam)}: ${esc(zo[g.item.id])}</li>`).join('')}${(na.tips || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      ${r.botst.length ? '<p class="klein" style="margin:8px 0 0">Waar ⚠︎ staat, botst de foto met je stijlregels. Jij koos dit beeld, dus ik laat hem toch zien.</p>' : ''}
      ${knoppen}</div>` : '<p class="klein">Ik zie op deze foto geen stukken die ik kan namaken.</p>'}
    ${r.rapport ? `<details class="na-meer"><summary>Dezelfde look, binnen je stijlregels</summary><div class="kaart" data-look-na="rapport">${outfitHtml(r.rapport, { zo: gedragenZo(r.rapport.rijen) })}${knoppen}</div></details>` : ''}
    <details class="na-meer"><summary>Wat ik op de foto zie</summary>
      ${a.samenvatting ? `<p class="klein">${esc(a.samenvatting)}</p>` : ''}
      ${d.silhouet ? `<p class="klein"><b>Silhouet:</b> ${esc(silhouetZin(d.silhouet))}${a.silhouet.uitleg ? '. ' + esc(a.silhouet.uitleg) : ''}</p>` : ''}
      ${d.stof ? `<p class="klein"><b>Stof:</b> ${esc(stofZin(d.stof))}${a.stof.uitleg ? '. ' + esc(a.stof.uitleg) : ''}</p>` : ''}
      <p class="klein"><b>Kleur per stuk:</b> ${esc(stukkenKleurZin(a.stukken)) || 'niet gelezen'}</p>
      ${d.verhouding ? `<p class="klein"><b>Verhouding:</b> ${esc(verhoudingZin(d.verhouding))}</p>` : ''}
      ${d.methode ? `<p class="klein"><b>Kleurmanier:</b> ${esc(METHODEN[d.methode].naam)}</p>` : ''}
      ${a.kleurNotities ? `<p class="klein"><b>Waar ik twijfel:</b> ${esc(a.kleurNotities)}</p>` : ''}</details>
    ${(a.ideeen || []).length ? `<h3>Om mee te nemen</h3><ul class="tips">${a.ideeen.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}`;
  };
  const knoppen = '<div class="rij" style="margin-top:12px"><button class="knop" data-doe="bewaar" type="button">Bewaar</button><button class="knop licht" data-doe="vandaag" type="button">Vandaag aan</button></div>';
  teken();

  // Een ander stuk kiezen, of zeggen dat ik het verkeerd zie.
  const kies = g => {
    const naam = g.stuk.wat || g.stuk.soort, eigen = g.stuk.kleur || [];
    const k = blad(`<h2>${esc(naam)}</h2>
      ${g.opties.length ? `<p class="sub">Uit je kast, wat er het meest op lijkt eerst.</p><div class="raster">${g.opties.map(i => tegel(i, i === g.item ? '<span class="label">nu gekozen</span>' : '')).join('')}</div>` : '<p class="sub">In je kast hangt niets dat hierop lijkt.</p>'}
      ${g.item && !['boven', 'onder', 'heel'].includes(g.slot) ? '<button class="knop licht vol" data-zonder type="button" style="margin-top:12px">Laat dit stuk weg</button>' : ''}
      <details class="na-meer"><summary>Zie ik dit stuk verkeerd?</summary>
        <label class="lab" for="na-soort">Het is een</label><select class="veld" id="na-soort">${Object.keys(SOORT_ROL).filter(s => s !== 'zwemkleding').map(s => `<option${s === g.stuk.soort ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>
        <label class="lab" for="na-kleur">De kleur is</label><select class="veld" id="na-kleur">${eigen[0] ? '' : '<option value="" selected>weet ik niet</option>'}${kleurNamen().map(s => `<option${s === eigen[0] ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>
        <button class="knop vol" data-klopt type="button" style="margin-top:12px">Zo klopt het</button>
        <button class="knop licht vol" data-eruit type="button" style="margin-top:8px">Dit staat er niet op</button></details>`);
    const zet = w => { bewaarNa(na => ({ ...na, vast: { ...na.vast, [g.n]: w }, zelf: [...new Set([...(na.zelf || []), String(g.n)])] })); k.sluit(); teken(); };
    k.addEventListener('click', e => {
      const t = e.target.closest('[data-item]');
      if (t) return zet(t.dataset.item);
      if (e.target.closest('[data-zonder]')) return zet(null);
      const klopt = e.target.closest('[data-klopt]');
      if (!klopt && !e.target.closest('[data-eruit]')) return;
      const soort = $('#na-soort', k).value, kleur = $('#na-kleur', k).value;
      app.bij(s => {
        const y = s.inspo.find(z => z.id === id), st = y.analyse.stukken;
        if (klopt) {
          const was = st[g.n];
          st[g.n] = { ...was, soort, rol: SOORT_ROL[soort], kleur: kleur ? [kleur, ...(kleur === was.kleur?.[0] ? was.kleur.slice(1) : [])] : [] };
          if (y.na?.vast) delete y.na.vast[g.n];
        } else { st.splice(g.n, 1); delete y.na; }   // de nummers schuiven op
      });
      k.sluit(); teken();
    });
  };
  const kiesErbij = e => {
    const k = blad(`<h2>${esc(SLOT_NAAM[e.slot])}</h2><p class="sub">Dit staat niet op de foto. Kies zelf wat je erbij wilt.</p><div class="raster">${e.opties.map(i => tegel(i)).join('')}</div>`);
    k.addEventListener('click', ev => {
      const t = ev.target.closest('[data-item]'); if (!t) return;
      bewaarNa(na => ({ ...na, vast: { ...na.vast, ['+' + e.slot]: t.dataset.item } })); k.sluit(); teken();
    });
  };

  const kijk = async knop => {
    knop.disabled = true; stylist = ''; $('[data-stylist]', b).textContent = 'De stylist legt je kastfoto\'s naast het beeld… dit duurt ongeveer een halve minuut.';
    try {
      const x = beeldVan(app, id);
      // Wat jij zelf koos, blijft staan.
      const zelf = new Set(x.na?.zelf || []);
      const rijen = r.gevonden.filter(g => g.opties.length && !zelf.has(String(g.n))).slice(0, 8)
        .map((g, n) => ({ n: g.n, letter: 'ABCDEFGH'[n], wat: [g.stuk.wat || g.stuk.soort, (g.stuk.kleur || []).join(' met ')].filter(Boolean).join(', '), opties: g.opties.slice(0, 5) }));
      if (!rijen.length) throw new Error('je koos alles al zelf');
      const u = await kiesOpBeeld(x.beeld, await platen(rijen), rijen);
      bewaarNa(na => ({ ...na, vast: { ...na.vast, ...u.vast }, anders: u.anders, tips: u.tips, mist: u.mist, gekeken: true }));
      stylist = 'Bekeken: dit lijkt op het oog het meest op de foto.';
    } catch (e) { stylist = 'Dat lukte niet: ' + e.message; }
    if (b.isConnected) teken();
  };

  b.addEventListener('click', e => {
    const st = e.target.closest('.na-stuk[data-n]'); if (st) return kies(r.gevonden.find(g => g.n === +st.dataset.n));
    const er = e.target.closest('[data-erbij]'); if (er) return kiesErbij(r.exact.erbij.find(x => x.slot === er.dataset.erbij));
    const sl = e.target.closest('[data-look-na="exact"] [data-slot]');
    if (sl) {
      const g = r.gevonden.find(x => x.slot === sl.dataset.slot && x.item), eb = r.exact.erbij.find(x => x.slot === sl.dataset.slot);
      return g ? kies(g) : eb && kiesErbij(eb);
    }
    const knop = e.target.closest('[data-doe]'); if (!knop) return;
    const doe = knop.dataset.doe;
    if (doe === 'kijk') return kijk(knop);
    if (doe === 'lees') { b.sluit(); return leesOpnieuw(); }
    const o = r[knop.closest('[data-look-na]').dataset.lookNa];
    if (doe === 'vandaag') return vandaagBijhouden(app, o);
    const x = beeldVan(app, id), zo = gedragenZo(o.rijen);
    app.bij(s => {
      if (!s.mappen.some(m => m.id === 'nieuw')) s.mappen.unshift({ id: 'nieuw', naam: 'Nieuw', emoji: '✨' });
      s.outfits.push({ id: 'o-' + Date.now().toString(36), naam: `Nagemaakt${x.van ? ' van ' + x.van : ''}: ${o.items.slice(0, 2).map(i => i.naam).join(' en ')}`.slice(0, 80), items: o.items.map(i => i.id), map: 'nieuw', methode: o.kleur.methode, ster: true,
        datum: new Date().toISOString().slice(0, 10), waarom: x.analyse.samenvatting, ...(Object.keys(zo).length ? { zo } : {}) });
    });
    o.items.forEach(i => app.onthoud(i.id, 'gekozen'));
    melding('Bewaard bij je outfits');
  });
}

// De stukken om uit te kiezen op platen, vier rijen per plaat: links de letter, dan de
// genummerde vakken. Zo gaan er hooguit twee beelden mee in plaats van veertig.
async function platen(rijen) {
  const uit = [], B = 290, H = 350, kop = 60;
  for (let v = 0; v < rijen.length; v += 4) {
    const deel = rijen.slice(v, v + 4), c = document.createElement('canvas');
    c.width = kop + 5 * B; c.height = deel.length * H;
    const t = c.getContext('2d'); t.fillStyle = '#fff'; t.fillRect(0, 0, c.width, c.height);
    for (const [y, r] of deel.entries()) {
      t.fillStyle = '#111'; t.font = '700 44px sans-serif'; t.fillText(r.letter, 12, y * H + H / 2);
      const beelden = await Promise.all(r.opties.map(i => {
        // Nog geen link uit de fotomap: dan is het een leeg vakje, geen foto.
        const u = foto(eersteFoto(i), 400);
        return u && !u.startsWith('data:image/svg') ? laadBeeld(u) : null;
      }));
      beelden.forEach((im, n) => {
        const x = kop + n * B, boven = y * H + 40;
        t.fillStyle = '#111'; t.font = '600 26px sans-serif'; t.fillText(r.letter + (n + 1) + (im ? '' : ' (geen foto)'), x + 6, y * H + 30);
        if (!im) return;
        const s = Math.min((B - 12) / im.width, (H - 50) / im.height);
        t.drawImage(im, x + (B - im.width * s) / 2, boven, im.width * s, im.height * s);
      });
      t.fillStyle = '#ccc'; t.fillRect(0, (y + 1) * H - 2, c.width, 2);
    }
    uit.push(c.toDataURL('image/jpeg', 0.85));
  }
  return uit;
}
