// Stijl: alles om na te slaan. Je rapport is leidend, de theorie werkt binnen
// je rapport, en tips en trends van buiten staan er met een label bij.
import { METHODEN } from '../kleur.js';
import { esc, $, $$, stip, foto, rapportFoto, blad, melding, chips, verklein, upload, tegel } from '../ui.js';
import { zetKeuze, SCHOON } from './outfits.js';
import { inspiratie } from './inspo.js';
import { zoSnapIkJou } from './reageer.js';
import { detail as itemDetail } from './kast.js';
import { exporteer, vergeetBasis, wachtwoord, zetWachtwoord, probeerSync, syncStatus,
         duwNaarOpslag, haalUitOpslag, laatSyncenToe,
         stuurLink, verifieerCode, uitloggen, wie, ingelogd } from '../opslag.js';
import { REGELS as BS_REGELS, BRONNEN as BS_BRONNEN, KENMERK_NAAM as BS_KENMERK,
         VORM_NAAM } from '../broek-schoen.js';
import { FOTO_CENT } from '../ai.js';

let deel = 'rapport';
const DELEN = [['rapport', 'Rapport'], ['kleur', 'Kleur'], ['inspiratie', 'Inspiratie'], ['kennis', 'Kennis'], ['smaak', 'Zo snap ik jou']];

export default function stijlTab(el, app, rest = []) {
  // Een link mag naar een onderdeel wijzen (#stijl/kennis): anders kun je
  // nergens naar het stukje over synchroniseren verwijzen.
  if (rest[0] && DELEN.some(([k]) => k === rest[0])) deel = rest[0];
  el.innerHTML = `<h1>Stijl</h1><p class="sub">Je rapport is leidend. De rest werkt daarbinnen.</p>
    ${chips('deel', DELEN, deel)}<div id="deel"></div>`;
  $$('[data-chips="deel"] .chip', el).forEach(b => b.addEventListener('click', () => { deel = b.dataset.w; stijlTab(el, app); }));
  ({ rapport, kleur, inspiratie, kennis, smaak })[deel]($('#deel'), app);
}

const palet = lijst => `<div class="palet">${lijst.map(k => `<span>${stip(k, 18)}${esc(k)}</span>`).join('')}</div>`;

function rapport(el, app) {
  const r = app.data.rapport;
  el.innerHTML = `
    <div class="kaart"><span class="bron rapport">rapport</span><p class="waarom">${esc(r.kern)}</p><p class="klein">${esc(r.ogen)}</p></div>
    <h3>Basis</h3>${palet(r.kleur.basis)}
    <h3>Accent</h3>${palet(r.kleur.accent)}
    <h3>Rustige steunkleuren</h3>${palet(r.kleur.rustig)}
    <h3>Combinaties uit je rapport</h3>
    <div class="methode-voorbeelden">${r.kleur.combinaties.map(c => `<span>${c.map(k => stip(k, 22)).join('')}</span>`).join('')}</div>
    ${r.kleur.uitgelicht.map(u => `<p class="klein">${u.kleuren.map(k => stip(k, 11)).join(' ')} ${esc(u.tekst)}</p>`).join('')}
    <h2>Regels</h2>
    ${r.regels.map(x => `<div class="kaart"><b>${esc(x.titel)}</b><p class="klein" style="margin:4px 0 0">${esc(x.tekst)}</p></div>`).join('')}
    ${r.secties.map(s => `<h3>${esc(s.titel)}</h3>${s.intro ? `<p>${esc(s.intro)}</p>` : ''}<ul class="tips">${s.punten.map(p => `<li>${esc(p)}</li>`).join('')}</ul>`).join('')}
    ${broekSchoenHtml()}
    ${basisHtml(app)}
    <div class="kaart" style="margin-top:16px"><b>Oefentip</b><p class="waarom">${esc(r.oefentip)}</p>
      <a class="knop licht" href="#outfits/maak">Kies een gekleurd stuk →</a></div>
    <p class="klein">${esc(r.zwijgt)}</p>
    <h2>Outfits van Robin</h2>
    <p class="sub">Uit je rapport. Wat in je kast zit, kun je aantikken.</p>
    ${app.data.rapportOutfits.map(o => `<div class="kaart"><div class="moment-kop"><b>${o.nr}. ${esc(o.naam)}</b>
      <span>${o.kleuren.map(k => stip(k, 13)).join('')}</span></div>
      <ul class="tips">${o.stukken.map(s => `<li>${s.id ? `<a href="#" data-item="${esc(s.id)}">${esc(s.naam)}</a> · in je kast` : esc(s.naam)}</li>`).join('')}</ul></div>`).join('')}`;
  el.addEventListener('click', e => {
    const p = e.target.closest('[data-probeer-stuk]');
    if (p) { zetKeuze({ anker: [p.dataset.probeerStuk] }); location.hash = '#outfits/maak'; return; }
    const t = e.target.closest('[data-item]'); if (t) { e.preventDefault(); itemDetail(app, t.dataset.item); }
  });
}

