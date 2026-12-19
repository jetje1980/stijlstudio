// Twee toestellen (of jij en je stylist) veranderen allebei iets. Dan wil je
// niet dat de laatste die opslaat alles van de ander overschrijft. Hier leggen
// we drie versies naast elkaar: de basis (wat er online stond toen dit
// toestel het laatst keek), wat hier staat, en wat er nu online staat. Wat
// alleen aan één kant veranderde, komt erin. Alleen als dezelfde waarde aan
// allebei de kanten anders werd, wint dit toestel.
//
// Lijsten met een id (outfits, mappen, nieuwe stukken, inspiratie, tassen) en
// lijsten met losse ids (weg) gaan per element: een outfit die jij toevoegt en
// een outfit die de stylist toevoegt, blijven allebei staan. Weggooien aan één
// kant blijft weggegooid.

const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);

// Postgres zet de sleutels van een object in een andere volgorde terug. Voor
// "is dit hetzelfde?" telt de volgorde dus niet.
export function vast(x) {
  if (Array.isArray(x)) return '[' + x.map(vast).join(',') + ']';
  if (isObj(x)) return '{' + Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => JSON.stringify(k) + ':' + vast(x[k])).join(',') + '}';
  return x === undefined ? 'undefined' : JSON.stringify(x);
}
export const gelijk = (a, b) => vast(a) === vast(b);

const sleutel = x => (typeof x === 'string' || typeof x === 'number') ? 's:' + x
  : isObj(x) && (typeof x.id === 'string' || typeof x.id === 'number') ? 'i:' + x.id : null;
const perSleutel = lijst => Array.isArray(lijst) && lijst.every(x => sleutel(x) !== null);

export function samenvoegen(basis, hier, daar) {
  if (gelijk(hier, basis)) return daar;
  if (gelijk(daar, basis)) return hier;
  if (gelijk(hier, daar)) return hier;
  if (isObj(hier) && isObj(daar)) {
    const b = isObj(basis) ? basis : {};
    const uit = {};
    for (const k of new Set([...Object.keys(daar), ...Object.keys(hier)])) {
      const w = samenvoegen(b[k], hier[k], daar[k]);
      if (w !== undefined) uit[k] = w;
    }
    return uit;
  }
  if (perSleutel(hier) && perSleutel(daar) && (basis === undefined || basis === null || perSleutel(basis))) {
    const kaart = l => new Map((l || []).map(x => [sleutel(x), x]));
    const b = kaart(basis), h = kaart(hier), d = kaart(daar);
    // de volgorde van online, en wat hier nieuw is erachter
    const volgorde = [...d.keys(), ...[...h.keys()].filter(k => !d.has(k))];
    const uit = [];
    for (const k of volgorde) {
      const w = samenvoegen(b.get(k), h.get(k), d.get(k));
      if (w !== undefined) uit.push(w);
    }
    return uit;
  }
  // Aan beide kanten anders, en niet per stuk te splitsen: dit toestel wint.
  return hier;
}
