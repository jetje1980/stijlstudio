// Print op print: wanneer mogen twee prints samen? Rekenen, geen AI.
//
// Twee niveaus. RUSTIG is de manier uit het stijlrapport (blz. 49-52): liefst
// één print, maar mix je, dan uit dezelfde sfeer: eenvoudige vormen (streep,
// stip), één kleurfamilie, weinig contrast. Zo'n look mag gewoon meedoen in de
// voorstellen. GEDURFD is wat stylisten en trends erbij doen (dierenprint als
// neutrale print, streep met bloem, camouflage): alleen als Jet "Print op
// print" aanzet of een stijl kiest die mixt.
//
// Bronnen, naast het rapport: Ashley North (streep met ruit: de ene simpel, de
// andere sterker; streep met streep in één kleurfamilie, Yahoo, aug 2026),
// Micaela Erlanger (verschil in schaal: ministip met krijtstreep; dierenprint
// als neutraal, The Zoe Report, sept 2026), Tan France (let op toon,
// kleurfamilie en grootte). Eigen inschatting: de grenzen in getallen
// hieronder, en dat een print met bijna geen contrast als stof telt.
import { info, toonBotst } from './kleur.js';

const NEUTRALE_PRINT = new Set(['streep', 'luipaard', 'camouflage']);
const EENVOUDIG = new Set(['streep', 'stip', 'ruit']);
const STANDAARD_GROOT = { streep: 'klein', stip: 'klein', ruit: 'groot', luipaard: 'groot', camouflage: 'groot', bloem: 'groot', patchwork: 'groot' };
const KLASSIEK = [['streep', 'luipaard'], ['streep', 'bloem'], ['luipaard', 'camouflage'], ['streep', 'stip'], ['streep', 'camouflage'], ['luipaard', 'stip'], ['streep', 'ruit']];
export const printGrootte = i => i.printGroot || STANDAARD_GROOT[i.print] || 'groot';

const licht = h => {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(h || '');
  return m ? (0.3 * parseInt(m[1], 16) + 0.59 * parseInt(m[2], 16) + 0.11 * parseInt(m[3], 16)) / 255 : null;
};
// Verschillen de kleuren in de print nauwelijks, dan zie je van een afstandje
// geen print maar een stof: een donkere ruitjas, een broek met een ruitje ton-
// sur-ton. Zonder tint weten we het niet, en dan telt hij als gewone print.
export function bijnaEffen(i) {
  const a = licht(i.tint && i.tint.hex), b = licht(i.tint && i.tint.hex2), rustig = i.tint && i.tint.opvallend === 1;
  if (a == null || b == null) return !!rustig;
  return Math.abs(a - b) < (rustig ? 0.2 : 0.12);
}

// een zijstreep op een trainingsbroek is een detail, geen print
const isPrint = i => !!i.print && !(i.print === 'streep' && /zijstreep|firebird|track/i.test(`${i.naam} ${i.beschrijving || ''}`));

// De prints die je los van elkaar ziet. Een set in dezelfde print is er één.
export function printsIn(items) {
  const uit = [];
  for (const i of items.filter(isPrint)) if (!uit.some(j => i.set && j.set === i.set && j.print === i.print)) uit.push(i);
  return uit;
}

const BASIS = new Set(['wit', 'zwart']);
const fams = i => [...new Set(i.kleur.map(k => info(k).fam))];
const sterk = i => !!i.tint && i.tint.opvallend === 3;
const kracht = i => i.tint && i.tint.kracht;

// { ok, rustig, klassiek, waarom }. `ok` zonder `rustig` is de gedurfde mix.
export function printMix(a, b) {
  const nee = waarom => ({ ok: false, rustig: false, waarom });
  const fa = fams(a), fb = fams(b), samen = fa.filter(f => fb.includes(f));
  // zwart en wit horen overal bij, dus delen telt pas echt met een kleur, of
  // als allebei de prints alleen zwart en wit zijn
  const kleur = samen.find(f => !BASIS.has(f)), zwartwit = fa.concat(fb).every(f => BASIS.has(f)) && samen.length > 0;
  const echte = new Set(fa.concat(fb).filter(f => !BASIS.has(f)));
  const effen = [a, b].find(bijnaEffen), ga = printGrootte(a), gb = printGrootte(b), zelfde = a.print === b.print;

  if (!kleur && !zwartwit && !NEUTRALE_PRINT.has(a.print) && !NEUTRALE_PRINT.has(b.print)) return nee(samen.length ? 'De prints delen alleen zwart of wit, geen echte kleur.' : 'De prints delen geen kleur.');
  if ([a, b].some(i => kracht(i) === 'helder') && [a, b].some(i => kracht(i) === 'gedempt')) return nee('De ene print is fel, de andere gedempt: dat vloekt.');
  if (sterk(a) && sterk(b)) return nee('Twee prints die allebei de ster willen zijn.');
  if (zelfde && !EENVOUDIG.has(a.print)) return nee(`Twee keer ${a.print} uit verschillende sets: dat is net niet hetzelfde.`);
  if (!effen && ga === gb) {
    if (zelfde) return nee(`Twee keer ${a.print} van dezelfde grootte: dat lijkt een mislukte set.`);
    if (a.print !== 'streep' && b.print !== 'streep') return nee('Twee prints even groot vechten om aandacht.');
  }

  const rustig = !!(kleur || zwartwit) && echte.size <= 2 && !sterk(a) && !sterk(b)
    && [a, b].every(i => EENVOUDIG.has(i.print) || i === effen) && !toonBotst([a, b])
    && !(ga === 'groot' && gb === 'groot' && !effen);
  const klassiek = KLASSIEK.some(([x, y]) => (a.print === x && b.print === y) || (a.print === y && b.print === x));
  const baas = effen ? (effen === a ? b : a) : ga === gb ? null : ga === 'groot' ? a : b;
  const deel = kleur ? `ze delen ${kleur}` : zwartwit ? 'allebei zwart-wit' : samen.length ? `ze delen ${samen[0]}` : 'dierenprint, streep en camouflage werken als neutrale kleur';
  const maat = effen ? `${effen.naam} oogt van een afstandje bijna effen, dus ${baas.naam} is de baas`
    : baas ? `de ene print is fijn, de andere groot: ${baas.naam} is de baas` : ga === 'groot' ? 'allebei groot, dus de rest moet echt rustig' : 'allebei fijn van patroon';
  return { ok: true, rustig, klassiek, waarom: `${a.print} met ${b.print}: ${deel}, en ${maat}. Houd de rest effen.` };
}
