# goals

working means: a copied link shows the post in discord and co., from both of x's layouts, and nobody has to report a breakage first.

| part | number | today | target | how to measure |
|---|---|---|---|---|
| **whole project** | things the script needs from x and the preset embed domains that still work | 5 of 5 (2026-12-29) | 5 of 5 | `node tests/canary.js` in xtweaks, count `PASS` on the `x:` and `embed domain:` lines |
| breakage | open github issues reporting something broken | 0 (2026-12-29) | 0 | `gh issue list -R 13c37/xembed --state open` |
| copy in xtweaks | canary sync check for this script | 1 of 1 (2026-12-29) | 1 of 1 | `node tests/canary.js` in xtweaks, line `in sync with xembed` |
| live check | ways of copying that give a link which embeds | not measured, needs a pass in a real browser on both layouts | all, before each release | released version in violentmonkey, copy each way and paste into discord |
