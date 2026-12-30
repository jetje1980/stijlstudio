// De losse stukken binnen een plan of gelegenheid (Jet, 30 dec 2026): alles wat
// je mee hebt als foto's bij elkaar, onder "Losse stukken" naast je looks. Tik er
// een aan en je krijgt andere combinaties met dat stuk, alleen uit wat je mee
// hebt. Zet er nog een stuk bij vast, wissel, of bewaar hem als look in het plan.
// Rekenen (`stelVoor()` in engine.js), geen AI.
import { stelVoor, maakOutfit, slotVan, weerKlasse, outfitPastBijWeer } from '../engine.js';
import { namen } from '../outfitnaam.js';
import { heeftPlan } from './plan.js';
import { outfitHtml, wissel, stukErbij, toonBewaard } from './outfits.js';
import { esc, $, $$, blad, melding, tegel, collage } from '../ui.js';

const WEER = ['koud', 'fris', 'mild', 'warm'];
const looksIn = (app, map) => app.outfits().filter(o => o.map === map && !o.archief);

// Wat heb je mee? De stukken uit de looks van deze map, en bij een plan met een
// datum ook je tas, als die over dezelfde dagen gaat. Wat je thuis laat niet.
export function kofferVan(app, mapId) {
  const map = app.mappen().find(m => m.id === mapId);
  if (!map) return null;
  const datum = heeftPlan(map) ? map.plan.datum : null, tas = app.staat().tasConcept || {};
  const dag = datum && (tas.dagen || []).find(d => d.datum === datum);
  const looks = looksIn(app, mapId);
  const uitTas = dag ? [...(tas.moetMee || []), ...(tas.plan || []).flatMap(p => p.items || []), ...(tas.ookMee || []).map(x => x.id)] : [];
  const thuis = new Set(dag ? tas.thuis || [] : []);
  const ids = new Set(looks.flatMap(o => o.items).concat(uitTas).filter(id => !thuis.has(id)));
  return { ids, tas: !!dag, weer: datum ? weerKlasse(dag ? dag.temp : null, datum) : weerVan(app, looks) };
}
// Geen datum: het weer waar de meeste looks voor zijn. Portugal is ook in december warm.
function weerVan(app, looks) {
  const nu = weerKlasse(null), stukken = looks.map(o => o.items.map(id => app.item(id)).filter(Boolean));
  const tel = w => stukken.filter(s => outfitPastBijWeer(s, w)).length;
  return [nu, ...WEER].reduce((a, b) => tel(b) > tel(a) ? b : a);
}

const GROEPEN = [['boven', 'Truien en tops'], ['onder', 'Broeken en rokken'], ['heel', 'Jurken en pakken'], ['laag', 'Vesten en laagjes'], ['jas', 'Jassen'], ['schoen', 'Schoenen'], ['tas', 'Tassen'], ['accessoire', 'Mutsen, sjaals en sieraden']];
const stukkenIn = (app, koffer) => [...koffer.ids].map(id => app.item(id)).filter(Boolean);

export function kofferHtml(app, mapId) {
  const koffer = kofferVan(app, mapId), stukken = stukkenIn(app, koffer);
  if (!stukken.length) return '<p class="leeg-melding">Nog geen losse stukken. Zet een look in dit plan, of pak je tas voor deze dagen.</p>';
  const groep = i => GROEPEN.some(([r]) => r === i.rol) ? i.rol : 'overig';
  return `<div id="koffer"><p class="klein" style="margin:4px 0 10px">${koffer.tas ? 'Alles uit je tas en je looks.' : 'Alles uit de looks hier.'} Tik op een stuk voor andere combinaties.</p>
    ${[...GROEPEN, ['overig', 'Verder']].map(([r, naam]) => {
      const l = stukken.filter(i => groep(i) === r);
      return l.length ? `<h3>${naam}</h3><div class="raster">${l.map(i => tegel(i)).join('')}</div>` : '';
    }).join('')}</div>`;
}

export function koppelKoffer(el, app, mapId, opnieuw) {
  $$('#koffer [data-item]', el).forEach(t => t.addEventListener('click', () => combineer(app, mapId, t.dataset.item, opnieuw)));
}

