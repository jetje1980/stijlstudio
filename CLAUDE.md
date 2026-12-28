# Stijl Studio

Persoonlijke stijlapp van Griette op stijlstudio.app (GitHub Pages, geen build-stap).
Taal in code, commentaar en UI: Nederlands, informeel (je/jij).

## Opbouw
- `index.html` + `app/` — de app. ES-modules, geen framework.
  - `app/kleur.js` — kleurfamilies en het herkennen van de kleurmanier (mono, ton-sur-ton, accent, analoog, split, colorblock). Kleurtags per stuk staan in `tint` (`{hex, hex2, toon: warm|koel|neutraal, diepte, kracht: gedempt|zacht|helder, glans, opvallend, zeker}`) en gaan voor op de kleurnaam; ontbreken ze, dan geldt de naam. Koel en warm van dezelfde kleur (`toonBotst()`) is nooit mono of ton-sur-ton en kost punten.
  - `app/vorm.js` — silhouet, stofcontrast en kleurverhouding van een hele look. Rekent de verhouding uit rolvlakken, zodat een inspiratiebeeld en een outfit uit de kast door dezelfde regels gaan.
  - `app/prints.js` — print op print. `printMix(a, b)` geeft `ok` en `rustig`. Rustig (het rapport, blz. 49-52: streep, stip of ruit, één kleurfamilie, weinig contrast) mag altijd in de voorstellen; gedurfd (trend: dierenprint, bloem, camouflage) alleen met `ctx.printMix`. Nooit drie. Een print met bijna geen contrast telt als stof (`bijnaEffen()`, uit `tint`), een set in dezelfde print als één (`printsIn()`).
  - `app/geheel.js` — klopt de look als geheel? `geheel()` geeft kleur (hoeveel je van elke kleur ziet, losse kleurtjes), stijl (sportief of net, `net()`), stof en vorm elk een cijfer van 0 tot 1 en wat er wringt; `geheelKost()` gaat van de score af, het zwakste onderdeel telt dubbel. Een richtlijn, verbiedt nooit iets. `samen()` maakt er de uitleg onder de look van (met kleurbalk).
  - `app/stof.js` — waar het van gemaakt is (`materiaal`, `textuur`, `hals`). `stofDuw()`: wol bij kou, linnen en viscose bij warmte. `stofMix()`: welke stoffen elkaar sterker maken, met de zin voor onder de look; in de code staat per regel of hij van het rapport, stylisten, influencers of onszelf komt. Altijd duwtjes, nooit een verbod; weet hij de stof niet, dan verandert er niets.
  - `app/stijlen.js` — "In de stijl van …" (`#outfits/stijl/<id>`): een look zoals iemand die Jet volgt, uit Jets eigen kast. Het recept staat in `staat.influencers[].recept` (`{naam, kern, prompt, keur, printMix, kenmerken, nooit, draag, tips}`; een eis kan ook op `weer` letten, zodat winter en zomer verschillen; een kenmerk met `deel` (kleur, stof, vorm of stylen) is een patroon: `samen` voor stukken die bij elkaar horen, `look` voor kleurmanier, silhouet, stofcontrast, aantal kleuren en prints. Jet wil patronen als voorkeur, geen strenge lijstjes: gebruik `minder` in plaats van `nooit`, en geen `moet`), dus een nieuwe influencer is gegevens en geen code. Met `ctx.stijl` laat de motor Jets eigen stijlregels los (`losgelaten()` in engine.js, Jets keuze); laagjes en warmte blijven. Zonder stijl geldt alles gewoon. `kiesInStijl()` in ai.js laat de stylist uit de looks van de motor kiezen; waar hij op let staat in `recept.keur`, anders gelden Jets vragen uit ai.js.
  - `app/ingangen.js` — "Of liever…" onder de look van vandaag: drie ingangen die elke dag wisselen (een stijl, een stuk, een kleurrijtje uit `rapport.methoden`), en de looks erachter (`achter()`). `staat.ingangen` telt wat Jet aantikt; dat geeft een klein duwtje, nooit meer. Colorblocking staat er bewust niet bij. Daarboven staat altijd "Speel met deze look" (`speel()`), met drie rijtjes: kleurmanier (hier wel colorblocking, want Jet kiest zelf), sfeer en influencers; kleur en stijl kunnen samen. Het stuk van vandaag blijft vast tot Jet het loszet, een stuk uit "Of liever…" blijft altijd vast. Een sfeer moet echt te zien zijn (`sfeerDragers()` in engine.js); lukt iets niet, dan blijft de look staan en zegt hij dat.
  - `app/draagwijze.js` — hoe je elk stuk draagt (ingestopt, open, over de laars), voor de tekst naar ChatGPT. Een stijl kan eigen zinnen hebben in `recept.draag` (`[{zoek, hoe}]`); Jet kan de tekst in het venster aanpassen.
  - `app/broek-schoen.js` — welke schoen onder welke broek (stylingtheorie, met bronnen). Blokkeert nooit een outfit.
  - `app/engine.js` — de stylist die rekent: rapportregels, sferen, wensen, weer, voorstellen, de look van de dag (`dagLook`: rekent met `staat.getoond`, wat Vandaag al liet zien; nieuw om de dag eerst via `pasNieuw`, dan wat je het langst niet zag, elke dag een andere hoofdkleur, jas en schoenen even rust), wisselen en de tas. Geen AI. `laagVan()` zegt of een stuk basis, midden of buiten is (blazer en bodywarmer = buiten); nooit twee keer buiten. Een dunne jas met `overjas: true` telt bij kou pas mee als winterjas met een dik vest, dikke trui of fleece eronder. Voorstellen komen uit `app.draagbaar()`: je kast zonder wat "(onderweg)" in de naam heeft.
  - `app/leren.js` — de stylist die leert: redenen waarom een look net niet klopt (rekenen, geen AI), en inzichten per gelegenheid (`staat.inzichten`, alleen `status: 'ja'` telt mee in de score, nooit als verbod). `app/tabs/reageer.js` is het gesprek na "Net niet" en de bladzijde Zo snap ik jou. Wat Jet vertelde hoort in de staat, nooit in de code.
  - `app/ai.js` — de enige AI-aanroepen (labels uit een foto, "waarom", spiegelcheck) via de Supabase-functie `claude`.
  - `app/opslag.js` — jouw staat in localStorage, en online bewaren. Ingelogd: rechtstreeks naar `public.stijlstudio_data` met je eigen token (row level security). Anders de oude weg via de functie `griette-prive` met wachtwoord.
  - `app/inloggen.js` — inloggen met een mailtje (magic link), met de hand geschreven: link aanvragen, de sessie uit de adresbalk oppakken, token verversen, uitloggen.
  - `app/kluis.js` — de afgesloten fotomap. In de gegevens staat `kluis:map/naam`; de functie `fotos` geeft er tijdelijke links bij (3 dagen), alleen aan wie binnen is. `foto()` in ui.js vertaalt, ook oude Cloudinary-adressen. Nieuwe foto's altijd via `upload()`, nooit meer naar Cloudinary.
  - `app/slot.js` — het slot op de voordeur. Jets wachtwoord opent alles, Laurens wachtwoord (`staat.lauren.wachtwoord`) alleen haar eigen pagina, via de functie `lauren` (foto's en nieuwe stukken toevoegen, en kiezen: te klein, Vinted, verkocht of weg). Op 127.0.0.1 is er geen slot. Bij de site zelf staat alleen code, niets van Jet.
  - `app/aanmij.js` — "Zie het aan mij": een beeld van Jet in een look, via de functie `aan-mij` (Google, sleutel `GEMINI_API_KEY` als secret bij Supabase). `metMij()` zit in `outfitHtml()`, dus de knop staat overal waar een outfit staat. Alleen als Jet tikt (elk beeld kost geld), één keer per look; `staat.beelden` (`{id: stukken, url, datum}`) en `staat.mij` (`{gezicht, lijf}`). Al je beelden staan op `#outfits/aanmij` ("Zo staat het mij"). Wat nog gemaakt wordt staat in `staat.mijBezig`: de server legt het klaar onder `aan-mij/<nr>.jpg`, en `haalOp()` haalt het op als de app dicht was. Nooit met badkleding, nooit een foto van iemand anders.
  - `app/chatgpt.js` — "Maak in ChatGPT": gratis, zonder sleutel. Zet Jets twee foto's, een plaat met de kleding en de tekst klaar en deelt ze met de ChatGPT-app; versturen doet Jet zelf. Uitweg: alles in één foto, of tekst en foto's los. Een stuk zonder fotolink (net elders toegevoegd) krijgt eerst een verse link; een foto die blijft hangen wordt na 10 seconden opnieuw geprobeerd; lukt het dan niet, dan staat erbij welke. Het beeld gaat met "Voeg je beeld toe" terug naar `staat.beelden`.
  - `app/namaak.js` — "Maak na": bouwt de look van een inspiratiebeeld stuk voor stuk na uit de kast (rekenen, geen AI). `lijktOp()` weegt soort, kleur op het oog, print, stof, vorm en lengte; er komt niets bij wat niet op de foto staat, behalve schoenen, broek of bovenstuk als die ontbreken. Botst de foto met een rapportregel, dan staat hij er toch, met de waarschuwing en eronder een versie die wel mag. Het venster is `app/tabs/namaken.js`; wat Jet of de stylist koos staat per beeld in `inspo[].na`. Een beeld lezen doet Sonnet (`inspoAnalyse()`); `LEES_VERSIE` ophogen biedt "Lees de foto opnieuw" aan. `kiesOpBeeld()` laat de stylist kastfoto's naast het beeld leggen, alleen als Jet tikt.
  - `app/afstyltip.js` — een afstyltip onder elke look zonder eigen tip (Vandaag en bewaarde outfits): `afstylen()` met Jets eigen regels, anders een passende afmaker per lege plek (sieraad, tas, sjaal, muts), plus hoe je het draagt. Een geschreven "Afstylen: …" in de notitie gaat voor.
  - `app/kaart.js` — outfitkaart rechtstreeks op canvas (geen html2canvas).
  - `app/outfitnaam.js` — maakt een herkenbare naam van de stukken in een outfit (voor "Vandaag — …" uit de oude app, eenmalig in main.js; de oude staat in `oudeNaam`).
  - `app/tabs/` — Vandaag en Outfits (allebei in `outfits.js`, eigen knop in de onderbalk; Outfits heeft zoeken op woord en gelegenheden), Kast, Tas, Stijl. `afstylen.js`: "Laat stylen door…" onder een bewaarde outfit: dezelfde kleding, afgestyled zoals een influencer het doet (`afstylen()` in engine.js wisselt alleen schoenen, tas, accessoires en jas); bij een reis uit wat er meegaat (`kofferVan()`), de eigen outfit blijft altijd staan. `plan.js`: plannen (feest, etentje): een map met datum, link, notitie, de tekst van het plan (veilige markdown via `app/markdown.js`, ingeklapt onder "Lees het plan"; plaatjes `![…](kluis:map/naam)` gaan door `foto()`) en afvinklijst; komt op Vandaag als het binnen twee weken is. `lauren.js`: Laurens kleding op `#kast/lauren`, in `staat.lauren.stukken`, los van `app.kast()` en dus nooit in outfits, tassen of tellingen; per stuk `waar` (`vinted`, `verkocht`, `weg` of leeg), `teKlein` en `gekozen` (wie en wanneer), echt wissen kan niet. `beslissen.js`: blijft het, verkleedkast, Vinted, verkocht of weg, op `#kast/beslissen` (`staat.beslissen`, `staat.vinted`, `staat.verkocht`, `staat.weg`); `verplaats()` is de enige plek die een stuk eruit haalt of terugzet. `fotos.js`: extra foto's per stuk (eigen, winkel, spiegelselfie, …) als `{id, url, soort}`, in `staat.items[id].fotos` en bij Lauren op het stuk zelf; geen maximum, `eigen` is wat Vinted nodig heeft. `vinted.js`: wat een advertentie nodig heeft (merk en maat op het stuk, de rest in `staat.items[id].verkoop`: staat, bak, prijs, onder, link, sinds) en wat er nog mist; de app zet zelf niets op Vinted. `dragen.js`: bijhouden wat je draagt (`staat.gedragen`), ook van gisteren, met ongedaan maken; de enige plek die daarin schrijft. `verkleed.js`: de verkleedkast op `#kast/verkleed`: stukken met `verkleed: true`, die `app.kast()` weglaat (dus nooit in voorstellen, tassen of tellingen) en `app.metVerkleed()` wel geeft, voor bewaarde feestlooks. `inspo.js`: inspiratiebeelden (met `map: 'jij'` staan ze in "Hier straal ik": foto's van Jet zelf, met `gelegenheid`; alleen `dag` telt mee in de dagelijkse smaak), de check "klopt dit?", je smaak van nu en "maak na". `influencers.js`: wie Jet volgt op Instagram (`staat.influencers`: `{id: naam, notitie}`), met `van` op een inspiratiebeeld; de notities gaan mee naar de stylist.
