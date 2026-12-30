// Outfits: je bewaarde looks, en de maker. In de maker kies je niets vooraf
// als je dat niet wilt: dan krijg je drie voorstellen in drie verschillende
// kleurmanieren, en stuur je daarna bij.
import { planKaart, koppelPlan, planBlad, komendePlannen, heeftPlan, overHoeveel } from './plan.js';
import { stelVoor, dagLook, pasNieuw, alternatieven, maakOutfit, slotVan, andereKleur, voegStukToe, beoordeel, contrast, SFEREN, WENSEN, weerKlasse, geschatteTemp, outfitPastBijWeer } from '../engine.js';
import { METHODEN, info, lijktOp, hoofdkleur, hex } from '../kleur.js';
import { klopt } from '../vorm.js';
import { samen, geheel } from '../geheel.js';
import { redenenVoor, neeParen } from '../leren.js';
import { netNiet, zegNee } from './reageer.js';
import { esc, $, $$, collage, foto, blad, melding, chips, stip, tegel, verklein, extraFotos } from '../ui.js';
import { tekenKaart, deelOfBewaar } from '../kaart.js';
import { ingangen, achter, speel, sleutel as ingangId } from '../ingangen.js';
import { stijlen, kenmerkenIn, patronenIn, opStijl } from '../stijlen.js';
import { vertelOver, kiesInStijl, spiegelcheck, FOTO_CENT } from '../ai.js';
import { huidigeSmaak } from './inspo.js';
import { detail as itemDetail } from './kast.js';
import { soortLabel } from './fotos.js';
import { metMij, beeldVan, mijTab, aantalBeelden } from '../aanmij.js';
import { afstylenHtml, koppelAfstylen } from './afstylen.js';
import { kofferVan, kofferHtml, koppelKoffer } from './koffer.js';
import { afstylTip } from '../afstyltip.js';
import { dag, draag, dragenHtml, koppelDragen, onthoudLook } from './dragen.js';

const MANIEREN = ['tonsurton', 'mono', 'accent', 'analoog', 'split', 'colorblock', 'neutraal'];
const KLEURKEUZE = ['donkerblauw', 'lichtblauw', 'bruin', 'camel', 'zwart', 'ecru', 'groen', 'olijf/khaki', 'rood', 'roze', 'paars', 'geel', 'oranje', 'turquoise'];

const keuze = { open: false, anker: [], sfeer: [], sjiek: 0.5, schuif: false, contrast: null, printMix: false, methode: null, palet: null, kleur: null, wensen: [], stijl: null, weer: null, seed: 0 };
let weerInfo = null;

// Alles wat je kunt bijsturen weer op niets. Ook wat Stijl meegeeft als je daar
// een kleur probeert: een oude keuze (rood, sjiek) zou stilletjes looks wegstrepen.
export const SCHOON = { sfeer: [], schuif: false, sjiek: 0.5, contrast: null, printMix: false, methode: null, palet: null, kleur: null, wensen: [], stijl: null, seed: 0 };

// Vanuit Stijl: "probeer deze kleurmanier met mijn kast".
export function zetKeuze(k) { Object.assign(keuze, { anker: [], seed: 0 }, k); }

export default function outfitsTab(el, app, [sub, arg]) {
  if (sub === 'maak') {
    if (arg && !keuze.anker.includes(arg)) { keuze.anker = [arg]; keuze.seed = 0; }
    return maker(el, app);
  }
  // #outfits/stijl/<id>: een look in de stijl van iemand die je volgt
  if (sub === 'stijl') {
    const alle = stijlen(app.staat()), s = alle.find(x => x.id === arg) || alle[0];
    if (s && keuze.stijl !== s.id) Object.assign(keuze, SCHOON, { anker: [], stijl: s.id });
    return maker(el, app);
  }
  if (sub === 'aanmij') return mijTab(el);
  deel = 'outfits';
  // #outfits/plan/<id>: meteen dat plan open (vanaf Vandaag)
  if (sub === 'plan' && arg) { if (mapFilter !== arg) losse = false; mapFilter = arg; zoek = ''; zichtbaar = 12; }
  lijst(el, app);
}

// Vandaag en je outfits zijn twee knoppen in de onderbalk: onder "Vandaag"
// stonden je outfits onder het dagvoorstel, en daar vond Jet ze niet.
export function vandaagTab(el, app) {
  deel = 'vandaag';
  lijst(el, app);
}
let deel = 'vandaag';

// ── Het overzicht ───────────────────────────────────────────────────────────
// Bovenaan de vraag waarvoor je de app meestal opent: wat trek ik vandaag aan?
// Eén voorstel op basis van het weer; "Andere" geeft de volgende.
let mapFilter = '';
// 280 outfits onder elkaar is geen overzicht. Standaard zie je alleen wat bij
// het weer van nu past, en daarvan eerst een handvol; de rest op verzoek.
// Kies je een map (een reis), dan zie je die helemaal: die koos je bewust.
// Welke outfits zie je? Standaard je ⭐-outfits (die je zelf koos), en zolang
// je er nog geen hebt: wat bij het weer van nu past. Voorbije reizen en wat
// je archiveert staan apart, en zijn met één tik terug te halen.
// Kies je een map (een reis), dan zie je die helemaal: die koos je bewust.
let weergave = null, zichtbaar = 12, zoek = '';
// In een plan of gelegenheid: je looks, of de losse stukken die je mee hebt.
let losse = false;
// Zoeken op woord: de naam van de outfit, de map (gelegenheid of reis), de
// stukken erin (naam, soort, kleur, print, stof) en wat de stylist erbij zei.
// Zo vind je "stippenjurk", "kerst", "bruin" of "cosy" terug.
const zonderAccent = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function zoekTekst(o, perId, mappen) {
  const map = mappen.find(m => m.id === o.map);
  const its = (o.items || []).map(id => perId[id]).filter(Boolean);
  return zonderAccent([o.naam, map && map.naam, o.notitie, o.waarom, METHODEN[o.methode]?.naam, o.sfeer,
    ...its.flatMap(i => [i.naam, i.soort, ...(i.kleur || []), i.print, i.textuur, i.materiaal])].filter(Boolean).join(' '));
}
export function zoekOutfits(outfits, woorden, perId, mappen) {
  const delen = zonderAccent(woorden).split(/\s+/).filter(Boolean);
  if (!delen.length) return outfits;
  return outfits.filter(o => { const t = zoekTekst(o, perId, mappen); return delen.every(d => t.includes(d)); });
}
export const inArchief = (o, mappen) => !!o.archief || mappen.some(m => m.archief && m.id === o.map);
let meerOpen = false;
let vandaagSeed = 0, vandaagOutfit = null, vandaagGehad = [], vandaagSleutel = '';
const vandaagDatum = () => dag();

function lijst(el, app) {
  const outfits = app.outfits(), alleMappen = app.mappen();
  const actief = outfits.filter(o => !inArchief(o, alleMappen));
  const archief = outfits.filter(o => inArchief(o, alleMappen));
  const sterren = actief.filter(o => o.ster);
  const mappen = alleMappen.filter(m => !m.archief && (heeftPlan(m) || actief.some(o => o.map === m.id)));
  if (mapFilter && !mappen.some(m => m.id === mapFilter)) mapFilter = '';
  const perId = Object.fromEntries(app.metVerkleed().map(i => [i.id, i]));
  const klasse = weerInfo ? weerInfo.klasse : weerKlasse(null);
  const w = weergave || (sterren.length ? 'ster' : 'weer');
  const past = o => outfitPastBijWeer(o.items.map(id => perId[id]).filter(Boolean), klasse);
  // Zoek je, dan zoek je overal: ook in je archief (dat staat er dan bij).
  const bron = zoek.trim() ? zoekOutfits(mapFilter ? outfits.filter(o => o.map === mapFilter) : actief.concat(archief), zoek, perId, alleMappen)
    : w === 'archief' ? archief : mapFilter ? actief.filter(o => o.map === mapFilter)
    : w === 'ster' ? sterren : w === 'weer' ? actief.filter(past) : actief;
  const alles = bron.slice().reverse();
  const planMap = mapFilter ? alleMappen.find(m => m.id === mapFilter && heeftPlan(m)) : null;
  const zicht = alles.slice(0, zichtbaar), toonLosse = losse && !!mapFilter && !zoek.trim();
  const mapNu = mappen.find(m => m.id === mapFilter);
  const kies = (k, t) => `<button class="chip${!mapFilter && !zoek && w === k ? ' aan' : ''}" data-w="${k}" type="button">${t}</button>`;
  const teGaan = actief.filter(o => !o.ster).length;
  // Reismappen die je zelf maakte (board-…) en nog niet in het archief staan.
  const reizen = alleMappen.filter(m => !m.archief && /^board-/.test(m.id) && actief.some(o => o.map === m.id));
  const leeg = zoek.trim() ? `Niets gevonden voor "${esc(zoek.trim())}".` : w === 'ster' && !mapFilter ? 'Nog geen ⭐-outfits. Kies ze, tien per keer.'
    : planMapLeeg(mapFilter, alleMappen) ? 'Nog geen looks voor dit plan.' : w === 'archief' ? 'Je archief is leeg.' : w === 'weer' && !mapFilter ? 'Geen bewaarde outfit past bij dit weer.' : 'Nog geen outfits in deze map.';
  el.innerHTML = deel === 'vandaag' ? `
    <div class="tab-kop"><div><h1>Vandaag</h1><p class="sub" id="vandaag-weer">${weerInfo ? esc(weerTekst(weerInfo)) : 'Weer ophalen…'}</p></div></div>
    <div id="dragen">${dragenHtml(app)}</div>
    <div class="kaart" id="vandaag"><p class="klein">Ik zoek iets voor vandaag…</p></div>
    <div id="liever"></div>
    ${komendePlannen(app).map(m => `<a class="kaart plan-kaart" href="#outfits/plan/${encodeURIComponent(m.id)}" style="display:block;text-decoration:none;color:inherit;margin-top:12px">
      <b>${esc(`${m.emoji || ''} ${m.naam}`)}</b> <span class="klein">· ${esc(overHoeveel(m.plan.datum))}</span>
      <span class="klein" style="display:block">${nogTeDoen(m) ? `Nog ${nogTeDoen(m)} ${nogTeDoen(m) === 1 ? 'ding' : 'dingen'} te regelen · ` : ''}je looks en het plan →</span></a>`).join('')}` : `
    <div class="tab-kop"><div><h1>Outfits</h1><p class="sub">${sterren.length} ⭐ · ${actief.length} in je overzicht${archief.length ? ` · ${archief.length} in je archief` : ''}</p></div>
      <a class="knop" href="#outfits/maak">Nieuwe outfit</a></div>
    ${reizen.length && !app.staat().reizenGevraagd ? `<div class="kaart" id="reizen-vraag"><b>${reizen.reduce((n, m) => n + actief.filter(o => o.map === m.id).length, 0)} outfits van voorbije reizen</b>
      <p class="klein" style="margin:4px 0 8px">${esc(reizen.map(m => m.naam).join(', '))}. Naar je archief? Ze blijven bewaard.</p>
      <div class="rij"><button class="knop" id="reizen-ja" type="button">Kies welke</button><button class="knop licht" id="reizen-nee" type="button">Nee, laat staan</button></div></div>` : ''}
    <div class="zoekrij"><input class="veld" id="zoek-outfit" type="search" placeholder="Zoek: kerst, bruin, trui…" value="${esc(zoek)}" autocomplete="off">
      <button class="knop licht" id="outfit-meer" type="button" aria-label="Meer: plan, rondje, opruimen">⋯</button></div>
    <div class="chips" data-weergave>${kies('ster', `⭐ Mijn outfits (${sterren.length})`)}
      <button class="chip${mapNu ? ' aan' : ''}" id="kies-map" type="button">${mapNu ? esc(`${mapNu.emoji || ''} ${mapNu.naam}`.trim()) : 'Gelegenheid'} ▾</button>
      ${kies('weer', 'Past bij dit weer')}${kies('alles', 'Alles')}${kies('archief', `🗄 Archief (${archief.length})`)}</div>
    ${aantalBeelden() ? `<p style="margin:8px 0 14px"><a class="chip" href="#outfits/aanmij">Zo staat het mij (${aantalBeelden()}) →</a></p>` : ''}
    ${w === 'archief' && !mapFilter ? alleMappen.filter(m => m.archief).map(m => `<div class="rij" style="align-items:center;margin:4px 0"><span class="klein" style="flex:1">${esc(`${m.emoji || ''} ${m.naam}`)}</span><button class="chip" data-terug-map="${esc(m.id)}" type="button">Haal terug</button></div>`).join('') : ''}
    ${planMap && !zoek.trim() ? planKaart(planMap, bron.length) : ''}
    ${mapFilter && !zoek.trim() ? `<div class="chips" data-deel>${[[false, `Looks (${bron.length})`], [true, `Losse stukken (${[...kofferVan(app, mapFilter).ids].filter(id => perId[id]).length})`]].map(([k, t]) => `<button class="chip${losse === k ? ' aan' : ''}" data-losse="${k ? 1 : ''}" aria-pressed="${losse === k}" type="button">${t}</button>`).join('')}</div>` : ''}
    ${toonLosse ? kofferHtml(app, mapFilter) : `<div class="outfit-lijst">${zicht.map(o => {
      const its = o.items.map(id => perId[id]).filter(Boolean);
      return `<button class="outfit-tegel" data-o="${esc(o.id)}" type="button">
        ${o.afbeelding ? `<img src="${esc(foto(o.afbeelding, 400))}" alt="" style="border-radius:10px;aspect-ratio:4/5;object-fit:cover;width:100%">` : collage(its)}
        <b>${o.ster ? '⭐ ' : ''}${zoek && inArchief(o, alleMappen) ? '🗄 ' : ''}${esc(o.naam)}</b>${o.methode ? `<span class="label-manier">${esc(METHODEN[o.methode]?.naam || '')}</span>` : ''}</button>`;
    }).join('') || `<div class="leeg-melding" style="grid-column:1/-1"><p>${leeg}</p>${w === 'ster' && !mapFilter && !zoek.trim() && teGaan ? '<button class="knop" id="rondje" type="button">Kies in rondjes van 10</button>' : ''}</div>`}</div>
    ${alles.length > zicht.length ? `<button class="knop licht vol" id="meer-outfits" type="button" style="margin-top:12px">Laat er meer zien (nog ${alles.length - zicht.length})</button>` : ''}`}`;
  const opnieuw = () => lijst(el, app);
  const naarMap = id => { losse = false; mapFilter = id; zoek = ''; zichtbaar = 12; opnieuw(); };
  if (deel === 'vandaag') {
    if (!weerInfo) haalWeer().then(() => { if ($('#vandaag', el)) { vandaagOutfit = null; lijst(el, app); } });
    setTimeout(() => vandaag(el, app), 30);
    return;
  }
  $('#kies-map', el).addEventListener('click', () => kiesMap(mappen, actief, naarMap));
  $('#outfit-meer', el).addEventListener('click', () => meerBlad(app, teGaan, () => rondje(app, klasse, opnieuw), () => opruimen(app, opnieuw), naarMap));
  $$('[data-weergave] .chip[data-w]', el).forEach(b => b.addEventListener('click', () => { weergave = b.dataset.w; mapFilter = ''; zoek = ''; zichtbaar = 12; opnieuw(); }));
  // Zoeken terwijl je typt; de cursor blijft in het veld staan.
  const veld = $('#zoek-outfit', el);
  if (veld) veld.addEventListener('input', () => {
    zoek = veld.value; zichtbaar = 12; opnieuw();
    const n = $('#zoek-outfit', el); n.focus(); n.setSelectionRange(n.value.length, n.value.length);
  });
  $$('[data-terug-map]', el).forEach(b => b.addEventListener('click', () => {
    app.bij(s => { const m = s.mappen.find(x => x.id === b.dataset.terugMap); if (m) delete m.archief; });
    melding('Terug in je overzicht'); opnieuw();
  }));
  const meer = $('#meer-outfits', el);
  if (meer) meer.addEventListener('click', () => { const y = window.scrollY; zichtbaar += 24; opnieuw(); window.scrollTo(0, y); });
  const rondjeKnop = $('#rondje', el);
  if (rondjeKnop) rondjeKnop.addEventListener('click', () => rondje(app, klasse, opnieuw));
  const ja = $('#reizen-ja', el), nee = $('#reizen-nee', el);
  if (ja) ja.addEventListener('click', () => reizenArchiveren(app, opnieuw));
  if (nee) nee.addEventListener('click', () => { app.bij(s => { s.reizenGevraagd = true; }); opnieuw(); });
  $$('[data-o]', el).forEach(b => b.addEventListener('click', () => toonBewaard(app, b.dataset.o, opnieuw)));
  if (planMap) koppelPlan(el, app, planMap, opnieuw);
  $$('[data-losse]', el).forEach(b => b.addEventListener('click', () => { const y = window.scrollY; losse = !!b.dataset.losse; opnieuw(); window.scrollTo(0, y); }));
  if (toonLosse) koppelKoffer(el, app, mapFilter, opnieuw);
  // Het echte weer binnen: de lijst opnieuw, want wat past kan veranderen.
  if (!weerInfo) haalWeer().then(() => { if ($('#zoek-outfit', el)) lijst(el, app); });
}

