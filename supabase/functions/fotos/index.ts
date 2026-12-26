// fotos — de enige deur naar de afgesloten fotomap (bucket stijlstudio-fotos).
//
// De map is niet openbaar en heeft geen beleid: alleen deze functie kan erbij.
// Jet (ingelogd, of met haar wachtwoord) mag bij alles. Lauren mag met haar
// eigen wachtwoord alleen bij griette-lauren/. Je krijgt tijdelijke links, die
// na drie dagen vanzelf verlopen.
//
// Per foto staan er twee bestanden: <pad>.jpg (groot) en <pad>.k.jpg (klein).
//   {actie: "links"}                          → {links: {pad: [groot, klein]}}
//   {actie: "bewaar", pad, groot, klein}      → {pad, link: [groot, klein]}
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-griette-wachtwoord",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const BUCKET = "stijlstudio-fotos";
const GELDIG = 3 * 24 * 3600;
const LAUREN = "griette-lauren";
const MAPPEN = ["griette-wardrobe", "griette-wardrobe/griette-wardrobe", "griette-kaarten", "griette-inspiratie", "griette-inspo", "griette-item-extra", "griette-kennis", LAUREN];
const MAX = 6 * 1024 * 1024;

const antwoord = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
function gelijk(a: string, b: string) {
  if (!a || a.length !== b.length) return false;
  let verschil = 0;
  for (let i = 0; i < a.length; i++) verschil |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return verschil === 0;
}
// Een data-url van een jpeg wordt bytes; al het andere wordt null.
function bytes(d: unknown) {
  const m = typeof d === "string" && d.length < MAX * 1.4 && d.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return null;
  let b: Uint8Array;
  try { b = Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0)); } catch { return null; }
  return b.length <= MAX && b[0] === 0xff && b[1] === 0xd8 ? b : null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return antwoord({ fout: "alleen POST" }, 405);
  let vraag: Record<string, unknown>;
  try { vraag = (await req.json()) || {}; } catch { return antwoord({ fout: "onleesbare aanvraag" }, 400); }

  const url = Deno.env.get("SUPABASE_URL");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !service) return antwoord({ fout: "opslag niet bereikbaar" }, 500);
  const koppen = { apikey: service, Authorization: `Bearer ${service}` };
  const json = { ...koppen, "Content-Type": "application/json" };

  async function rij(kolommen: string) {
    const r = await fetch(`${url}/rest/v1/stijlstudio_data?key=eq.stijlstudio-v2&select=${kolommen}&limit=1`, { headers: koppen });
    if (!r.ok) throw new Error("lezen mislukte");
    return (await r.json())?.[0];
  }
  // Wie ben je? "jet", "lauren" of niemand.
  async function wie() {
    if (gelijk(String(req.headers.get("x-griette-wachtwoord") || ""), Deno.env.get("GRIETTE_PRIVE_WACHTWOORD") || "")) return "jet";
    const token = (req.headers.get("authorization") || "").replace(/^Bearer /i, "");
    if (token) {
      const r = await fetch(`${url}/auth/v1/user`, { headers: { apikey: service!, Authorization: `Bearer ${token}` } });
      const u = r.ok ? await r.json() : null;
      // Een account is niet genoeg: het moet dat van de eigenaar van de kast zijn.
      if (u?.id && u.id === (await rij("user_id"))?.user_id) return "jet";
      return null;
    }
    const schoon = (w: unknown) => (typeof w === "string" ? w.trim().toLowerCase() : "");
    if (schoon(vraag.lauren)) {
      const staat = JSON.parse((await rij("value"))?.value || "{}");
      if (gelijk(schoon(vraag.lauren), schoon(staat.lauren?.wachtwoord))) return "lauren";
    }
    return null;
  }
  async function teken(paden: string[]) {
    const uit: Record<string, string[]> = {};
    for (let i = 0; i < paden.length; i += 250) {
      const deel = paden.slice(i, i + 250).flatMap((p) => [`${p}.jpg`, `${p}.k.jpg`]);
      const r = await fetch(`${url}/storage/v1/object/sign/${BUCKET}`, { method: "POST", headers: json, body: JSON.stringify({ expiresIn: GELDIG, paths: deel }) });
      if (!r.ok) throw new Error("links maken mislukte");
      const l = await r.json();
      for (let j = 0; j < l.length; j += 2) {
        if (l[j].signedURL && l[j + 1].signedURL) uit[l[j].path.slice(0, -4)] = [l[j], l[j + 1]].map((x) => `${url}/storage/v1${x.signedURL}`);
      }
    }
    return uit;
  }

  try {
    const naam = await wie();
    if (!naam) {
      await new Promise((ok) => setTimeout(ok, 500)); // gokken mag niet snel gaan
      return antwoord({ fout: "Geen toegang tot de foto's." }, 401);
    }
    const mappen = naam === "jet" ? MAPPEN : [LAUREN];

    if (vraag.actie === "links") {
      const paden: string[] = [];
      await Promise.all(mappen.map(async (map) => {
        for (let offset = 0; ; offset += 1000) {
          const r = await fetch(`${url}/storage/v1/object/list/${BUCKET}`, { method: "POST", headers: json, body: JSON.stringify({ prefix: map + "/", limit: 1000, offset, sortBy: { column: "name", order: "asc" } }) });
          if (!r.ok) throw new Error("lijst mislukte");
          const l = await r.json();
          for (const f of l) if (f.id && f.name.endsWith(".jpg") && !f.name.endsWith(".k.jpg")) paden.push(`${map}/${f.name.slice(0, -4)}`);
          if (l.length < 1000) break;
        }
      }));
      return antwoord({ links: await teken(paden) });
    }

    if (vraag.actie === "bewaar") {
      const m = String(vraag.pad || "").match(/^([a-z-]+)\/([A-Za-z0-9_-]{4,120})$/);
      if (!m || !mappen.includes(m[1])) return antwoord({ fout: "daar mag deze foto niet heen" }, 400);
      const groot = bytes(vraag.groot), klein = bytes(vraag.klein);
      if (!groot || !klein) return antwoord({ fout: "deze foto kan ik niet lezen" }, 400);
      // Eerst de kleine: een foto telt pas als de grote er ook staat.
      for (const [eind, b] of [[".k.jpg", klein], [".jpg", groot]] as [string, Uint8Array][]) {
        const r = await fetch(`${url}/storage/v1/object/${BUCKET}/${m[0]}${eind}`, { method: "POST", headers: { ...koppen, "Content-Type": "image/jpeg", "cache-control": "max-age=31536000", "x-upsert": "false" }, body: b });
        if (!r.ok) return antwoord({ fout: "bewaren mislukte" }, 502);
      }
      return antwoord({ pad: m[0], link: (await teken([m[0]]))[m[0]] });
    }
    return antwoord({ fout: "onbekende actie" }, 400);
  } catch {
    return antwoord({ fout: "de fotomap gaf een fout" }, 502);
  }
});
