// aan-mij — maakt een beeld van Jet in een look uit haar kast.
//
// De app stuurt alleen paden uit de afgesloten fotomap: een foto van haar
// gezicht, een van top tot teen, en per stuk een foto met een omschrijving.
// Deze functie haalt ze zelf op en vraagt OpenAI (het beeldmodel achter ChatGPT) om het beeld.
// Het is een nagemaakt beeld: de app zegt dat er ook bij.
//
// Vereiste secret in Supabase:  OPENAI_API_KEY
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
const MODEL = "gpt-image-2.6-sunburst";
const KWALITEIT = "high";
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

// De sleutel van OpenAI. Met de hand ingevuld op een telefoon gaat er snel iets
// mis: een kleine letter, een spatie erachter, of een heel voorbeeld geplakt in
// plaats van alleen de sleutel. Dan halen we de sleutel eruit.
const SLEUTEL = /sk-[\w-]{20,}/;
// Een fouttekst kan de sleutel bevatten: nooit zo in de logs of naar de app.
const veilig = (t: unknown) => String(t || "").replace(/sk-[\w*.-]+/g, "[sleutel]").replace(/header value:[\s\S]*/i, "header value").slice(0, 200);
const schoon = (n: string) => n.trim().toUpperCase().replace(/[^A-Z]+/g, "_");
function openaiSleutel() {
  const alle = Deno.env.toObject();
  const naam = Object.keys(alle).find((n) => n === "OPENAI_API_KEY" && alle[n].trim())
    || Object.keys(alle).find((n) => ["OPENAI_API_KEY", "OPENAI_KEY", "OPEN_AI_API_KEY", "CHATGPT_API_KEY"].includes(schoon(n)) && alle[n].trim());
  if (!naam) return "";
  const w = alle[naam].trim().replace(/^["']|["']$/g, "");
  return (w.match(SLEUTEL) || [])[0] || (/^[\x21-\x7e]+$/.test(w) ? w : "");
}
// Bij het opstarten in de logs: staat hij erin? Nooit de sleutel zelf, en ook
// geen onbekende namen, want misschien is de sleutel als naam ingevuld.
{
  const namen = Object.keys(Deno.env.toObject());
  console.log("sleutel gevonden:", !!openaiSleutel(),
    "| lijkt erop:", namen.filter((n) => /^[A-Za-z_ ]{1,30}$/.test(n) && /open_?ai|chatgpt/i.test(n)).join(", ") || "niets",
    "| sleutel als naam ingevuld:", namen.some((n) => /^sk[-_]/.test(n)));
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
    return { image_url: "data:image/jpeg;base64," + base64(new Uint8Array(await r.arrayBuffer())) };
  }

  try {
    if (!(await isJet())) {
      await new Promise((ok) => setTimeout(ok, 500));
      return antwoord({ fout: "Geen toegang." }, 401);
    }
    const sleutel = openaiSleutel();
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
    if (!sleutel) return antwoord({ fout: "De sleutel van OpenAI staat er nog niet goed in." }, 503);
    const mag = (p: unknown): p is string => typeof p === "string" && PAD.test(p);
    if (!mag(v.gezicht) || !mag(v.lijf)) return antwoord({ fout: "Kies eerst twee foto's van jezelf." }, 400);
    const stukken = (Array.isArray(v.stukken) ? v.stukken : []).slice(0, MAX_STUKKEN)
      .map((s) => ({ pad: mag(s?.pad) ? s.pad as string : "", wat: String(s?.wat || "").replace(/\s+/g, " ").slice(0, 160) })).filter((s) => s.wat);
    if (!stukken.length) return antwoord({ fout: "Deze look is leeg." }, 400);

    const [gezicht, lijf, ...kleding] = await Promise.all([beeld(v.gezicht, false), beeld(v.lijf, false), ...stukken.map((s) => s.pad ? beeld(s.pad, true) : null)]);
    if (!gezicht || !lijf) return antwoord({ fout: "Je eigen foto kon ik niet openen. Kies hem opnieuw." }, 400);

    // De beelden gaan los van de tekst mee: in de tekst staat welk nummer wat is.
    const images = [gezicht, lijf];
    const lijst = stukken.map((s, n) => kleding[n] ? `- Image ${images.push(kleding[n]!)}: ${s.wat}` : `- No photo: ${s.wat}`);
    // Bij het proefbeeld werd haar gezicht gladder, haar figuur smaller en een
    // glad gebreid jasje grof geweven. Vandaar de nadruk op die drie dingen.
    const prompt = `Make one photorealistic full-length photo of the adult woman in images 1 and 2, wearing the outfit below. It should look like an unretouched photo.

Image 1 is her face. Image 2 is the same woman head to toe: use it for her height, build and proportions, and ignore the clothes in it.

Do not change who she is:
- Face: same features, age, smile, eye colour, expression lines and natural skin texture with visible pores. Do not smooth, retouch, slim or make her younger.
- Hair: same colour, length and parting.
- Body: same width of shoulders, waist, hips, arms and legs as in image 2. Do not make her slimmer, taller or longer-legged.

She wears exactly these items, worn the way they are meant to be and layered logically:
${lijst.join("\n")}

In an item photo only the garment counts, not the person, hanger or background. Copy each garment's fabric literally: a smooth fine knit stays smooth, never turned into tweed, boucle or a coarser weave. Keep exact colour, wash, print, buttons, pockets, length and fit. Add no other clothes, bags or jewellery.

She stands relaxed, camera at chest height, whole body and shoes in frame with a little space around her. Plain light warm-grey background, soft daylight. No text or logos that are not on the garments.`;
    const r = await fetch("https://api.openai.com/v1/images/edits", {
      method: "POST", signal: AbortSignal.timeout(140_000),
      headers: { Authorization: `Bearer ${sleutel}`, "Content-Type": "application/json" },
      // store: false, zodat OpenAI het beeld niet bewaart om op door te gaan.
      body: JSON.stringify({ model: MODEL, prompt, images, size: "1024x1536", quality: KWALITEIT, output_format: "jpeg", output_compression: 92, store: false }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      const m = veilig(d?.error?.message), code = String(d?.error?.code || d?.error?.type || "").slice(0, 60);
      console.error("openai", r.status, code, m);
      if (/verif/i.test(m)) return antwoord({ fout: "OpenAI wil eerst weten wie je bent. Rond dat af bij je instellingen van OpenAI." }, 502);
      if (/quota|billing|credit/i.test(code + m)) return antwoord({ fout: "Je tegoed bij OpenAI is op, of betalen staat nog niet aan." }, 502);
      if (r.status === 401 || /api.key/i.test(code)) return antwoord({ fout: "OpenAI herkent de sleutel niet. Kijk of hij goed geplakt is." }, 502);
      if (/moderation|safety/i.test(code + m)) return antwoord({ fout: "OpenAI wilde dit beeld niet maken. Probeer het nog eens, of kies een andere foto van jezelf." }, 502);
      if (r.status === 429) return antwoord({ fout: "OpenAI heeft het even te druk. Probeer het over een minuut nog eens." }, 502);
      return antwoord({ fout: `OpenAI gaf een fout (${r.status}). ${m}` }, 502);
    }
    // Wat kostte het echt? Dollar per miljoen: tekst 5, beeld erin 8, beeld eruit 30.
    const u = d.usage || {}, erin = u.input_tokens_details || {};
    console.log("kosten in dollarcent:", (((erin.text_tokens || 0) * 5 + (erin.image_tokens || 0) * 8 + (u.output_tokens || 0) * 30) / 1e4).toFixed(1),
      "| beelden erin:", images.length, erin.image_tokens, "| eruit:", u.output_tokens);
    const uit = d.data?.[0]?.b64_json as string | undefined;
    if (!uit) return antwoord({ fout: "OpenAI maakte er geen beeld van. Probeer het nog eens." }, 502);
    if (v.nr) {
      const b = Uint8Array.from(atob(uit), (c) => c.charCodeAt(0));
      const w = await fetch(klaargelegd(v.nr), { method: "POST", headers: { ...koppen, "Content-Type": "image/jpeg" }, body: b }).catch(() => null);
      if (!w?.ok) console.error("klaarleggen lukte niet", w?.status);
    }
    return antwoord({ beeld: "data:image/jpeg;base64," + uit });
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
