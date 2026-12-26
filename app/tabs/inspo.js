// Inspiratie: screenshots die jij mooi vindt. De AI leest elk beeld één keer,
// jij bevestigt wat klopt, en alleen dat telt mee in je smaak van nu.
// Rangorde blijft: rapport > stylingtheorie > jouw inspiratie.
import { smaakVan, naMaken, SFEREN } from '../engine.js';
import { silhouetZin, stofZin, verhoudingZin, verhoudingUitDelen,
         verhoudingVanStukken, stukkenKleurZin } from '../vorm.js';
import { METHODEN } from '../kleur.js';
import { inspoAnalyse } from '../ai.js';
import { SOORT_ROL } from '../labels.js';
import { esc, $, $$, stip, foto, blad, melding, verklein, upload } from '../ui.js';
import { outfitHtml } from './outfits.js';
import { influencersHtml, koppelInfluencers, vanKeuze, herkenVan } from './influencers.js';

const vandaag = () => new Date().toISOString().slice(0, 10);
let melding_ = '';
const lijst = app => app.staat().inspo || [];

// "Hier straal ik": foto's van jezelf in looks waarin jij je goed voelt. Alleen
// inspiratie: wat je erop draagt hoeft niet in je kast te hangen, en komt daar
// ook niet in. Je gevoel verschilt per gelegenheid, dus alleen de foto's van een
// gewone dag sturen je dagelijkse voorstellen; een pak voor het podium niet.
const GELEGENHEDEN = { dag: 'Gewone dag', werk: 'Werk', podium: 'Podium of portret', feest: 'Feest of etentje' };
const vanJou = x => x.map === 'jij';
const teltDagelijks = x => !vanJou(x) || x.gelegenheid === 'dag';

// Je smaak van nu. Met `ids` (een tasbord) alleen die beelden, en sterker.
export function huidigeSmaak(app, ids = null) {
  const alle = lijst(app);
  // op een tasbord telt ook wat je nog niet checkte: je koos het zelf
  if (ids && ids.length) return smaakVan(alle.filter(x => ids.includes(x.id)), vandaag(), 1.6, true);
  return smaakVan(alle.filter(teltDagelijks), vandaag());
}