// Welke schoen onder welke broek, om zelf na te lezen. De app past het toe
// onder je outfits; hier staat wát hij toepast en waar het op rust. Met de
// bronnen erbij, zodat je zelf kunt zien of je het ermee eens bent.
function broekSchoenHtml() {
  const perVorm = {};
  for (const r of BS_REGELS) {
    for (const v of (r.vormen || ['elke broek'])) (perVorm[v] ||= []).push(r);
  }
  const teken = { nee: '✗', tip: '✓', let: '~' };
  const klas = { nee: 'bs-nee', tip: 'bs-ja', let: 'bs-let' };
  return `<h3>Broek en schoen</h3>
    <p class="sub">Alles hieronder werkt op één ding: wat doet de schoen met de lijn van de broek?
      Een broek met volume brengt zelf al massa mee. Een schoen die daar massa bij doet maakt het
      onderstuk zwaar; een schoen die de lijn versmalt of je voet open laat, snijdt het af.
      Dit is stylingtheorie, dus het blokkeert nooit een outfit — je rapport beslist.</p>
    ${Object.entries(perVorm).map(([v, rs]) => `<div class="kaart">
      <b>${esc(VORM_NAAM[v] || v)}</b>
      ${rs.map(r => `<p class="klein bs-regel ${klas[r.soort]}" style="margin:6px 0 0">
        <span class="bs-teken">${teken[r.soort]}</span>
        <b>${esc(BS_KENMERK[r.kenmerk] || r.kenmerk)}</b>${r.kort ? ' <span class="bs-mits">bij een cropped broek</span>' : ''}${r.langeZoom ? ' <span class="bs-mits">bij een broek op lengte</span>' : ''}<br>
        ${esc(r.tekst)}${r.twijfel ? `<br><span class="bs-mits">${esc(r.twijfel)}</span>` : ''}</p>`).join('')}
    </div>`).join('')}
    <details><summary class="klein">Waar dit op rust — ${BS_BRONNEN.length} bronnen, najaar/winter 2026</summary>
      <p class="klein">Nagezocht in december 2026. Een deel is stylingadvies van winkels en blogs,
        dus geen wet. Waar de bronnen het oneens zijn, staat dat bij de regel.</p>
      ${BS_BRONNEN.map(b => `<p class="klein" style="margin:6px 0"><a href="${esc(b.url)}" target="_blank" rel="noopener">${esc(b.naam)}</a><br>
        <span class="bs-mits">${esc(b.wat)}</span></p>`).join('')}</details>`;
}

