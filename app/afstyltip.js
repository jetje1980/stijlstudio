// Een afstyltip onder elke look die er zelf nog geen heeft: wat je erbij doet
// (jas, muts, sjaal, tas, sieraden) en hoe je het draagt. Rekenen met
// `afstylen()` uit engine.js, met Jets eigen regels (geen influencer), alleen
// met wat je hebt. Geen AI. Je look zelf verandert niet: het is een tip.
import { afstylen, maakOutfit, slotVan } from './engine.js';
import { draagwijze } from './draagwijze.js';

const en = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l[l.length - 1];
const klein = t => t.charAt(0).toLowerCase() + t.slice(1);

export function afstylTip(app, outfit, ctx) {
  if (!outfit || outfit.items.some(i => i.verkleed || i.rol === 'zwem')) return '';
  if (!outfit.items.some(i => ['boven', 'onder', 'heel'].includes(i.rol))) return '';
  // koos je zelf een gedurfde mix van prints, dan geen derde print erbij
  const c = { ...ctx, stijl: null, printMix: outfit.printMix === 'gedurfd' };
  let wissels = [];
  try { wissels = afstylen(app.draagbaar(outfit.items.map(i => i.id)), outfit, c, 3).wissels; } catch { wissels = []; }
  // Vond de motor niets wat de look echt beter maakt, dan toch een afmaker:
  // per lege plek het stuk dat er het best bij past en niets laat wringen.
  if (!wissels.some(w => w.naar && !w.van)) wissels = wissels.concat(afmakers(app, outfit, c));
  const erbij = wissels.filter(w => w.naar && !w.van).map(w => w.naar.naam);
  const anders = wissels.filter(w => w.naar && w.van).map(w => `${w.naar.naam} in plaats van ${klein(w.van.naam)}`);
  const weg = wissels.filter(w => !w.naar).map(w => klein(w.van.naam));
  const zinnen = [];
  if (erbij.length) zinnen.push(`Doe er ${en(erbij)} bij.`);
  if (anders.length) zinnen.push(`Mooier nog: ${en(anders)}.`);
  if (weg.length) zinnen.push(`Laat ${en(weg)} weg, dan blijft het rustiger.`);
  const hoe = draagwijze(outfit.slots).slice(0, 2).map(t => t.replace(/\.$/, '') + '.');
  return zinnen.concat(hoe).join(' ');
}

const PLEKKEN = ['sieraad', 'tas', 'sjaal', 'muts'];
function afmakers(app, outfit, c) {
  const kast = app.draagbaar(outfit.items.map(i => i.id)), uit = [];
  let nu = outfit;
  for (const plek of PLEKKEN) {
    if (uit.length >= 2 || nu.slots[plek]) continue;
    if (['muts', 'sjaal'].includes(plek) && (!nu.slots.jas || ['mild', 'warm'].includes(c.weer))) continue;
    let beste = null;
    for (const i of kast) {
      if (slotVan(i) !== plek || nu.items.includes(i)) continue;
      if (plek === 'sjaal' && i.soort !== 'sjaal') continue;
      const o = maakOutfit({ ...nu.slots, [plek]: i }, c);
      if (o.check.problemen.length > nu.check.problemen.length || o.score < nu.score - 1) continue;
      if (!beste || o.score > beste.o.score) beste = { o, i };
    }
    if (beste) { nu = beste.o; uit.push({ rol: plek, van: null, naar: beste.i }); }
  }
  return uit;
}