export function inspiratie(el, app) {
  bezigTeLang(app);
  const straal = lijst(app).filter(vanJou).reverse();
  const alle = lijst(app).filter(x => !vanJou(x));
  const checken = alle.filter(x => ['te checken', 'fout', 'lezen'].includes(x.status));
  const bevestigd = alle.filter(x => x.status === 'bevestigd').reverse();
  const archief = alle.filter(x => x.status === 'archief').reverse();
  const sm = huidigeSmaak(app);
  el.innerHTML = `
    <p class="sub">Screenshots die je mooi vindt. Ik lees wat erin zit, jij zegt of het klopt. Wat je bevestigt, telt mee in je voorstellen, na je rapport en de stylingtheorie.</p>
    <label class="knop vol" style="text-align:center">＋ Screenshots toevoegen<input type="file" accept="image/*" multiple id="inspo-in" hidden></label>
    <p class="klein" id="inspo-st">${esc(melding_)}</p>
    ${sm ? smaakHtml(sm) : ''}
    ${influencersHtml(app)}
    <h3>Hier straal ik${straal.length ? ` (${straal.length})` : ''}</h3>
    <p class="klein">Foto's van jezelf waarop je je goed voelt. Heb je de kleren niet (meer)? Geeft niet: ik gebruik ze als inspiratie, niet als stuk uit je kast.</p>
    <label class="knop licht vol" style="text-align:center">＋ Foto's van mezelf<input type="file" accept="image/*" multiple id="straal-in" hidden></label>
    ${straal.length ? `<div class="outfit-lijst" style="margin-top:10px">${straal.map(straalKaart).join('')}</div>` : ''}
    ${checken.filter(x => x.status === 'fout').length > 1 ? `<button class="knop licht vol" id="alles-opnieuw" type="button" style="margin-top:10px">Alle ${checken.filter(x => x.status === 'fout').length} mislukte opnieuw lezen</button>` : ''}
    ${checken.length ? `<h3>Nog even checken</h3>${checken.map(x => `<div class="kaart rij" style="flex-wrap:nowrap;align-items:center">
      <img src="${esc(foto(x.beeld, 160))}" alt="" style="width:64px;height:80px;object-fit:cover;border-radius:8px;flex:none">
      <span class="klein" style="flex:1">${x.status === 'fout' ? 'Lezen lukte niet.' : x.status === 'lezen' ? 'Bezig met lezen…' : esc(x.analyse?.samenvatting || '')}</span>
      ${x.status === 'lezen' ? '' : `<button class="knop licht" data-check="${esc(x.id)}" type="button">${x.status === 'fout' ? 'Opnieuw' : 'Check'}</button>`}</div>`).join('')}` : ''}
    ${bevestigd.length ? `<h3>Telt mee</h3><div class="outfit-lijst">${bevestigd.map(x => kaartje(app, x)).join('')}</div>` : ''}
    ${archief.length ? `<details style="margin-top:14px"><summary class="klein">Archief (${archief.length}): telt niet meer mee</summary>
      <div class="outfit-lijst" style="margin-top:8px">${archief.map(x => kaartje(app, x)).join('')}</div></details>` : ''}`;
  // de lijst tekent opnieuw per beeld; de voortgang blijft staan
  const voortgang = { set textContent(t) { melding_ = t; const x = $('#inspo-st'); if (x) x.textContent = t; } };
  $('#inspo-in').addEventListener('change', e => voegToe(app, [...e.target.files], () => inspiratie(el, app), voortgang, {}, () => inspiratie(el, app)));
  $('#straal-in').addEventListener('change', e => voegToe(app, [...e.target.files], () => inspiratie(el, app), voortgang, { map: 'jij' }, () => inspiratie(el, app)));
  koppelInfluencers(el, app, () => inspiratie(el, app), (files, van) =>
    voegToe(app, files, () => inspiratie(el, app), voortgang, { van }, () => inspiratie(el, app)));
  $$('[data-gel]', el).forEach(k => k.addEventListener('change', () => {
    app.bij(s => { s.inspo.find(y => y.id === k.dataset.gel).gelegenheid = k.value; });
    inspiratie(el, app);
  }));
  $$('[data-lees]', el).forEach(b => b.addEventListener('click', async () => {
    b.disabled = true; voortgang.textContent = 'Foto opnieuw lezen…';
    if (await analyseer(app, b.dataset.lees, voortgang)) voortgang.textContent = '';
    inspiratie(el, app);
  }));
  $$('[data-check]', el).forEach(b => b.addEventListener('click', () => {
    const x = lijst(app).find(y => y.id === b.dataset.check);
    if (x.status === 'fout') return analyseer(app, x.id, $('#inspo-st')).then(() => checkBlad(app, x.id, () => inspiratie(el, app)));
    checkBlad(app, x.id, () => inspiratie(el, app));
  }));
  const ao = $('#alles-opnieuw');
  if (ao) ao.addEventListener('click', async () => {
    const fout = lijst(app).filter(x => x.status === 'fout').map(x => x.id);
    ao.disabled = true;
    for (const [n, id] of fout.entries()) {
      voortgang.textContent = `Beeld ${n + 1} van ${fout.length} lezen…`;
      app.bij(s => { s.inspo.find(z => z.id === id).status = 'lezen'; });
      await analyseer(app, id, voortgang);
      if (lijst(app).find(z => z.id === id).status === 'fout') break; // limiet of storing: niet alles laten mislukken
    }
    if (!/lukte niet/.test(melding_)) voortgang.textContent = '';
    inspiratie(el, app);
  });
  $$('[data-na]', el).forEach(b => b.addEventListener('click', () => naMakenBlad(app, b.dataset.na)));
  $$('[data-arch]', el).forEach(b => b.addEventListener('click', () => {
    app.bij(s => { const x = s.inspo.find(y => y.id === b.dataset.arch); x.status = x.status === 'archief' ? 'bevestigd' : 'archief'; });
    inspiratie(el, app);
  }));
  $$('[data-weg]', el).forEach(b => b.addEventListener('click', () => {
    if (!confirm('Dit beeld verwijderen?')) return;
    app.bij(s => { s.inspo = s.inspo.filter(y => y.id !== b.dataset.weg); });
    inspiratie(el, app);
  }));
}

