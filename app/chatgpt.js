// "Maak in ChatGPT": hetzelfde beeld als "Zie het aan mij", maar dan in je eigen
// ChatGPT, zonder sleutel en zonder kosten. De app zet je twee foto's, één plaat
// met alle kleding en de tekst klaar, en deelt ze met de ChatGPT-app. Versturen
// doe je zelf. Neemt ChatGPT niet alles aan, dan is er een uitweg: alles in één
// foto, of de tekst kopiëren en de foto's bewaren. Het beeld dat ChatGPT maakt
// zet je met `terug` weer bij de look.
import { $, foto, blad, melding, eersteFoto } from './ui.js';
import { laadBeeld, regels } from './kaart.js';

const TELEFOON = /Android|iPhone|iPad/i.test(globalThis.navigator?.userAgent || '');
export const omschrijf = i => [i.naam, i.soort, (i.kleur || []).join(' en '), i.print, i.materiaal].filter(Boolean).join(', ');

// Uit de eerste proef: het gezicht werd gladder, het figuur smaller en een glad
// gebreid jasje grof geweven. Daarom staat dat er zo nadrukkelijk in.
// `hoe`: hoe alles gedragen wordt (draagwijze.js), door jou aan te passen.
export function opdracht(items, inEen = false, hoe = '') {
  const n = inEen ? 'Vak' : 'Foto';
  return `Maak één fotorealistische foto van mij, van top tot teen, staand. ${inEen ? 'In de foto staan drie genummerde vakken; maak er één gewone foto van, geen vakken. ' : ''}De foto's zijn van mijzelf.

${n} 1 is mijn gezicht: neem dat precies zo over, met dezelfde gelaatstrekken, leeftijd, lach, lijntjes, oogkleur en haar. Niet mooier, gladder of jonger maken.
${n} 2 is mijn lijf: neem mijn lengte, verhoudingen en figuur zo over. Niet slanker of langer maken. De kleding daarop niet gebruiken.
${n} 3 is de kleding die ik draag. Alleen het kledingstuk telt, niet de persoon of achtergrond eromheen:
${items.map(i => '- ' + omschrijf(i)).join('\n')}
${hoe.trim() ? `
Zo is het gestyled, neem dit precies over:
${hoe.trim()}
` : ''}
Neem kleur, stof, print, lengte en details precies over. Een gladde stof blijft glad, niet grover maken. Voeg geen andere kleding, tas, sieraden of tekst toe${hoe.trim() ? ', behalve wat bij de styling staat' : ''}.

Rustige lichtgrijze achtergrond, zacht daglicht, natuurlijke houding, camera op borsthoogte, schoenen in beeld. Staand formaat, 2:3.`;
}

function vel(b, h) {
  const c = document.createElement('canvas'); c.width = b; c.height = h;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, b, h);
  return [c, x];
}
function pas(ctx, im, x, y, b, h) {
  const s = Math.min(b / im.width, h / im.height);
  ctx.drawImage(im, x + (b - im.width * s) / 2, y + (h - im.height * s) / 2, im.width * s, im.height * s);
}
function losse(im) {
  const s = Math.min(1, 1600 / Math.max(im.width, im.height)), [c, x] = vel(Math.round(im.width * s), Math.round(im.height * s));
  x.drawImage(im, 0, 0, c.width, c.height);
  return c;
}
// Alle stukken heel in beeld, met de naam eronder.
function kledingVel(items, beelden) {
  const kol = items.length > 4 ? 3 : 2, vb = Math.floor(1500 / kol), vh = Math.round(vb * 1.25);
  const [c, x] = vel(vb * kol, vh * Math.ceil(items.length / kol));
  x.fillStyle = '#222'; x.font = '500 24px sans-serif'; x.textAlign = 'center';
  items.forEach((it, n) => {
    const l = (n % kol) * vb, t = Math.floor(n / kol) * vh;
    if (beelden[n]) pas(x, beelden[n], l + 14, t + 14, vb - 28, vh - 84);
    regels(x, beelden[n] ? it.naam : omschrijf(it), vb - 40).slice(0, beelden[n] ? 2 : 8).forEach((r, k) => x.fillText(r, l + vb / 2, (beelden[n] ? t + vh - 42 : t + 60) + k * 28));
  });
  return c;
}
function allesInEen([gezicht, lijf, kleding]) {
  const B = 1600, boven = 1000, onder = Math.round(kleding.height * B / kleding.width), kop = 56;
  const [c, x] = vel(B, boven + onder + 2 * kop);
  x.fillStyle = '#222'; x.font = '600 32px sans-serif';
  x.fillText('1 Gezicht', 16, 40); x.fillText('2 Lijf', B / 2 + 16, 40); x.fillText('3 Kleding', 16, kop + boven + 40);
  pas(x, gezicht, 8, kop, B / 2 - 16, boven); pas(x, lijf, B / 2 + 8, kop, B / 2 - 16, boven);
  x.drawImage(kleding, 0, boven + 2 * kop, B, onder);
  return c;
}
const bestand = async (c, naam) => {
  const b = await new Promise(k => c.toBlob(k, 'image/jpeg', 0.9));
  if (!b) throw new Error('een foto bleef leeg');
  return new File([b], naam + '.jpg', { type: 'image/jpeg' });
};
export async function pakket(items, mij) {
  const [gezicht, lijf, ...stukken] = await Promise.all([mij.gezicht, mij.lijf, ...items.map(eersteFoto)].map(u => laadBeeld(foto(u, 1200))));
  if (!gezicht || !lijf) throw new Error('je eigen foto wilde niet laden');
  const vellen = [losse(gezicht), losse(lijf), kledingVel(items, stukken)];
  return { los: await Promise.all(vellen.map((v, n) => bestand(v, ['1-gezicht', '2-lijf', '3-kleding'][n]))), een: await bestand(allesInEen(vellen), 'look-voor-chatgpt') };
}

