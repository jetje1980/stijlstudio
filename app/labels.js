// Het labelformulier, gedeeld door "toevoegen" en de labelcheck.
import { esc, stip } from './ui.js';
import { laagVan, mouwen } from './engine.js';

export const SOORT_ROL = {
  't-shirt': 'boven', top: 'boven', topje: 'boven', longsleeve: 'boven', blouse: 'boven', trui: 'boven', sporttop: 'boven',
  vest: 'laag', gilet: 'laag', blazer: 'laag', teddy: 'laag',
  jas: 'jas', trenchcoat: 'jas',
  jeans: 'onder', broek: 'onder', pantalon: 'onder', rok: 'onder', short: 'onder', legging: 'onder',
  jurk: 'heel', 'co-ord': 'heel', jumpsuit: 'heel',
  sneakers: 'schoen', loafers: 'schoen', hakken: 'schoen', laarzen: 'schoen', sandalen: 'schoen',
  tas: 'tas', riem: 'accessoire', sjaal: 'accessoire', pet: 'accessoire', muts: 'accessoire', sieraad: 'accessoire', zonnebril: 'accessoire',
  zwemkleding: 'zwem',
};
// Besteld maar nog niet binnen: zo staat het in de naam. Tot het er is, komt
// het niet in je voorstellen.
export const isOnderweg = i => /\(onderweg\)/i.test(i.naam || '');
export const zonderOnderweg = naam => String(naam || '').replace(/\s*\(onderweg\)/i, '').trim();
// 'ruim' is geen pasvorm die de regels kennen; zonder dit gleed een ruime
// sweater op een wijde broek langs "nooit wijd op wijd".
export const netjes = i => i.pasvorm === 'ruim' ? { ...i, pasvorm: 'wijd' } : i;
export const TEXTUREN = ['glad', 'glans', 'fijn gebreid', 'grof gebreid', 'pluizig', 'denim', 'linnen', 'leer', 'suède', 'kant', 'structuur', 'metaal'];
export const PRINTS = ['', 'streep', 'stip', 'ruit', 'luipaard', 'bloem', 'camouflage', 'patchwork', 'patroon', 'dieren'];
export const LAGEN = [['basis', 'op je huid'], ['midden', 'eroverheen, onder je jas'], ['buiten', 'als jas']];
const HEEFT_LAAG = ['boven', 'laag', 'jas'];
export const PASVORMEN = ['aansluitend', 'recht', 'wijd', 'kort'];
// De snit van een onderstuk; de grove pasvorm volgt daaruit.
export const BROEK_SNIT = ['recht', 'slim', 'wide leg', 'flared', 'bootcut', 'barrel', 'ballon', 'cargo', 'culotte', 'palazzo', 'mom'];
export const ROK_SNIT = ['recht', 'A-lijn', 'plissé', 'wikkel', 'potlood'];
const SNIT_PASVORM = { barrel: 'wijd', ballon: 'wijd', flared: 'wijd', cargo: 'wijd', culotte: 'wijd', palazzo: 'wijd',
  'wide leg': 'wijd', recht: 'recht', mom: 'recht', bootcut: 'recht', slim: 'aansluitend' };

const select = (naam, opties, waarde) =>
  `<select class="veld" name="${naam}">${opties.map(o => `<option value="${esc(o)}"${o === (waarde ?? '') ? ' selected' : ''}>${esc(o || '—')}</option>`).join('')}</select>`;
const knoppen = (naam, opties, waarde) =>
  `<div class="chips wrap" data-veld="${naam}">${opties.map(([w, l]) => `<button type="button" class="chip${String(w) === String(waarde) ? ' aan' : ''}" data-w="${esc(w)}">${l}</button>`).join('')}</div>`;

