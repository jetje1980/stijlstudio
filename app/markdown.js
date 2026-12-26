// Een klein, veilig stukje markdown voor de tekst van een plan.
// Alles wordt eerst ge-escaped; daarna maken we er alleen kopjes, alinea's,
// vet, cursief, lijstjes, afvinkvakjes, tabellen, links en plaatjes van.
// Links en plaatjes alleen met https://, zodat er nooit iets anders in een
// href of src belandt. Een plaatje mag ook uit je afgesloten fotomap komen
// (kluis:map/naam); foto() maakt er dan een tijdelijke link van.
import { esc, foto } from './ui.js';

const veilig = u => /^https:\/\/[^\s"'<>]+$/i.test(u) ? u : '';
const beeld = u => /^kluis:griette-[\w\-\/.]+$/.test(u) || veilig(u) ? esc(foto(u.replace(/&amp;/g, '&'), 1200)) : '';

function regel(t) {
  let h = esc(t);
  // &#91;image: …\] (zo exporteert een doc een plaatje zonder adres): weglaten.
  h = h.replace(/&amp;#91;image:[^\]]*\\?\]/g, '');
  h = h.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, u) => beeld(u) ? `<img src="${beeld(u)}" alt="${alt}" loading="lazy">` : '');
  h = h.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, tekst, u) => veilig(u) ? `<a href="${u}" target="_blank" rel="noopener">${tekst}</a>` : tekst);
  h = h.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  h = h.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
  return h;
}

const cellen = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());

export function markdown(tekst) {
  const r = String(tekst || '').replace(/\r/g, '').split('\n');
  const uit = [];
  let i = 0;
  while (i < r.length) {
    const l = r[i];
    if (!l.trim()) { i++; continue; }
    const kop = l.match(/^(#{1,4})\s+(.*)/);
    if (kop) { const n = Math.min(kop[1].length + 2, 6); uit.push(`<h${n}>${regel(kop[2])}</h${n}>`); i++; continue; }
    if (/^\s*\|/.test(l) && r[i + 1] && /^\s*\|?\s*:?-{3,}/.test(r[i + 1])) {
      const kopRij = cellen(l); i += 2;
      const rijen = [];
      while (i < r.length && /^\s*\|/.test(r[i])) rijen.push(cellen(r[i++]));
      uit.push(`<div class="md-tabel"><table><thead><tr>${kopRij.map(c => `<th>${regel(c)}</th>`).join('')}</tr></thead><tbody>${rijen.map(x => `<tr>${x.map(c => `<td>${regel(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^\s*[-*]\s+/.test(l)) {
      const items = [];
      while (i < r.length && /^\s*[-*]\s+/.test(r[i])) {
        const t = r[i++].replace(/^\s*[-*]\s+/, '');
        const vak = t.match(/^\[( |x)\]\s+(.*)/i);
        items.push(vak ? `<li class="md-vak">${vak[1].trim() ? '☑' : '☐'} ${regel(vak[2])}</li>` : `<li>${regel(t)}</li>`);
      }
      uit.push(`<ul>${items.join('')}</ul>`);
      continue;
    }
    const alinea = [];
    while (i < r.length && r[i].trim() && !/^(#{1,4}\s|\s*[-*]\s+|\s*\|)/.test(r[i])) alinea.push(r[i++]);
    const html = regel(alinea.join(' ')).trim();
    if (html) uit.push(`<p>${html}</p>`);
  }
  return uit.join('\n');
}
