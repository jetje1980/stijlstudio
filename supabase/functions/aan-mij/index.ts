// aan-mij — maakt een beeld van Jet in een look uit haar kast.
//
// De app stuurt alleen paden uit de afgesloten fotomap: een foto van haar
// gezicht, een van top tot teen, en per stuk een foto met een omschrijving.
// Deze functie haalt ze zelf op en vraagt Google (Nano Banana 3) om het beeld.
// Het is een nagemaakt beeld: de app zegt dat er ook bij.
//
// Vereiste secret in Supabase:  GEMINI_API_KEY
//   {nr, gezicht: pad, lijf: pad, stukken: [{pad?, wat}]}  → {beeld: data-url}
//   {ophalen: nr}  → {beeld} of {} (nog niet klaar)
//   {klaar: nr}    → de app heeft het beeld bewaard, het klaargelegde mag weg
//
// Het beeld wordt ook even klaargelegd in de fotomap onder aan-mij/<nr>.jpg.
// Zo is het niet kwijt als de app dichtgaat terwijl hij wacht.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-griette-wachtwoord",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const BUCKET = "stijlstudio-fotos";
const MODEL = "gemini-nano-banana-3";
const MAX_STUKKEN = 10;   // meer losse stukken kan het model niet onthouden
// Alleen haar eigen mappen, nooit die van Lauren.
const PAD = /^griette-(?:wardrobe(?:\/griette-wardrobe)?|item-extra|inspo|inspiratie)\/(?!.*\.\.)[\w.-]{4,140}$/;

