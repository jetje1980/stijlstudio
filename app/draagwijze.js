// Hoe je een look draagt: per stuk één zin, voor de tekst die naar ChatGPT gaat.
// Zonder dit weet het beeldmodel wel welke stukken het zijn, maar niet dat je
// shirt half ingestopt zit of je jas open hangt. Rekenen, geen AI.
// Koos je een stijl, dan gaan de zinnen uit het recept voor (`draag` in
// staat.influencers[].recept: [{ zoek: [eis], hoe }], zie stijlen.js).
import { instopbaar, mouwen } from './engine.js';
import { isHogeLaars } from './broek-schoen.js';
import { klopt } from './stijlen.js';

const VOLGORDE = ['heel', 'boven', 'onder', 'laag', 'jas', 'schoen', 'riem', 'tas', 'muts', 'sjaal'];
const LANGE_BROEK = i => ['jeans', 'broek', 'pantalon'].includes(i.soort) && i.lengte !== 'cropped';

// Een kort shirt kun je niet instoppen, wat de stijl ook zegt.
const kort = i => i.lengte === 'cropped' || /\bcrop/i.test(i.naam);

const GEWOON = {
  boven(i, s) {
    if (!s.onder || (i.set && i.set === s.onder.set)) return '';
    const hoe = !instopbaar(i) || kort(i) ? 'valt los over de tailleband'
      : i.pasvorm === 'strak' ? 'glad ingestopt' : 'voorkant losjes half ingestopt, de rest valt eroverheen';
    return hoe + (mouwen(i) === 'lang' && !s.laag && !s.jas ? ', mouwen losjes opgeschoven' : '');
  },
  onder: i => LANGE_BROEK(i) && i.pasvorm === 'wijd' ? 'de pijpen vallen ruim tot op de schoen' : '',
  laag: (i, s) => (s.boven || s.heel) && ['vest', 'blazer', 'teddy', 'gilet'].includes(i.soort) ? 'open, zodat je ziet wat eronder zit' : '',
  jas: () => 'open, zodat je de look eronder ziet',
  riem: () => 'in het zicht, door de lussen of om de taille',
  tas: () => 'losjes in de hand of over de schouder',
  sjaal: i => i.soort === 'sjaal' ? 'losjes om de hals' : '',
};

// Hoge laarzen en een broek: zeg altijd wat waarover valt, anders gokt het model.
const overLaars = s => s.schoen && s.onder && isHogeLaars(s.schoen) && (LANGE_BROEK(s.onder) || s.onder.soort === 'legging')
  ? (s.onder.pasvorm === 'strak' ? 'in de laarzen gestopt' : 'de pijpen vallen over de schacht van de laarzen') : '';

// `zo` ({id: zin}): hoe het op een nagemaakte foto gedragen wordt (namaak.js); gaat voor.
export function draagwijze(slots, recept, zo = {}) {
  const extra = (slots.extra || []).filter(i => zo[i.id]).map(i => `${i.naam}: ${zo[i.id]}`);
  return VOLGORDE.filter(s => slots[s]).map(s => {
    const i = slots[s], eigen = !(s === 'boven' && kort(i)) && (recept?.draag || []).find(d => d.zoek.some(e => klopt(i, s, e)));
    const hoe = zo[i.id] || (s === 'onder' && overLaars(slots)) || (eigen ? eigen.hoe : GEWOON[s]?.(i, slots));
    return hoe ? `${i.naam}: ${hoe}` : '';
  }).filter(Boolean).concat(extra);
}