// Robins basisgarderobe: haar voorbeeldfoto, wat je ervan hebt, en "probeer".
function basisHtml(app) {
  const r = app.data.rapport;
  if (!(r.basis || []).length) return '';
  return `<h2>Jouw basisgarderobe</h2><p class="sub">${esc(r.basisIntro || '')}</p>
    ${r.basis.map(g => `<h3>${esc(g.groep)}</h3><div class="outfit-lijst">${g.items.map(b => {
      const heb = (b.kast || []).map(id => app.item(id)).filter(Boolean);
      return `<div class="outfit-tegel"><img src="${esc(rapportFoto(b))}" alt="" loading="lazy" style="width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:10px">
        <b>${esc(b.naam)}</b>${b.merk ? `<span class="klein">${esc(b.merk)}</span>` : ''}
        ${b.tip ? `<p class="klein" style="margin:4px 0">${esc(b.tip)}</p>` : ''}
        ${heb.length ? `<p class="klein" style="margin:4px 0">In je kast: ${heb.map(i => `<a href="#" data-item="${esc(i.id)}">${esc(i.naam)}</a>`).join(', ')}</p>
          <button class="chip" data-probeer-stuk="${esc(heb[0].id)}" type="button">Outfits hiermee</button>`
        : '<p class="klein" style="margin:4px 0">Nog niet in je kast (zie Shop)</p>'}</div>`;
    }).join('')}</div>`).join('')}`;
}

function kleur(el, app) {
  const r = app.data.rapport, k = app.data.kennis;
  el.innerHTML = `
    <p class="sub">Zes manieren om kleur te combineren. Tik op een rijtje kleuren voor looks in precies die kleuren, of op "Probeer" voor alles wat zo kan.</p>
    ${r.methoden.map(m => `<div class="kaart">
      <div class="moment-kop"><h4>${esc(m.naam)}</h4><span class="bron${/beste|aanbevolen|kern/.test(m.rapport) ? ' rapport' : ''}">${esc(m.rapport)}</span></div>
      <p class="klein" style="margin:4px 0">${esc(m.uitleg)}</p>
      <div class="methode-voorbeelden">${m.voorbeelden.map(v => `<button type="button" data-palet="${esc(v.join('|'))}" data-manier="${esc(METHODE_ID[m.id])}" aria-label="Looks in ${esc(v.join(', '))}">${v.map(x => stip(x, 22)).join('')}</button>`).join('')}</div>
      <button class="knop licht" data-probeer="${esc(METHODE_ID[m.id])}" type="button" style="margin-top:10px">Probeer met mijn kast</button></div>`).join('')}
    ${k.kleurbronnen.length ? `<h2>Kleurbronnen</h2><p class="sub">Schema's die je eerder bewaarde: welke kleuren samen kunnen.</p>
      ${k.kleurbronnen.map(b => `<div class="kaart"><b>${esc(b.naam)}</b> <span class="bron">bron</span>
        ${Object.entries(b.paren).map(([hoofd, met]) => `<p class="klein" style="margin:6px 0 0">${stip(hoofd, 14)} <b>${esc(hoofd)}</b> met ${met.map(x => stip(x, 11) + ' ' + esc(x)).join(', ')}</p>`).join('')}
        ${Object.values(b.notities || {}).map(n => `<p class="klein">${esc(n)}</p>`).join('')}</div>`).join('')}` : ''}
    ${k.eigenKleuren.length ? `<h3>Jouw extra kleuren</h3><p class="klein">Buiten je rapport, door jou toegevoegd. De app behandelt ze als accent.</p>${palet(k.eigenKleuren)}` : ''}`;
  $$('[data-probeer]', el).forEach(b => b.addEventListener('click', () => { zetKeuze({ ...SCHOON, methode: b.dataset.probeer }); location.hash = '#outfits/maak'; }));
  $$('[data-palet]', el).forEach(b => b.addEventListener('click', () => {
    zetKeuze({ ...SCHOON, methode: b.dataset.manier, palet: b.dataset.palet.split('|') }); location.hash = '#outfits/maak';
  }));
}
const METHODE_ID = { split: 'split', tonsurton: 'tonsurton', analoog: 'analoog', accent: 'accent', mono: 'mono', colorblock: 'colorblock' };