const kopieer = t => navigator.clipboard ? navigator.clipboard.writeText(t).then(() => true, () => false) : Promise.resolve(false);
function bewaar(files) {
  files.forEach((f, n) => setTimeout(() => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f); a.download = f.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }, n * 500));
}

export async function chatgptBlad({ items, mij, hoe = [], terug }) {
  const b = blad(`<h2>Maak in ChatGPT</h2>
    <p class="sub" role="status">Ik zet je foto's, de kleding en de tekst klaar…</p><div data-inhoud></div>`);
  const status = t => { const s = $('[role="status"]', b); if (s) s.textContent = t; };
  let p;
  try { p = await pakket(items, mij); } catch (e) { return status(`Klaarzetten lukte niet: ${e.message}. Probeer het nog eens.`); }
  if (!b.isConnected) return;
  const kanDelen = TELEFOON && !!navigator.canShare?.({ files: p.los });
  const plaatjes = p.los.map(f => URL.createObjectURL(f));
  status(kanDelen ? 'Alles staat klaar. Kies zo ChatGPT in het rijtje, en verstuur het daar.' : 'Alles staat klaar. Zet de foto\'s en de tekst in één bericht.');
  $('[data-inhoud]', b).innerHTML = `<div class="gpt-fotos">${plaatjes.map((u, n) => `<img src="${u}" alt="${['Je gezicht', 'Van top tot teen', 'De kleding'][n]}">`).join('')}</div>
    <label class="lab" for="gpt-hoe">Zo is het gestyled</label>
    <textarea class="veld" id="gpt-hoe" rows="6"></textarea>
    <p class="klein" style="margin:4px 0 12px">Dit gaat mee in de tekst. Pas gerust aan hoe je het wilt dragen.</p>
    ${kanDelen ? '<button class="knop vol" data-g="deel" type="button">Deel met ChatGPT</button><p class="klein" style="margin:8px 0">Staat de tekst er niet bij? Houd het tekstvak ingedrukt en kies Plakken: ik heb hem al gekopieerd.</p>' : ''}
    <details class="gpt-uitweg"${kanDelen ? '' : ' open'}><summary>${kanDelen ? 'Neemt ChatGPT niet alles aan?' : 'Zo doe je het zelf'}</summary>
      <div class="rij" style="margin-top:8px">${kanDelen ? '<button class="knop licht" data-g="een" type="button">Deel alles in één foto</button>' : ''}
        <button class="knop licht" data-g="tekst" type="button">Kopieer de tekst</button>
        <button class="knop licht" data-g="fotos" type="button">Bewaar de foto's</button>
        <a class="knop licht" href="https://chatgpt.com/" target="_blank" rel="noopener">Open ChatGPT</a></div>
      <textarea class="veld" rows="5" readonly aria-label="De tekst voor ChatGPT" style="margin-top:8px"></textarea></details>
    <p style="margin:16px 0 6px"><b>Is je beeld klaar?</b> <span class="klein">Bewaar het in ChatGPT en zet het hier bij je look.</span></p>
    <label class="knop licht vol gpt-terug">Voeg je beeld toe<input type="file" accept="image/*" data-terug></label>`;
  const veld = $('.gpt-uitweg textarea', b), stijlveld = $('#gpt-hoe', b);
  stijlveld.value = hoe.map(h => '- ' + h).join('\n');
  const tekst = inEen => opdracht(items, inEen, stijlveld.value);
  veld.value = tekst();
  stijlveld.addEventListener('input', () => { veld.value = tekst(); });
  const deel = async (files, tekst) => {
    // Niet wachten op het kopiëren: delen mag alleen meteen na je tik.
    veld.value = tekst; kopieer(tekst);
    try { await navigator.share({ files, text: tekst }); status('Gedeeld. Verstuur het in ChatGPT, en zet je beeld daarna hier terug.'); }
    catch (e) { if (e.name !== 'AbortError') { $('details', b).open = true; status('Delen lukte niet. Hieronder kan het in stapjes.'); } }
  };
  b.addEventListener('click', async e => {
    const g = e.target.closest('[data-g]')?.dataset.g;
    if (g === 'deel') deel(p.los, tekst());
    if (g === 'een') deel([p.een], tekst(true));
    if (g === 'fotos') { bewaar(p.los); melding('De drie foto\'s staan bij je downloads'); }
    if (g === 'tekst') {
      veld.value = tekst();
      if (await kopieer(veld.value)) melding('Tekst gekopieerd'); else { veld.focus(); veld.select(); melding('Kopiëren lukte niet. De tekst is geselecteerd.'); }
    }
  });
  $('[data-terug]', b).addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    e.target.disabled = true; status('Beeld bewaren…');
    try { await terug(f); b.sluit(); melding('Je beeld staat bij de look'); }
    catch (x) { e.target.disabled = false; e.target.value = ''; status('Bewaren lukte niet: ' + (x.message || 'ik kan dit beeld niet lezen')); }
  });
}
