// Een naam waaraan je een outfit herkent: wat je ziet als je hem draagt.
// "Vandaag — Werkdag" stond er 25 keer; "Blouse lichtblauw + broek bruin ruit"
// zegt welke het is. Lijken er twee op elkaar, dan komt erbij wat ze anders
// maakt. De gelegenheid blijft in de map staan.
export const isNietszeggend = naam => /^Vandaag\s+—/.test(naam || '');

const kort = i => [i.soort, (i.kleur || [])[0], i.print].filter(Boolean).join(' ');

function delen(items) {
  const rol = r => items.filter(i => i.rol === r);
  const boven = rol('boven');
  const basis = rol('heel').slice(0, 1);
  if (!basis.length) basis.push(...boven.splice(0, 1), ...rol('onder').slice(0, 1));
  const rest = [boven[0] || rol('laag')[0], rol('jas')[0], rol('schoen')[0], rol('tas')[0]];
  return { basis: basis.map(kort), rest: rest.map(i => i ? kort(i) : '') };
}

// outfits: [{id, items: [stukken]}], bezet: namen die al bestaan. Geeft {id: naam}.
export function namen(outfits, bezet = []) {
  const lijst = outfits.map(o => ({ id: o.id, ...delen(o.items) })).filter(o => o.basis.length);
  const groepen = new Map();
  for (const o of lijst) { const k = o.basis.join(' + '); groepen.set(k, (groepen.get(k) || []).concat(o)); }
  const splits = (groep, n) => {
    if (groep.length < 2 || n > 3) return;
    const per = new Map();
    for (const o of groep) per.set(o.rest[n], (per.get(o.rest[n]) || []).concat(o));
    if (per.size > 1) for (const [deel, os] of per) if (deel) os.forEach(o => o.basis.push(deel));
    for (const os of per.values()) splits(os, n + 1);
  };
  groepen.forEach(g => splits(g, 0));
  const gehad = new Set(bezet), uit = {};
  for (const o of lijst) {
    const naam = o.basis.join(' + '), mooi = naam[0].toUpperCase() + naam.slice(1);
    let n = 1, vol = mooi;
    while (gehad.has(vol)) vol = `${mooi} (${++n})`;
    gehad.add(vol); uit[o.id] = vol;
  }
  return uit;
}
