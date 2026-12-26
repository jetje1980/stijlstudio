#!/bin/sh
# Zet data/ klaar voor de tests: de gegevens zoals ze waren toen ze achter het
# slot gingen, uit de geschiedenis van deze repo. Komt nooit in git (.gitignore).
# Wat de app gebruikt, staat in Supabase: stijlstudio_data, rij stijlstudio-basis.
set -e
cd "$(dirname "$0")/.."
C=286eadde6bf74ce75e27f6ac098ce91541761d20
git cat-file -e "$C^{commit}" 2>/dev/null || git fetch -q --unshallow origin
git archive "$C" data | tar x
echo "data/ staat klaar"
