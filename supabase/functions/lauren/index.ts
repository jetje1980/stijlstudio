// lauren — Laurens eigen ingang tot de Stijl Studio.
//
// Lauren logt in met een eigen wachtwoord en krijgt alleen haar eigen stukken
// terug. Niet Jets kast, outfits of notities, en ook geen prijzen of
// bestelnummers. Schrijven kan ze drie dingen: de extra foto's bij een eigen
// stuk (actie "fotos"), een nieuw stuk (actie "stuk"), en of een stuk te klein
// is, naar Vinted gaat, verkocht of weg is (actie "keuze"). Echt wissen kan
// niet. Het wachtwoord staat bij de gegevens zelf (lauren.wachtwoord), zodat
// Jet het in de app kan veranderen; het gaat nooit mee terug.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const VELDEN = ["id", "naam", "maat", "winkel", "soort", "kleur", "foto", "besteld", "teKlein", "fotos", "waar", "gekozen"];
// De oude openbare opslag, en haar eigen map in de afgesloten fotomap.
const FOTO_BRONNEN = ["https://res.cloudinary.com/dhggari0g/", "kluis:griette-lauren/"];
const vanOns = (u: string) => FOTO_BRONNEN.some((b) => u.startsWith(b));

function antwoord(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}
// Hoofdletters en spaties eromheen tellen niet: op een telefoon gaat dat vanzelf mis.
const schoon = (w: unknown) => (typeof w === "string" ? w.trim().toLowerCase() : "");
function gelijk(a: string, b: string) {
  if (a.length !== b.length) return false;
  let verschil = 0;
  for (let i = 0; i < a.length; i++) verschil |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return verschil === 0;
}

// Alleen foto's uit onze eigen opslag, met een ruime grens tegen misbruik.
function keurFotos(lijst: unknown) {
  if (!Array.isArray(lijst) || lijst.length > 200) return null;
  const uit = lijst.map((f) => ({ id: String(f?.id || "").slice(0, 60), url: String(f?.url || "").slice(0, 400), soort: String(f?.soort || "").slice(0, 30) }));
  return uit.every((f) => f.id && vanOns(f.url)) ? uit : null;
}

// Een nieuw stuk: alleen deze velden, als korte tekst. Null = niet goed.
const SOORTEN = ["trui", "top", "broek", "jeans", "rok", "jurk", "jas", "schoenen", "accessoire", "overig"];
function keurStuk(s: Record<string, unknown> | undefined) {
  const tekst = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const id = tekst(s?.id, 40), naam = tekst(s?.naam, 80), soort = tekst(s?.soort, 20), foto = tekst(s?.foto, 400);
  if (!/^lauren-[a-z0-9-]{4,32}$/.test(id) || !naam || !SOORTEN.includes(soort)) return null;
  if (foto && !vanOns(foto)) return null;
  return { id, naam, maat: tekst(s?.maat, 20), winkel: tekst(s?.winkel, 40), soort, kleur: tekst(s?.kleur, 30), foto: foto || null };
}

// Waar een stuk heen gaat. Leeg = gewoon in de kast. Null = niet goed.
function keurKeuze(v: Record<string, unknown>) {
  if (typeof v.teKlein !== "boolean" || !["", "vinted", "verkocht", "weg"].includes(v.waar as string)) return null;
  return { teKlein: v.teKlein, waar: v.waar as string };
}
const vandaag = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return antwoord({ fout: "alleen POST" }, 405);
  let vraag: Record<string, unknown>;
  try { vraag = (await req.json()) || {}; }
  catch { return antwoord({ fout: "onleesbare aanvraag" }, 400); }

  const url = Deno.env.get("SUPABASE_URL");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !service) return antwoord({ fout: "opslag niet bereikbaar" }, 500);
  const gegeven = schoon(vraag.wachtwoord);
  const tabel = `${url}/rest/v1/stijlstudio_data?key=eq.stijlstudio-v2`;
  const koppen = { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": "application/json" };
  const lees = async () => {
    const r = await fetch(`${tabel}&select=value,updated_at&limit=1`, { headers: koppen });
    if (!r.ok) throw new Error("lezen mislukte");
    const rij = (await r.json())?.[0];
    return { staat: rij ? JSON.parse(rij.value) : {}, sinds: rij?.updated_at };
  };
  try {
    let { staat, sinds } = await lees();
    const lauren = staat.lauren || {};
    const verwacht = schoon(lauren.wachtwoord);
    // Geen wachtwoord ingesteld betekent dicht, niet open.
    if (!verwacht || !gelijk(gegeven, verwacht)) {
      await new Promise((ok) => setTimeout(ok, 500)); // gokken mag niet snel gaan
      return antwoord({ fout: "Dat wachtwoord klopt niet." }, 401);
    }
    if (vraag.actie === "fotos" || vraag.actie === "stuk" || vraag.actie === "keuze") {
      const fotos = vraag.actie === "fotos" ? keurFotos(vraag.fotos) : null;
      const nieuw = vraag.actie === "stuk" ? keurStuk(vraag.stuk as Record<string, unknown>) : null;
      const keuze = vraag.actie === "keuze" ? keurKeuze(vraag) : null;
      if (!fotos && !nieuw && !keuze) return antwoord({ fout: "dit kan ik niet bewaren" }, 400);
      // Jets app kan tegelijk iets bewaren. Alleen schrijven als er sinds het
      // lezen niets veranderde, anders opnieuw lezen en nog eens.
      for (let keer = 0; keer < 4; keer++) {
        const stukken = ((staat.lauren ||= {}).stukken ||= []);
        const stuk = stukken.find((s: { id: string }) => s.id === (nieuw ? nieuw.id : vraag.id));
        if (nieuw) {
          if (stuk) return antwoord({ ok: true });   // stond er al: nooit iets overschrijven
          if (stukken.length >= 1000) return antwoord({ fout: "de kast is vol" }, 400);
          stukken.push(nieuw);
        } else {
          if (!stuk) return antwoord({ fout: "dit stuk staat er niet meer" }, 404);
          if (keuze) {
            delete stuk.teKlein; delete stuk.waar; delete stuk.gekozen;
            if (keuze.teKlein) stuk.teKlein = true;
            if (keuze.waar) stuk.waar = keuze.waar;
            if (keuze.teKlein || keuze.waar) stuk.gekozen = { door: "Lauren", op: vandaag() };
          } else stuk.fotos = fotos;
        }
        staat.bijgewerkt = Date.now();
        const w = await fetch(`${tabel}&updated_at=eq.${encodeURIComponent(sinds)}`, {
          method: "PATCH", headers: { ...koppen, Prefer: "return=representation" },
          body: JSON.stringify({ value: JSON.stringify(staat), updated_at: new Date().toISOString() }),
        });
        if (!w.ok) return antwoord({ fout: "bewaren mislukte" }, 502);
        if ((await w.json()).length) return antwoord({ ok: true });
        ({ staat, sinds } = await lees());
      }
      return antwoord({ fout: "het is druk, probeer het zo nog eens" }, 409);
    }
    const stukken = (lauren.stukken || []).map((s: Record<string, unknown>) =>
      Object.fromEntries(VELDEN.filter((v) => s[v] !== undefined).map((v) => [v, s[v]])));
    return antwoord({ stukken });
  } catch {
    return antwoord({ fout: "opslag gaf een fout" }, 502);
  }
});