- `wrangler.jsonc` + `.assetsignore` — de site bij Cloudflare. In `.assetsignore` staat wat er online komt; een nieuwe map voor de app moet daarbij, anders komt hij niet mee.
- `supabase/` — de edge functions, en in `migraties/` de SQL die met de hand in de SQL-editor gedraaid is (de MCP-weg vroeg om een goedkeuring die niet aankwam).
- De basisgegevens (kast, rapport, kennis, startoutfits) staan niet in de repo maar achter het slot: Supabase `stijlstudio_data`, rij `stijlstudio-basis` (`haalBasis()` in opslag.js). Aanpassen doe je daar; telefoons halen het binnen twaalf uur op. De foto's uit het rapport staan in de fotomap onder `griette-kennis/`. **Zet nooit iets van Jet terug in de repo.**
- `data/` en `rapport/` staan in `.gitignore`. Voor de tests zet `tools/testdata.sh` een kopie klaar uit de geschiedenis.
- De oude app (`griette.html`, `outfitkaart.html`, …) is weg; terug te halen uit commit `8cc14e0`. `tools/dump-oud.js` heeft hem nodig.

## Regels
- Rangorde: stijlrapport > stylingtheorie > trends/tips (die altijd met label).
- Rekenwerk in de engine, niet in de AI. AI alleen waar je moet kijken of formuleren.
- Een outfit die een rapportregel breekt (wijd op wijd, twee drukke prints, …) wordt nooit voorgesteld. Uitzonderingen: Jet koos zelf voor de stijl van een influencer, of tikte op "Maak na" (dan met waarschuwing).