export function formulier(item, kleuren) {
  const kl = kleuren.map(k => k.naam);
  return `<form class="labelform">
    <label class="lab">Naam</label><input class="veld" name="naam" value="${esc(item.naam || '')}">
    <label class="lab">Wat is het</label>${select('soort', (item.soort && !SOORT_ROL[item.soort] ? [item.soort] : []).concat(Object.keys(SOORT_ROL)), item.soort)}<input type="hidden" name="rolWas" value="${esc(item.rol || '')}">
    <label class="lab">Kleur ${stip(item.kleur?.[0] || 'multi', 12)}</label>
    <div class="rij">${select('kleur1', kl, item.kleur?.[0])}${select('kleur2', [''].concat(kl), item.kleur?.[1] || '')}</div>
    <label class="lab">Ondertoon</label>${knoppen('toon', [['warm', 'warm (geel, olijf)'], ['neutraal', 'neutraal'], ['koel', 'koel (roze, blauw)']], item.tint?.toon)}
    <label class="lab">Hoe fel</label>${knoppen('kracht', [['gedempt', 'gedempt'], ['zacht', 'zacht'], ['helder', 'helder']], item.tint?.kracht)}
    <input type="hidden" name="tintWas" value="${esc(JSON.stringify(item.tint || null))}"><input type="hidden" name="kleurWas" value="${esc(item.kleur?.[0] || '')}">
    <label class="lab">Print</label>${select('print', PRINTS, item.print || '')}
    <label class="lab">Grootte van de print</label>${knoppen('printGroot', [['klein', 'klein / fijn'], ['groot', 'groot']], item.printGroot)}
    <label class="lab">Textuur</label>${select('textuur', TEXTUREN, item.textuur)}
    <label class="lab">Materiaal</label><input class="veld" name="materiaal" value="${esc(item.materiaal || '')}" placeholder="weet ik niet mag ook">
    <label class="lab">Pasvorm</label>${knoppen('pasvorm', PASVORMEN.map(p => [p, p]), item.pasvorm)}
    <div data-onder${['onder'].includes(SOORT_ROL[item.soort] || item.rol) ? '' : ' hidden'}>
      <label class="lab">Snit</label>${select('snit', [''].concat(item.soort === 'rok' ? ROK_SNIT : BROEK_SNIT), item.snit || '')}
      <label class="lab">Taille</label>${knoppen('taille', [['hoog', 'hoog'], ['midden', 'midden'], ['laag', 'laag']], item.taille)}
      <label class="lab">Lengte</label>${knoppen('lengte', (item.soort === 'rok' ? ['mini', 'midi', 'maxi'] : ['cropped', 'volle lengte']).map(x => [x, x]), item.lengte || (item.soort === 'rok' ? '' : 'volle lengte'))}
    </div>
    <div data-laars${item.soort === 'laarzen' ? '' : ' hidden'}>
      <label class="lab">Hoe hoog</label>${knoppen('hoogte', [['enkel', 'enkel'], ['hoog', 'tot de kuit of knie']], item.hoogte)}
      <p class="klein">Hoge laarzen stel ik alleen voor bij een rok of jurk, nooit bij een broek.</p>
    </div>
    <div data-laagje${HEEFT_LAAG.includes(SOORT_ROL[item.soort] || item.rol) ? '' : ' hidden'}>
      <label class="lab">Welke laag</label>${knoppen('laagje', LAGEN, laagVan(item))}
      <p class="klein">Je krijgt nooit twee jassen over elkaar. Een blazer telt als jas.</p>
    </div>
    <div data-mouw${SOORT_ROL[item.soort] === 'boven' || item.rol === 'boven' ? '' : ' hidden'}>
      <label class="lab">Mouwen</label>${knoppen('mouw', [['geen', 'mouwloos'], ['kort', 'kort'], ['lang', 'lang']], mouwen({ naam: '', ...item }))}
    </div>
    <label class="lab">Warmte</label>${knoppen('warmte', [[1, 'licht'], [2, 'midden'], [3, 'warm']], item.warmte)}
    <label class="lab">Hoe net</label>${knoppen('formeel', [[1, 'heel casual'], [2, 'casual'], [3, 'net casual'], [4, 'netjes'], [5, 'chic']], item.formeel)}
    <label class="lab">Comfort</label>${knoppen('comfort', [[1, 'stijf'], [2, '·'], [3, 'gewoon'], [4, '·'], [5, 'heerlijk']], item.comfort)}
    <label class="lab">Seizoen</label>${knoppen('seizoen', [['zomer', 'zomer'], ['altijd', 'altijd'], ['winter', 'winter']], item.seizoen)}
  </form>`;
}

