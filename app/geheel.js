// Klopt de look als geheel? Niet stuk voor stuk, maar alles bij elkaar: hoeveel
// je van elke kleur ziet, of de stijlen bij elkaar horen, de stoffen en de vorm.
//
// "dat de app de stukken samen goed analyseert of het dan nog samengaat qua
//  kleurcombo of stijl of textuur en vorm" (Jet, 28 dec 2026)
//
// Elk onderdeel begint heel (1) en verliest iets per ding dat wringt. In de
// score telt het zwakste onderdeel dubbel: mooie kleuren maken een pump onder
// een joggingbroek niet goed. Het zijn richtlijnen (60/30/10 ook), dus dit
// verbiedt nooit iets. Rekenen, geen AI.
import { stofMix } from './stof.js';
import { info, hex, hoofdkleur, buren } from './kleur.js';
import { instopbaar, isKort, vlakVan, tweedeDeel, silhouetVan, verhouding, klopt } from './vorm.js';

const KLEDING = new Set(['boven', 'onder', 'heel', 'laag', 'jas']);
const METAAL = new Set(['goud', 'zilver']);
const SPORTIEF = /jogg|firebird|track|trainings|baseball|sweatpant|honkbal|hoodie/i;

// Hoe netjes oogt een stuk echt? 1 = sportief, 5 = avond. In de kast staat vaak
// gewoon 3, ook bij een joggingbroek; wat de naam en de soort zeggen gaat voor.
export function net(i) {
  const f = i.formeel || 3, t = `${i.naam} ${i.beschrijving || ''}`;
  if (i.rol === 'schoen') return i.soort === 'hakken' ? Math.max(4.5, f) : /\bugg\b|sneeuw/i.test(t) ? 1 : i.soort === 'sneakers' ? Math.min(2.5, Math.max(2, f)) : f;
  if (SPORTIEF.test(i.naam) || i.soort === 'legging' || i.soort === 'sporttop') return Math.min(1.3, f);
  if (['kant', 'glans'].includes(i.textuur)) return Math.max(3.5, f);
  return f;
}

// Wat er per stuk vastligt één keer uitrekenen: de motor vraagt dit voor
// tienduizenden combinaties.
const VAST = new WeakMap();
function weet(i) {
  let w = VAST.get(i);
  if (w) return w;
  const k = info(hoofdkleur(i)), twee = i.kleur[1] && !METAAL.has(i.kleur[1]) ? info(i.kleur[1]) : null;
  const groep = x => x.neutraal ? '-' + x.fam : x.fam;
  w = {
    vlak: vlakVan(i), deel2: twee ? tweedeDeel(i) : 0, k, twee, groep: groep(k), groep2: twee ? groep(twee) : null,
    kleding: KLEDING.has(i.rol), sieraad: i.soort === 'sieraad' || METAAL.has(i.kleur[0]), net: net(i),
    ster: !!i.tint && i.tint.opvallend === 3, glans: !!i.tint && i.tint.glans === 'glans',
    dik: /grof|pluizig/.test(i.textuur || ''), zomers: i.rol !== 'jas' && (i.textuur === 'linnen' || (['onder', 'heel'].includes(i.rol) && i.seizoen === 'zomer')),
    winters: i.textuur === 'pluizig' || (i.rol === 'jas' && i.warmte >= 3),
  };
  VAST.set(i, w);
  return w;
}

