// Elke module echt inladen. `node --check` leest een .js als script en mist
// daardoor een fout in een template literal — zoals een backtick in een
// prompttekst, die de string stilletjes afsluit. Dit vangt dat wel.
import { readdirSync } from 'node:fs';
const mappen = ['app', 'app/tabs'];
let fout = 0;
for (const map of mappen) {
  for (const naam of readdirSync(map).filter(n => n.endsWith('.js'))) {
    const pad = `../${map}/${naam}`;
    try { await import(pad); process.stdout.write(`ok   ${map}/${naam}\n`); }
    catch (e) {
      // Een module die de pagina aanraakt (main.js) kan hier niet draaien,
      // maar is wel goed geparseerd: dat is geen fout. Een SyntaxError wel.
      if (e instanceof ReferenceError || /is not defined/.test(e.message)) {
        process.stdout.write(`ok   ${map}/${naam} (leest goed; heeft een browser nodig om te draaien)\n`);
        continue;
      }
      fout++;
      process.stdout.write(`FOUT ${map}/${naam}: ${e.message.split('\n')[0]}\n`);
    }
  }
}
console.log(fout ? `\n${fout} module(s) laden niet` : '\nalle modules laden');
process.exit(fout ? 1 : 0);