const kaartje = (app, x) => `<div class="outfit-tegel"><img src="${esc(foto(x.beeld, 400))}" alt="" loading="lazy" style="width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:10px">
  <span class="klein">${esc(x.analyse?.samenvatting || '')}</span>
  ${vanKeuze(app, x)}
  <div class="rij" style="margin-top:6px"><button class="chip" data-na="${esc(x.id)}" type="button">Maak na</button>
  <button class="chip" data-arch="${esc(x.id)}" type="button">${x.status === 'archief' ? 'Terug' : 'Archief'}</button>
  <button class="chip" data-weg="${esc(x.id)}" type="button" aria-label="Verwijderen">×</button></div></div>`;

const straalKaart = x => `<div class="outfit-tegel"><img src="${esc(foto(x.beeld, 400))}" alt="" loading="lazy" style="width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:10px">
  <span class="klein">${x.status === 'lezen' ? 'Bezig met lezen…' : x.status === 'fout' ? 'Lezen lukte niet.' : esc(x.analyse?.samenvatting || '')}</span>
  <select class="veld" data-gel="${esc(x.id)}" aria-label="Gelegenheid" style="margin-top:6px"><option value="">Waar was dit voor?</option>${Object.entries(GELEGENHEDEN).map(([k, t]) => `<option value="${k}"${x.gelegenheid === k ? ' selected' : ''}>${t}</option>`).join('')}</select>
  <div class="rij" style="margin-top:6px">${x.analyse ? `<button class="chip" data-na="${esc(x.id)}" type="button">Maak na</button>` : x.status === 'fout' ? `<button class="chip" data-lees="${esc(x.id)}" type="button">Opnieuw</button>` : ''}
  <button class="chip" data-weg="${esc(x.id)}" type="button" aria-label="Verwijderen">×</button></div></div>`;

// Wat de app nu als jouw smaak ziet: de sterkste dingen per soort.
function smaakHtml(sm) {
  const top = (veld, n, label = k => k) => Object.entries(sm[veld]).filter(([, w]) => w >= 0.25).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => label(k));
  const regels = [
    ['Stukken', top('soort', 5)], ['Snit', top('snit', 3)], ['Prints', top('print', 3)],
    ['Kleurfamilies', top('fam', 4)], ['Kleurmanier', top('methode', 2, k => (METHODEN[k] || {}).naam || k)],
    ['Sfeer', top('sfeer', 3, k => (SFEREN[k] || {}).naam || k)],
  ].filter(([, v]) => v.length);
  return `<div class="kaart" style="margin-top:12px"><span class="bron">jouw smaak nu</span>
    <p class="klein" style="margin:6px 0">Uit ${sm.n} bevestigde beeld${sm.n > 1 ? 'en' : ''}; recente tellen zwaarder.</p>
    ${regels.map(([t, v]) => `<p class="klein" style="margin:2px 0"><b>${t}:</b> ${v.map(esc).join(', ')}</p>`).join('')}
    ${sm.contrast >= 0.25 ? '<p class="klein" style="margin:2px 0"><b>Stoer × lief</b> komt vaak terug.</p>' : ''}</div>`;
}