// Een T-shirt onder je trui: de trui wordt het laagje. Past je jas daar niet
// overheen (teddy op pluizig), dan een andere die mee is. `null` als het niet kan.
function metShirt(look, shirts, bron, vast, ctx) {
  const { boven, laag, jas } = look.slots;
  if (laag || !boven || boven.soort !== 'trui') return null;
  const jassen = !jas ? [null] : [jas, ...(vast.has(jas.id) ? [] : bron.filter(i => i.rol === 'jas' && i !== jas))];
  for (const j of jassen) {
    const kan = shirts.map(s => maakOutfit({ ...look.slots, boven: s, laag: boven, ...(j ? { jas: j } : {}) }, ctx)).filter(o => o.check.ok);
    if (kan.length) return kan.sort((a, b) => b.score - a.score)[0];
  }
  return null;
}
const isShirt = i => i.soort === 't-shirt' && i.rol === 'boven';
const WIJD_TIP = 'Wijd op wijd, dus bewust gedragen: rol je mouwen op en laat je taille zien.';
const SHIRT_TIP = 'Wijd op wijd, dus bewust gedragen: rol je mouwen op en laat een randje van je T-shirt onder je trui uitkomen.';

// Koos je een T-shirt én een trui, dan gaat het shirt eronder.
export function combinaties(stukken, vast, ctx, aantal = 6) {
  const shirts = stukken.filter(i => vast.has(i.id) && isShirt(i)), trui = stukken.some(i => vast.has(i.id) && i.soort === 'trui' && slotVan(i) === 'boven');
  if (shirts.length !== 1 || !trui) return zoek(stukken, vast, ctx, aantal);
  const zonder = new Set([...vast].filter(id => id !== shirts[0].id));
  const uit = zoek(stukken.filter(i => !isShirt(i)), zonder, ctx, aantal).map(x => {
    const look = metShirt(x.look, shirts, stukken, vast, { ...ctx, weer: x.weer || ctx.weer });
    return look && { ...x, look, ...(x.hoe ? { hoe: SHIRT_TIP } : {}) };
  }).filter(Boolean);
  return uit.filter((x, n) => !uit.slice(0, n).some(u => zelfde(u.look, x.look)));
}

// Eerst looks om mee naar buiten te gaan. Zijn dat er weinig (een print die met
// geen jas samengaat, een T-shirt bij kou), dan ook wijd op wijd: een ruime trui
// met alleen ruime broeken mee gaf anders niets, terwijl hij met je jeans en een
// wit T-shirt gewoon kan (Jet, 30 dec 2026). Daarna ook voor binnen: zonder jas en
// muts, en anders gekleed op een warme kamer.
const zelfde = (a, b) => a.items.length === b.items.length && a.items.every(i => b.items.includes(i));
function zoek(stukken, vast, ctx, aantal) {
  const c = { ...ctx, anker: [...vast] };
  const bron = stukken.filter(i => vast.has(i.id) || (!i.verkleed && i.rol !== 'zwem'));
  const uit = stelVoor(bron, c, aantal).map(look => ({ look }));
  if (uit.length < 3) for (const o of stelVoor(bron, { ...c, wijdMag: true }, aantal)) {
    if (uit.length >= aantal || !o.check.problemen.some(p => p.regel === 'silhouet')) continue;
    const look = metShirt(o, bron.filter(isShirt), bron, vast, c);
    if (look && uit.some(u => zelfde(u.look, look))) continue;
    uit.push(look ? { look, hoe: SHIRT_TIP } : { look: o, hoe: WIJD_TIP });
  }
  if (uit.length >= 3 || !['koud', 'fris'].includes(ctx.weer) || bron.some(i => vast.has(i.id) && i.rol === 'jas')) return uit;
  const binnen = bron.filter(i => vast.has(i.id) || !['jas', 'muts', 'sjaal'].includes(slotVan(i)));
  for (const weer of [ctx.weer, 'mild']) {
    if (uit.length >= 3) break;
    for (const look of stelVoor(binnen, { ...c, weer }, aantal))
      if (uit.length < aantal && !uit.some(u => zelfde(u.look, look))) uit.push({ look, binnen: true, weer });
  }
  return uit;
}