// Eén knop in de filterrij, en hier alle gelegenheden onder elkaar.
function kiesMap(mappen, actief, klaar) {
  const tel = id => actief.filter(o => o.map === id).length;
  const b = blad(`<h2>Welke gelegenheid?</h2><div class="keuzes" data-chips="map">
    <button data-w="" type="button"><b>Alle gelegenheden</b></button>
    ${mappen.map(m => `<button data-w="${esc(m.id)}" type="button"><b>${esc(`${m.emoji || ''} ${m.naam}`.trim())}</b><span class="klein">${tel(m.id)}</span></button>`).join('')}</div>`);
  b.addEventListener('click', e => { const t = e.target.closest('[data-w]'); if (t) { b.sluit(); klaar(t.dataset.w); } });
}

// Wat je af en toe doet, staat niet elke keer boven je looks.
function meerBlad(app, teGaan, naarRondje, ruimOp, naarMap) {
  const b = blad(`<h2>Je outfits bijwerken</h2><div class="keuzes">
    ${teGaan ? `<button id="rondje" type="button"><span><b>⭐ Kies in rondjes van 10</b><br><span class="klein">Nog ${teGaan} outfits zonder ster. Jij kiest wat blijft.</span></span></button>` : ''}
    <button id="nieuw-plan" type="button"><span><b>＋ Nieuw plan</b><br><span class="klein">Voor een feest, etentje of uitje: looks en wat je nog moet regelen.</span></span></button>
    <button id="opruimen" type="button"><span><b>Opruimen</b><br><span class="klein">Haalt dubbele en onvolledige outfits weg. Je ziet eerst welke.</span></span></button></div>`);
  b.addEventListener('click', e => {
    const t = e.target.closest('.keuzes button'); if (!t) return;
    b.sluit();
    if (t.id === 'rondje') naarRondje();
    if (t.id === 'opruimen') ruimOp();
    if (t.id === 'nieuw-plan') planBlad(app, null, naarMap);
  });
}

const nogTeDoen = m => (m.plan.lijst || []).filter(x => !x.klaar).length;
const planMapLeeg = (id, mappen) => !!id && mappen.some(m => m.id === id && heeftPlan(m));

// Wat je de afgelopen twee weken aanhad (vandaag niet meegeteld). Alleen
// kleding: schoenen, een jas en een tas draag je gerust vaker.
function netGedragen(app) {
  const nu = vandaagDatum(), sinds = dag(-14);
  const ids = Object.entries(app.staat().gedragen).filter(([d]) => d >= sinds && d < nu).flatMap(([, l]) => l);
  const perId = Object.fromEntries(app.kast().map(i => [i.id, i]));
  return new Set(ids.filter(id => perId[id] && ['boven', 'onder', 'heel', 'laag'].includes(perId[id].rol)));
}

// Wat de stylist over een gewone dag van je weet.
const geleerd = app => ({ inzichten: redenenVoor(app.staat()), nee: [...neeParen(app.staat())] });

// `metStijl`: koos je hieronder een stijl, dan rekent wisselen daarin verder.
function vandaagCtx(app, metStijl = true) {
  const st = metStijl ? stijlNu() : null, r = st ? st.recept : null;
  return { ...(r ? { stijl: r, printMix: !!r.printMix } : {}), ...geleerd(app), rapport: app.data.rapport, weer: weerInfo ? weerInfo.klasse : weerKlasse(null), geheugen: app.staat().geheugen, seed: vandaagSeed, smaak: huidigeSmaak(app), recent: netGedragen(app), getoond: app.staat().getoond, nieuw: nieuwInKast(app) };
}

const gekozenStijl = app => stijlen(app.staat()).find(x => x.id === keuze.stijl) || null;

const nieuwInKast = app => pasNieuw(app.draagbaar(), app.staat().nieuw, vandaagDatum());

// Wat Vandaag liet zien, honderd dagen lang: zo weet hij wat je lang niet zag.
function onthoudGetoond(app, o) {
  const d = vandaagDatum(), had = (app.staat().getoond || {})[d] || [];
  const ids = [...new Set([...had, ...(o.centraal ? [o.centraal.id] : []), ...o.items.map(i => i.id)])];
  if (ids.length === had.length) return;
  app.bij(s => {
    s.getoond = Object.fromEntries(Object.entries(s.getoond || {}).filter(([k]) => k > dag(-100)));
    s.getoond[d] = ids;
  });
}

// Eén regel boven de look: waarom juist dit stuk.
function waaromDit(app, o) {
  const c = o.centraal;
  if (!c || !o.items.includes(c)) return '';
  const eerste = ((app.staat().getoond || {})[dag(-1)] || [])[0], gisteren = eerste && app.item(eerste);
  const toen = gisteren && hoofdkleur(gisteren), nu = hoofdkleur(c);
  const wissel = !vandaagSeed && toen && info(toen).fam !== info(nu).fam ? ` Gisteren begon ik met ${esc(toen)}, vandaag met ${esc(nu)}.` : '';
  return `<p class="klein" data-waaromdit>${nieuwInKast(app).includes(c.id) ? 'Nieuw in je kast' : 'Vandaag uit je kast gehaald'}: <b>${esc(c.naam)}</b>.${wissel}</p>`;
}

// ── Of liever… ────────────────────────────────────────────────────────────
// Een stijl, een stuk of een kleur aantikken geeft meteen een look in die
// richting. Nog een keer tikken geeft de volgende; je eerste look blijft staan.
let ingangRonde = 0, ingang = null;   // ingang: {x, looks, n, eerste}
let ingangDag = '', ingangLijst = null, ingangNiet = [];

