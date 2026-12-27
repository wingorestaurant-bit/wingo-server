# Wing-O Wrapped video

A 19 second vertical film made with HyperFrames. Only `data.js` changes: it holds the numbers from `/wrapped-admin`
(tap "Copy the numbers" there for a new year). Flavour photos are copied
from `public/images/sauces` into `assets`. `cm` is the length of a wing used for the "line them up" scene (an estimate, so it says "about").

Render: `node .claude/skills/hyperframes/scripts/plugin-cli.mjs --cli-version 0.10.77 render --output out.mp4` from this folder,
with `HYPERFRAMES_BROWSER_PATH=/opt/pw-browsers/chromium` in the cloud sessions.
