// Het slot op de voordeur. Wie nog niet ingelogd is, ziet alleen een
// wachtwoordveld. Jets wachtwoord opent de hele app; Laurens wachtwoord opent
// alleen haar eigen pagina: kijken, en foto's bij een stuk zetten.
//
// Eerlijk over wat dit slot doet: wat online bewaard wordt (jouw staat, Laurens
// stukken) geeft de server alleen met het juiste wachtwoord. De bestanden in
// data/ horen bij de site zelf en zijn op te vragen door wie het adres kent.
import { BASIS } from './inloggen.js';
import { ingelogd, wachtwoord, zetWachtwoord, bekijkOpslag } from './opslag.js';
import laurenPagina from './tabs/lauren.js';
import { $, melding } from './ui.js';

const WW = 'stijlstudio-lauren', KOPIE = 'stijlstudio-lauren-stukken';
const lees = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
const zet = (k, w) => { try { w ? localStorage.setItem(k, w) : localStorage.removeItem(k); } catch (e) {} };

// Op je eigen computer (de tests, een lokale server) is er geen slot.
const lokaal = ['127.0.0.1', 'localhost'].includes(location.hostname);
export const magErin = () => lokaal || ingelogd() || !!wachtwoord();

// null = fout wachtwoord; een storing gooit een fout.
const vraagLauren = b => fetch(`${BASIS}/functions/v1/lauren`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
async function haalLauren(w) {
  const r = await vraagLauren({ wachtwoord: w });
  if (r.status === 401) return null;
  if (!r.ok) throw new Error('de opslag gaf ' + r.status);
  return (await r.json()).stukken || [];
}

// Wat de pagina van Lauren nodig heeft van `app`. Zij kan alleen de extra
// foto's bij haar stukken veranderen; per stuk gaat die lijst naar de server.
// Lukt dat niet, dan staat ook haar scherm weer zoals het was.
export function laurenApp(stukken, w, opnieuw) {
  const staat = { lauren: { stukken } };
  let rij = Promise.resolve();   // één voor één, anders kan een oude lijst een nieuwere overschrijven
  return {
    staat: () => staat,
    bij(fn) {
      const oud = new Map(staat.lauren.stukken.map(s => [s.id, JSON.stringify(s.fotos || [])]));
      fn(staat);
      zet(KOPIE, JSON.stringify(staat.lauren.stukken));
      for (const s of staat.lauren.stukken) {
        const was = oud.get(s.id), wordt = JSON.stringify(s.fotos || []);
        if (was === undefined || was === wordt) continue;
        rij = rij.then(() => vraagLauren({ wachtwoord: w, actie: 'fotos', id: s.id, fotos: JSON.parse(wordt) }))
          .then(r => { if (!r.ok) throw new Error('gaf ' + r.status); })
          .catch(() => {
            // Intussen al iets anders gewijzigd? Dan niet terugdraaien.
            if (JSON.stringify(s.fotos || []) === wordt) { s.fotos = JSON.parse(was); zet(KOPIE, JSON.stringify(staat.lauren.stukken)); }
            melding("De foto's bewaren lukte niet. Probeer het zo nog eens.", 5000);
            opnieuw();
          });
      }
    },
  };
}

export async function voordeur(el) {
  const w = lees(WW);
  if (!w) return vraag(el);
  let stukken;
  try {
    stukken = await haalLauren(w);
    if (!stukken) { zet(WW, ''); zet(KOPIE, ''); return vraag(el, 'Je wachtwoord is veranderd. Vul het nieuwe in.'); }
    zet(KOPIE, JSON.stringify(stukken));
  } catch (e) {
    // Even geen verbinding: dan wat er de vorige keer stond.
    try { stukken = JSON.parse(lees(KOPIE) || 'null'); } catch (x) { /* kapotte kopie */ }
    if (!stukken) { el.innerHTML = '<p class="leeg-melding">Je kleding laden lukte niet. Kijk of je internet hebt en open de app opnieuw.</p>'; return; }
  }
  const uit = () => { zet(WW, ''); zet(KOPIE, ''); vraag(el); };
  const toon = () => laurenPagina(el, app, { kijken: true, uit });
  const app = laurenApp(stukken, w, toon);
  toon();
}

function vraag(el, melding = '') {
  el.innerHTML = `<form class="slot" id="slot">
    <h1>Stijl Studio</h1>
    <label class="lab" for="slot-ww">Wachtwoord</label>
    <input class="veld" type="password" id="slot-ww" autocomplete="current-password" autocapitalize="none">
    <button class="knop vol" id="slot-ok" type="submit">Naar binnen</button>
    <p class="klein" id="slot-st" role="status"></p>
    <details><summary class="klein">Jet, wachtwoord kwijt?</summary>
      <p class="klein">Op een toestel waar de app nog open gaat, zie je het bij Stijl › Kennis › Jouw wachtwoord.</p>
      <p class="klein">Heb je dat niet? Zet dan een nieuw wachtwoord in Supabase bij <a href="https://supabase.com/dashboard/project/osuqtfsxmquwqsbgzlqn/functions/secrets" target="_blank" rel="noopener">Edge Functions › Secrets</a>,
      bij <code>GRIETTE_PRIVE_WACHTWOORD</code>. Je raakt er niets mee kwijt.</p></details>
  </form>`;
  const st = $('#slot-st', el), knop = $('#slot-ok', el);
  st.textContent = melding;
  $('#slot', el).addEventListener('submit', async e => {
    e.preventDefault();
    const w = $('#slot-ww', el).value.trim();
    if (!w) return;
    knop.disabled = true; st.textContent = 'Even kijken…';
    try {
      if (await haalLauren(w)) { zet(WW, w); return await voordeur(el); }
      // Niet van Lauren: dan is het dat van Jet, of het klopt niet.
      zetWachtwoord(w);
      try { await bekijkOpslag(); return location.reload(); }
      catch (err) {
        zetWachtwoord('');
        st.textContent = /geen toegang/i.test(err.message) ? 'Dat wachtwoord klopt niet.' : 'Lukt nu niet: ' + err.message;
      }
    } catch (err) { st.textContent = 'Lukt nu niet. Kijk of je internet hebt en probeer het opnieuw.'; }
    knop.disabled = false;
  });
}
