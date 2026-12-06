// "wat nog niet goed gaat bij 'maak na' dat er exact bij een aantal ik exact
//  die items in mn kast heb maar dan pakt de tool bijv een andere gestreepte"
//
// De scherpste test die er is: neem een outfit die letterlijk in haar kast
// hangt, beschrijf die zoals de AI een beeld zou lezen, en kijk of "maak na"
// er precies diezelfde stukken uit haalt. Lukt dat niet, dan werkt namaken
// niet — want dit is het makkelijkste geval dat bestaat.
// node tests/namaken-exact.test.mjs
import { readFileSync } from 'node:fs';
import { zetHex } from '../app/kleur.js';
import { naMaken, zoekNa } from '../app/engine.js';

const kast = JSON.parse(readFileSync(new URL('../data/kast.json', import.meta.url)));
const rapport = JSON.parse(readFileSync(new URL('../data/rapport.json', import.meta.url)));
const kennis = JSON.parse(readFileSync(new URL('../data/kennis.json', import.meta.url)));
zetHex(kennis.kleuren);
let fout = 0;
const ok = (c, t, extra) => { console.log((c ? '✓ ' : '✗ ') + t + (!c && extra ? '  → ' + extra : '')); if (!c) fout++; };
const vind = n => {
  const i = kast.find(x => x.naam === n);
  if (!i) throw new Error('niet in de kast: ' + n);
  return i;
};

// Een stuk uit haar kast beschrijven zoals de AI een beeld leest: wat je ziet,
// niet de naam uit haar kast. Zo is het een eerlijke test — de app mag niet op
// de naam matchen die ze zelf heeft getypt.
const alsBeeldStuk = i => ({
  wat: [i.pasvorm === 'wijd' ? 'wijde' : i.pasvorm === 'aansluitend' ? 'strakke' : '', i.print || '', i.soort]
    .filter(Boolean).join(' '),
  soort: i.soort, kleur: i.kleur.slice(), print: i.print || null,
  snit: i.snit || null, textuur: i.textuur, pasvorm: i.pasvorm, lengte: i.lengte || null,
});

function proef(naam, namen) {
  const echt = namen.map(vind);
  const analyse = {
    samenvatting: naam, stukken: echt.map(alsBeeldStuk), methode: 'accent',
    sferen: [], ideeen: [], printMix: echt.filter(i => i.print).length > 1,
  };
  const r = naMaken(kast, analyse, { rapport, weer: 'mild', geheugen: {} });
  const gevondenIds = r.gevonden.filter(g => g.item).map(g => g.item.id);
  const inVoorstel = r.outfits.length ? r.outfits[0].items.map(i => i.id) : [];
  // Een tweeling mag: twee luipaardblouses met dezelfde labels zijn op een
  // foto niet te onderscheiden (2b laat zien dat een echte omschrijving dat
  // wél doet). Een ander stuk dat er níet op lijkt is een fout.
  const zelfdeLabels = (a, b) => a.soort === b.soort && JSON.stringify(a.kleur) === JSON.stringify(b.kleur)
    && (a.print || null) === (b.print || null) && (a.snit || null) === (b.snit || null)
    && a.pasvorm === b.pasvorm && a.textuur === b.textuur;
  const gevonden = r.gevonden.filter(g => g.item).map(g => g.item);
  return { echt, r, gevondenIds, inVoorstel,
    gemist: echt.filter(i => !gevondenIds.includes(i.id)
      && !gevonden.some(g => zelfdeLabels(g, i))),
    nietGebruikt: echt.filter(i => gevondenIds.includes(i.id) && !inVoorstel.includes(i.id)) };
}

// ── 1. Twee gestreepte stukken in de kast: pakt hij de júiste? ──────────────
{
  const gestreept = kast.filter(i => i.print === 'streep');
  ok(gestreept.length >= 2, 'ze heeft meer dan één gestreept stuk, dus is er iets te verwarren',
    gestreept.map(i => i.naam).join(' | '));
  for (const g of gestreept) {
    const uit = zoekNa(kast, [alsBeeldStuk(g)]);
    const gekozen = uit[0].item || uit[0].bijna;
    ok(gekozen && gekozen.id === g.id,
      `"${g.naam.slice(0, 34)}" levert zichzelf op`,
      'kreeg: ' + (gekozen ? gekozen.naam : 'niets'));
  }
}

// ── 2. Elk stuk in haar kast levert zichzelf op, of iets dat er op een foto
//      niet van te onderscheiden is ───────────────────────────────────────────
{
  // Wat je op een foto kunt zien. Twee stukken die hierin gelijk zijn, kan
  // geen enkele analyse uit elkaar houden — dan is een ander stuk kiezen geen
  // fout, en doen alsof je het zeker weet juist wél.
  // Let op: rol staat hier niet in. Of een blouse bij haar een laagje of een
  // bovenstuk is, is haar indeling — dat zie je niet op een foto.
  const zichtbaar = i => JSON.stringify({ soort: i.soort, kleur: i.kleur, print: i.print || null,
    snit: i.snit || null, textuur: i.textuur, pasvorm: i.pasvorm, lengte: i.lengte || null });
  const mis = [], gelijkspel = [];
  for (const i of kast) {
    const uit = zoekNa(kast, [alsBeeldStuk(i)]);
    const g = uit[0].item || uit[0].bijna;
    if (!g) { mis.push(i.naam + ' → niets'); continue; }
    if (g.id === i.id) continue;
    if (zichtbaar(g) === zichtbaar(i)) gelijkspel.push(i.naam + ' ≈ ' + g.naam);
    else mis.push(i.naam + ' → ' + g.naam);
  }
  ok(mis.length === 0, `alle ${kast.length} stukken leveren zichzelf op, of een niet te onderscheiden tweeling`,
    mis.length + ' mis, bv: ' + mis.slice(0, 5).join(' | '));
  ok(gelijkspel.length <= 8, 'en de tweelingen zijn echt tweelingen', gelijkspel.join(' | '));
  console.log('   (' + gelijkspel.length + ' tweelingen: op een foto niet te onderscheiden)');
}