// Geeft per onderdeel een cijfer van 0 tot 1, en wat er wringt in gewone taal.
export function geheel(o, ctx = {}) {
  const s = o.slots, uit = { kleur: 1, stijl: 1, stof: 1, vorm: 1, wringt: [] };
  const min = (deel, n, tekst) => { uit[deel] = Math.max(0, uit[deel] - n); if (!ctx.kort) uit.wringt.push({ deel, tekst: tekst() }); };
  const l = o.items.filter(i => !weet(i).sieraad), set = !!(s.boven && s.onder && s.boven.set && s.boven.set === s.onder.set);

  // ── kleur: hoeveel zie je waarvan ──
  const per = {}, inKleding = new Set();
  let totaal = 0;
  for (const i of l) {
    const w = weet(i), v = w.vlak * (s.jas && i !== s.jas ? (i.rol === 'boven' || i.rol === 'laag' || i.rol === 'heel' ? 0.55 : 1) : 1);
    per[w.groep] = (per[w.groep] || 0) + v * (1 - w.deel2);
    if (w.twee) per[w.groep2] = (per[w.groep2] || 0) + v * w.deel2;
    if (w.kleding) { inKleding.add(w.k.fam); if (w.twee) inKleding.add(w.twee.fam); }
    totaal += v;
  }
  const delen = Object.entries(per).map(([g, v]) => [g, v / totaal]).sort((a, b) => b[1] - a[1]);
  // Een kleurtje dat nergens terugkomt is een accent. Eén is precies goed; een
  // roze schoen, een blauwe tas én een groene muts zijn drie losse eindjes.
  // Twee keer hetzelfde kleurtje (roze schoen, roze muts) is juist bewust, en
  // een klein kleurtje in je kleding zelf telt half mee.
  const los = l.filter(i => { const w = weet(i); return !w.kleding && !w.k.neutraal && !inKleding.has(w.k.fam); });
  if (los.length) {
    const tel = {};
    // koraal en bordeaux heten allebei rood, maar zijn geen echo van elkaar
    for (const i of los) { const { k } = weet(i), f = k.fam + (k.zwaar ? '-diep' : ''); tel[f] = (tel[f] || 0) + 1; }
    const fams = Object.values(tel), klein = delen.some(([g, d]) => g[0] !== '-' && inKleding.has(g) && d < 0.2);
    const eindjes = fams.reduce((t, n) => t + (n > 1 ? 0.5 : 1), 0) + (klein ? 0.5 : 0);
    if (eindjes > 1) min('kleur', 0.4 * (eindjes - 1), () => `${los.map(i => i.naam).join(' en ')}: ${fams.length > 1 ? 'losse kleuren die nergens terugkomen' : 'nog een kleurtje erbij, terwijl er al een accent is'}.`);
  }
  // Ook rustige kleuren kunnen te veel worden: zwart, marine, bruin en grijs.
  // Khaki met groen, of marine met lichtblauw, tellen als één kleur.
  const samen = {};
  for (const [g, d] of delen) { const f = g.replace('-', ''); samen[f] = (samen[f] || 0) + d; }
  let mee = 0, meest = 0;
  for (const f in samen) { if (samen[f] >= 0.08 && f !== 'wit') mee++; if (samen[f] > meest) meest = samen[f]; }
  if (mee > 3) min('kleur', 0.3 * (mee - 3), () => `${mee} kleuren die allemaal meedoen: er is er geen die rust geeft.`);
  // Eén kleur voert. Half om half mag, maar niet als niets de baas is.
  if (delen.length > 2 && meest < 0.34) min('kleur', 0.3, () => 'Geen kleur voert: alles is ongeveer even groot.');
  // Twee echte kleuren die allebei groot zijn en geen familie van elkaar.
  const sterk = delen.filter(d => d[0][0] !== '-' && d[1] >= 0.2);
  if (sterk.length > 1 && !buren(sterk[0][0], sterk[1][0]) && ctx.methode !== 'colorblock') min('kleur', 0.25, () => 'Twee kleuren vragen even veel aandacht.');
  uit.delen = delen;

  // ── stijl: hoort het bij hetzelfde verhaal ──
  // Eén stuk dat eruit springt maakt een look spannend; twee kanten op trekt hem uit elkaar.
  const n = l.filter(i => i.rol !== 'tas' && (weet(i).kleding || i.rol === 'schoen'));
  const rij = n.map(i => weet(i).net).sort((a, b) => a - b), midden = rij[Math.floor(rij.length / 2)] || 3;
  const eruit = n.filter(i => Math.abs(weet(i).net - midden) >= 1.7);
  if (eruit.length > 1 && !set) min('stijl', 0.3 * (eruit.length - 1), () => `${eruit.map(i => i.naam).join(' en ')} vertellen elk een ander verhaal.`);
  const onder = s.onder || s.heel;
  if (onder && s.schoen && Math.abs(weet(onder).net - weet(s.schoen).net) >= 3) min('stijl', 0.5, () => `${s.schoen.naam} onder ${onder.naam}: te net tegenover te sportief.`);
  if (s.sjaal && s.sjaal.textuur === 'glans' && [s.boven, s.onder].some(i => i && weet(i).net <= 1.3)) min('stijl', 0.35, () => `Een zijden sjaaltje bij iets sportiefs (${s.sjaal.naam}) wordt gauw tuttig.`);
  const sterren = l.filter(i => weet(i).ster);
  if (sterren.length > 1 && !set) {
    const deelt = sterren.every(i => weet(i).k.fam === weet(sterren[0]).k.fam);
    if (sterren.length > 2 || !deelt) min('stijl', (deelt ? 0.2 : 0.3) * (sterren.length - 1), () => `${sterren.map(i => i.naam).join(' en ')} willen allemaal de ster zijn.`);
  }

  // ── stof ──
  const dik = l.filter(i => weet(i).dik && (weet(i).kleding || i.rol === 'accessoire'));
  if (dik.length > 3) min('stof', 0.3 * (dik.length - 3), () => 'Veel pluizig en grof op elkaar: dat wordt een bol.');
  const zomers = l.filter(i => weet(i).zomers && weet(i).kleding), winters = l.filter(i => weet(i).winters && weet(i).kleding);
  if (zomers.length && winters.length) min('stof', 0.4, () => `${zomers[0].naam} is zomers, ${winters[0].naam} winters.`);
  if (l.filter(i => weet(i).glans).length > 2) min('stof', 0.3, () => 'Drie keer glans: één is genoeg.');
  const kl = l.filter(i => weet(i).kleding);
  if (kl.length > 1 && !set && new Set(kl.map(i => i.textuur)).size === 1) min('stof', 0.4, () => `Alles is ${kl[0].textuur}: iets met structuur maakt het levendiger.`);

  // ── vorm ──
  const vorm = silhouetVan(s), wijd = kl.filter(i => i.pasvorm === 'wijd' && i.rol !== 'jas').length;
  // half ingestopt laat je taille ook zien, behalve op een lage broek
  const stop = s.boven && s.onder && instopbaar(s.boven) && s.onder.taille !== 'laag';
  if (vorm.volume === 'beide' && !vorm.taille && !stop && !set && !(s.onder && isKort(s.onder))) min('vorm', 0.2, () => 'Boven en onder ruim, en je taille verdwijnt.');
  if (wijd > 2 && !set) min('vorm', 0.3 * (wijd - 2), () => `${wijd} wijde stukken op elkaar.`);
  return uit;
}