// Eén of meer screenshots: uploaden, laten lezen, en dan één voor één checken.
export async function voegToe(app, files, klaar, status, extra = {}, bijElk = null) {
  if (!files.length) return;
  const ids = [];
  let mislukt = false;
  for (const [n, f] of files.entries()) {
    const id = 'i-' + Date.now().toString(36) + n;
    if (status) status.textContent = `Beeld ${n + 1} van ${files.length} uploaden…`;
    let beeld;
    try { beeld = await upload(await verklein(f, 1400), 'griette-inspo', id); }
    catch (e) { if (status) status.textContent = 'Uploaden lukte niet: ' + e.message; continue; }
    app.bij(s => { (s.inspo ||= []).push({ id, beeld, datum: vandaag(), status: 'lezen', ...extra }); });
    ids.push(id);
    if (bijElk) bijElk(id);
    if (status) status.textContent = `Beeld ${n + 1} van ${files.length} lezen… dit kan een halve minuut duren.`;
    if (!await analyseer(app, id, status)) mislukt = true;
    if (bijElk) bijElk(id);
  }
  if (status && !mislukt) status.textContent = '';
  // de beelden één voor één langs
  const volgende = () => {
    const id = ids.shift();
    if (!id) return klaar && klaar();
    const x = lijst(app).find(y => y.id === id);
    if (x && x.status === 'te checken') checkBlad(app, id, volgende); else volgende();
  };
  volgende();
}

// Een beeld dat bij het sluiten van de app nog 'lezen' was, kan opnieuw.
const bezig = new Set();
function bezigTeLang(app) {
  if (lijst(app).some(x => x.status === 'lezen' && !bezig.has(x.id)))
    app.bij(s => { for (const x of s.inspo) if (x.status === 'lezen' && !bezig.has(x.id)) x.status = 'fout'; });
}

async function analyseer(app, id, status) {
  bezig.add(id);
  const x = lijst(app).find(y => y.id === id);
  try {
    const a = await inspoAnalyse(x.beeld);
    app.bij(s => { const y = s.inspo.find(z => z.id === id); y.analyse = a;
      if (!y.van && !vanJou(y)) y.van = herkenVan(app, a.account);   // de naam stond op de screenshot
      y.status = vanJou(y) ? 'bevestigd' : 'te checken'; });   // foto's van jezelf koos je al
    bezig.delete(id);
    return true;
  } catch (e) {
    app.bij(s => { s.inspo.find(z => z.id === id).status = 'fout'; });
    if (status) status.textContent = 'Lezen lukte niet: ' + e.message + ' Je beelden blijven bewaard; probeer het later opnieuw.';
  }
  bezig.delete(id);
  return false;
}