// ── 2b. Een tweeling wordt wél uit elkaar gehaald als het beeld iets eigens
//       noemt. Twee luipaardblouses zijn op hun labels gelijk; "hart" niet. ──
{
  const hart = vind('blouse leopard / hart print');
  const met = zoekNa(kast, [{ ...alsBeeldStuk(hart), wat: 'luipaardblouse met hartjesprint' }]);
  const gekozen = met[0].item || met[0].bijna;
  ok(gekozen && gekozen.id === hart.id,
    'een woord uit de omschrijving haalt twee luipaardblouses uit elkaar',
    gekozen ? gekozen.naam : 'niets');
  const pof = vind('Blouse pofmouw 3/4e H&M leopard');
  const met2 = zoekNa(kast, [{ ...alsBeeldStuk(pof), wat: 'luipaardblouse met pofmouwen' }]);
  const g2 = met2[0].item || met2[0].bijna;
  ok(g2 && g2.id === pof.id, 'en andersom ook', g2 ? g2.naam : 'niets');
}

// ── 3. Twee stukken van dezelfde soort claimen niet hetzelfde item ──────────
{
  const twee = [vind('mohair trui off white'), vind('trui sezane bruin')];
  const uit = zoekNa(kast, twee.map(alsBeeldStuk));
  const ids = uit.map(u => u.item && u.item.id);
  ok(ids[0] !== ids[1], 'twee truien in één beeld worden twee verschillende truien',
    JSON.stringify(uit.map(u => u.item && u.item.naam)));
  ok(ids.includes(twee[0].id) && ids.includes(twee[1].id), 'en wel de juiste twee',
    JSON.stringify(uit.map(u => u.item && u.item.naam)));
}

// ── 4. Een hele outfit uit haar kast terug krijgen ──────────────────────────
for (const [naam, namen] of [
  ['gestreept met jeans', ['Gestreepte broek Bruin / wit Mango gehaakt', 'Massimo duti top off white', 'leren loafers zara maat 38', 'Tas sezane']],
  ['barrel met laarsjes', ['Jeans barrel licht zara', 'mohair trui off white', 'laarsjes zwart', 'Bruine suède Leonie bag']],
  ['luipaard met wijde jeans', ['blouse leopard / hart print', 'Berskha wide leg jeans geel denim', 'sneakers adidas wit / rood']],
]) {
  const p = proef(naam, namen);
  ok(p.gemist.length === 0, `${naam}: elk stuk wordt in de kast gevonden`,
    'gemist: ' + p.gemist.map(i => i.naam).join(', '));
  ok(p.r.outfits.length > 0, `${naam}: er komt een voorstel uit`);
  // Gebruikt, óf eruit met een reden. Stil iets anders kiezen mag niet.
  const uitMetReden = (p.r.uitgevallen || []).filter(u => u.waarom);
  const onverklaard = p.nietGebruikt.filter(i => !uitMetReden.some(u => u.item.id === i.id));
  ok(onverklaard.length === 0,
    `${naam}: elk gevonden stuk zit in het voorstel, of valt eruit mét reden`,
    'onverklaard: ' + onverklaard.map(i => i.naam).join(', ')
      + ' | voorstel: ' + (p.r.outfits[0] ? p.r.outfits[0].items.map(i => i.naam.slice(0, 20)).join(' + ') : '-'));
  if (uitMetReden.length) console.log('   (' + uitMetReden.map(u => u.item.naam.slice(0, 24) + ': ' + u.waarom.slice(0, 48)).join(' | ') + ')');
}

// ── 4b. En die reden moet een echte regel noemen ───────────────────────────
{
  const p = proef('wijd op wijd', ['Jeans barrel licht zara', 'mohair trui off white', 'laarsjes zwart']);
  const u = (p.r.uitgevallen || [])[0];
  ok(!!u, 'een stuk dat niet samen kan, komt bij "uitgevallen"',
    JSON.stringify((p.r.uitgevallen || []).map(x => x.item.naam)));
  ok(u && /wijd op wijd/i.test(u.waarom),
    'met de rapportregel die het tegenhoudt als reden', u && u.waarom);
}

// ── 5. Wat niet in de kast zit, wordt niet stilletjes vervangen ─────────────
{
  const analyse = {
    samenvatting: 'Een geel satijnen maxi-rok die ze niet heeft.',
    stukken: [{ wat: 'geel satijnen maxi rok', soort: 'rok', kleur: ['botergeel'], textuur: 'glans', pasvorm: 'wijd', lengte: 'maxi' }],
    methode: 'accent', sferen: [], ideeen: [],
  };
  const r = naMaken(kast, analyse, { rapport, weer: 'mild', geheugen: {} });
  const g = r.gevonden[0];
  ok(r.mist.length === 1 || !g.item,
    'een stuk dat ze niet heeft komt bij "mist", niet als vondst',
    JSON.stringify({ item: g.item && g.item.naam, bijna: g.bijna && g.bijna.naam }));
}

console.log(fout ? '\n' + fout + ' fout' : '\nalles goed');
process.exit(fout ? 1 : 0);