function kennis(el, app) {
  const eigen = app.staat().kennis || [];
  const SOORTEN = { tip: 'algemene tip', trend: 'trend', kleur: 'kleurschema', inspiratie: 'inspiratie' };
  el.innerHTML = `
    <div class="kaart"><b>Rangorde</b><ol class="klein" style="margin:6px 0 0;padding-left:18px">
      <li>Je stijlrapport is leidend.</li><li>Stylingtheorie werkt binnen je rapport.</li><li>Tips en trends van buiten: alleen als aanvulling, met een label.</li></ol></div>
    <button class="knop vol" id="nieuw" type="button">＋ Screenshot of notitie</button>
    ${eigen.slice().reverse().map(n => `<div class="kaart">
      <div class="moment-kop"><b>${esc(n.titel)}</b><span class="bron">${esc(SOORTEN[n.soort] || n.soort)}</span></div>
      ${n.beeld ? `<img src="${esc(foto(n.beeld, 700))}" alt="" style="border-radius:10px;margin:8px 0">` : ''}
      ${n.notitie ? `<p class="klein" style="white-space:pre-wrap">${esc(n.notitie)}</p>` : ''}
      <button class="chip" data-weg="${esc(n.id)}" type="button">Verwijderen</button></div>`).join('')}
    <h3>Trends dit seizoen</h3>
    <div class="kaart"><span class="bron">trend</span><p class="klein" style="white-space:pre-wrap;margin:6px 0 0">${esc(app.data.kennis.trends)}</p></div>
    <h3>Beheer</h3>
    <div class="kaart"><b>Online bewaren</b>
      <p class="klein" style="margin:4px 0 8px">Status: ${esc(syncStatus)}.</p>
      ${ingelogd() ? `<p class="klein" style="margin:0 0 8px">Je bent ingelogd${wie() ? ' als <b>' + esc(wie()) + '</b>' : ''}. Je kast staat online en alleen jij kunt erbij.</p>
        <button class="knop licht" id="uitloggen" type="button">Uitloggen van dit toestel</button>`
      : `<p class="klein" style="margin:0 0 8px">Geen wachtwoord nodig: vul je e-mailadres in, dan krijg je een code van zes
          cijfers in je mail. Die typ je hier over en dit toestel blijft ingelogd. Je kast staat dan
          online en alleen jij kunt erbij.</p>
        <div class="rij"><input class="veld" type="email" id="mail" placeholder="je e-mailadres" style="flex:1" autocomplete="email" inputmode="email">
          <button class="knop" id="mail-ok" type="button">Stuur code</button></div>
        <p class="klein" id="mail-st"></p>
        <div id="code-vak" style="display:none;margin-top:10px">
          <label class="lab">De zes cijfers uit je mail</label>
          <div class="rij"><input class="veld" id="code" placeholder="123456" maxlength="6" style="flex:1;letter-spacing:.3em;font-size:18px"
                 inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*">
            <button class="knop" id="code-ok" type="button">Inloggen</button></div>
          <p class="klein" id="code-st"></p>
        </div>`}
    </div>
    ${wachtwoord() ? `<div class="kaart"><b>Jouw wachtwoord</b>
      <p class="klein" style="margin:4px 0 8px">Dit toestel onthoudt het. Je hebt het nodig om de app op een ander toestel te openen.</p>
      <div class="rij"><button class="knop licht" id="ww-toon" type="button">Laat mijn wachtwoord zien</button></div>
      <p id="ww-zicht" class="verborgen" style="margin:10px 0 0;font-size:18px;user-select:all;overflow-wrap:anywhere"></p></div>` : ''}
    <details class="kaart"><summary class="klein">Liever met een wachtwoord (de oude manier)</summary>
      <div class="rij" style="margin-top:8px"><input class="veld" type="password" id="ww" placeholder="wachtwoord" value="${wachtwoord() ? '••••••••' : ''}" style="flex:1" autocomplete="current-password">
        <button class="knop" id="ww-ok" type="button">Koppel</button></div><p class="klein" id="ww-st"></p>
      <div id="ww-keus"></div>
      <details style="margin-top:8px"><summary class="klein">Weet je je wachtwoord niet meer?</summary>
        <p class="klein" style="margin:6px 0">Op een toestel dat al gekoppeld is, zie je het hierboven. Lukt dat niet, dan kun je zelf een nieuw instellen, en je raakt
        er niets mee kwijt. Het wachtwoord is een slot op de deur, geen sleutel waarmee de inhoud
        versleuteld is: wat in de opslag staat, staat er met een nieuw wachtwoord nog net zo.</p>
        <p class="klein" style="margin:6px 0">In Supabase: <a href="https://supabase.com/dashboard/project/osuqtfsxmquwqsbgzlqn/functions/secrets" target="_blank" rel="noopener">Edge&nbsp;Functions › Secrets</a>,
        bij <code>GRIETTE_PRIVE_WACHTWOORD</code>. Zet daar een nieuw wachtwoord, en vul datzelfde hierboven in.</p>
        <p class="klein" style="margin:6px 0">Daarna laat ik eerst zien wat er aan beide kanten staat. Ik overschrijf niets
        zonder dat jij kiest.</p></details></details>
    <div class="kaart"><b>Je stylingfoto's naar de stylist</b>
      <p class="klein" style="margin:4px 0 8px">Als je bij "Waarom?" vraagt wat een outfit doet, gaan je eigen
        foto's van die stukken mee — de soorten "zo gestyled" en "spiegelselfie", hoogstens drie.
        Dan ziet de stylist hoe iets valt en hoe jij het draagt, in plaats van alleen de labels te lezen.
        <b>Dat kost geld:</b> ongeveer ${esc((3 * FOTO_CENT).toFixed(1).replace('.', ','))} dollarcent
        extra per vraag bij drie foto's (een foto is zo'n 1.800 tokens, het model kost $2 per miljoen).
        Zonder foto's kost die vraag bijna niets.</p>
      <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="sf"
        ${(app.staat().instel || {}).stylingfotos === false ? '' : 'checked'}>
        <span class="klein">Mijn foto's meesturen</span></label></div>
    <div class="rij"><button class="knop licht" id="backup" type="button">Backup bewaren</button></div>`;
  $('#nieuw').addEventListener('click', () => nieuweKennis(app, () => kennis(el, app)));
  $$('[data-weg]', el).forEach(b => b.addEventListener('click', () => {
    if (confirm('Verwijderen?')) { app.bij(s => { s.kennis = s.kennis.filter(n => n.id !== b.dataset.weg); }); kennis(el, app); }
  }));
  const mailKnop = $('#mail-ok');
  if (mailKnop) mailKnop.addEventListener('click', async () => {
    const st = $('#mail-st'), adres = $('#mail').value.trim();
    if (!adres) { st.textContent = 'Vul eerst je e-mailadres in.'; return; }
    st.textContent = 'Versturen…';
    mailKnop.disabled = true;
    try {
      await stuurLink(adres);
      st.innerHTML = 'Kijk in je mail: daar staat een code van zes cijfers. Typ hem hieronder over. '
        + 'Hij is kort geldig en werkt één keer.';
      const vak = $('#code-vak');
      if (vak) { vak.style.display = 'block'; $('#code').focus(); }
    } catch (e) { st.textContent = 'Lukt niet: ' + e.message; }
    mailKnop.disabled = false;
  });
  const codeKnop = $('#code-ok');
  if (codeKnop) {
    const inloggenMetCode = async () => {
      const st = $('#code-st'), code = $('#code').value;
      st.textContent = 'Controleren…';
      codeKnop.disabled = true;
      try {
        await verifieerCode($('#mail').value.trim(), code);
        st.textContent = 'Gelukt. Je kast wordt opgehaald…';
        location.reload();
      } catch (e) { st.textContent = e.message; codeKnop.disabled = false; }
    };
    codeKnop.addEventListener('click', inloggenMetCode);
    // Zes cijfers vol? Dan hoef je nergens meer op te tikken.
    $('#code').addEventListener('input', e => {
      e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6);
      if (e.target.value.length === 6) inloggenMetCode();
    });
  }
  const uitKnop = $('#uitloggen');
  if (uitKnop) uitKnop.addEventListener('click', () => {
    if (!confirm('Uitloggen van dit toestel? Je kast blijft online staan; je hebt een nieuwe link nodig om er weer bij te kunnen.')) return;
    uitloggen();
    if (!wachtwoord()) vergeetBasis();
    kennis(el, app);
  });
  const toon = $('#ww-toon');
  if (toon) toon.addEventListener('click', () => {
    const p = $('#ww-zicht'), dicht = p.classList.toggle('verborgen');
    p.textContent = dicht ? '' : wachtwoord();
    toon.textContent = dicht ? 'Laat mijn wachtwoord zien' : 'Verberg mijn wachtwoord';
  });
  $('#ww-ok').addEventListener('click', async () => {
    const w = $('#ww').value;
    if (w && !/^•+$/.test(w)) zetWachtwoord(w);
    const st = $('#ww-st'), keus = $('#ww-keus');
    st.textContent = 'Koppelen…';
    keus.innerHTML = '';
    let r;
    try { r = await probeerSync(); }
    catch (e) { st.textContent = 'Lukt niet: ' + e.message; return; }

    // Staat er nog niets, dan valt er niets te verliezen en kan het gewoon
    // omhoog. Staat er wél iets, dan eerst naast elkaar.
    if (r.veiligOmhoog) {
      try { await duwNaarOpslag(); laatSyncenToe(); st.textContent = 'Je wachtwoord werkt. De opslag was leeg; alles van dit toestel staat er nu in.'; }
      catch (e) { st.textContent = 'Je wachtwoord werkt, maar versturen lukte niet: ' + e.message + ' Niets is kwijt.'; }
      return;
    }
    st.textContent = 'Je wachtwoord werkt. Er staat al iets in de opslag — kijk eerst welke kant meer heeft.';
    keus.innerHTML = `${telHtml('Op dit toestel', r.hier)}${telHtml('In de opslag', r.opslag)}
      <p class="klein" style="margin:8px 0 4px">Wat je hier kiest overschrijft de andere kant. Maak eerst een backup als je twijfelt.</p>
      <div class="rij"><button class="knop" id="sy-omhoog" type="button">Dit toestel wint</button>
        <button class="knop" id="sy-omlaag" type="button">De opslag wint</button></div>
      <p class="klein" id="sy-st"></p>`;
    $('#sy-omhoog').addEventListener('click', async () => {
      if (!confirm('Alles in de opslag wordt vervangen door wat op dit toestel staat. Doorgaan?')) return;
      $('#sy-st').textContent = 'Versturen…';
      try { await duwNaarOpslag(); laatSyncenToe(); $('#sy-st').textContent = 'Klaar. De opslag heeft nu wat dit toestel had.'; }
      catch (e) { $('#sy-st').textContent = 'Lukte niet: ' + e.message + ' Niets veranderd.'; }
    });
    $('#sy-omlaag').addEventListener('click', async () => {
      if (!confirm('Alles op dit toestel wordt vervangen door wat in de opslag staat. Doorgaan?')) return;
      $('#sy-st').textContent = 'Ophalen…';
      try { await haalUitOpslag(); laatSyncenToe(); location.reload(); }
      catch (e) { $('#sy-st').textContent = 'Lukte niet: ' + e.message + ' Niets veranderd.'; }
    });
  });
  $('#sf').addEventListener('change', e => {
    app.bij(s => { (s.instel ||= {}).stylingfotos = e.target.checked; });
    melding(e.target.checked ? 'Je foto\'s gaan mee' : 'Je foto\'s blijven thuis');
  });
  $('#backup').addEventListener('click', async () => {
    const f = exporteer();
    if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click();
  });
}