// "Klopt het dat je dit bedoelt?" Per punt aan of uit; alleen wat aan staat telt.
function checkBlad(app, id, klaar) {
  const x = lijst(app).find(y => y.id === id);
  const a = x.analyse;
  if (!a) return klaar && klaar();
  const stukAan = a.stukken.map(() => true), ideeAan = a.ideeen.map(() => true);
  let sferen = a.sferen.filter(k => SFEREN[k]), methode = METHODEN[a.methode] ? a.methode : null, stoerLief = a.stoerLief || null, printMix = !!a.printMix;
  // Het totaalbeeld: silhouet, stof en kleurverhouding. Wat de AI hiervan las
  // mag jij wegtikken — dan telt het niet mee en beweert de app er niets over,
  // in plaats van een verkeerde lezing te gebruiken.
  // Uit de kleur per stuk, net als bij het namaken. Alleen als dat niet kan,
  // de schatting van het beeld.
  const vh = verhoudingVanStukken(a.stukken, SOORT_ROL)
    || ((a.kleurverdeling || []).length ? verhoudingUitDelen(a.kleurverdeling) : null);
  let silAan = !!(a.silhouet && a.silhouet.volume), stofAan = !!(a.stof && a.stof.contrast), vhAan = !!vh;
  const omschrijf = s => [s.wat || s.soort, s.snit, s.print && `${s.print}${s.printGroot ? ' (' + s.printGroot + ')' : ''}`].filter(Boolean).join(' · ');
  const b = blad(`<h2>Klopt dit?</h2>
    <img src="${esc(foto(x.beeld, 600))}" alt="" style="width:100%;max-height:300px;object-fit:contain;border-radius:10px">
    <p class="waarom">${esc(a.samenvatting || '')}</p>
    <p class="klein">Tik weg wat niet klopt of wat je niet bedoelt.</p>
    <label class="lab">Kleur per stuk</label>
    <p class="klein" style="margin:0 0 6px">Hieruit reken ik de kleurfamilies en de verhouding uit. Klopt een kleur niet, pas hem dan aan bij het stuk hieronder.</p>
    <p class="klein" style="margin:0 0 8px"><b>${esc(stukkenKleurZin(a.stukken)) || 'geen kleuren gelezen'}</b></p>
    ${a.kleurNotities ? `<p class="klein" style="margin:0 0 8px">Waar ik twijfel: ${esc(a.kleurNotities)}</p>` : ''}
    <label class="lab">Ik zie</label>
    <div class="chips wrap" id="ck-st">${a.stukken.map((s, n) => `<button class="chip aan" data-n="${n}" type="button">${stip((s.kleur || [])[0] || 'multi', 11)}${esc(omschrijf(s))}</button>`).join('')}</div>
    <label class="lab">Sfeer</label>
    <div class="chips wrap" id="ck-sf">${Object.entries(SFEREN).map(([k, v]) => `<button class="chip${sferen.includes(k) ? ' aan' : ''}" data-w="${k}" type="button">${esc(v.naam)}</button>`).join('')}</div>
    <label class="lab">Kleurmanier</label>
    <div class="chips wrap" id="ck-m">${['mono', 'tonsurton', 'accent', 'analoog', 'split', 'colorblock', 'neutraal'].map(k => `<button class="chip${methode === k ? ' aan' : ''}" data-w="${k}" type="button">${esc(METHODEN[k].naam)}</button>`).join('')}</div>
    ${(silAan || stofAan || vhAan) ? `<label class="lab">Het totaalbeeld</label>
    <p class="klein" style="margin:0 0 6px">Dit gebruik ik als je "Maak na" kiest. Tik weg wat ik verkeerd zie.</p>
    <div class="chips wrap" id="ck-tot">
      ${silAan ? `<button class="chip aan" data-t="sil" type="button">Silhouet: ${esc(silhouetZin(a.silhouet))}</button>` : ''}
      ${stofAan ? `<button class="chip aan" data-t="stof" type="button">Stof: ${esc(stofZin(a.stof))}</button>` : ''}
      ${vhAan ? `<button class="chip aan" data-t="vh" type="button">Verhouding: ${esc(verhoudingZin(vh))}</button>` : ''}
    </div>` : ''}
    <label class="lab">Stoer × lief</label>
    <div class="chips wrap" id="ck-sl">${[['stoer', 'Stoer'], ['lief', 'Lief'], ['contrast', 'Stoer met lief']].map(([k, l]) => `<button class="chip${stoerLief === k ? ' aan' : ''}" data-w="${k}" type="button">${l}</button>`).join('')}</div>
    <div class="chips"><button class="chip${printMix ? ' aan' : ''}" id="ck-pm" type="button">Print op print</button></div>
    ${a.ideeen.length ? `<label class="lab">Wat ik eruit haal</label><div class="chips wrap" id="ck-id">${a.ideeen.map((t, n) => `<button class="chip aan" data-n="${n}" type="button">${esc(t)}</button>`).join('')}</div>` : ''}
    <label class="lab">Wat spreekt je aan? (mag leeg)</label><textarea class="veld" id="ck-not" rows="2" placeholder="bijv. die zijstreep met een stoere jas">${esc(x.notitie || '')}</textarea>
    <button class="knop vol" id="ck-ok" type="button" style="margin-top:14px">Klopt, laat het meetellen</button>
    <button class="knop licht vol" id="ck-arch" type="button" style="margin-top:8px">Alleen bewaren, niet meetellen</button>`, { opSluiten: () => klaar && klaar() });
  $$('#ck-st .chip', b).forEach(c => c.addEventListener('click', () => { stukAan[+c.dataset.n] = !stukAan[+c.dataset.n]; c.classList.toggle('aan'); }));
  $$('#ck-id .chip', b).forEach(c => c.addEventListener('click', () => { ideeAan[+c.dataset.n] = !ideeAan[+c.dataset.n]; c.classList.toggle('aan'); }));
  $$('#ck-sf .chip', b).forEach(c => c.addEventListener('click', () => {
    const w = c.dataset.w; sferen = sferen.includes(w) ? sferen.filter(k => k !== w) : sferen.concat(w); c.classList.toggle('aan');
  }));
  const een = (sel, zet) => $$(sel + ' .chip', b).forEach(c => c.addEventListener('click', () => {
    const aan = !c.classList.contains('aan');
    $$(sel + ' .chip', b).forEach(d => d.classList.remove('aan'));
    if (aan) c.classList.add('aan');
    zet(aan ? c.dataset.w : null);
  }));
  $$('#ck-tot .chip', b).forEach(c => c.addEventListener('click', () => {
    const aan = !c.classList.contains('aan');
    c.classList.toggle('aan', aan);
    if (c.dataset.t === 'sil') silAan = aan;
    if (c.dataset.t === 'stof') stofAan = aan;
    if (c.dataset.t === 'vh') vhAan = aan;
  }));
  een('#ck-m', w => { methode = w; });
  een('#ck-sl', w => { stoerLief = w; });
  $('#ck-pm', b).addEventListener('click', e => { printMix = !printMix; e.target.classList.toggle('aan'); });
  const bewaar = status => {
    app.bij(s => {
      const y = s.inspo.find(z => z.id === id);
      y.status = status;
      y.notitie = $('#ck-not', b).value.trim();
      y.analyse = { ...a, stukken: a.stukken.filter((_, n) => stukAan[n]).map(st => ({ ...st, rol: SOORT_ROL[st.soort] || 'accessoire' })),
        ideeen: a.ideeen.filter((_, n) => ideeAan[n]), sferen, methode, stoerLief, printMix,
        // Weggetikt is niet bekend: dan hoort de app er niets mee te doen.
        silhouet: silAan ? a.silhouet : null,
        stof: stofAan ? a.stof : null,
        kleurverdeling: vhAan ? (a.kleurverdeling || []) : [] };
    });
    b.sluit();
  };
  $('#ck-ok', b).addEventListener('click', () => { bewaar('bevestigd'); melding('Telt mee in je smaak'); });
  $('#ck-arch', b).addEventListener('click', () => bewaar('archief'));
}