const antwoord = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
function gelijk(a: string, b: string) {
  if (!a || a.length !== b.length) return false;
  let verschil = 0;
  for (let i = 0; i < a.length; i++) verschil |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return verschil === 0;
}
function base64(b: Uint8Array) {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

// De sleutel van Google. Met de hand ingevuld op een telefoon gaat er snel iets
// mis: een kleine letter, een spatie erachter, of het hele voorbeeld van Google
// geplakt in plaats van alleen de sleutel. Dan halen we de sleutel eruit.
const SLEUTEL = /AQ\.[\w-]{20,}|AIza[\w-]{30,}/;
// Een fouttekst kan de sleutel bevatten: nooit zo in de logs of naar de app.
const veilig = (t: unknown) => String(t || "").replace(/AQ\.[\w-]+|AIza[\w-]+/g, "[sleutel]").replace(/header value:[\s\S]*/i, "header value").slice(0, 200);
const schoon = (n: string) => n.trim().toUpperCase().replace(/[^A-Z]+/g, "_");
function googleSleutel() {
  const alle = Deno.env.toObject();
  const naam = Object.keys(alle).find((n) => n === "GEMINI_API_KEY" && alle[n].trim())
    || Object.keys(alle).find((n) => ["GEMINI_API_KEY", "GOOGLE_API_KEY", "GEMINI_KEY"].includes(schoon(n)) && alle[n].trim());
  if (!naam) return "";
  const w = alle[naam].trim().replace(/^["']|["']$/g, "");
  return (w.match(SLEUTEL) || [])[0] || (/^[\x21-\x7e]+$/.test(w) ? w : "");
}
// Bij het opstarten in de logs: staat hij erin? Nooit de sleutel zelf, en ook
// geen onbekende namen, want misschien is de sleutel als naam ingevuld.
{
  const namen = Object.keys(Deno.env.toObject());
  console.log("sleutel gevonden:", !!googleSleutel(),
    "| lijkt erop:", namen.filter((n) => /^[A-Za-z_ ]{1,30}$/.test(n) && /gemini|google/i.test(n)).join(", ") || "niets",
    "| sleutel als naam ingevuld:", namen.some((n) => /^(AIza|AQ[._])/.test(n)));
}

const NR = /^[a-z0-9]{8,30}$/;

async function verwerk(req: Request) {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return antwoord({ fout: "alleen POST" }, 405);
  const url = Deno.env.get("SUPABASE_URL"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !service) return antwoord({ fout: "opslag niet bereikbaar" }, 500);
  const koppen = { apikey: service, Authorization: `Bearer ${service}` };

  // Alleen Jet: elk beeld kost geld.
  async function isJet() {
    if (gelijk(String(req.headers.get("x-griette-wachtwoord") || ""), Deno.env.get("GRIETTE_PRIVE_WACHTWOORD") || "")) return true;
    const token = (req.headers.get("authorization") || "").replace(/^Bearer /i, "");
    if (!token) return false;
    const r = await fetch(`${url}/auth/v1/user`, { headers: { apikey: service!, Authorization: `Bearer ${token}` } });
    const u = r.ok ? await r.json() : null;
    if (!u?.id) return false;
    const e = await fetch(`${url}/rest/v1/stijlstudio_data?key=eq.stijlstudio-v2&select=user_id&limit=1`, { headers: koppen });
    return e.ok && (await e.json())?.[0]?.user_id === u.id;
  }
  async function beeld(pad: string, klein: boolean) {
    const r = await fetch(`${url}/storage/v1/object/${BUCKET}/${pad}${klein ? ".k" : ""}.jpg`, { headers: koppen });
    if (!r.ok) return null;
    return { type: "image", mime_type: "image/jpeg", data: base64(new Uint8Array(await r.arrayBuffer())) };
  }

  try {
    if (!(await isJet())) {
      await new Promise((ok) => setTimeout(ok, 500));
      return antwoord({ fout: "Geen toegang." }, 401);
    }
    const sleutel = googleSleutel();
    let v: Record<string, unknown>;
    try { v = (await req.json()) || {}; } catch { return antwoord({ fout: "onleesbare aanvraag" }, 400); }
    const klaargelegd = (nr: unknown) => `${url}/storage/v1/object/${BUCKET}/aan-mij/${nr}.jpg`;
    const nummer = v.ophalen ?? v.klaar ?? v.nr;
    if (nummer !== undefined && !NR.test(String(nummer))) return antwoord({ fout: "onbekend beeld" }, 400);
    if (v.ophalen) {
      const r = await fetch(klaargelegd(v.ophalen), { headers: koppen });
      if (!r.ok) return antwoord({});
      return antwoord({ beeld: "data:image/jpeg;base64," + base64(new Uint8Array(await r.arrayBuffer())) });
    }
    if (v.klaar) {
      await fetch(klaargelegd(v.klaar), { method: "DELETE", headers: koppen });
      return antwoord({});
    }
    if (!sleutel) return antwoord({ fout: "De sleutel van Google staat er nog niet goed in." }, 503);
    const mag = (p: unknown): p is string => typeof p === "string" && PAD.test(p);
    if (!mag(v.gezicht) || !mag(v.lijf)) return antwoord({ fout: "Kies eerst twee foto's van jezelf." }, 400);
    const stukken = (Array.isArray(v.stukken) ? v.stukken : []).slice(0, MAX_STUKKEN)
      .map((s) => ({ pad: mag(s?.pad) ? s.pad as string : "", wat: String(s?.wat || "").replace(/\s+/g, " ").slice(0, 160) })).filter((s) => s.wat);
    if (!stukken.length) return antwoord({ fout: "Deze look is leeg." }, 400);

    const [gezicht, lijf, ...kleding] = await Promise.all([beeld(v.gezicht, false), beeld(v.lijf, false), ...stukken.map((s) => s.pad ? beeld(s.pad, true) : null)]);
    if (!gezicht || !lijf) return antwoord({ fout: "Je eigen foto kon ik niet openen. Kies hem opnieuw." }, 400);

    const tekst = (text: string) => ({ type: "text", text });
    const input = [
      tekst("Photo of the adult woman's face:"), gezicht,
      tekst("The same woman, head to toe. Use this for her body shape and proportions only, ignore the clothes:"), lijf,
      ...stukken.flatMap((s, n) => kleding[n] ? [tekst(`Item ${n + 1}: ${s.wat}`), kleding[n]] : [tekst(`Item ${n + 1} (no photo): ${s.wat}`)]),
      tekst("Make one realistic full-length photo of this woman, standing, head to toe with her shoes in frame, plain light background, soft daylight. "
        + "She wears exactly the items above, worn the way they are meant to be, layered logically. Only the garment in an item photo counts, not the person, hanger or background in it. "
        + "Keep colours, prints, lengths, fit and details true to the photos. Add no other clothes, bags or jewellery. "
        + "Her face must stay exactly hers: same features, expression lines, skin texture, hair colour and hair length. "
        + "Do not beautify, slim, lengthen or make her younger. No text in the image."),
    ];
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST", signal: AbortSignal.timeout(130_000),
      headers: { "x-goog-api-key": sleutel, "Content-Type": "application/json" },
      // store: false, zodat Google het gesprek met haar foto's niet bewaart om op door te gaan.
      body: JSON.stringify({ model: MODEL, input, store: false, response_format: { type: "image", mime_type: "image/jpeg", aspect_ratio: "2:3", image_size: "2K" } }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      const m = veilig(d?.error?.message);
      console.error("google", r.status, m);
      if (/api key/i.test(m) || r.status === 401 || r.status === 403) return antwoord({ fout: "Google herkent de sleutel niet. Kijk of hij goed geplakt is." }, 502);
      if (r.status === 402 || /credit|billing|prepa|spend/i.test(m)) return antwoord({ fout: "Je tegoed bij Google is op, of betalen staat nog niet aan." }, 502);
      if (r.status === 429) return antwoord({ fout: "Google heeft het even te druk. Probeer het over een minuut nog eens." }, 502);
      return antwoord({ fout: `Google gaf een fout (${r.status}). ${m}` }, 502);
    }
    const blokken = (d.steps || []).filter((s: { type?: string }) => s.type === "model_output").flatMap((s: { content?: unknown[] }) => s.content || []);
    const uit = blokken.filter((b: { type?: string; data?: string }) => b.type === "image" && b.data).pop() as { data: string; mime_type?: string } | undefined;
    if (!uit) return antwoord({ fout: "Google maakte er geen beeld van. Probeer het nog eens." }, 502);
    if (v.nr) {
      const b = Uint8Array.from(atob(uit.data), (c) => c.charCodeAt(0));
      const w = await fetch(klaargelegd(v.nr), { method: "POST", headers: { ...koppen, "Content-Type": "image/jpeg" }, body: b }).catch(() => null);
      if (!w?.ok) console.error("klaarleggen lukte niet", w?.status);
    }
    return antwoord({ beeld: `data:${uit.mime_type || "image/jpeg"};base64,${uit.data}` });
  } catch (e) {
    console.error((e as Error).name, veilig((e as Error).message));
    return antwoord({ fout: (e as Error).name === "TimeoutError" ? "Het duurde te lang. Probeer het nog eens." : "Het beeld maken lukte niet." }, 502);
  }
}

// waitUntil: ook als de app intussen dichtgaat, maakt de server het beeld af.
Deno.serve((req: Request) => {
  const werk = verwerk(req);
  // @ts-ignore: bestaat alleen bij Supabase
  globalThis.EdgeRuntime?.waitUntil(werk);
  return werk;
});