// Wat het de score kost: alles een beetje, het zwakste onderdeel het meest.
export function geheelKost(o, ctx) {
  const g = geheel(o, { methode: ctx.methode, kort: true }), d = [g.kleur, g.stijl, g.stof, g.vorm];
  return d.reduce((t, x) => t + (1 - x), 0) * 4 + (1 - Math.min(...d)) * 4;
}

// Waarom het samen klopt, voor onder je look: per onderdeel één regel, met
// eerlijk erbij wat er wringt. En de kleuren met hun aandeel, grootste eerst,
// in de echte tint van het stuk als we die weten.
export function samen(o, ctx = {}, mix = null) {
  const g = geheel(o, ctx), regels = klopt(o), l = o.items.filter(i => !weet(i).sieraad);
  if (ctx.vrij) g.wringt = [];   // de stijl van een ander breekt regels expres
  const mixen = stofMix(o), stofregel = regels.find(r => r[0] === 'Stof');
  if (mixen.zin) { if (stofregel) stofregel[1] = mixen.zin; else regels.push(['Stof', mixen.zin]); }
  const n = l.filter(i => weet(i).kleding || i.rol === 'schoen').map(i => weet(i).net);
  const sport = n.filter(x => x <= 1.5).length, netjes = n.filter(x => x >= 3.5).length;
  regels.splice(1, 0, ['Stijl', mix ? `${mix.basis === 'stoer' ? 'stoer, met iets liefs' : 'lief, met iets stoers'}: ${mix.pop.naam}.`
    : sport && netjes ? 'sportief met iets nets.' : netjes >= n.length / 2 ? 'netjes, alles in dezelfde toon.' : sport >= n.length / 2 ? 'sportief en makkelijk.' : 'gewoon goed, niet te net en niet te sportief.']);
  if (o.printWaarom) regels.splice(2, 0, ['Prints', o.printWaarom]);
  const kleuren = verhouding(l).delen.filter(d => d.deel >= 3).map(d => {
    const i = l.find(x => x.kleur[0] === d.kleur && x.tint) || l.find(x => x.kleur[1] === d.kleur && x.tint && x.tint.hex2);
    return { kleur: d.kleur, deel: d.deel, hex: i ? (i.kleur[0] === d.kleur ? i.tint.hex : i.tint.hex2) : hex(d.kleur) };
  });
  return { goed: ctx.vrij || Math.min(g.kleur, g.stijl, g.stof, g.vorm) >= 0.7, kleuren, wringt: g.wringt,
    regels: regels.map(([k, zin]) => ({ k, zin, wringt: g.wringt.filter(w => w.deel === k.toLowerCase()).map(w => w.tekst) })) };
}