function nieuweKennis(app, klaar) {
  const b = blad(`<h2>Toevoegen aan je kennis</h2>
    <label class="lab">Screenshot (mag leeg)</label><input type="file" accept="image/*" class="veld" id="kb">
    <label class="lab">Titel</label><input class="veld" id="kt" placeholder="bijv. Perfect your outfit">
    <label class="lab">Wat is het</label>
    ${chips('ks', [['tip', 'Algemene tip'], ['trend', 'Trend'], ['kleur', 'Kleurschema'], ['inspiratie', 'Inspiratie']], 'tip')}
    <label class="lab">Notitie</label><textarea class="veld" id="kn" rows="4" placeholder="Wat neem je hieruit mee?"></textarea>
    <button class="knop vol" id="kbew" type="button" style="margin-top:14px">Bewaren</button><p class="klein" id="kst"></p>`, { opSluiten: klaar });
  let soort = 'tip';
  $$('[data-chips="ks"] .chip', b).forEach(c => c.addEventListener('click', () => {
    soort = c.dataset.w; $$('[data-chips="ks"] .chip', b).forEach(x => x.classList.toggle('aan', x === c));
  }));
  $('#kbew', b).addEventListener('click', async () => {
    const titel = $('#kt', b).value.trim();
    if (!titel) { melding('Geef het een titel'); return; }
    const id = 'k-' + Date.now().toString(36);
    let beeld = null;
    const f = $('#kb', b).files[0];
    if (f) {
      $('#kst', b).textContent = 'Uploaden…';
      try { beeld = await upload(await verklein(f, 1400), 'griette-kennis', id); }
      catch (e) { $('#kst', b).textContent = 'Uploaden lukte niet: ' + e.message; return; }
    }
    app.bij(s => { s.kennis.push({ id, titel, soort, notitie: $('#kn', b).value.trim(), beeld, datum: new Date().toISOString().slice(0, 10) }); });
    b.sluit(); melding('Bewaard');
  });
}