## Na elke wijziging
- `python3 tools/versie.py` — nieuw versienummer en importmap in index.html, anders blijven telefoons oude code draaien.

## Testen
- Eerst één keer `tools/testdata.sh`, anders missen de tests `data/`.
- `node tests/engine.test.mjs` — de motor op de echte kast.
- `node tests/app.test.cjs` — de hele app in Chromium (Playwright), offline.
- `node tests/tas-onthoud.test.cjs` — de tas blijft staan na opnieuw openen; datum schuift goed mee.
- `node tests/tas-kies.test.cjs` — "Ik kies uit mijn stukken": opties per moment, compact kiezen, extra outfits, tas vastzetten en tijdens het weekend wisselen.
- `node tests/ai.test.cjs` — de AI-functies met een nagebootste stylist (de echte is offline niet bereikbaar).
- `node tests/terugknop.test.cjs` — de terugknop van de telefoon sluit het bovenste venster (`blad()` in ui.js), en twee knoppen op Vandaag.
- `node tests/dragen.test.cjs` — bijhouden wat je draagt: vandaag, gisteren, aanpassen en ongedaan maken.
- `node tests/sync.test.cjs` — koppelen met een wachtwoord overschrijft de opslag niet zonder dat je kiest.
- `node tests/item-fotos.test.cjs` — meer foto's bij een stuk (eigen, winkel, spiegelselfie, …), in jouw kast en bij Lauren.
- `node tests/hele-kast.test.mjs` — de look van de dag laat je hele kast langskomen: elke dag een ander stuk centraal, niets wat onderweg is, sets samen.
- `node tests/afwisseling.test.cjs` — Vandaag onthoudt wat je zag: nieuw eerst, andere kleur dan gisteren, dezelfde look bij opnieuw openen.
- `node tests/ingangen.test.cjs` — "Of liever…": een stijl, stuk of kleur aantikken, de volgende, nee, terug en andere drie.
- `node tests/kleurtags-formulier.test.cjs` — tags blijven bij bewaren, en vervallen als je zelf een andere kleur kiest.
- `node tests/ondertoon.test.mjs` — warm en koel: geen ton-sur-ton, wel een uitleg, en rekenen zoals eerst zonder tags.
- `node tests/prints.test.mjs` — print op print: rustig altijd, gedurfd alleen met de knop, drie nooit.
- `node tests/stof.test.mjs` — het materiaal telt mee: warmte, hoge hals en stoffen mixen.
- `node tests/geheel.test.mjs` — de look als geheel: kleurverdeling, stijl, stof en vorm samen.
- `node tests/broek-schoen.test.mjs` — welke schoen onder welke broek, op de echte kast.
- `node tests/namaken.test.mjs` — silhouet, stof en kleurverhouding van een beeld namaken uit de kast.
- `node tests/stylingfotos.test.cjs` — je eigen stylingfoto's gaan mee naar de stylist, met de kosten erbij en een schakelaar.
- `node tests/namaken-exact.test.mjs` — "maak na" vindt het stuk dat je écht hebt, en zegt het als er iets uitvalt.
- `node tests/inloggen.test.cjs` — inloggen met een mailtje: link aanvragen, terugkomen, verversen, uitloggen.
- `node tests/laarzen-weer.test.mjs` — hoge laarzen nooit onder een broek, en zonder weer rekenen met de maand.
- `node tests/overjas.test.mjs` — een dunne jas bij kou: alleen over een dik vest of fleece, nooit twee jassen.
- `node tests/outfit-overzicht.test.cjs` — je ⭐-outfits, rondjes van 10 en het archief voor voorbije reizen.
- `node tests/lauren.test.cjs` — Laurens pagina: toevoegen, maat, te klein, Vinted, verkocht, weg en weer terug, en nooit in jouw kast.
- `node tests/beslissen.test.cjs` — kiezen tussen kast, Vinted, verkocht en weg, ook vanuit de kast, en weer terug.
- `node tests/vinted.test.cjs` — de advertentiegegevens bij een Vinted-stuk: aanvullen, wat nog mist, foute invoer, en bewaard na terugzetten.
- `node tests/slot.test.cjs` — het slot: Lauren komt alleen op haar pagina, Jet overal, een fout wachtwoord nergens.
- `node tests/lauren-functie.test.mjs` — de echte functie `lauren`: wat Lauren mag bewaren, en dat Jets gegevens blijven staan.
- `node tests/straal.test.cjs` — "Hier straal ik": foto's van jezelf als inspiratie, per gelegenheid, nooit in je kast.
- `node tests/influencers.test.cjs` — Mijn influencers: toevoegen, screenshots erbij, notitie naar de stylist.
- `node tests/stijl.test.mjs` en `node tests/stijl.test.cjs` — in de stijl van een influencer: de motor, de knop en de stylist die kiest.
- `node tests/afstylen.test.cjs` — "Laat stylen door…": je kleding blijft, op reis alleen wat meegaat, en je eigen look verandert niet.
- `node tests/afstyltip.test.cjs` — een afstyltip op Vandaag en bij een bewaarde outfit, en je eigen tip gaat voor.
- `node tests/verkleed.test.cjs` — de verkleedkast: niet in je kast of voorstellen, wel in je feestlook, toevoegen en terugzetten.
- `node tests/leren.test.mjs` en `node tests/leren.test.cjs` — net niet, nee, en Zo snap ik jou.
- `node tests/kleur-proberen.test.cjs` — Stijl › Kleur: "Probeer" en een rijtje kleuren aantikken zoeken door je hele kast, met waarom het klopt.
- `node tests/aan-mij.test.cjs` en `node tests/aan-mij-functie.test.mjs` — "Zie het aan mij": de knop, je twee foto's, de kaart, en wat er naar Google gaat.
- `node tests/chatgpt.test.cjs` — "Maak in ChatGPT": wat er gedeeld wordt, de uitweg, en het beeld terugzetten.
- `node tests/fotos-functie.test.mjs` — de echte functie `fotos`: wie bij welke foto's mag. `tests/fotomap.cjs` bootst hem na voor de andere tests.
- `node tools/check.mjs` — laadt elke module echt in. `node --check` leest een .js als script en mist daardoor een backtick in een prompttekst, die de string stilletjes afsluit.
