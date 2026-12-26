// "Net niet" en "Nee" op een look, en de bladzijde "Zo snap ik jou".
// Net niet: jij zegt wat, de stylist zegt waarom hij denkt dat het wringt, en
// pas na "Ja, precies" onthoudt hij het en probeert hij het anders. Nee is nee:
// geen vragen, meteen iets anders.
import { esc, $, collage, blad, melding, chips } from '../ui.js';
import { stelVoor } from '../engine.js';
import { klopt } from '../vorm.js';
import { REDENEN, GELEGENHEDEN, gezien, uitWoorden, vermoeden, strijdig, onthoudInzicht, redenenVoor, paar } from '../leren.js';

const vandaag = () => new Date().toISOString().slice(0, 10);
const noteer = (app, o, oordeel, extra = {}) => app.bij(s => {
  (s.reacties ||= []).push({ id: 'r-' + Date.now().toString(36), datum: vandaag(), oordeel, items: o.items.map(i => i.id), paar: paar(o), ...extra });
  s.reacties = s.reacties.slice(-300);
});

export function zegNee(app, o, volgende) {
  noteer(app, o, 'nee');
  melding('Nee is nee. Hier is iets anders.');
  volgende();
}

// Dezelfde look, maar dan zonder wat er wringt: het stuk waar het níet aan
// ligt blijft, en er verandert zo weinig mogelijk.
export function zoAnders(app, o, ctx, reden) {
  const schuld = (REDENEN[reden].zie(o) || { stukken: [] }).stukken;
  const kern = [o.slots.heel, o.slots.onder, o.slots.boven].filter(Boolean);
  const blijf = [...kern.filter(i => !schuld.includes(i)), ...kern.filter(i => schuld.includes(i))];
  const had = new Set(o.items.map(i => i.id));
  for (const houd of blijf) {
    const inzichten = [...new Set([...(ctx.inzichten || []), reden])];
    const lijst = stelVoor(app.draagbaar([houd.id]), { ...ctx, methode: null, kleur: null, palet: null, inzichten, anker: [houd.id] }, 30)
      .filter(n => !strijdig(n, [reden]).length && n.check.ok && paar(n) !== paar(o));
    if (!lijst.length) continue;
    const zelfde = n => n.items.filter(i => had.has(i.id)).length;
    const beste = lijst.sort((a, b) => (b.score + zelfde(b) * 2) - (a.score + zelfde(a) * 2))[0];
    return { outfit: beste, houd, erbij: beste.items.filter(i => !had.has(i.id)) };
  }
  return null;
}

export function netNiet(app, o, ctx, klaar) {
  const zicht = gezien(o).map(r => r.id);
  const rest = Object.keys(REDENEN).filter(id => !zicht.includes(id));
  const geprobeerd = [];
  const b = blad(`<div class="praat"><div class="praat-look">${collage(o.items)}</div><b>Net niet</b></div><div id="praat"></div>`);
  const plek = $('#praat', b);
  const jij = t => `<p class="bel jij">${esc(t)}</p>`, hij = t => `<p class="bel">${esc(t)}</p>`;
  let gesprek = '', woorden = '';

  const vraag = zin => {
    const over = [...zicht, ...rest].filter(id => !geprobeerd.includes(id));
    plek.innerHTML = `${gesprek}${hij(zin)}
      <div class="chips wrap">${over.map(id => `<button class="chip" data-reden="${id}" type="button">${esc(REDENEN[id].chip)}</button>`).join('')}</div>
      <form class="rij" id="zelf"><input class="veld" id="woorden" placeholder="Of zeg het zelf" autocomplete="off" style="flex:1"><button class="knop licht" type="submit">Zeg</button></form>`;
  };
  const kies = (id, tekst) => {
    gesprek += jij(tekst); geprobeerd.push(id);
    const v = vermoeden(o, id, woorden ? uitWoorden(woorden, o).filter(x => zicht.includes(x)) : []);
    if (v) {
      plek.innerHTML = `${gesprek}${hij(`Snap ik. ${v} Is dat het?`)}
        <div class="rij"><button class="knop" data-ja="${id}" type="button">Ja, precies</button><button class="knop licht" data-anders type="button">Het zit anders</button></div>`;
    } else {
      // Eén keer tegengas, met een reden. Blijft het nee, dan is het nee.
      const waarom = klopt(o).map(([k, z]) => `${k.toLowerCase()}: ${z.replace(/\.$/, '')}`).join('; ');
      plek.innerHTML = `${gesprek}${hij(`Dat zie ik er zelf niet aan af. Wat ik zie: ${waarom}. Voelt het toch zo?`)}
        <div class="rij"><button class="knop" data-ja="${id}" type="button">Ja, toch wel</button><button class="knop licht" data-punt type="button">Je hebt een punt</button></div>`;
    }
  };
  const ja = id => {
    const i = REDENEN[id].inzicht;
    noteer(app, o, 'net niet', { reden: id, woorden });
    app.bij(s => onthoudInzicht(s, { reden: id, tekst: i, gelegenheid: 'gewoon', van: `Van je look van ${new Date().toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' })}` }));
    const n = zoAnders(app, o, { ...ctx, inzichten: redenenVoor(app.staat()) }, id);
    plek.innerHTML = `${gesprek}${hij(`Onthouden: ${i}`)}
      <label class="lab">Dit geldt voor</label>${chips('geldt', GELEGENHEDEN, 'gewoon')}
      ${n ? `${hij(`Het ligt niet aan ${n.houd.naam}. Probeer het zo: met ${n.erbij.slice(0, 3).map(x => x.naam).join(', ')}.`)}
        <div class="kaart" data-anders-look>${collage(n.outfit.items)}</div>
        <div class="rij"><button class="knop" id="neem" type="button">Deze</button><button class="knop licht" id="laat" type="button">Laat maar</button></div>`
      : `${hij('Met deze stukken vind ik zo snel niets beters. Volgende keer houd ik er rekening mee.')}<button class="knop licht" id="laat" type="button">Klaar</button>`}`;
    let nu = 'gewoon';
    plek.querySelectorAll('[data-chips="geldt"] .chip').forEach(c => c.addEventListener('click', () => {
      app.bij(s => { s.inzichten = s.inzichten.filter(x => !(x.reden === id && x.gelegenheid === nu)); onthoudInzicht(s, { reden: id, tekst: i, gelegenheid: c.dataset.w, van: 'Van een look waar je net niet bij zei' }); });
      nu = c.dataset.w;
      plek.querySelectorAll('[data-chips="geldt"] .chip').forEach(x => x.classList.toggle('aan', x === c));
    }));
    $('#laat', plek).addEventListener('click', () => b.sluit());
    if (n) $('#neem', plek).addEventListener('click', () => { b.sluit(); klaar(n.outfit); });
  };
  plek.addEventListener('submit', e => {
    e.preventDefault();
    const t = $('#woorden', plek).value.trim(); if (!t) return;
    woorden = t;
    const id = uitWoorden(t, o).find(x => !geprobeerd.includes(x));
    if (id) return kies(id, t);
    // Niet herkend: eerlijk zeggen, en jouw woorden wel bewaren.
    gesprek += jij(t); noteer(app, o, 'net niet', { woorden: t });
    vraag('Dat heb ik genoteerd, maar ik snap nog niet waar het in deze look aan ligt. Wat komt het dichtst in de buurt?');
  });
  plek.addEventListener('click', e => {
    const r = e.target.closest('[data-reden]'); if (r) return kies(r.dataset.reden, r.textContent);
    const j = e.target.closest('[data-ja]'); if (j) return ja(j.dataset.ja);
    if (e.target.closest('[data-anders]')) { gesprek += jij('Het zit anders'); return vraag('Oké, dan zat ik ernaast. Wat is het wel?'); }
    if (e.target.closest('[data-punt]')) { noteer(app, o, 'goed', { woorden }); b.sluit(); melding('Fijn. Kijk hoe hij voelt als je hem aan hebt.'); }
  });
  vraag('Wat klopt er net niet?');
}