function ingangHtml(app) {
  // Morgen, of als het weer binnenkomt: opnieuw, want dan past er iets anders.
  const nu = `${vandaagDatum()}|${weerInfo ? weerInfo.klasse : ''}`;
  if (ingangDag !== nu) { ingangDag = nu; ingangRonde = 0; ingang = null; ingangLijst = null; ingangNiet = []; speelBericht = ''; }
  // De drie blijven staan terwijl je tikt; alleen "andere drie" wisselt ze.
  if (!ingangLijst) ingangLijst = ingangen(app.draagbaar(), app.staat(), vandaagCtx(app), vandaagDatum(), ingangRonde, vandaagOutfit, ingangNiet);
  if (!ingangLijst.length) return speelHtml(app);
  const beeld = x => x.palet ? `<i class="banen">${(x.palet.length > 1 ? x.palet : [...x.palet, ...x.palet]).map(k => `<b style="background:${hex(k)}"></b>`).join('')}</i>`
    : x.stuk && x.stuk.foto ? `<img src="${esc(foto(x.stuk.foto, 300))}" alt="" loading="lazy">` : '<i class="banen"></i>';
  const ander = ingang && ingang.x.soort !== 'look';
  return `${speelHtml(app)}<div class="liever-kop"><h3>Of liever…</h3><button type="button" class="kan-ook" data-in="${ander ? 'terug' : 'ronde'}">${ander ? 'terug naar je eerste look' : 'andere drie'}</button></div>
    <div class="liever">${ingangLijst.map((x, n) => `<button type="button" data-in="${n}"${ingang && ingang.x === x ? ' class="aan" aria-pressed="true"' : ''}>${beeld(x)}<span>${esc(x.naam)}${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span></button>`).join('')}</div>`;
}

// ── Spelen met je look ────────────────────────────────────────────────────
// Altijd onder je look: tik een kleurmanier aan, een sfeer of iemand die je
// volgt, of een kleur én een stijl samen. Nog eens tikken zet hem weer uit.
// Eén stuk blijft vast: dat van vandaag (los te zetten) of het stuk dat je bij
// "Of liever…" koos. Lukt iets niet, dan blijft je look staan en zegt hij dat.
// `ingang.speel`: {kleur, stijl, recept}; een stijl is een sfeer of '@<id>'.
const SPEELKLEUR = ['mono', 'tonsurton', 'accent', 'analoog', 'split', 'colorblock'];
const SPEELNAAM = { cosy: 'Comfy', vrouwelijk: 'Lief' };   // Jets woorden
let speelBericht = '';
const speelId = k => `${k.kleur || ''}|${k.stijl || ''}`;
const stijlVan = (app, id) => (id && id.startsWith('@') && stijlen(app.staat()).find(s => '@' + s.id === id)) || null;
const speelNaam = (app, id) => {
  if (id.startsWith('@')) return `Zoals ${(stijlVan(app, id) || {}).naam || ''}`;
  return METHODEN[id] ? METHODEN[id].naam : SPEELNAAM[id] || SFEREN[id].naam;
};

// De look van vandaag als vertrekpunt. Per look één, zodat hij onthoudt wat al
// gerekend is.
let lookX = null;
function vanLook(o) {
  if (!lookX || lookX.look !== o) lookX = { soort: 'look', id: 'look', look: o, stuk: o.centraal && o.items.includes(o.centraal) ? o.centraal : null };
  return lookX;
}
const speelX = () => ingang ? ingang.x : vandaagOutfit ? vanLook(vandaagOutfit) : null;
// Bij een stijl is `x.stuk` alleen het plaatje: daar blijft niets vast.
const vastStuk = x => (x.soort === 'stuk' || (x.soort === 'look' && !x.los)) && x.stuk ? x.stuk : null;
// Waar een ingang zelf al voor staat: die staat in de rijtjes al aan.
const basisKeuze = x => x.soort === 'stijl' ? { stijl: '@' + x.stijl.id, recept: x.stijl } : x.soort === 'kleur' ? { kleur: x.methode } : {};
const verder = () => !!ingang && speelId(ingang.speel) !== speelId(basisKeuze(ingang.x));
// De stijl van een ander waarin je nu kijkt.
const stijlNu = () => (ingang && ingang.speel.recept) || null;

function speelHtml(app) {
  const x = speelX();
  if (!x) return '';
  const nu = ingang ? ingang.speel : {}, dood = x.dood || {};
  const chip = (rij, id) => {
    const aan = nu[rij] === id, uit = !aan && dood[speelSleutel(x, { ...nu, [rij]: id })];
    return `<button type="button" class="chip${aan ? ' aan' : ''}${uit ? ' lukt-niet' : ''}" data-speel="${rij}" data-w="${esc(id)}" aria-pressed="${aan}">${esc(id.startsWith('@') ? stijlVan(app, id).naam : speelNaam(app, id))}</button>`;
  };
  const wie = stijlen(app.staat()).map(s => '@' + s.id);
  const rij = (kop, chips) => `<span class="klein">${kop}</span><div class="chips">${chips.join('')}</div>`;
  const knoppen = (verder() && ingang.looks.length > 1 ? '<button type="button" class="kan-ook" data-in="volgende">nog zo een</button>' : '')
    + (ingang && x.soort === 'look' ? '<button type="button" class="kan-ook" data-in="terug">terug</button>' : '');
  return `<div class="speel" id="speel"><div class="liever-kop"><h3>${x.soort === 'stuk' ? 'Speel verder met dit stuk' : 'Speel met deze look'}</h3><span>${knoppen}</span></div>
    ${x.soort === 'look' && x.stuk ? `<button type="button" class="speel-vast" data-speel="vast" aria-pressed="${!x.los}">${x.los ? `Alles mag anders. <u>Houd je ${esc(x.stuk.naam)} vast</u>` : `Je ${esc(x.stuk.naam)} blijft. <u>Zet los</u>`}</button>` : ''}
    ${rij('Kleur', SPEELKLEUR.map(k => chip('kleur', k)))}
    ${rij('Sfeer', Object.keys(SFEREN).map(k => chip('stijl', k)))}
    ${wie.length ? rij('In de stijl van', wie.map(k => chip('stijl', k))) : ''}
    <p class="klein" data-speelzin role="status">${esc(speelBericht)}</p></div>`;
}

const speelZin = (app, k) => [k.kleur, k.stijl].filter(Boolean).map(id => speelNaam(app, id)).join(' en ');
const speelSleutel = (x, k) => speelId(k) + (x.los ? '|los' : '');

// De regel boven je look: wat je aantikte.
function speelKop(app) {
  const { x, speel: k, looks } = ingang, vast = vastStuk(x), wie = stijlNu();
  const zin = speelZin(app, k), palet = x.soort === 'kleur' && k.kleur === x.methode;
  const kop = x.soort === 'stuk' || palet ? x.naam : zin;
  const bij = x.soort === 'stuk' ? zin || x.sub : palet ? (k.stijl ? speelNaam(app, k.stijl) : x.sub) : vast ? `met je ${vast.naam}` : '';
  return `<p class="klein" data-waaromdit><b>${esc(kop)}</b>${bij ? ` · ${esc(bij)}` : ''}${looks.length > 1 && !verder() ? '. Tik er nog eens op voor een andere.' : ''}${wie ? ` <a href="#outfits/stijl/${encodeURIComponent(wie.id)}">Meer ${esc(wie.naam)} →</a>` : ''}</p>`;
}

function speelLooks(app, x, k) {
  if (speelId(k) === speelId(basisKeuze(x))) return looksVan(app, x);
  const id = speelSleutel(x, k), stuk = vastStuk(x), wie = stijlVan(app, k.stijl);
  x.gespeeld ||= {};
  x.dood ||= {};
  const l = x.gespeeld[id] ||= speel(stuk, { methode: k.kleur || null, sfeer: wie ? null : k.stijl || null, stijl: wie,
    palet: x.soort === 'kleur' && k.kleur === x.methode ? x.palet : null }, app.draagbaar(stuk ? [stuk.id] : []), vandaagCtx(app, false), vandaagDatum());
  if (!l.length) x.dood[id] = true;
  return l;
}

function tikSpeel(el, app, rij, id, toon) {
  const x = speelX(), vorig = ingang ? ingang.speel : {}, eerste = ingang ? ingang.eerste : vandaagOutfit;
  const opnieuw = () => houdRijtjes(el, () => koppelIngang(el, app));
  const k = { ...vorig };
  if (rij === 'vast') { x.los = !x.los; speelBericht = ''; if (!ingang) return opnieuw(); }
  else k[rij] = vorig[rij] === id ? null : id;
  k.recept = stijlVan(app, k.stijl);
  // Alles weer uit: terug naar je eerste look (of gewoon je stuk).
  if (speelId(k) === '|' && x.soort !== 'stuk') { ingang = null; return toon(eerste); }
  const looks = speelLooks(app, x, k);
  if (!looks.length) {
    const vast = vastStuk(x), ander = rij === 'kleur' ? k.stijl : k.kleur;
    const wat = rij === 'vast' ? speelZin(app, k) : speelNaam(app, id) + (ander ? ` en ${speelNaam(app, ander)} samen` : '');
    speelBericht = `${wat} lukt bij dit weer niet mooi${vast ? ` met je ${vast.naam}` : ''}. Je look blijft staan.${vast && x.soort === 'look' && rij !== 'vast' ? ' Zet het stuk los, dan is er meer mogelijk.' : ''}`;
    if (rij === 'vast') x.los = !x.los;
    return opnieuw();
  }
  ingang = { x, looks: looks.slice(), n: 0, eerste, speel: k };
  toon(looks[0]);
}

// De rijtjes schuiven niet terug naar links als ze opnieuw getekend worden.
function houdRijtjes(el, teken) {
  const waar = $$('#speel .chips', el).map(c => c.scrollLeft);
  teken();
  $$('#speel .chips', el).forEach((c, n) => { c.scrollLeft = waar[n] || 0; });
}

const looksVan = (app, x) => (x.looks ||= achter(x, app.draagbaar(x.soort === 'stuk' ? [x.stuk.id] : []), vandaagCtx(app, false), vandaagDatum(), vandaagOutfit));

// Deze levert vandaag niets op: zet er een andere van dezelfde soort neer.
function vervang(app, x) {
  ingangNiet.push(ingangId(x));
  const vers = ingangen(app.draagbaar(), app.staat(), vandaagCtx(app, false), vandaagDatum(), ingangRonde, vandaagOutfit, ingangNiet).find(y => y.soort === x.soort);
  ingangLijst = ingangLijst.flatMap(y => y === x ? (vers ? [vers] : []) : [y]);
}

// Bij een kleur weet je pas na rekenen of het lukt. Dat gebeurt vast terwijl jij
// naar je look kijkt, zodat je nooit op een kleur tikt die niets oplevert.
let proefWacht = null;
function proefKleur(el, app) {
  clearTimeout(proefWacht);
  proefWacht = setTimeout(() => {
    const x = (ingangLijst || []).find(y => y.soort === 'kleur'), vak = $('#liever', el);
    if (!x || x.looks || !vak || !vak.isConnected || vak.dataset.bezig) return;
    if (looksVan(app, x).length) return;
    vervang(app, x);
    koppelIngang(el, app);
  }, 700);
}

function koppelIngang(el, app) {
  const vak = $('#liever', el);
  if (!vak) return;
  vak.innerHTML = vandaagOutfit || ingang ? ingangHtml(app) : '';
  proefKleur(el, app);
  vak.onclick = e => {
    const t = e.target.closest('[data-in], [data-speel]'); if (!t || vak.dataset.bezig) return;
    if (t.dataset.in === 'ronde') { ingangRonde++; ingangLijst = null; return koppelIngang(el, app); }
    const toon = o => { speelBericht = ''; vandaagOutfit = o; onthoudGetoond(app, o); houdRijtjes(el, () => vandaag(el, app)); $('#vandaag', el).scrollIntoView({ block: 'start' }); };
    if (t.dataset.speel) {
      vak.dataset.bezig = '1'; if (ingang || t.dataset.w) t.textContent = 'Even zoeken…';
      return setTimeout(() => { delete vak.dataset.bezig; tikSpeel(el, app, t.dataset.speel, t.dataset.w, toon); }, 40);
    }
    if (t.dataset.in === 'volgende') { ingang.n++; return toon(ingang.looks[ingang.n % ingang.looks.length]); }
    if (t.dataset.in === 'terug') { const o = ingang.eerste; ingang = null; return toon(o); }
    const x = ingangLijst[Number(t.dataset.in)];
    if (ingang && ingang.x === x) { ingang.n++; return toon(ingang.looks[ingang.n % ingang.looks.length]); }
    // Rekenen duurt op een telefoon even: eerst laten zien dat je tikte.
    vak.dataset.bezig = '1'; t.classList.add('aan'); t.querySelector('span').textContent = 'Even zoeken…';
    setTimeout(() => {
      delete vak.dataset.bezig;
      const eerste = ingang ? ingang.eerste : vandaagOutfit;
      const looks = looksVan(app, x);
      if (!looks.length) {
        melding('Daar kom ik bij dit weer niet uit met je kast. Hier is iets anders.');
        vervang(app, x);
        return koppelIngang(el, app);
      }
      ingang = { x, looks: looks.slice(), n: 0, eerste, speel: basisKeuze(x) };
      app.bij(s => { const k = x.id; (s.ingangen ||= {})[k] = (s.ingangen[k] || 0) + 1; });
      toon(looks[0]);
    }, 40);
  };
}

// De afstyltip van de look van vandaag, één keer uitgerekend per look.
let tipVoor = '', tipTekst = '';
function tipVandaag(app, o) {
  const k = o.items.map(i => i.id).join(',');
  if (k !== tipVoor) { tipVoor = k; tipTekst = afstylTip(app, o, vandaagCtx(app)); }
  return tipTekst;
}

function vandaag(el, app, opnieuw) {
  const plek = $('#vandaag', el);
  if (!plek) return;
  const sleutel = `${vandaagDatum()}|${vandaagSeed}|${weerInfo ? weerInfo.klasse : weerKlasse(null)}`;
  if (opnieuw || !vandaagOutfit || vandaagSleutel !== sleutel) {
    ingang = null; speelBericht = '';
    // Eén voorstel, elke dag een ander stuk centraal; "Andere" geeft het
    // volgende, zonder de stukken die je vandaag al voorbij zag komen.
    if (!vandaagSeed || vandaagSleutel.split('|')[2] !== sleutel.split('|')[2]) vandaagGehad = [];
    vandaagOutfit = dagLook(app.draagbaar(), vandaagCtx(app), vandaagDatum(), vandaagSeed, vandaagGehad);
    if (vandaagOutfit) { vandaagGehad = vandaagGehad.concat(vandaagOutfit).slice(-8); onthoudGetoond(app, vandaagOutfit); }
    vandaagSleutel = sleutel;
  }
  const o = vandaagOutfit;
  if (o) onthoudLook(o.items.map(i => i.id));   // voor "Had je dit gisteren aan?"
  // Twee knoppen in beeld; de rest staat onder Meer, zodat je niet hoeft te
  // kiezen uit tien knoppen voor je je aankleedt.
  const meer = knoppen => `<details class="meer"${meerOpen ? ' open' : ''}><summary>Meer</summary>
      <div class="rij">${knoppen}<button class="knop licht" id="spiegel" data-v="spiegel" type="button">Spiegelcheck</button></div></details>`;
  plek.innerHTML = (!o ? '<p class="klein">Ik vind nu niets passends. Kijk of je kast labels heeft.</p>' + meer('')
    : (ingang ? speelKop(app) : waaromDit(app, o))
    + '<button type="button" class="kan-ook naar-speel" data-v="speel">Speel met deze look ↓</button>'
    + outfitHtml(o, { nieuw: nieuwInKast(app), stijl: (stijlNu() || {}).id, afstyl: tipVandaag(app, o) }) + samenHtml(o, { methode: ingang ? ingang.speel.kleur : null, vrij: !!stijlNu() }) + `
    <div class="rij" style="margin-top:10px">
      <button class="knop" data-v="aan" type="button">Vandaag aan</button>
      <button class="knop licht" data-v="netniet" type="button">Net niet</button>
      <button class="knop licht" data-v="nee" type="button">Nee</button>
    </div>
` + meer(`
      <button class="knop licht" data-slot="jas" type="button">${o.slots.jas ? 'Andere jas, of zonder' : 'Jas erbij?'}</button>
      <button class="knop licht" data-v="erbij" type="button">＋ Stuk erbij</button>
      <button class="knop licht" data-v="kleur" type="button">Andere kleur</button>
      <button class="knop licht" data-v="oordeel" type="button">Wat vind je ervan?</button>
      <button class="knop licht" data-v="kaart" type="button">Kaart</button>
      <a class="knop licht" href="#outfits/maak">Bijsturen</a>`));
  $('.meer', plek).addEventListener('toggle', e => { meerOpen = e.target.open; });
  const sm = $('[data-samen]', plek);
  if (sm) sm.addEventListener('toggle', () => { samenOpen = sm.open; });
  const dragenOpnieuw = () => { const p = $('#dragen', el); if (p) p.innerHTML = dragenHtml(app); };
  koppelDragen($('#dragen', el), app, dragenOpnieuw);
  plek.onclick = e => {
    const zet = nieuw => { vandaagOutfit = nieuw; vandaag(el, app); };
    const st = e.target.closest('[data-slot]');
    if (st) return wissel(app, vandaagOutfit, st.dataset.slot, zet, vandaagCtx(app));
    const a = e.target.closest('[data-v]'); if (!a) return;
    if (a.dataset.v === 'speel') return $('#speel', el).scrollIntoView({ block: 'start', behavior: 'smooth' });
    if (a.dataset.v === 'spiegel') return spiegel(app);
    if (a.dataset.v === 'aan') vandaagBijhouden(app, vandaagOutfit, dragenOpnieuw);
    if (a.dataset.v === 'netniet') netNiet(app, vandaagOutfit, vandaagCtx(app), zet);
    // Nee binnen een richting: de volgende in die richting, zolang die er is.
    if (a.dataset.v === 'nee') zegNee(app, vandaagOutfit, () => {
      if (ingang && ingang.looks.length > 1) {
        ingang.looks.splice(ingang.n % ingang.looks.length, 1);
        vandaagOutfit = ingang.looks[ingang.n % ingang.looks.length];
        onthoudGetoond(app, vandaagOutfit);
        return vandaag(el, app);
      }
      // op binnen je keuze: terug naar gewoon dit stuk, niet ineens iets anders
      const x = ingang && ingang.x, over = !verder() ? [] : x.soort === 'look' ? [ingang.eerste] : x.looks.filter(l => l !== ingang.looks[0]);
      if (over.length) {
        speelBericht = `Meer heb ik niet met ${speelZin(app, ingang.speel)}. ${x.soort === 'look' ? 'Dit is je eerste look weer' : `Dit is weer gewoon: ${x.naam}`}.`;
        ingang = x.soort === 'look' ? null : { ...ingang, looks: over, n: 0, speel: basisKeuze(x) };
        vandaagOutfit = over[0];
        onthoudGetoond(app, vandaagOutfit);
        return vandaag(el, app);
      }
      vandaagSeed++; vandaag(el, app, true);
    });
    if (a.dataset.v === 'kleur') andereKleurBlad(app, vandaagOutfit, vandaagCtx(app), [], zet);
    if (a.dataset.v === 'erbij') stukErbij(app, vandaagOutfit, vandaagCtx(app), [], zet);
    if (a.dataset.v === 'oordeel') oordeelBlad(app, vandaagOutfit, vandaagCtx(app), null, zet);
    if (a.dataset.v === 'kaart') bewaarKaart(standaardNaam(vandaagOutfit), vandaagOutfit);
  };
  koppelIngang(el, app);
}

// ── Opruimen: dubbele en onvolledige outfits ──────────────────────────────
function opruimen(app, klaar) {
  const kast = new Set(app.metVerkleed().map(i => i.id));
  const perId = Object.fromEntries(app.metVerkleed().map(i => [i.id, i]));
  const gezien = new Map(), dubbel = [], onvolledig = [];
  for (const o of app.outfits()) {
    const echt = o.items.filter(id => kast.has(id));
    const kleding = echt.filter(id => ['boven', 'onder', 'heel', 'laag', 'jas', 'zwem'].includes(perId[id].rol));
    // een bikini of badpak telt als basis: strandoutfits blijven staan
    const heeftBasis = echt.some(id => ['heel', 'zwem'].includes(perId[id].rol)) || (echt.some(id => ['boven', 'laag'].includes(perId[id].rol)) && echt.some(id => perId[id].rol === 'onder'));
    if (!o.afbeelding && (kleding.length < 2 || !heeftBasis)) { onvolledig.push(o); continue; }
    const sl = echt.slice().sort().join('|');
    if (gezien.has(sl)) dubbel.push(o); else gezien.set(sl, o);
  }
  const b = blad(`<h2>Outfits opruimen</h2>
    <p class="sub">Je hebt ${app.outfits().length} outfits, veel uit je oude boards.</p>
    <div class="kaart"><b>${dubbel.length} dubbel</b><p class="klein" style="margin:4px 0 0">Precies dezelfde stukken als een outfit die blijft staan.</p></div>
    <div class="kaart"><b>${onvolledig.length} onvolledig</b><p class="klein" style="margin:4px 0 0">Geen boven- én onderstuk (of jurk) meer, bijvoorbeeld omdat stukken uit je kast zijn.</p>
      ${onvolledig.length ? `<div class="outfit-lijst" style="margin-top:8px">${onvolledig.slice(0, 6).map(o => `<div class="outfit-tegel">${collage(o.items.map(id => perId[id]).filter(Boolean))}<b>${esc(o.naam)}</b></div>`).join('')}</div>${onvolledig.length > 6 ? `<p class="klein">en ${onvolledig.length - 6} meer</p>` : ''}` : ''}</div>
    ${dubbel.length + onvolledig.length ? `<button class="knop vol" id="ruim" type="button">Haal ${dubbel.length + onvolledig.length} outfits weg</button>` : '<p class="leeg-melding">Niets op te ruimen.</p>'}`, { opSluiten: klaar });
  const ruim = $('#ruim', b);
  if (ruim) ruim.addEventListener('click', () => {
    const weg = new Set(dubbel.concat(onvolledig).map(o => o.id));
    app.bij(s => { s.outfits = s.outfits.filter(o => !weg.has(o.id)); });
    b.sluit(); melding(`${weg.size} outfits opgeruimd`);
  });
}

// ── Rondjes van 10: jij kiest je ⭐-outfits ─────────────────────────────────
// Eén kaart tegelijk, tien per keer: dat is te doen. Wat bij het weer van nu
// past komt eerst. Niets gaat weg: archief is terug te halen.
function rondje(app, klasse, klaar) {
  const perId = Object.fromEntries(app.metVerkleed().map(i => [i.id, i]));
  const its = o => o.items.map(id => perId[id]).filter(Boolean);
  const mappen = app.mappen();
  const open = app.outfits().filter(o => !inArchief(o, mappen) && !o.ster).reverse();
  const rij = open.filter(o => outfitPastBijWeer(its(o), klasse)).concat(open.filter(o => !outfitPastBijWeer(its(o), klasse))).slice(0, 10);
  let n = 0, bewaard = 0, weg = 0;
  const b = blad('<div id="rondje-in"></div>', { opSluiten: klaar });
  const teken = () => {
    const plek = $('#rondje-in', b);
    if (n >= rij.length) {
      const nog = app.outfits().filter(o => !inArchief(o, app.mappen()) && !o.ster).length;
      plek.innerHTML = `<h2>Rondje klaar</h2>
        <p class="sub">${bewaard} ⭐ erbij, ${weg} naar je archief.${nog ? ` Nog ${nog} te gaan, wanneer jij wilt.` : ' Alles gehad!'}</p>
        <div class="rij" style="margin-top:12px">${nog ? '<button class="knop" data-r="nog" type="button">Nog een rondje</button>' : ''}<button class="knop licht" data-r="klaar" type="button">Klaar</button></div>`;
      return;
    }
    const o = rij[n], map = mappen.find(m => m.id === o.map);
    plek.innerHTML = `<p class="klein">${n + 1} van ${rij.length}${map ? ` · ${esc(`${map.emoji || ''} ${map.naam}`)}` : ''}</p>
      <h2>${esc(o.naam)}</h2>
      ${o.afbeelding ? `<img class="groot-foto" src="${esc(foto(o.afbeelding, 900))}" alt="">` : `<div style="max-width:320px;margin:0 auto">${collage(its(o))}</div>`}
      <p class="klein">${esc(its(o).map(i => i.naam).join(' · '))}</p>
      <div class="rij" style="margin-top:12px">
        <button class="knop" data-r="ster" type="button">⭐ Bewaren</button>
        <button class="knop licht" data-r="archief" type="button">Archief</button>
        <button class="knop licht" data-r="sla" type="button">Weet ik niet</button>
      </div>`;
  };
  teken();
  b.addEventListener('click', e => {
    const a = e.target.closest('[data-r]'); if (!a) return;
    const r = a.dataset.r, o = rij[n];
    if (r === 'klaar') return b.sluit();
    if (r === 'nog') { b.sluit(); return setTimeout(() => rondje(app, klasse, klaar), 260); }
    if (r === 'ster') { app.bij(s => { const x = s.outfits.find(y => y.id === o.id); if (x) x.ster = true; }); bewaard++; }
    if (r === 'archief') { app.bij(s => { const x = s.outfits.find(y => y.id === o.id); if (x) x.archief = true; }); weg++; }
    n++; teken();
  });
}

// Voorbije reizen in één keer naar het archief. Jij vinkt aan welke.
function reizenArchiveren(app, klaar) {
  const outfits = app.outfits();
  const mappen = app.mappen().filter(m => !m.archief && outfits.some(o => o.map === m.id && !o.archief));
  const tel = m => outfits.filter(o => o.map === m.id && !o.archief).length;
  const b = blad(`<h2>Naar je archief</h2>
    <p class="sub">Vink de mappen aan die je nu niet nodig hebt. Ze blijven bewaard en je haalt ze terug onder 🗄 Archief.</p>
    ${mappen.map(m => `<label class="rij" style="align-items:center;margin:8px 0;gap:10px"><input type="checkbox" data-m="${esc(m.id)}"${/^board-/.test(m.id) ? ' checked' : ''}>
      <span style="flex:1">${esc(`${m.emoji || ''} ${m.naam}`)}</span><span class="klein">${tel(m)}</span></label>`).join('')}
    <button class="knop vol" id="archiveer" type="button" style="margin-top:12px">Naar het archief</button>`, { opSluiten: klaar });
  $('#archiveer', b).addEventListener('click', () => {
    const ids = $$('[data-m]', b).filter(x => x.checked).map(x => x.dataset.m);
    app.bij(s => { s.reizenGevraagd = true; for (const m of s.mappen) if (ids.includes(m.id)) m.archief = true; });
    const n = outfits.filter(o => ids.includes(o.map) && !o.archief).length;
    b.sluit(); melding(`${n} outfits naar je archief`);
  });
}

// Een bewaarde outfit weer tot leven: met wisselen en de kaart.
export function vanIds(app, ids, ctx) {
  const slots = { extra: [] };
  for (const id of ids) {
    const i = app.item(id); if (!i) continue;
    const s = slotVan(i);
    if (slots[s]) slots.extra.push(i); else slots[s] = i;
  }
  // Geen bovenstuk, wel een trui of blouse uit je laagjes: dan was dat het bovenstuk.
  if (!slots.boven && !slots.heel && slots.laag && ['trui', 'blouse'].includes(slots.laag.soort)) {
    slots.boven = slots.laag;
    slots.laag = slots.extra.find(i => slotVan(i) === 'laag') || null;
    if (slots.laag) slots.extra = slots.extra.filter(i => i !== slots.laag);
  }
  return maakOutfit(slots, ctx);
}

// `stijl`: van een bewaarde look telt de stijl waarin die gemaakt is, niet wat er nu aan staat
function context(app, stijl = keuze.stijl) {
  const st = stijlen(app.staat()).find(x => x.id === stijl);
  return {
    ...geleerd(app),
    rapport: app.data.rapport, weer: keuze.weer || (weerInfo ? weerInfo.klasse : weerKlasse(null)),
    sfeer: keuze.sfeer, sjiek: keuze.schuif ? keuze.sjiek : null, contrast: keuze.contrast, stijl: st && st.recept, printMix: keuze.printMix || !!(st && st.recept.printMix), smaak: huidigeSmaak(app), methode: keuze.methode, kleur: keuze.kleur,
    wensen: keuze.wensen, anker: keuze.anker, geheugen: app.staat().geheugen, seed: keuze.seed,
  };
}

export function toonBewaard(app, id, klaar) {
  const o = app.outfits().find(x => x.id === id);
  if (!o) return;
  const uit = vanIds(app, o.items, context(app, o.stijl || ''));
  const b = blad('<div id="outfit-in"></div>', { opSluiten: klaar });
  // Eerst deze: een tik in de versie van een ander hoort niet bij jouw outfit.
  const schoon = koppelAfstylen(b, app, o, () => uit, context(app, ''));
  const teken = () => {
    schoon();
    $('#outfit-in', b).innerHTML = `
      ${o.afbeelding ? `<img class="groot-foto" src="${esc(foto(o.afbeelding, 900))}" alt="">` : ''}
      <h2>${esc(o.naam)}</h2>
      ${outfitHtml(uit, { notitie: o.notitie, waarom: o.waarom, stijl: o.stijl, afstyl: /afstylen:/i.test(o.notitie || '') ? '' : afstylTip(app, uit, context(app, '')) })}
      ${afstylenHtml(app, uit.items)}
      <div class="rij" style="margin-top:12px">
        <button class="knop" data-a="kaart" type="button">Kaart opslaan</button>
        <button class="knop licht" data-a="vandaag" type="button">Vandaag aan</button>
      </div>
      <div class="rij" style="margin-top:8px">
        <button class="knop licht" data-a="kleur" type="button">Andere kleur</button>
        <button class="knop licht" data-a="naam" type="button">Naam wijzigen</button>
        <button class="knop licht" data-a="weg" type="button">Verwijderen</button>
      </div>
      <div class="rij" style="margin-top:8px">
        <button class="knop licht" data-a="ster" type="button">${o.ster ? '⭐ Geen favoriet meer' : '⭐ Favoriet'}</button>
        <button class="knop licht" data-a="archief" type="button">${o.archief ? 'Uit je archief' : 'Naar je archief'}</button>
      </div>
      <label class="lab">Naar map of plan</label>
      <select class="veld" id="naar-map">${app.mappen().filter(m => !m.archief || m.id === o.map).map(m => `<option value="${esc(m.id)}"${m.id === o.map ? ' selected' : ''}>${esc(`${m.emoji || ''} ${m.naam}`)}</option>`).join('')}${o.map ? '' : '<option value="" selected>(geen map)</option>'}</select>`;
  };
  teken();
  b.addEventListener('change', e => {
    if (e.target.id !== 'naar-map' || !e.target.value) return;
    const naar = e.target.value;
    app.bij(s => { const x = s.outfits.find(y => y.id === id); if (x) x.map = naar; });
    o.map = naar; const m = app.mappen().find(x => x.id === naar);
    melding(`Naar ${m ? m.naam : 'de map'}`);
  });
  b.addEventListener('click', async e => {
    const st = e.target.closest('[data-slot]');
    if (st) return wissel(app, uit, st.dataset.slot, nieuw => {
      Object.assign(uit, nieuw);
      app.bij(s => { const x = s.outfits.find(y => y.id === id); x.items = nieuw.items.map(i => i.id); x.afbeelding = null; });
      o.afbeelding = null; teken();
    });
    const a = e.target.closest('[data-a]'); if (!a) return;
    if (a.dataset.a === 'kaart') bewaarKaart(o.naam, uit, o.waarom || o.notitie);
    if (a.dataset.a === 'vandaag') vandaagBijhouden(app, uit);
    if (a.dataset.a === 'ster' || a.dataset.a === 'archief') {
      const veld = a.dataset.a, aan = !o[veld];
      app.bij(s => { const x = s.outfits.find(y => y.id === id); if (aan) x[veld] = true; else delete x[veld]; });
      if (aan) o[veld] = true; else delete o[veld];
      melding(veld === 'ster' ? (aan ? '⭐ Bij je favorieten' : 'Geen favoriet meer') : (aan ? 'Naar je archief' : 'Terug in je overzicht'));
      teken();
    }
    if (a.dataset.a === 'kleur') andereKleurBlad(app, uit, context(app, o.stijl || ''), [], nieuw => {
      Object.assign(uit, nieuw);
      app.bij(s => { const x = s.outfits.find(y => y.id === id); x.items = nieuw.items.map(i => i.id); x.afbeelding = null; x.methode = nieuw.kleur.methode; });
      o.afbeelding = null; teken();
    });
    if (a.dataset.a === 'naam') {
      const n = prompt('Naam', o.naam);
      if (n) { app.bij(s => { s.outfits.find(y => y.id === id).naam = n; }); o.naam = n; teken(); }
    }
    if (a.dataset.a === 'weg' && confirm('Deze outfit verwijderen?')) { app.bij(s => { s.outfits = s.outfits.filter(y => y.id !== id); }); b.sluit(); }
  });
}

export const SLOT_NAAM = { boven: 'boven', onder: 'onder', heel: 'jurk/set', laag: 'laag', jas: 'jas', schoen: 'schoenen', tas: 'tas', riem: 'riem', sjaal: 'accessoire', muts: 'muts of pet', sieraad: 'sieraad' };
// De notitie bij een bewaarde look: hoe je het draagt, en op een eigen regel
// "Afstylen: …" (jas, muts, sieraden, tas). Altijd te zien, ook naast het waarom.
function notitieRegels(notitie) {
  return String(notitie || '').split('\n').map(t => t.trim()).filter(Boolean)
    .map(t => /^Afstylen:/i.test(t) ? `<b>Afstylen:</b> ${esc(t.replace(/^Afstylen:\s*/i, ''))}` : esc(t));
}

export function outfitHtml(o, { notitie, waarom, tip, stijl, zo, nieuw = [], afstyl } = {}) {
  const volgorde = ['boven', 'onder', 'heel', 'laag', 'jas', 'schoen', 'tas', 'muts', 'riem', 'sjaal', 'sieraad'];
  const stukken = volgorde.filter(s => o.slots[s]).map(s => [s, o.slots[s]]).concat((o.slots.extra || []).map(i => ['extra', i]));
  const fam = o.kleur.familie || (o.kleur.accent && o.kleur.accent[0]) || (o.kleur.families || []).join(' + ');
  // Een roze broek is geen accent maar de hoofdkleur; een roze tasje wel.
  const groot = o.kleur.methode === 'accent' && geheel(o).delen.find(([g, d]) => g[0] !== '-' && d >= 0.3);
  return `<span class="label-manier">${esc(groot ? 'Kleur op een rustige basis' : o.kleur.naam)}${groot || fam ? ' · ' + esc(groot ? groot[0] : fam) : ''}</span>
    ${metMij(o.items, `<div class="stukken">${stukken.map(([s, i]) => `<button class="stuk" type="button" ${s !== 'extra' ? `data-slot="${s}"` : ''}>
      ${i.foto ? `<img src="${esc(foto(i.foto, 300))}" alt="" loading="lazy">` : `<span class="leeg" style="display:grid;place-items:center">${stip(i.kleur[0], 30)}</span>`}
      <span>${esc(i.naam)}</span>${nieuw.includes(i.id) ? '<b class="nieuw">nieuw</b>' : ''}${s !== 'extra' ? '<i>↻</i>' : ''}</button>`).join('')}</div>`, stijl, zo)}
    ${waarom ? `<p class="waarom">${esc(waarom)}</p>` : ''}
    ${(o.check.tips.length || tip || notitie || afstyl) ? `<ul class="tips">${[tip, ...o.check.tips].filter(Boolean).map(t => `<li>${esc(t)}</li>`).join('')}${notitieRegels(notitie).map(t => `<li>${t}</li>`).join('')}${afstyl && !/afstylen:/i.test(notitie || '') ? `<li data-afstyl><b>Afstylen:</b> ${esc(afstyl)}</li>` : ''}</ul>` : ''}
    ${o.check.problemen.length ? `<ul class="tips">${o.check.problemen.map(p => `<li>⚠︎ ${esc(p.tekst)}</li>`).join('')}</ul>` : ''}`;
}

// Een stuk wisselen: eerst wat de kleurmanier heel laat.
// "Dit outfit, maar met een andere kleur." Zo weinig mogelijk wisselen, liefst
// met stukken die je al meeneemt (`voorkeur`).
const KLEUR_OPTIES = ['rood', 'oranje-rood', 'roze', 'felroze', 'paars', 'geel', 'oranje', 'groen', 'kobaltblauw', 'lichtblauw', 'turquoise', 'bruin', 'camel', 'zwart', 'ecru', 'donkerblauw'];
export function andereKleurBlad(app, o, ctx, voorkeur, klaar) {
  const kast = app.draagbaar(o.items.map(i => i.id));
  const heeft = k => kast.some(i => ['boven', 'onder', 'heel', 'laag', 'jas', 'tas', 'schoen', 'accessoire'].includes(i.rol)
    && (i.kleur[0] === k || (info(i.kleur[0]).fam === info(k).fam && (info(k).neutraal || !info(i.kleur[0]).neutraal))));
  const opties = KLEUR_OPTIES.filter(heeft);
  const b = blad(`<h2>Andere kleur</h2>
    <p class="sub">Welke kleur wil je erin? Ik verander zo weinig mogelijk en laat ook opties uit je hele kast zien.</p>
    <div class="chips wrap">${opties.map(k => `<button class="chip" data-k="${esc(k)}" type="button">${stip(k, 12)}${esc(k)}</button>`).join('')}</div>
    <div id="kl-uit" style="margin-top:12px"></div>`);
  let gekozen = [];
  b.addEventListener('click', e => {
    const c = e.target.closest('[data-k]');
    if (c) {
      $$('[data-k]', b).forEach(x => x.classList.toggle('aan', x === c));
      // eerst met wat je meeneemt (als dat er is), dan uit je hele kast
      const metTas = voorkeur.length ? andereKleur(kast, o, c.dataset.k, ctx, voorkeur) : null;
      const vrij = andereKleur(kast, o, c.dataset.k, ctx, []);
      const sl = r => r.outfit.items.map(i => i.id).sort().join('|');
      gekozen = [];
      for (const r of [metTas, ...((vrij && vrij.opties) || [])]) if (r && !gekozen.some(g => sl(g) === sl(r))) gekozen.push(r);
      gekozen = gekozen.slice(0, 4);
      $('#kl-uit', b).innerHTML = gekozen.length ? gekozen.map((r, n) => `<div class="kaart">
        <span class="label-manier">${voorkeur.length && r.wissels.every(w => !w.naar || voorkeur.includes(w.naar.id)) ? 'met wat je meeneemt' : 'uit je kast'}</span>
        ${outfitHtml(r.outfit)}
        <ul class="tips">${r.wissels.map(w => `<li>${w.van ? esc(w.van.naam) : 'Erbij'} → ${w.naar ? `<b>${esc(w.naar.naam)}</b>` : 'weggelaten'}${w.naar && voorkeur.length && !voorkeur.includes(w.naar.id) ? ' <span class="klein">(komt erbij in je tas)</span>' : ''}</li>`).join('')}</ul>
        <button class="knop vol" data-kl-ok="${n}" type="button">Gebruik deze</button></div>`).join('')
        : `<div class="kaart"><b>Met ${esc(c.dataset.k)} lukt het niet.</b><p class="klein">In je kast zit geen stuk in deze kleur dat bij dit outfit past zonder je rapportregels te breken. Probeer een andere kleur, of wissel eerst een stuk.</p></div>`;
      return;
    }
    const ok = e.target.closest('[data-kl-ok]');
    if (ok) {
      const r = gekozen[+ok.dataset.klOk];
      r.wissels.forEach(w => { if (w.van) app.onthoud(w.van.id, 'weg'); if (w.naar) app.onthoud(w.naar.id, 'gekozen'); });
      b.sluit(); klaar(r.outfit);
    }
  });
}

// `bron`: eerst uit deze stukken (je tas), en daaronder uit je hele kast. Met
// `alleen` blijft het bij wat je mee hebt: op reis heb je aan je kast niets.
export function wissel(app, o, slot, klaar, ctxIn, bron = null, alleen = false) {
  const ctx = ctxIn || context(app);
  const actx = { ...ctx, methode: null, kleur: null, anker: [] };
  // uit je tas eerst, en daaronder uit je hele kast: anders zie je alleen wat je zelf al bedacht
  const uitTas = bron ? alternatieven(bron, o, slot, actx, 18) : [];
  const tasIds = new Set((bron || []).map(i => i.id));
  const alt = uitTas.concat(alleen ? [] : alternatieven(app.draagbaar(o.items.map(i => i.id)), o, slot, actx, 18).filter(a => !tasIds.has(a.item.id)));
  const kastAlt = alt.filter(a => !tasIds.has(a.item.id));
  const zelfde = kastAlt.filter(a => a.zelfde), anders = kastAlt.filter(a => !a.zelfde);
  const huidig = o.slots[slot];
  const b = blad(`<h2>Ander${slot === 'schoen' ? 'e schoenen' : ' stuk'} (${esc(SLOT_NAAM[slot] || slot)})</h2>
    ${bron ? `<h3>${alleen ? 'Uit wat je mee hebt' : 'Uit je tas'}</h3>${uitTas.length ? `<div class="raster">${uitTas.map(a => tegel(a.item)).join('')}</div>` : '<p class="klein">Niets anders in je tas dat hierbij past.</p>'}${alleen ? '' : '<h2 style="margin-top:14px">Uit je kast</h2>'}` : ''}
    ${zelfde.length ? `<h3>Blijft ${esc(o.kleur.naam.toLowerCase())}</h3><div class="raster">${zelfde.map(a => tegel(a.item)).join('')}</div>` : ''}
    ${anders.length ? `<h3>Wordt een andere manier</h3><div class="raster">${anders.map(a => tegel(a.item, `<span class="label">${esc(a.outfit.kleur.kort)}</span>`)).join('')}</div>` : ''}
    ${!alleen && !kastAlt.length && !uitTas.length ? '<p class="leeg-melding">Niets anders dat met deze outfit werkt.</p>' : ''}
    ${huidig && !['boven', 'onder', 'heel', 'schoen'].includes(slot) ? '<button class="knop licht vol" id="zonder" type="button" style="margin-top:12px">Zonder</button>' : ''}
`);
  b.addEventListener('click', e => {
    const t = e.target.closest('[data-item]');
    if (t) {
      const a = alt.find(x => x.item.id === t.dataset.item);
      if (huidig) app.onthoud(huidig.id, 'weg');
      app.onthoud(a.item.id, 'gekozen');
      b.sluit(); klaar(a.outfit);
    }
    if (e.target.id === 'zonder') {
      const slots = { ...o.slots }; delete slots[slot];
      b.sluit(); klaar(maakOutfit(slots, ctx));
    }
  });
}

// Een stuk erbij, bijvoorbeeld een wit T-shirt onder je trui: uit je tas
// (als je die meegeeft) of uit je hele kast, met zoeken.
// `alleen`: alleen uit wat je meegeeft, zonder je hele kast eronder.
export function stukErbij(app, o, ctx, voorkeur, klaar, alleen = false) {
  // Bij een verkleedlook mag er ook iets uit je verkleedkast bij.
  const kast = o.items.some(i => i.verkleed) ? app.metVerkleed() : app.kast();
  const tas = (voorkeur || []).map(id => app.item(id)).filter(i => i && !o.items.includes(i));
  const b = blad(`<h2>Stuk erbij</h2><p class="sub">Komt erbij (een T-shirt gaat onder wat je aanhad), of in de plaats van wat er op die plek zit.</p>
    ${tas.length ? `<h3>${alleen ? 'Uit wat je mee hebt' : 'Uit je tas'}</h3><div class="raster">${tas.map(i => tegel(i)).join('')}</div>` : ''}
    ${alleen ? '' : `<h3>Uit je kast</h3><input class="veld" id="se-z" placeholder="Zoek, bijv. wit t-shirt">
    <div class="raster" id="se-r" style="margin-top:10px"></div>`}`);
  const teken = z => { $('#se-r', b).innerHTML = kast.filter(i => !o.items.includes(i) && !tas.includes(i) && (!z || [i.naam, i.soort, ...i.kleur].join(' ').toLowerCase().includes(z))).slice(0, 60).map(i => tegel(i)).join(''); };
  if (!alleen) {
    teken('');
    $('#se-z', b).addEventListener('input', e => teken(e.target.value.toLowerCase().trim()));
  }
  b.addEventListener('click', e => {
    const t = e.target.closest('[data-item]'); if (!t) return;
    const n = voegStukToe(o, app.item(t.dataset.item), ctx);
    b.sluit(); klaar(n);
    if (!n.check.ok) melding('Let op: ' + n.check.problemen.find(p => !p.zacht)?.tekst, 4000);
  });
}

// "Wat vind je ervan?": klopt het, welke kleurmanier en welk stuk is het
// accent, welke vibe, en met één wissel meer streetstyle, ton-sur-ton enz.
// `bron`: waaruit de wissels komen (je tas); zonder bron je hele kast.
export function oordeelBlad(app, o, ctx, bron, klaar) {
  const r = beoordeel(o, ctx, bron || app.draagbaar(o.items.map(i => i.id)));
  const b = blad(`<h2>Wat vind ik ervan?</h2>
    ${outfitHtml(o)}
    <div class="kaart"><b>${r.ok ? (r.zachte.length ? 'Kan, met een kanttekening' : 'Dit klopt') : 'Dit botst'}</b>
      ${r.harde.concat(r.zachte).length ? `<ul class="tips">${r.harde.concat(r.zachte).map(t => `<li>⚠︎ ${esc(t)}</li>`).join('')}</ul>` : '<p class="klein" style="margin:4px 0 0">Binnen je rapport en de stylingregels.</p>'}</div>
    <h3>Kleur</h3><p class="klein">${esc(r.kleur)}</p>
    <h3>Vibe</h3><p class="klein">${esc([r.vibe.length ? r.vibe.join(' × ') : 'Geen uitgesproken sfeer', r.niveau, r.contrast].filter(Boolean).join(' · '))}</p>
    ${r.tips.length ? `<h3>Tips</h3><ul class="tips">${r.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    ${r.richting.length ? `<h3>Wil je een andere kant op?</h3>${r.richting.map((w, n) => `<div class="stuk-rij"><span><b>${esc(w.doel)}</b><br><span class="klein">${esc(w.van.naam)} → ${esc(w.naar.naam)}</span></span>
      ${klaar ? `<button class="chip" data-richting="${n}" type="button">Doe dit</button>` : ''}</div>`).join('')}` : ''}`);
  b.addEventListener('click', e => {
    const t = e.target.closest('[data-richting]'); if (!t) return;
    b.sluit(); klaar(r.richting[+t.dataset.richting].outfit);
  });
}

export function standaardNaam(o) {
  const fam = o.kleur.familie || (o.kleur.accent || [])[0] || (o.kleur.families || []).join(' en ');
  return fam ? `${o.kleur.naam} in ${fam}` : o.kleur.naam;
}

export async function bewaarKaart(naam, o, notitie) {
  try {
    melding('Kaart maken…');
    const sfeer = keuze.sfeer.map(k => SFEREN[k].naam).join(' × ');
    const c = await tekenKaart({ titel: naam, ondertitel: [o.kleur.naam, sfeer].filter(Boolean).join(' · '), items: o.items, notitie, mij: beeldVan(o.items) });
    const r = await deelOfBewaar(c, naam);
    if (r !== 'geannuleerd') melding(r === 'gedeeld' ? 'Gedeeld' : 'Kaart opgeslagen');
  } catch (e) { melding('Kaart lukte niet: ' + e.message, 4000); }
}

export const vandaagBijhouden = (app, o, klaar) => draag(app, o.items.map(i => i.id), { gekozen: true, klaar });

// ── De maker ────────────────────────────────────────────────────────────────
// Geen locatie of geen verbinding? Dan de gewone temperatuur van deze maand,
// en dat zeggen we er eerlijk bij. Zo'n schatting bewaren we niet: de
// volgende keer proberen we het echte weer weer.
const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const weerTekst = w => w.geschat ? `Geen locatie: in ${MAANDEN[new Date().getMonth()]} is het meestal zo'n ${w.temp}° · ${w.klasse}` : `${w.temp}° · ${w.klasse}`;
async function haalWeer() {
  if (weerInfo) return weerInfo;
  try { return await haalEchtWeer(); }
  catch (e) { const temp = geschatteTemp(); return (weerInfo = { temp, klasse: weerKlasse(temp), geschat: true, t: Date.now() }); }
}
async function haalEchtWeer() {
  try {
    const bewaard = JSON.parse(sessionStorage.getItem('weer') || 'null');
    if (bewaard && Date.now() - bewaard.t < 3 * 3600e3) return (weerInfo = bewaard);
  } catch (e) {}
  const pos = await new Promise((res, rej) => navigator.geolocation
    ? navigator.geolocation.getCurrentPosition(p => res(p.coords), rej, { timeout: 6000, maximumAge: 3600e3 })
    : rej(new Error('geen locatie')));
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${pos.latitude.toFixed(2)}&longitude=${pos.longitude.toFixed(2)}&daily=temperature_2m_max&forecast_days=1&timezone=auto`);
  const d = await r.json();
  const temp = Math.round(d.daily.temperature_2m_max[0]);
  weerInfo = { temp, klasse: weerKlasse(temp), t: Date.now() };
  try { sessionStorage.setItem('weer', JSON.stringify(weerInfo)); } catch (e) {}
  return weerInfo;
}

// Stoer × lief: hoe vaak een stoere basis met één lief stuk (of andersom).
export const contrastSchuif = w => `<div class="schuif"><span>puur</span><input type="range" min="0" max="1" step="0.25" value="${w ?? 0.25}" id="contrast" aria-label="Van puur naar stoer met lief"><span>stoer × lief</span></div>`;

// Wat staat er aan, in één regel.
function samenvatting() {
  return [keuze.sfeer.map(k => SFEREN[k].naam).join(' × '), keuze.schuif && (keuze.sjiek < 0.4 ? 'comfy' : keuze.sjiek > 0.6 ? 'sjiek' : 'midden'),
    keuze.contrast != null && (keuze.contrast === 0 ? 'puur' : keuze.contrast >= 0.5 ? 'stoer × lief' : null), keuze.printMix && 'print op print',
    keuze.methode && METHODEN[keuze.methode].naam, keuze.palet && keuze.palet.join(', '), keuze.kleur, ...keuze.wensen.map(w => WENSEN[w].naam.toLowerCase())].filter(Boolean).join(' · ');
}

function maker(el, app) {
  const kast = app.kast();
  const anker = keuze.anker.map(id => app.item(id)).filter(Boolean);
  const weerNu = keuze.weer || (weerInfo ? weerInfo.klasse : null);
  el.innerHTML = `
    <p class="klein"><a href="#outfits">← Outfits</a></p>
    <h1>Wat trek ik aan?</h1>
    <p class="sub">Kies niets, of stuur bij. Alles is optioneel.</p>

    ${stijlen(app.staat()).length ? `<label class="lab">In de stijl van</label>
    ${chips('stijl', [['', 'Mezelf']].concat(stijlen(app.staat()).map(x => [x.id, x.naam])), keuze.stijl || '')}
    ${gekozenStijl(app) ? `<p class="klein">${esc(gekozenStijl(app).recept.kern)}</p>` : ''}` : ''}

    <label class="lab">Dit wil ik aan</label>
    <div class="rij">${anker.map(i => `<button class="chip aan" data-anker-weg="${esc(i.id)}" type="button">${esc(i.naam)} ×</button>`).join('')}
      <button class="chip" id="kies-anker" type="button">＋ stuk kiezen</button></div>

    <label class="lab">Weer${weerInfo ? ` · ${weerInfo.temp}° ${weerInfo.geschat ? 'geschat' : 'vandaag'}` : ''}</label>
    ${chips('weer', [['koud', 'Koud'], ['fris', 'Fris'], ['mild', 'Mild'], ['warm', 'Warm']], weerNu)}

    <details class="bijsturen"${keuze.open ? ' open' : ''}>
      <summary>Bijsturen <span>${esc(samenvatting()) || 'niets gekozen'}</span></summary>
      <label class="lab">Sfeer</label>
      ${chips('sfeer', Object.entries(SFEREN).map(([k, v]) => [k, v.naam]), keuze.sfeer, { meer: true })}
      <p class="klein">Meer dan één? Dan mengt de app ze.</p>
      <div class="schuif"><span>comfy</span><input type="range" min="0" max="1" step="0.25" value="${keuze.sjiek}" id="sjiek" aria-label="Van comfy naar sjiek"><span>sjiek</span></div>
      ${contrastSchuif(keuze.contrast)}
      <div class="chips"><button class="chip${keuze.printMix ? ' aan' : ''}" id="printmix" type="button">Print op print</button></div>
      <p class="klein">Een rustige mix (streep, stip of ruit in één kleurfamilie) kan altijd al langskomen. Hiermee zoek je er bewust naar, en mag het gedurfder: dierenprint, bloem of camouflage erbij.</p>
      ${keuze.sfeer.map(k => `<p class="klein"><b>${esc(SFEREN[k].naam)}</b>: ${esc(SFEREN[k].uitleg)}</p>`).join('')}

      <label class="lab">Kleurmanier</label>
      ${chips('methode', [['', 'Laat me kiezen']].concat(MANIEREN.map(m => [m, METHODEN[m].naam])), keuze.methode || '')}

      <label class="lab">Kleur</label>
      <div class="chips" data-chips="kleur"><button type="button" class="chip${!keuze.kleur ? ' aan' : ''}" data-w="">Alle</button>
        ${KLEURKEUZE.map(k => `<button type="button" class="chip${keuze.kleur === k ? ' aan' : ''}" data-w="${esc(k)}">${stip(k, 11)}${esc(k)}</button>`).join('')}</div>

      <label class="lab">Wensen</label>
      ${chips('wensen', Object.entries(WENSEN).map(([k, v]) => [k, v.naam]), keuze.wensen, { meer: true })}
      ${samenvatting() ? '<button class="chip" id="wis" type="button" style="margin-top:8px">Alles wissen</button>' : ''}
    </details>

    ${keuze.palet ? `<div class="rij" style="margin-top:14px"><button class="chip aan" id="palet-weg" type="button">${keuze.palet.map(k => stip(k, 14)).join('')} ${esc(keuze.palet.join(', '))} ×</button></div>` : ''}
    <div id="voorstellen" style="margin-top:18px"></div>`;
  const pw = $('#palet-weg'); if (pw) pw.addEventListener('click', () => { keuze.palet = null; maker(el, app); });

  if (!weerInfo && !keuze.weer) haalWeer().then(() => maker(el, app)).catch(() => {});

  const kies = (naam, fn) => $$(`[data-chips="${naam}"] .chip`, el).forEach(b => b.addEventListener('click', () => { fn(b.dataset.w); keuze.seed = 0; maker(el, app); }));
  kies('stijl', w => { keuze.stijl = w || null; });
  kies('weer', w => { keuze.weer = w; });
  kies('sfeer', w => { keuze.sfeer = keuze.sfeer.includes(w) ? keuze.sfeer.filter(x => x !== w) : keuze.sfeer.concat(w); });
  kies('methode', w => { keuze.methode = w || null; keuze.palet = null; });
  kies('kleur', w => { keuze.kleur = w || null; keuze.palet = null; });
  kies('wensen', w => { keuze.wensen = keuze.wensen.includes(w) ? keuze.wensen.filter(x => x !== w) : keuze.wensen.concat(w); });
  $('#sjiek').addEventListener('change', e => { keuze.sjiek = +e.target.value; keuze.schuif = true; keuze.seed = 0; maker(el, app); });
  $('#contrast').addEventListener('change', e => { keuze.contrast = +e.target.value; keuze.seed = 0; maker(el, app); });
  $('#printmix').addEventListener('click', () => { keuze.printMix = !keuze.printMix; keuze.seed = 0; maker(el, app); });
  $('.bijsturen').addEventListener('toggle', e => { keuze.open = e.target.open; });
  const wis = $('#wis'); if (wis) wis.addEventListener('click', () => { Object.assign(keuze, SCHOON); maker(el, app); });
  $$('[data-anker-weg]', el).forEach(b => b.addEventListener('click', () => { keuze.anker = keuze.anker.filter(x => x !== b.dataset.ankerWeg); maker(el, app); }));
  $('#kies-anker').addEventListener('click', () => kiesAnker(app, kast, () => maker(el, app)));

  // Rekenen kost even; eerst de pagina tonen.
  $('#voorstellen').innerHTML = '<p class="klein">Ik zoek in je kast…</p>';
  setTimeout(() => toonVoorstellen(el, app), 30);
}

// Onder je look: hoeveel je van elke kleur ziet, en of kleur, stijl, stof en
// vorm samen kloppen. Dicht tot je hem opent; wringt er iets, dan zegt hij dat.
let samenOpen = false;
function samenHtml(o, ctx) {
  const s = samen(o, ctx, contrast(o));
  return `<details class="samen" data-samen${samenOpen ? ' open' : ''}><summary>${s.goed ? 'Waarom dit samen klopt' : 'Klopt dit samen? Bijna'}</summary>
    <div class="samen-balk" role="img" aria-label="${esc(s.kleuren.map(k => `${k.kleur} ${k.deel}%`).join(', '))}">${s.kleuren.map(k => `<i style="flex:${k.deel};background:${esc(k.hex)}"></i>`).join('')}</div>
    <p class="klein">Ongeveer ${s.kleuren.slice(0, 4).map(k => `${esc(k.kleur)} ${k.deel}%`).join(', ')}.</p>
    ${s.regels.map(r => `<p class="klein"><b>${esc(r.k)}</b> ${esc(r.zin)}${r.wringt.map(w => `<br>⚠︎ ${esc(w)}`).join('')}</p>`).join('')}</details>`;
}
const kloptHtml = o => `<p class="klein" data-klopt>${klopt(o).map(([k, z]) => `<b>${k}</b> ${esc(z)}`).join('<br>')}</p>`;

// Zoeken op een kleurmanier, of op precies de kleuren uit een voorbeeld. Dan
// kijkt de motor door je hele kast. Levert een rijtje kleuren weinig op, dan
// vullen looks in dezelfde manier aan, en staat erbij wat je kast mist.
const RUIM = 90, GENOEG = 6;
function zoekOpKleur(app, ctx) {
  const kast = app.draagbaar(keuze.anker);
  const zoek = extra => stelVoor(kast, { ...ctx, inKleding: true, ...extra }, RUIM);
  if (!keuze.palet) return { lijst: zoek({}) };
  const precies = zoek({ methode: null, palet: keuze.palet });
  if (precies.length >= GENOEG) return { lijst: precies };
  const kleding = kast.filter(i => ['boven', 'onder', 'heel', 'laag', 'jas'].includes(i.rol));
  const mist = keuze.palet.filter(k => !kleding.some(i => i.kleur[0] && lijktOp(k, i.kleur[0])));
  const rest = zoek({ palet: null });
  const sl = o => o.items.map(i => i.id).sort().join('|');
  const al = new Set(precies.map(sl));
  const extra = rest.filter(o => !al.has(sl(o)));
  const naam = METHODEN[keuze.methode].naam.toLowerCase();
  const waarom = mist.length ? `In je kast zit geen kledingstuk in ${mist.map(k => k.split('/')[0]).join(' of ')}.` : 'Je hebt de kleuren wel, maar samen geven ze bij dit weer weinig looks die aan je rapport voldoen.';
  return { lijst: precies.concat(extra), extra: new Set(extra),
    uitleg: `${precies.length ? `Precies deze kleuren: ${precies.length} ${precies.length === 1 ? 'look' : 'looks'}.` : 'Precies deze kleuren lukt nu niet.'} ${waarom}${extra.length ? ` ${precies.length ? 'Daarna zie' : 'Hieronder zie'} je dezelfde manier (${naam}) met andere kleuren.` : ''}` };
}

// Wat maakt deze look van die stijl, en wat zou er nog bij kunnen?
function stijlHtml(o, st, weer) {
  const alle = kenmerkenIn(o, st.recept, weer), delen = patronenIn(o, st.recept, weer), wel = delen.flatMap(d => d.lijst), niet = alle.find(x => !x.item && x.kenmerk.anders && x.kenmerk.zoek.some(e => !e.weer || e.weer.includes(weer)));
  const tips = wel.map(x => x.kenmerk.tip).concat(st.recept.tips).filter(Boolean).slice(0, 4);
  return `<div class="na-rij" data-stijl-uitleg><p class="klein" style="margin:2px 0"><b>Dit is ${esc(st.naam)} eraan:</b></p>
    ${delen.map(d => (d.naam ? `<p class="klein" style="margin:6px 0 0">${esc(d.naam)}</p>` : '') + d.lijst.map(({ kenmerk: k, items }) => `<p class="klein" style="margin:2px 0"><span class="na-teken">✓</span> <b>${esc(k.naam)}</b>${items.length ? `: ${items.map(i => esc(i.naam)).join(' + ')}` : ''}</p>`).join('')).join('')}
    ${niet ? `<p class="klein" style="margin:2px 0"><span class="na-teken">~</span> ${esc(niet.kenmerk.anders)}</p>` : ''}
    ${tips.length ? `<p class="klein" style="margin:6px 0 2px"><b>Zo draag je het:</b> ${tips.map(esc).join(' ')}</p>` : ''}</div>`;
}

// Eén keer ruim zoeken, daarna bladeren: met een vast stuk zes per keer,
// zonder drie. "Andere voorstellen" laat de volgende zien, niet bijna dezelfde.
const keusHtml = k => `<span class="bron">keuze van de stylist</span> <b>${esc(k.naam)}</b>: ${esc(k.waarom)}${k.tip ? `<br><span class="klein">${esc(k.tip)}</span>` : ''}${k.mist ? `<br><span class="klein">Zou hem sterker maken: ${esc(k.mist)}</span>` : ''}`;
let voorraad = { sleutel: null, lijst: [], pagina: 0 };
function toonVoorstellen(el, app) {
  // `dag` en `recent`: morgen andere looks bovenaan, en niet wat je net droeg
  const ctx = { ...context(app), dag: Math.floor(Date.now() / 864e5), recent: netGedragen(app) };
  const opKleur = !!(keuze.methode || keuze.palet);
  const per = keuze.anker.length || opKleur ? 6 : 3;
  const sl = JSON.stringify({ ...ctx, palet: keuze.palet, geheugen: null, seed: null, smaak: null, perId: null });
  if (voorraad.sleutel !== sl) voorraad = { sleutel: sl, pagina: 0, ...(opKleur ? zoekOpKleur(app, ctx) : { lijst: stelVoor(app.draagbaar(keuze.anker), ctx, 30) }) };
  const stijl = gekozenStijl(app);
  if (stijl && !voorraad.opStijl) { voorraad.lijst = opStijl(voorraad.lijst, stijl.recept, ctx.weer); voorraad.opStijl = true; }
  const paginas = Math.max(1, Math.ceil(voorraad.lijst.length / per));
  const begin = (voorraad.pagina % paginas) * per;
  const lijst = voorraad.lijst.slice(begin, begin + per);
  const plek = $('#voorstellen');
  if (!plek) return;
  if (!lijst.length) {
    plek.innerHTML = `<div class="kaart"><b>Dit lukt niet met je kast.</b><p class="klein">Met deze combinatie van keuzes vind ik geen outfit die aan je rapport voldoet. Laat een keuze los, bijvoorbeeld ${stijl ? 'je vaste stuk, de kleur of een wens' : 'de kleur of een wens'}.</p></div>`;
    return;
  }
  const uitleg = o => (stijl ? stijlHtml(o, stijl, ctx.weer) : '') + (opKleur ? kloptHtml(o) : '');
  const kies = stijl && voorraad.lijst.length > 1 ? `<button class="knop licht vol" id="stijl-kies" type="button" style="margin-bottom:12px">Laat de stylist de beste kiezen</button><p class="klein" id="stijl-st" role="status"></p>` : '';
  plek.innerHTML = kies + (voorraad.uitleg ? `<p class="klein" data-uitleg>${esc(voorraad.uitleg)}</p>` : '') + lijst.map((o, n) => `<div class="kaart" data-n="${n}">${voorraad.extra?.has(o) ? '<span class="bron">zelfde manier, andere kleuren</span> ' : ''}${outfitHtml(o, { stijl: stijl?.id })}${uitleg(o)}
    <p class="waarom" data-waarom>${voorraad.keus && voorraad.keus.look === o ? keusHtml(voorraad.keus) : ''}</p>
    <div class="rij" style="margin-top:10px">
      <button class="knop" data-a="bewaar" type="button">Bewaren</button>
      <button class="knop licht" data-a="kaart" type="button">Kaart</button>
      <button class="knop licht" data-a="ai" type="button">Waarom?</button>
      <button class="knop licht" data-a="vandaag" type="button">Vandaag aan</button>
      <button class="knop licht" data-a="kleur" type="button">Andere kleur</button>
      <button class="knop licht" data-a="erbij" type="button">＋ Stuk erbij</button>
      <button class="knop licht" data-a="oordeel" type="button">Wat vind je ervan?</button>
      <button class="knop licht" data-a="netniet" type="button">Net niet</button>
    </div></div>`).join('')
    + `<p class="klein" style="text-align:center">${begin + 1}–${begin + lijst.length} van ${voorraad.lijst.length} looks</p>
      <button class="knop licht vol" id="meer" type="button">${begin + per >= voorraad.lijst.length ? 'Weer vooraan beginnen' : 'Andere voorstellen'}</button>`;
  if (kies) $('#stijl-kies').addEventListener('click', async e => {
    const v = voorraad, zeg = t => { const p = $('#stijl-st'); if (p) p.textContent = t; };
    e.target.disabled = true; zeg('De stylist vergelijkt je looks…');
    try {
      const keus = await kiesInStijl(v.lijst.slice(0, 12), stijl.recept);
      if (voorraad !== v) return;   // je koos intussen iets anders
      v.keus = keus; v.pagina = 0;
      v.lijst = [keus.look, ...v.lijst.filter(o => o !== keus.look)];
      toonVoorstellen(el, app);
    } catch (err) { zeg('Dat lukte niet: ' + err.message); e.target.disabled = false; }
  });
  $('#meer').addEventListener('click', () => { voorraad.pagina++; toonVoorstellen(el, app); plek.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  plek.querySelectorAll('[data-n]').forEach(kaart => {
    let o = lijst[+kaart.dataset.n];
    let ai = voorraad.keus && voorraad.keus.look === o ? voorraad.keus : null;
    kaart.addEventListener('click', async e => {
      const vervang = nieuw => {
        o = nieuw; lijst[+kaart.dataset.n] = nieuw; ai = null;
        const knoppen = kaart.querySelector('.rij').outerHTML;
        kaart.innerHTML = outfitHtml(o, { stijl: stijl?.id }) + uitleg(o) + '<p class="waarom" data-waarom></p>' + knoppen;
      };
      const st = e.target.closest('[data-slot]');
      if (st) return wissel(app, o, st.dataset.slot, vervang);
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'kleur') return andereKleurBlad(app, o, { ...context(app), methode: null, kleur: null, anker: [] }, [], vervang);
      if (a.dataset.a === 'erbij') return stukErbij(app, o, { ...context(app), methode: null, kleur: null, anker: [] }, [], vervang);
      if (a.dataset.a === 'netniet') return netNiet(app, o, context(app), vervang);
      if (a.dataset.a === 'oordeel') return oordeelBlad(app, o, { ...context(app), methode: null, kleur: null, anker: [] }, null, vervang);
      const naam = (stijl ? stijl.naam + ': ' : '') + ((ai && ai.naam) || standaardNaam(o));
      if (a.dataset.a === 'bewaar') {
        const id = 'o-' + Date.now().toString(36);
        app.bij(s => {
          if (!s.mappen.some(m => m.id === 'nieuw')) s.mappen.unshift({ id: 'nieuw', naam: 'Nieuw', emoji: '✨' });
          s.outfits.push({ id, naam, items: o.items.map(i => i.id), ...(stijl ? { stijl: stijl.id } : {}), map: 'nieuw', methode: o.kleur.methode, ster: true,
            datum: new Date().toISOString().slice(0, 10), waarom: ai && ai.waarom, notitie: ai && ai.tip });
        });
        o.items.forEach(i => app.onthoud(i.id, 'gekozen'));
        melding('Bewaard bij je outfits');
      }
      if (a.dataset.a === 'kaart') bewaarKaart(naam, o, ai && ai.waarom);
      if (a.dataset.a === 'vandaag') vandaagBijhouden(app, o);
      if (a.dataset.a === 'ai') {
        const p = kaart.querySelector('[data-waarom]');
        // Haar eigen stylingfoto's gaan mee als dat aan staat. Dat kost geld
        // per foto, dus staat er bij wat er meegaat — vóór en na.
        const fotos = stylingFotosVoor(app, o);
        p.textContent = fotos.length
          ? `De stylist kijkt, met ${fotos.length} van je foto's mee (${kostenZin(fotos.length)})…`
          : 'De stylist kijkt…';
        try {
          ai = await vertelOver(o, o.kleur.naam, fotos, stijl && stijl.recept);
          p.innerHTML = `<b>${esc(ai.naam)}</b> — ${esc(ai.waarom)}${ai.tip ? `<br><span class="klein">${esc(ai.tip)}</span>` : ''}`
            + (fotos.length ? `<br><span class="klein">Hij zag je foto's van ${esc(fotos.map(f => f.naam).join(', '))}. Dat kostte ${esc(kostenZin(fotos.length))}.</span>` : '');
        }
        catch (err) { p.textContent = 'Dat lukte niet: ' + err.message; }
      }
    });
  });
}

