# xembed

[![greasy fork version](https://img.shields.io/greasyfork/v/610190?label=greasy%20fork)](https://greasyfork.org/en/scripts/610190-xembed)
[![greasy fork installs](https://img.shields.io/greasyfork/dt/610190?label=installs)](https://greasyfork.org/en/scripts/610190-xembed)
[![license: mit](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

copy x (twitter) links as embed links that actually show the post in discord, telegram and co: **copy link** in x's share menu copies `https://vxtwitter.com/user/status/123` instead of `https://x.com/user/status/123?s=46&t=…`. works on the new x layout (x-web) and the old one.

![demo: share menu, copy embed link, the fixupx.com link is copied](docs/demo.webp)

<sub>demo artwork: [@hex_termina](https://x.com/hex_termina), [@shockyoupan](https://x.com/shockyoupan).</sub>

- **share menu**: x's **copy link** becomes **copy embed link**, same place, same click
- **any domain**: vxtwitter.com (default), fixupx.com, o.fixupx.com, or your own (e.g. `g.fixupx.com` for a gallery embed, `d.fixupx.com` for the bare media)
- **ctrl + c on a focused post**: select a post with `j` / `k` or a click, nothing highlighted, press `ctrl + c` (`cmd + c` on mac)
- **photo viewer**: copying from the fullscreen photo view links that photo (`/photo/2`), optional
- **quoted posts**: copying a post that quotes another copies the outer post
- **optional copy button** next to share, matching x's own icons
- **clean links**: x's tracking parameters (`?s=`, `&t=`) are dropped
- **toast** after copying, saying which domain was used (can be turned off)

## install

1. install a userscript manager: [violentmonkey](https://violentmonkey.github.io/), [tampermonkey](https://www.tampermonkey.net/) or [scriptcat](https://docs.scriptcat.org/en/).
2. chrome / edge only: open `chrome://extensions` (or `edge://extensions`), open your manager's **details** and enable **allow user scripts** (on older versions: turn on **developer mode** instead). without this, manifest v3 browsers don't run userscripts.
3. install the script from **[greasy fork](https://greasyfork.org/en/scripts/610190-xembed)** or from the [latest github release](https://github.com/13c37/xembed/releases/latest/download/xembed.user.js), published automatically for every version ([all releases](https://github.com/13c37/xembed/releases)), then reload x.com.

updates arrive automatically through your userscript manager.

want the download button and the photo viewer too? [xtweaks](https://github.com/13c37/xtweaks) has xembed, xsave and twOpenOriginalImage in one script, with a switch each. if both are installed, xtweaks leaves embed links to xembed, so nothing runs twice.

## usage

share → **copy embed link** on any post, then paste it into discord. how it works inside: [docs/how-it-works.md](docs/how-it-works.md).

settings: userscript manager menu on x.com → **settings**. the panel follows x's light / dark theme, and opening it closes the settings panels of [xsave](https://github.com/13c37/xsave) and [twOpenOriginalImage](https://github.com/13c37/twOpenOriginalImage) (and vice versa) so they never stack. changes save as you make them, **reset to defaults** asks once more before it resets, and `esc` closes it.

| setting | default | what it does |
|---|---|---|
| embed domain | vxtwitter.com | the domain links are copied with: vxtwitter.com ([vxtwitter](https://github.com/dylanpdx/BetterTwitFix)), fixupx.com, o.fixupx.com (old embed) ([fxembed](https://github.com/FxEmbed/FxEmbed)) or custom |
| custom domain | empty | used when embed domain is custom. a pasted url is cut down to its host; anything that isn't a host name falls back to vxtwitter.com |
| keep the photo number | on | from the photo viewer, link `/photo/n` so discord shows that photo |
| share menu: copy link | on | turns x's copy link into copy embed link |
| copy button next to share | off | one extra button in every post's action bar |
| ctrl + c on a focused post | on | copies the focused post's embed link when no text is selected |
| show a message after copying | on | the toast |

which domain: vxtwitter.com and fixvx.com are one service ([vxtwitter](https://github.com/dylanpdx/BetterTwitFix)); fixupx.com, fxtwitter.com and twittpr.com are another ([fxembed](https://github.com/FxEmbed/FxEmbed)), with [url modifiers](https://docs.fxembed.com/guide/url-modifiers/) like `o.` (old embed), `g.` (gallery), `d.` (media only), `m.` (mosaic), `t.` (text only), `i.` (telegram instant view) and translation (`/en` at the end). vxtwitter.com is the default because fxembed's discord embeds broke in december 2026 ([FxEmbed#2847](https://github.com/FxEmbed/FxEmbed/issues/2847)); `o.fixupx.com` still embeds there. when one service has an outage, switch to the other.

## troubleshooting

- **copy link still copies x.com**: the script isn't running. check that it is enabled for x.com in the manager and, on chrome / edge, that **allow user scripts** is on (install step 2).
- **the menu says copy link, but the pasted link is an embed link**: x changed its menu markup or shows it in a language the script doesn't recognise. the clipboard fallback still rewrites the link; please open an issue with your x language so the label can follow.
- **discord shows no preview**: the embed service may be down. switch the embed domain (vxtwitter.com ↔ fixupx.com or o.fixupx.com) in the settings.
- **two toasts or two buttons**: two copies of the script are installed; a second copy of xembed stays inactive, but other embed-link extensions (twitembed, fxtwitter link rewrite, …) should be removed.
- **debug**: open devtools (`f12`) → console and filter for `[xembed]`.

## changelog

### 1.0.6

- the copy embed button sits after xsave's download button, so the row reads download, copy embed, open image whichever scripts run
- a share without a post behind it (a profile's share) keeps x's own copy link; no button where no post resolves
- ctrl + c in any of x's media viewers copies the post from the address, not only on `/photo/n` and `/video/n`
- x-web posts without an inner article resolve through their wrapper
- ctrl + c leaves x's own layers alone: a post under an open menu or dialog, or a dialog that isn't a media viewer (likes, report), keeps x's ctrl + c

### 1.0.5

- settings panel, new layout shared by all 13c37 scripts: name (links to github) and version top left, close top right; reset to defaults bottom left, maintained by 13c37 bottom right
- changes save as you make them, no save button anymore. reset asks once more before it resets
- solid header and footer, a bit wider (600px), taller rows, keyboard focus stays in the panel; on small screens it fills the screen and fields sit under their label

### 1.0.4

- embed domain: vxtwitter.com is the new default, since fxembed's discord embeds are broken right now. new preset o.fixupx.com (fxembed's old embed, still works in discord). fxtwitter.com is gone from the list (same service as fixupx.com); if you had picked it, links switch to vxtwitter.com.

### 1.0.3

- settings: the header says "by 13c37" with a link to the repo, and "reset to defaults" is red

### 1.0.2

- settings: the panel follows x's theme while it is open (dark ↔ light), on both layouts.

### 1.0.1

- more robust: if an embed service ever shuts down and its domain is taken out of the list, links switch to fixupx.com instead of the dead domain.

### 1.0.0

- first version: copy embed link in the share menu, ctrl + c on a focused post, optional copy button, photo viewer links, domain setting, toast; old and new x layout

## credits

- **13c37** — author
- feature set inspired by the [twitembed](https://chromewebstore.google.com/detail/twitembed/iadammlbhfcjhbmeeeegdhljoojdhfea) and [vx twitter](https://addons.mozilla.org/en-US/firefox/addon/vx-twitter/) browser extensions (no code taken)
- the embeds themselves are made by [fxembed](https://github.com/FxEmbed/FxEmbed) and [bettertwitfix](https://github.com/dylanpdx/BetterTwitFix)

## license

[mit](LICENSE).