export function combineer(app, mapId, id, klaar) {
  const stuk = app.item(id), koffer = kofferVan(app, mapId), stukken = stukkenIn(app, koffer);
  const map = app.mappen().find(m => m.id === mapId), vast = new Set([id]);
  const ctx = { rapport: app.data.rapport, geheugen: app.staat().geheugen, weer: koffer.weer };
  let looks = [], n = 0;
  const b = blad('<div id="combi"></div>', { opSluiten: klaar });
  const nu = () => looks[n], ctxNu = () => ({ ...ctx, weer: nu().weer || ctx.weer });
  const reken = () => { n = 0; looks = combinaties(stukken, vast, ctx); };

  const teken = () => {
    const x = nu(), al = looksIn(app, mapId).filter(o => o.items.includes(id));
    const chips = x ? x.look.items : stukken.filter(i => vast.has(i.id));
    $('#combi', b).innerHTML = `<h2>Combineer: ${esc(stuk.naam)}</h2>
      <p class="sub">Alleen met wat je ${koffer.tas ? 'mee hebt' : 'hier hebt staan'}.</p>
      ${x || vast.size > 1 ? `<div class="kaart" data-combi>
        ${x ? `${looks.length > 1 ? `<button class="knop vol" data-doe="meer" type="button" style="margin-bottom:12px">Andere combinatie (${n + 1} van ${looks.length})</button>` : ''}<p class="klein" style="margin:0 0 6px">${x.binnen ? 'Voor binnen, zonder jas. ' : ''}Tik op een foto om dat stuk te wisselen.</p>${outfitHtml(x.look, { tip: x.look.check.problemen.some(p => p.regel === 'silhouet') ? '' : x.hoe })}` : '<p>Met deze stukken samen lukt geen look. Laat er een los.</p>'}
        <p class="klein" style="margin:12px 0 4px"><b>Dit blijft staan</b>, tik aan wat je wilt houden</p>
        <div class="chips">${chips.map(i => `<button type="button" class="chip${vast.has(i.id) ? ' aan' : ''}" data-houd="${esc(i.id)}" aria-pressed="${vast.has(i.id)}">${esc(i.naam)}</button>`).join('')}</div>
        ${x ? `<div class="rij" style="margin-top:8px"><button class="knop licht" data-doe="erbij" type="button">Stuk erbij</button>
          <button class="knop licht" data-doe="bewaar" type="button">Bewaar deze look</button></div>` : ''}</div>`
        : `<div class="kaart" data-combi-leeg><p>${stuk.verkleed ? 'Dit hoort bij je verkleedkleren, daar maak ik geen gewone looks mee.' : 'Ik vind zelf geen look met dit stuk. Bouw hem dan zelf, met wat je mee hebt.'}</p>${stuk.verkleed ? '' : '<button class="knop vol" data-doe="zelf" type="button">Zelf samenstellen</button>'}</div>`}
      ${al.length ? `<h3>Zit al in ${al.length === 1 ? 'deze look' : 'deze looks'}</h3><div class="outfit-lijst">${al.map(o => `<button class="outfit-tegel" data-al="${esc(o.id)}" type="button">${collage(o.items.map(i => app.item(i)).filter(Boolean))}<b>${esc(o.naam)}</b></button>`).join('')}</div>` : ''}`;
  };

  const bewaar = () => {
    const { look } = nu(), al = looksIn(app, mapId).find(o => o.items.length === look.items.length && look.items.every(i => o.items.includes(i.id)));
    if (al) return melding(`Die heb je al: ${al.naam}`);
    const oid = 'o-' + Date.now().toString(36), naam = namen([{ id: oid, items: look.items }], app.outfits().map(o => o.naam))[oid] || `Met ${stuk.naam}`;
    app.bij(s => { s.outfits.push({ id: oid, naam, items: look.items.map(i => i.id), map: mapId, notitie: nu().hoe || '', methode: look.kleur.methode, ster: true, datum: new Date().toISOString().slice(0, 10) }); });
    melding(`Bewaard bij ${map.naam}`); teken();
  };

  b.addEventListener('click', e => {
    const tik = s => e.target.closest(s), h = tik('[data-houd]'), slot = tik('[data-combi] [data-slot]'), doe = tik('[data-doe]'), al = tik('[data-al]');
    // Wissel je iets, dan klopt de uitleg over hoe je hem draagt misschien niet meer.
    const zet = look => { const { hoe, ...rest } = nu(); looks[n] = { ...rest, look }; teken(); };
    if (h) {
      const x = h.dataset.houd;
      if (!vast.has(x)) vast.add(x);
      else if (vast.size === 1) return melding('Laat minstens één stuk staan');
      else vast.delete(x);
      reken(); teken();
    } else if (slot) wissel(app, nu().look, slot.dataset.slot, zet, ctxNu(), stukken, true);
    else if (al) toonBewaard(app, al.dataset.al, teken);
    else if (doe && doe.dataset.doe === 'meer') { n = (n + 1) % looks.length; teken(); }
    else if (doe && doe.dataset.doe === 'erbij') stukErbij(app, nu().look, ctxNu(), stukken.map(i => i.id), zet, true);
    else if (doe && doe.dataset.doe === 'zelf') { n = 0; looks = [{ look: maakOutfit({ [slotVan(stuk)]: stuk }, ctx) }]; teken(); }
    else if (doe) bewaar();
  });
  reken(); teken();
}
