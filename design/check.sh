#!/bin/sh
# design/check.sh — the design spec's gate. Run it from anywhere:  sh design/check.sh
# It stops at the first failure. All five must pass before a change to design/ is done.
set -e
cd "$(dirname "$0")/.."

node design/render.mjs --check          # styleguide.html and tokens.css match their sources
node design/contrast.mjs --quiet        # every color pairing meets its contrast floor
node design/contrast.mjs --dark --quiet # the same, for dark overrides (none today; kept for a second theme)
node design/icons.mjs --check           # the icon rules match design/icons/
node design/audit.mjs                   # no raw colors, no primitive tokens, every control has a cursor
