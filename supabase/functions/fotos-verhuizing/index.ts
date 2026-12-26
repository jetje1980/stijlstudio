// fotos-verhuizing — eenmalig: kopieert de foto's van Cloudinary naar de
// afgesloten map. Wist niets en geeft alleen aantallen terug. Wat er al staat,
// slaat hij over, dus nog eens draaien kan geen kwaad. Na de verhuizing weg.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const BUCKET = "stijlstudio-fotos";
const BRON = "https://res.cloudinary.com/dhggari0g/image/upload/";

Deno.serve(async () => {
  const url = Deno.env.get("SUPABASE_URL"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const koppen = { apikey: service!, Authorization: `Bearer ${service}` };
  const start = Date.now();
  const teksten = await Promise.all([
    fetch(`${url}/rest/v1/stijlstudio_data?key=eq.stijlstudio-v2&select=value`, { headers: koppen }).then((r) => r.json()).then((r) => r[0].value as string),
    ...["kast", "outfits", "kennis"].map((n) => fetch(`https://raw.githubusercontent.com/jetje1980/stijlstudio/65c17fd/data/${n}.json`).then((r) => { if (!r.ok) throw new Error(n); return r.text(); })),
  ]);
  const paden = [...new Set(teksten.flatMap((t) => [...t.matchAll(/res\.cloudinary\.com\/dhggari0g\/image\/upload\/(?:v\d+\/)?([^"\\\s)]+)/g)].map((m) => m[1].replace(/\.(jpe?g|png|webp|heic)$/i, ""))))]
    .filter((p) => p.startsWith("griette-") && !p.startsWith("griette-plannen/"));
  let klaar = 0, nieuw = 0; const mis: string[] = [];
  async function een(pad: string) {
    const kop = await fetch(`${url}/storage/v1/object/info/${BUCKET}/${pad}.jpg`, { headers: koppen });
    await kop.body?.cancel();
    if (kop.ok) { klaar++; return; }
    for (const [eind, t] of [[".k.jpg", "c_limit,w_500,h_700,q_80,b_white,f_jpg"], [".jpg", "c_limit,w_2000,h_2000,q_90,b_white,f_jpg"]]) {
      const r = await fetch(`${BRON}${t}/${pad}`);
      const b = r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
      if (!b || b[0] !== 0xff || b[1] !== 0xd8) { mis.push(`${pad} ${r.status}`); return; }
      const w = await fetch(`${url}/storage/v1/object/${BUCKET}/${pad}${eind}`, { method: "POST", headers: { ...koppen, "Content-Type": "image/jpeg", "cache-control": "max-age=31536000", "x-upsert": "true" }, body: b });
      if (!w.ok) { mis.push(`${pad} bewaren ${w.status}`); return; }
      await w.body?.cancel();
    }
    klaar++; nieuw++;
  }
  const rij = [...paden];
  await Promise.all(Array.from({ length: 5 }, async () => { while (rij.length && Date.now() - start < 100000) await een(rij.shift()!); }));
  return new Response(JSON.stringify({ totaal: paden.length, klaar, nieuw, over: rij.length, mis }), { headers: { "Content-Type": "application/json" } });
});