// Wat er van het beeld klopt in dit voorstel. Niet "dit is hetzelfde", maar
// per onderdeel hoe dicht het zit — en vooral: als de kleuren niet konden,
// staat erbij dat de verhouding en de kleurmanier dan wél kloppen. Dat is waar
// zij om vroeg.
function naRij(n, doel) {
  if (!n) return '';
  const teken = w => w === null ? '·' : w >= 0.8 ? '✓' : w >= 0.45 ? '~' : '✗';
  const rijen = [];
  if (n.silhouet !== null) rijen.push([teken(n.silhouet), 'Silhouet', silhouetZin(n.eigen.silhouet)]);
  if (n.stof !== null) rijen.push([teken(n.stof), 'Stof', stofZin(n.eigen.stof)]);
  if (n.verhouding !== null) rijen.push([teken(n.verhouding), 'Verhouding', verhoudingZin(n.eigen.verhouding)]);
  if (n.kleurfamilies !== null) {
    const zelfde = n.kleurfamilies >= 0.6;
    rijen.push([teken(n.kleurfamilies), 'Kleuren',
      zelfde ? 'dezelfde kleurfamilies als op het beeld'
        : 'andere kleuren dan het beeld'
          + (n.zelfdeManier ? ', maar dezelfde kleurmanier en verhouding' : '')]);
  }
  if (!rijen.length) return '';
  return `<div class="na-rij">${rijen.map(([t, k, v]) =>
    `<p class="klein" style="margin:2px 0"><span class="na-teken">${t}</span> <b>${esc(k)}</b> — ${esc(v)}</p>`).join('')}</div>`;
}