export function koppel(root) {
  const soort = root.querySelector('.labelform [name="soort"]');
  const onder = root.querySelector('.labelform [data-onder]');
  if (soort && onder) soort.addEventListener('change', () => { onder.hidden = SOORT_ROL[soort.value] !== 'onder'; });
  const laars = root.querySelector('.labelform [data-laars]');
  if (soort && laars) soort.addEventListener('change', () => { laars.hidden = soort.value !== 'laarzen'; });
  // een andere soort is meestal ook een andere laag
  const laagje = root.querySelector('.labelform [data-laagje]');
  if (soort && laagje) soort.addEventListener('change', () => {
    const rol = SOORT_ROL[soort.value], nu = laagVan({ soort: soort.value, rol, textuur: root.querySelector('.labelform [name="textuur"]').value });
    const mouw = root.querySelector('.labelform [data-mouw]');
    mouw.hidden = rol !== 'boven';
    const m = mouwen({ soort: soort.value, naam: root.querySelector('.labelform [name="naam"]').value });
    mouw.querySelectorAll('.chip').forEach(c => c.classList.toggle('aan', c.dataset.w === m));
    laagje.hidden = !HEEFT_LAAG.includes(rol);
    laagje.querySelectorAll('.chip').forEach(c => c.classList.toggle('aan', c.dataset.w === nu));
  });
  root.querySelectorAll('.labelform [data-veld] .chip').forEach(b => b.addEventListener('click', () => {
    b.parentElement.querySelectorAll('.chip').forEach(c => c.classList.remove('aan'));
    b.classList.add('aan');
  }));
}

export function leesFormulier(root) {
  const f = root.querySelector('.labelform');
  const v = n => f.elements[n] && f.elements[n].value;
  const knop = n => { const a = f.querySelector(`[data-veld="${n}"] .chip.aan`); return a ? a.dataset.w : null; };
  const soort = v('soort');
  const uit = {
    naam: v('naam').trim(), soort, rol: SOORT_ROL[soort] || v('rolWas') || 'accessoire',
    kleur: [v('kleur1'), v('kleur2')].filter(Boolean),
    print: v('print') || null, textuur: v('textuur'), materiaal: v('materiaal').trim() || null,
    pasvorm: knop('pasvorm') || 'recht', warmte: +knop('warmte') || 2,
    formeel: +knop('formeel') || 3, comfort: +knop('comfort') || 3, seizoen: knop('seizoen') || 'altijd',
  };
  // Koos je zelf een andere kleurnaam, dan klopt wat van de foto gelezen is niet
  // meer; alleen wat je hier zelf ook veranderde blijft dan staan.
  const was = JSON.parse(v('tintWas') || 'null') || {}, zelfde = v('kleurWas') === uit.kleur[0];
  const tint = zelfde ? { ...was } : {};
  for (const n of ['toon', 'kracht']) if (knop(n) && (zelfde || knop(n) !== was[n])) tint[n] = knop(n);
  if (Object.keys(tint).length || Object.keys(was).length) uit.tint = Object.keys(tint).length ? tint : null;
  if (uit.print && knop('printGroot')) uit.printGroot = knop('printGroot');
  // een sandaal met hak blijft een open schoen; die vlag niet wissen
  if (soort === 'sandalen') uit.open = true;
  if (uit.rol === 'onder') {
    const snit = v('snit');
    if (snit) { uit.snit = snit; if (SNIT_PASVORM[snit]) uit.pasvorm = SNIT_PASVORM[snit]; }
    const taille = knop('taille'); if (taille) uit.taille = taille;
    const lengte = knop('lengte'); if (lengte && lengte !== 'volle lengte') uit.lengte = lengte;
  }
  // alleen bewaren als het afwijkt van wat de soort al zegt
  const laagje = HEEFT_LAAG.includes(uit.rol) && knop('laagje');
  uit.laagje = laagje && laagje !== laagVan(uit) ? laagje : null;
  if (uit.rol === 'boven' && knop('mouw')) uit.mouw = knop('mouw');
  if (soort === 'laarzen') { const h = knop('hoogte'); if (h) uit.hoogte = h; }
  return uit;
}
