# contributing

userscript that makes x's copy link copy an embed link (fixupx, fxtwitter, vxtwitter, …); usage and settings in [README.md](README.md), changelog in [CHANGELOG.md](CHANGELOG.md), how it works in [docs/how-it-works.md](docs/how-it-works.md).

## git and prs

- work on a branch, open a pr, squash-merge it (title = pr title), then delete the branch.
- ci (`.github/workflows/tests.yml`) runs `node --check` and the playwright suite on every pr, plus actionlint on the workflows. merge only when it is green.
- pin actions to a commit sha with the version as a comment (`uses: actions/checkout@<sha> # v7.0.1`).
- lasting decisions go into this file or `docs/` in the same pr that makes them.

## writing style: lowercase only

everything written in this repo is lowercase: commit messages, pr titles and bodies, issue and review comments, readmes and other docs, headings.
- this includes names and acronyms: x, twitter, github, discord, ci, pr.
- keep the original case only where changing it would break something: code, identifiers, file names and paths, commands, env vars, urls, ui strings the script shows (`Copy embed link`), and anything inside `backticks` or code blocks.
- commits: conventional commits, lowercase subject, e.g. `fix(menu): find copy link in the new share menu`.

## repo-specific rules

### build

- never edit `xembed.user.js`: it is built from [xtweaks](https://github.com/13c37/xtweaks) (`src/core.js`, `src/modules/embed.js`, header with `@version` in `src/singles/xembed.js`). with both repos next to each other, run `node build.js xembed ../xembed/xembed.user.js` in xtweaks and commit the result here.
- a fix is one pr per repo, the xtweaks one is merged first. changelog, docs and this repo's suite are edited here.

### tests

- run `python tests/suite.py` and `python tests/nav_suite.py` (all pass) before every push (setup in [tests/README.md](tests/README.md)).
- a bug fix comes with a check that fails without it; new behaviour comes with checks. the fixtures copy how x builds its pages: when x changes its markup, change the fixture first.
- the suite cannot see the real x: check user-facing changes in the real browser on both layouts before merging (see testing setup).

### releases

- every user-facing change bumps `@version` in the userscript header and adds a `## <version>` entry at the top of [CHANGELOG.md](CHANGELOG.md), in the same commit. userscript managers update from the raw github url (`@updateURL`), so a merge to `main` is a release.
- the changelog lists user-facing changes only, in plain words; no refactors, tests or ci.
- `.github/workflows/release.yml` turns a new `@version` on `main` into tag `v<version>` and a github release with that changelog entry as notes and the script attached. never tag or release by hand; a push without a version bump releases nothing.

### greasy fork

published as [script 610190](https://greasyfork.org/en/scripts/610190-xembed). it syncs automatically from `https://raw.githubusercontent.com/13c37/xembed/main/xembed.user.js`, so a merged version bump reaches greasy fork without manual steps. the additional info syncs from `https://raw.githubusercontent.com/13c37/xembed/main/GREASYFORK.md`; update that file when user-facing text changes. the push webhook syncs both files on every push to `main`, so a change to `GREASYFORK.md` alone needs no version bump.

### embed domains

- default is vxtwitter.com (since 1.0.4: fxembed's discord embeds broke in december 2026); fixupx.com and o.fixupx.com stay as presets. presets are only domains of maintained services; aliases that just redirect (fixvx.com) or joke domains stay out, a custom domain covers them.
- link shape: `https://<domain>/<user>/status/<id>`, plus `/photo/<n>` from the photo viewer. both fxembed and vxtwitter accept it. x's tracking query is dropped.
- xtweaks' weekly [live canary](https://github.com/13c37/xtweaks/blob/main/tests/README.md#live-canary) fetches `https://<domain>/jack/status/20` as discordbot from each preset, expects the post text in `og:description` and opens an issue in xtweaks when one fails.
- when a service dies or stops embedding: take its domain out of `DOMAINS` (or change `DEFAULTS.domain` if it was the default), bump `@version`, and add a changelog line. users who had picked it fall back to the default on their own (test `D4`). a new preset needs the same probe to pass first.

### demo

the demo is one film in two cuts, made like xtweaks' (same post, look and rules, see its [contributing](https://github.com/13c37/xtweaks/blob/main/CONTRIBUTING.md#demo)): `docs/demo.webp` (16:9, 960 px) and `docs/demo-phone.webp` (4:5, for screens up to 560 px and for greasy fork), each with a `-still` for people who turn motion off. it shows the share menu, "copy embed link" and the message that the link is copied. replace all four files together and keep each under 5 mb. `docs/settings.webp` is a real capture of the panel (dark theme, default settings). re-capture when the visible ui changes; no mock pages.

### x's two layouts

x serves the old react native client (`#react-root`, `data-testid`) or the new one (x-web: entry script `abs.twimg.com/x-web/x-web/entry-client*.js`, no `data-testid`). both must keep working. notes and selectors: twOpenOriginalImage's [docs/x-new-ui-notes.md](https://github.com/13c37/twOpenOriginalImage/blob/main/docs/x-new-ui-notes.md); how xembed finds the share menu and the post: [docs/how-it-works.md](docs/how-it-works.md).

### testing setup

maintainer: violentmonkey on helium (chromium, windows), 1440p at 125 % and 1080p, dark and light themes.

### related

- [xsave](https://github.com/13c37/xsave) (media downloads) and [twOpenOriginalImage](https://github.com/13c37/twOpenOriginalImage) (original-size images) are the sibling userscripts. users often run them together, so none may break another. buttons follow the shared order after share: download (xsave), copy embed (xembed), open image (twOpenOriginalImage).
- [xtweaks](https://github.com/13c37/xtweaks) holds this script's source and bundles the same code as its `embed` module; how a fix moves: xtweaks' [contributing](https://github.com/13c37/xtweaks/blob/main/CONTRIBUTING.md#fixes-between-xtweaks-and-the-single-scripts).
- all of the author's userscripts (xembed, xsave, twOpenOriginalImage, xtweaks, [xshadow](https://github.com/13c37/xshadow), [streamtweaks](https://github.com/13c37/streamtweaks)) talk through one document event, `13c37:settings-open`: opening one settings panel closes the others. the name is a contract: change it in all of them in the same release, never in one.
- the "Scripts" entry in x's more menu is shared by all of the author's x scripts: whichever comes first adds it, a click fires `13c37:settings-menu` and each script adds its row (`data-13c37-settings`, `data-13c37-menu`). the block is the same in every script; contract and reference code: [xtweaks docs/x-ui-rules.md](https://github.com/13c37/xtweaks/blob/main/docs/x-ui-rules.md) rule 10. change it there first, then in every script.
- the settings panel follows the shared layout and behaviour in [xtweaks docs/settings-panel.md](https://github.com/13c37/xtweaks/blob/main/docs/settings-panel.md); change it there first, then in every script.
- where a button or menu hook goes, how it finds its post and how it reports success follow the shared rules in [xtweaks docs/x-ui-rules.md](https://github.com/13c37/xtweaks/blob/main/docs/x-ui-rules.md); change them there first, then in every script.
- x markup changes usually hit all three single scripts and xtweaks. after fixing a selector or layout check here, check whether the siblings need the same fix.
- all four repos follow one shape: readme sections (install, usage, troubleshooting, changelog, credits, license), contributing sections, `tests.yml` and `release.yml`, and the github settings (description style, greasy fork as homepage, topics, the "protect main" ruleset, the greasy fork push webhook). change shared conventions in all four repos together. exception on trial: xembed tries a friendlier readme first (pitch, what you get, install, how to use, faq, settings and troubleshooting folded into `<details>`, changelog in `CHANGELOG.md`; plain bullets with bold lead-ins, no emoji bullets); the other three follow once it's confirmed.
- twOpenOriginalImage's [docs/x-new-ui-notes.md](https://github.com/13c37/twOpenOriginalImage/blob/main/docs/x-new-ui-notes.md) is the shared reference on x's layouts for all four scripts; add findings from xembed work there, not here.