// "Maak dit na": de beste versie uit je eigen kast, en wat er mist.
export function naMakenBlad(app, id, weer) {
  const x = lijst(app).find(y => y.id === id);
  const r = naMaken(app.kast(), x.analyse, { rapport: app.data.rapport, weer: weer || 'mild', geheugen: app.staat().geheugen });
  const d = r.doel || {};
  const a = x.analyse;
  blad(`<h2>Uit jouw kast</h2>
    <div class="rij" style="flex-wrap:nowrap;align-items:flex-start"><img src="${esc(foto(x.beeld, 200))}" alt="" style="width:80px;border-radius:8px;flex:none">
      <p class="klein" style="margin:0">${esc(a.samenvatting || '')}</p></div>
    <div class="kaart" style="margin-top:10px"><span class="bron">van het beeld</span>
      ${d.silhouet ? `<p class="klein" style="margin:6px 0 0"><b>Silhouet:</b> ${esc(silhouetZin(d.silhouet))}${a.silhouet && a.silhouet.uitleg ? ' — ' + esc(a.silhouet.uitleg) : ''}</p>` : ''}
      ${d.stof ? `<p class="klein" style="margin:2px 0 0"><b>Stof:</b> ${esc(stofZin(d.stof))}${a.stof && a.stof.uitleg ? ' — ' + esc(a.stof.uitleg) : ''}</p>` : ''}
      <p class="klein" style="margin:6px 0 0"><b>Kleur per stuk:</b> ${esc(stukkenKleurZin(a.stukken)) || 'niet gelezen'}</p>
      ${d.verhouding ? `<p class="klein" style="margin:2px 0 0"><b>Verhouding:</b> ${esc(verhoudingZin(d.verhouding))}${d.bron === 'stukken' ? ' <span class="bs-mits">(gerekend uit de kleur per stuk)</span>' : d.bron === 'schatting' ? ' <span class="bs-mits">(geschat van het beeld, want de stukken hadden geen kleur)</span>' : ''}</p>` : ''}
      ${(d.families || []).length ? `<p class="klein" style="margin:2px 0 0"><b>Kleurfamilies:</b> ${esc(d.families.join(', '))}</p>` : ''}
      ${d.methode ? `<p class="klein" style="margin:2px 0 0"><b>Kleurmanier:</b> ${esc((METHODEN[d.methode] || {}).naam || d.methode)}</p>` : ''}
      ${!d.silhouet && !d.stof && !d.verhouding ? '<p class="klein" style="margin:6px 0 0">Dit beeld is gelezen voordat ik naar silhouet, stof en verhouding ging kijken. Lees het opnieuw om dat erbij te krijgen.</p>' : ''}</div>
    <h3>Per stuk uit je kast</h3>
    <ul class="tips">${r.gevonden.map(g => `<li>${esc(g.stuk.wat || g.stuk.soort)}${(g.stuk.kleur || []).filter(Boolean).length ? ' (' + esc(g.stuk.kleur.filter(Boolean).join(' met ')) + ')' : ''}: ${g.item ? `<b>${esc(g.item.naam)}</b>` : `heb je niet${g.bijna ? `, het dichtste is ${esc(g.bijna.naam)}` : ''}`}</li>`).join('')}</ul>
    ${(r.uitgevallen || []).length ? `<div class="kaart bs-regel bs-let" style="margin-top:8px">
      <span class="bs-teken">~</span><b>Wel in je kast, maar niet in dit voorstel</b>
      ${r.uitgevallen.map(u => `<p class="klein" style="margin:3px 0 0"><button class="chip" data-item="${esc(u.item.id)}" type="button">${esc(u.item.naam)}</button> ${esc(u.waarom)}</p>`).join('')}
      <p class="klein bs-mits" style="margin:5px 0 0">Ik kies dan liever iets anders dan een outfit die je eigen rapport breekt — maar ik zeg het, in plaats van het stil te doen.</p></div>` : ''}
    ${r.outfits.length ? r.outfits.map(o => `<div class="kaart">${outfitHtml(o)}${naRij(o.na, r.doel)}</div>`).join('') : '<p class="klein">Hier lukt geen outfit mee die binnen je rapport blijft.</p>'}
    ${(a.ideeen || []).length ? `<h3>Om mee te nemen</h3><ul class="tips">${a.ideeen.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}`);
}

// Een inspiratiebord voor één tas: kiezen uit wat je hebt, of nieuwe erbij.
export function kiesBord(app, gekozen, klaar) {
  bezigTeLang(app);
  const sel = new Set(gekozen);
  const b = blad(`<h2>Inspiratie voor deze reis</h2>
    <p class="sub">Kies de beelden met de vibe die je mee wilt. Die sturen dan deze tas, in plaats van je algemene smaak.</p>
    <label class="knop licht vol" style="text-align:center">＋ Nieuwe screenshots<input type="file" accept="image/*" multiple id="bord-in" hidden></label>
    <p class="klein" id="bord-st"></p>
    <div class="raster" id="bord-r" style="margin-top:10px"></div>
    <button class="knop vol" id="bord-ok" type="button" style="position:sticky;bottom:0;margin-top:12px"></button>`);
  const LABEL = { lezen: 'bezig met lezen…', 'te checken': 'tik om te checken', fout: 'lezen mislukt, tik voor opnieuw' };
  const teken = () => {
    const alle = lijst(app).filter(x => x.status !== 'archief').reverse();
    $('#bord-r', b).innerHTML = alle.map(x => `<button class="tegel${sel.has(x.id) ? ' gekozen' : ''}" data-b="${esc(x.id)}" type="button">
      <img src="${esc(foto(x.beeld, 300))}" alt="" loading="lazy">${LABEL[x.status] ? `<span class="label">${LABEL[x.status]}</span>` : ''}</button>`).join('')
      || '<p class="klein">Nog geen inspiratie. Voeg hierboven screenshots toe.</p>';
    $('#bord-ok', b).textContent = `Klaar${sel.size ? ` (${sel.size})` : ''}`;
  };
  teken();
  $('#bord-r', b).addEventListener('click', e => {
    const t = e.target.closest('[data-b]'); if (!t) return;
    const x = lijst(app).find(y => y.id === t.dataset.b);
    if (x.status === 'te checken') return checkBlad(app, x.id, teken);
    if (x.status === 'fout') return analyseer(app, x.id, $('#bord-st', b)).then(() => { teken(); checkBlad(app, x.id, teken); });
    if (sel.has(x.id)) sel.delete(x.id); else sel.add(x.id);
    teken();
  });
  // nieuwe beelden staan er meteen (en gekozen); lezen en checken gaat erachteraan
  $('#bord-in', b).addEventListener('change', e => {
    voegToe(app, [...e.target.files], teken, $('#bord-st', b), {}, id => { sel.add(id); teken(); });
  });
  $('#bord-ok', b).addEventListener('click', () => { b.sluit(); klaar([...sel].filter(id => lijst(app).some(x => x.id === id && x.status !== 'fout'))); });
}
