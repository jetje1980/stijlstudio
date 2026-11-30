# Family Crazy Adventskalender

Digitale adventskalender voor gezinnen, op adventscalender.app. Eigenaar: Griëtte (Vonck Communicatie). Mede-beheerder: Duurt.
Taal in code, commentaar en app: Nederlands, informeel (je/jij). Toon van de inhoud: kort en hard, mild voor kinderen onder 13.

## Opbouw
- `kalender.html` is de bron; `python3 bouw.py` maakt er `index.html` van. Na elke wijziging opnieuw bouwen.
- `films/` filmpjes, `kamers/` kamertjes. Beeld is nu gemaakt van winkelfoto's: alleen voor eigen gebruik, niet voor verkoop.
- `supabase/advent/index.ts` is de serverfunctie (Supabase-project family-crazy-advent). Wijzigingen daar worden apart gedeployed.
- Meldingen: `sw.js` (alleen push, geen cache). VAPID-sleutels en het cron-geheim staan in tabel `advent_geheim` (RLS aan, geen policies), nooit in de repo. pg_cron-taak `advent-dagmelding` stuurt 1-26 december om 07:05.
- `#gast` is de rondleiding met een verzonnen gezin; `Bekijk als` in het beheer is meekijken zonder opslaan.
- Beheer: tabbladen Planning / Post & wensen / Gezin / Extra. Planning = planbord (dagen × personen); tik = bewerken in een venster, vasthouden en slepen = verplaatsen.

## Vaste regels
- Persoonsgegevens, foto's en video's van het gezin komen nooit in deze repo; alleen in Supabase (database of kluis `advent-media`).
- Elke wijziging die gegevens raakt, gaat langs de skill `privacy-bewaker`.
- Inloggen: één huiswachtwoord per toestel (hash in `advent_geheim`, naam `huis_hash`), daarna op je naam tikken. Via het huis heb je nooit beheerrechten; beheer alleen via de persoonlijke beheerderslink.
- Gezinsleden zien hun eigen raampjes tot en met vandaag. Die van een ander pas als die het zelf heeft geopend (keuze van Griëtte); nooit toekomstige. Die controle zit in de serverfunctie (`magZien`), niet alleen in de app.
- Geen tracking, geen externe scripts of fonts behalve Google Fonts zonder dat de privacy-bewaker het heeft getoetst.
- Agents in `.claude/agents/` bereiden voor en controleren; Griëtte beslist.
- Kerstdiner (menu, taken, wensen, meenemen) staat uit via `KERSTDINER = false` in kalender.html; later terug met een poll.
- Spelletjes: `OPENMAKEN` (gewoon openmaken) en `ONTGRENDEL` (eerst spelen). Het planbord toont per kaartje welk spelletje het is.
- Home: mededelingen (`mededeling`), blokken op de home (inhoud met `home:true`, ook Santapost), de kerstboom (`boom`, ieder zijn eigen slinger) en 'Kijk bij de anderen'.
- Filmpjes hebben geen tekst meer erin; teksten staan eronder in de app.
