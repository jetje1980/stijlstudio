// basis-verhuizing — eenmalig: zet Jets basisgegevens (kast, rapport, kennis,
// outfits) in hun eigen rij achter het slot, en de foto's uit rapport/ en
// data/inspo/ in de afgesloten fotomap. Overschrijft niets wat er al staat en
// geeft alleen aantallen terug. Na de verhuizing weg.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const BRON = "https://raw.githubusercontent.com/jetje1980/stijlstudio/286eadde6bf74ce75e27f6ac098ce91541761d20/";
const BUCKET = "stijlstudio-fotos";
const DELEN = ["kast", "rapport", "kennis", "outfits", "rapport-outfits"];

Deno.serve(async () => {
  const url = Deno.env.get("SUPABASE_URL"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const koppen = { apikey: service!, Authorization: `Bearer ${service}` };
  const haal = async (pad: string) => {
    const r = await fetch(BRON + pad);
    if (!r.ok) throw new Error(`${pad} gaf ${r.status}`);
    return r;
  };
  try {
    const b = Object.fromEntries(await Promise.all(DELEN.map(async (n) => [n, await (await haal(`data/${n}.json`)).json()])));
    const paden: [string, string][] = b.rapport.basis.flatMap((g: { items: { foto: string }[] }) => g.items)
      .map((i: { foto: string }) => [`rapport/${i.foto}.jpg`, `griette-kennis/rapport-${i.foto}`]);
    for (const p of b.kennis.inspiratieplaat) {
      const m = /^data\/inspo\/(.+)\.jpg$/.exec(p.bestand);
      if (!m) continue;
      paden.push([p.bestand, `griette-kennis/${m[1]}`]);
      p.bestand = `kluis:griette-kennis/${m[1]}`;
    }
    let fotos = 0; const mis: string[] = [];
    await Promise.all(paden.map(async ([van, naar]) => {
      const beeld = new Uint8Array(await (await haal(van)).arrayBuffer());
      for (const eind of [".k.jpg", ".jpg"]) {
        const w = await fetch(`${url}/storage/v1/object/${BUCKET}/${naar}${eind}`, { method: "POST", headers: { ...koppen, "Content-Type": "image/jpeg", "cache-control": "max-age=31536000", "x-upsert": "false" }, body: beeld });
        const t = await w.text();
        if (!w.ok && !/duplicate|exists/i.test(t)) { mis.push(`${naar} ${w.status}`); return; }
      }
      fotos++;
    }));
    // De rij hoort bij hetzelfde account als de rest van haar gegevens.
    const eigen = await (await fetch(`${url}/rest/v1/stijlstudio_data?key=eq.stijlstudio-v2&select=user_id`, { headers: koppen })).json();
    const r = await fetch(`${url}/rest/v1/stijlstudio_data`, {
      method: "POST", headers: { ...koppen, "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify({ key: "stijlstudio-basis", value: JSON.stringify(b), user_id: eigen[0].user_id, updated_at: new Date().toISOString() }),
    });
    return Response.json({ stukken: b.kast.length, fotos, van: paden.length, mis, rij: r.status });
  } catch (e) { return Response.json({ fout: (e as Error).message }, { status: 502 }); }
});