function kiesAnker(app, kast, klaar) {
  const b = blad(`<h2>Wat wil je aan?</h2><input class="veld" id="az" placeholder="Zoek"><div class="raster" id="ar" style="margin-top:10px"></div>`, { opSluiten: klaar });
  const teken = z => { $('#ar', b).innerHTML = kast.filter(i => ['boven', 'onder', 'heel', 'laag', 'jas', 'schoen', 'tas'].includes(i.rol) && i.naam.toLowerCase().includes(z)).map(i => tegel(i)).join(''); };
  teken('');
  $('#az', b).addEventListener('input', e => teken(e.target.value.toLowerCase()));
  $('#ar', b).addEventListener('click', e => {
    const t = e.target.closest('[data-item]'); if (!t) return;
    if (!keuze.anker.includes(t.dataset.item)) keuze.anker.push(t.dataset.item);
    keuze.seed = 0; b.sluit();
  });
}

// ── Spiegelcheck: een foto van jou in je outfit ─────────────────────────────
function spiegel(app) {
  // wat je aanhebt (optioneel): dan weet de stylist de echte kleuren en stoffen
  let aan = vandaagOutfit ? vandaagOutfit.items.map(i => i.id) : [];
  const b = blad(`<h2>Spiegelcheck</h2>
    <p class="sub">Een foto van jezelf in je outfit. Ik analyseer eerst (silhouet, kleur, stof, vibe) en zeg of het al klopt. Klopt het, dan krijg je afstyling in plaats van een ander stuk.</p>
    <label class="lab">Wat heb je aan? (mag leeg, helpt wel)</label>
    <div class="rij" id="sp-aan"></div>
    <label class="lab">Foto</label><input type="file" accept="image/*" class="veld" id="sf"><div id="sr" style="margin-top:12px"></div>`);
  const tekenAan = () => {
    $('#sp-aan', b).innerHTML = aan.map(id => app.item(id)).filter(Boolean).map(i => `<button class="chip aan" data-aan="${esc(i.id)}" type="button">${esc(i.naam)} ×</button>`).join('')
      + '<button class="chip" id="sp-kies" type="button">＋ stuk</button>';
    $('#sp-kies', b).addEventListener('click', () => {
      const kb = blad(`<h2>Wat heb je aan?</h2><input class="veld" id="sp-z" placeholder="Zoek, bijv. adidas"><div class="raster" id="sp-r" style="margin-top:10px"></div>`);
      const teken = z => { $('#sp-r', kb).innerHTML = app.kast().filter(i => !aan.includes(i.id) && (!z || [i.naam, i.soort, ...i.kleur].join(' ').toLowerCase().includes(z))).slice(0, 60).map(i => tegel(i)).join(''); };
      teken('');
      $('#sp-z', kb).addEventListener('input', ev => teken(ev.target.value.toLowerCase().trim()));
      $('#sp-r', kb).addEventListener('click', ev => { const t = ev.target.closest('[data-item]'); if (t) { aan.push(t.dataset.item); kb.sluit(); tekenAan(); } });
    });
  };
  $('#sp-aan', b).addEventListener('click', e => { const t = e.target.closest('[data-aan]'); if (t) { aan = aan.filter(x => x !== t.dataset.aan); tekenAan(); } });
  tekenAan();
  $('#sf', b).addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    const uit = $('#sr', b);
    uit.innerHTML = '<p class="klein">De stylist kijkt… dit duurt even.</p>';
    try {
      const beeld = await verklein(f, 1200);
      const kast = app.kast().filter(i => ['boven', 'onder', 'heel', 'laag', 'jas', 'schoen', 'tas', 'accessoire'].includes(i.rol));
      const r = await spiegelcheck(beeld, kast, aan.map(id => app.item(id)).filter(Boolean));
      const a = r.analyse || {};
      const OORDEEL = { klopt: 'Dit klopt', bijna: 'Bijna: het mist vooral afstyling', botst: 'Er botst iets' };
      const kaartje = v => `<div class="kaart"><b>${esc(v.wat)}</b><p class="klein">${esc(v.waarom || '')}</p>
          ${(v.uitKast || []).map(id => app.item(id)).filter(Boolean).length ? `<div class="raster">${(v.uitKast || []).map(id => app.item(id)).filter(Boolean).map(i => tegel(i)).join('')}</div>` : ''}
          ${v.nieuw ? `<p class="klein">Nieuw (${esc(v.nieuw.budget || '')}): ${esc(v.nieuw.wat)}</p>` : ''}</div>`;
      const werkt = Array.isArray(r.werkt) ? r.werkt : r.werkt ? [r.werkt] : [];
      uit.innerHTML = `<img class="groot-foto" style="max-height:32vh" src="${beeld}" alt="">
        ${r.oordeel ? `<h3>${esc(OORDEEL[r.oordeel] || r.oordeel)}</h3>` : ''}
        ${a.silhouet || a.kleur ? `<dl class="labels"><dt>Silhouet</dt><dd>${esc(a.silhouet || '')}</dd><dt>Kleur</dt><dd>${esc(a.kleur || '')}</dd><dt>Stof</dt><dd>${esc(a.stof || '')}</dd><dt>Vibe</dt><dd>${esc(a.vibe || '')}</dd></dl>` : ''}
        ${werkt.length ? `<h3>Wat werkt</h3><ul class="tips">${werkt.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
        ${(r.afstyling || []).length ? `<h3>Afstyling</h3>${r.afstyling.map(kaartje).join('')}` : ''}
        ${(r.wissel || []).length ? `<h3>Wat ik zou wisselen</h3>${r.wissel.map(kaartje).join('')}` : ''}
        ${r.foto ? `<p class="klein">Foto-tip: ${esc(r.foto)}</p>` : ''}`;
      uit.addEventListener('click', ev => { const t = ev.target.closest('[data-item]'); if (t) itemDetail(app, t.dataset.item); });
    } catch (err) { uit.innerHTML = `<p class="klein">Dat lukte niet: ${esc(err.message)}</p>`; }
  });
}

// ── JE EIGEN STYLINGFOTO'S MEE NAAR DE STYLIST ───────────────────────────────
// "ja doe die foto mee naar de stylist en vermeld er dan bij dat het geld kost"
//
// Welke foto's: de stukken van déze outfit, en daarvan de soorten die iets
// zeggen over hoe het valt of hoe jij het draagt. Een detailfoto van een
// stiksel helpt hier niet. Hoogstens drie, want elke foto kost geld.
const NUTTIG = ['gestyled', 'gedragen'];
const MAX_FOTOS = 3;

export function stylingFotosVoor(app, o) {
  const instel = app.staat().instel || {};
  if (instel.stylingfotos === false) return [];
  const uit = [];
  for (const i of o.items) {
    for (const f of extraFotos(i)) {
      if (!NUTTIG.includes(f.soort)) continue;
      uit.push({ url: f.url, naam: i.naam, wat: soortLabel(f.soort) });
    }
  }
  return uit.slice(0, MAX_FOTOS);
}

// Wat het kost, in geld dat zij kan narekenen. Eén getal, met de bron erbij in
// de code: een foto van maximaal 1200×1200 is 43×43 visuele tokens, en het
// model dat hier rekent kost $2 per miljoen invoertokens.
export function kostenZin(n) {
  if (!n) return 'geen extra kosten';
  const cent = (n * FOTO_CENT).toFixed(1).replace('.', ',');
  return `ongeveer ${cent} dollarcent extra`;
}