// ── Zo snap ik jou ──────────────────────────────────────────────────────────
let gelegenheid = 'gewoon';
export function zoSnapIkJou(plek, app) {
  const alle = (app.staat().inzichten || []).filter(x => x.status !== 'nee');
  const kaart = x => `<div class="kaart inzicht" data-i="${esc(x.id)}">
    <span class="inzicht-kop ${x.status}">${x.status === 'ja' ? '✓ door jou bevestigd' : '? vermoeden'}</span>
    <p>${esc(x.tekst)}</p>
    <div class="rij"><span class="klein" style="flex:1">${esc(x.van || '')}${x.keer > 1 ? ` · ${x.keer} keer gezegd` : ''}</span>
      ${x.status === 'ja' ? '<button class="chip" data-st="nee" type="button">Klopt niet meer</button>' : '<button class="chip aan" data-st="ja" type="button">Klopt</button><button class="chip" data-st="nee" type="button">Nee</button>'}</div></div>`;
  const deel = g => alle.filter(x => x.gelegenheid === g).sort((a, b) => (a.status === 'ja') - (b.status === 'ja')).map(kaart).join('');
  plek.innerHTML = `<h2>Zo snap ik jou</h2>
    <p class="sub">Wat ik van je leer. Alleen wat jij bevestigt telt mee, en nooit als verbod.</p>
    ${chips('snap', GELEGENHEDEN.filter(([k]) => k !== 'altijd'), gelegenheid)}
    ${deel(gelegenheid) || '<p class="leeg-melding">Hier weet ik nog niets over. Zeg "Net niet" bij een look, of vertel het hieronder.</p>'}
    <h3>Altijd, bij elke gelegenheid</h3>${deel('altijd') || '<p class="klein">Nog niets.</p>'}
    <form class="rij" id="snap-zelf"><input class="veld" id="snap-t" placeholder="Vertel me iets over jou" autocomplete="off" style="flex:1"><button class="knop licht" type="submit">Onthoud</button></form>
    <p class="klein">Wat je zelf typt lees ik mee als je op "Waarom?" tikt.</p>`;
  plek.onclick = e => {
    const c = e.target.closest('[data-chips="snap"] .chip'); if (c) { gelegenheid = c.dataset.w; return zoSnapIkJou(plek, app); }
    const s = e.target.closest('[data-st]'); if (!s) return;
    const id = s.closest('[data-i]').dataset.i;
    app.bij(st => { const x = st.inzichten.find(y => y.id === id); if (x) x.status = s.dataset.st; });
    zoSnapIkJou(plek, app);
  };
  $('#snap-zelf', plek).addEventListener('submit', e => {
    e.preventDefault(); const t = $('#snap-t', plek).value.trim(); if (!t) return;
    app.bij(s => onthoudInzicht(s, { tekst: t, gelegenheid, van: 'Dit vertelde je me' }));
    zoSnapIkJou(plek, app);
  });
}