// Twee kanten naast elkaar, in dingen die je kunt nalopen. "181 kB" zegt niets;
// "146 stukken, 12 tassen" zegt of je de goede kant kiest.
function telHtml(kop, t) {
  if (!t) return `<div class="kaart" style="margin-top:8px"><b>${esc(kop)}</b><p class="klein" style="margin:4px 0 0">leeg</p></div>`;
  const rijen = [['stukken', t.stukken], ['outfits', t.outfits], ['tassen', t.tassen],
    ['inspiratiebeelden', t.inspo], ['kennis', t.kennis], ['dagen gedragen', t.gedragen],
    ['gekocht', t.gekocht]].filter(([, n]) => n);
  const datum = t.bijgewerkt ? new Date(t.bijgewerkt).toLocaleString('nl-NL') : 'onbekend';
  return `<div class="kaart" style="margin-top:8px"><b>${esc(kop)}</b>
    <p class="klein" style="margin:4px 0 0">${rijen.map(([k, n]) => `${n} ${k}`).join(' · ') || 'leeg'}</p>
    <p class="klein" style="margin:2px 0 0;opacity:.7">laatst gewijzigd: ${esc(datum)}</p></div>`;
}

function smaak(el, app) {
  const s = app.data.kennis.smaak || {};
  const plaat = app.data.kennis.inspiratieplaat || [];
  el.innerHTML = `<div id="snap"></div>
    <h2>Jouw smaak</h2><p class="sub">Wat steeds terugkomt in de looks die jij mooi vindt. Waar het botst met je rapport, staat dat erbij.</p>
    ${plaat.length ? `<div class="inspo">${plaat.map(p => `<img src="${esc(/^(http|kluis:)/.test(p.bestand) ? foto(p.bestand, 400) : p.bestand)}" alt="" loading="lazy">`).join('')}</div>` : ''}
    ${s.kern ? `<div class="kaart" style="margin-top:12px"><span class="bron">jouw smaak</span><p class="waarom">${esc(s.kern)}</p></div>` : ''}
    ${['silhouet', 'kleuren', 'texturen', 'accessoires'].filter(k => s[k]).map(k => `<h3>${k}</h3><p>${esc(s[k])}</p>`).join('')}
    ${(s.terugkerend || []).length ? `<h3>Komt steeds terug</h3><ul class="tips">${s.terugkerend.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    ${s.spanning ? `<div class="kaart"><b>Waar het botst met je rapport</b><p class="klein" style="margin:4px 0 0">${esc(s.spanning)}</p></div>` : ''}
    ${(s.regels || []).length ? `<h3>Zo combineer je allebei</h3><ul class="tips">${s.regels.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}`;
  zoSnapIkJou($('#snap', el), app);
}
