# xembed

**copy x (twitter) links that show the post in discord, telegram and co.** x's **copy link** gives you `https://vxtwitter.com/user/status/123` instead of `https://x.com/user/status/123?s=46&t=…`.

[![greasy fork version](https://img.shields.io/greasyfork/v/610190?label=greasy%20fork)](https://greasyfork.org/en/scripts/610190-xembed)
[![greasy fork installs](https://img.shields.io/greasyfork/dt/610190?label=installs)](https://greasyfork.org/en/scripts/610190-xembed)
[![license: mit](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

<picture>
  <source media="(prefers-reduced-motion: reduce) and (max-width: 560px)" srcset="docs/demo-phone-still.webp">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/demo-still.webp">
  <source media="(max-width: 560px)" srcset="docs/demo-phone.webp">
  <img src="docs/demo.webp" width="960" alt="demo: open the share menu, click copy embed link, the vxtwitter.com link is copied">
</picture>

<sub>demo artwork: [@hex_termina](https://x.com/hex_termina).</sub>

## what you get

- **links that embed:** x's **copy link** becomes **copy embed link**, same place, same click. x's tracking parameters (`?s=`, `&t=`) are dropped
- **any embed domain:** vxtwitter.com (default), fixupx.com, o.fixupx.com, or your own (e.g. `g.fixupx.com` for a gallery embed, `d.fixupx.com` for the bare media)
- **ctrl + c on a post:** select a post with <kbd>j</kbd> / <kbd>k</kbd> or a click, nothing highlighted, press <kbd>ctrl</kbd> + <kbd>c</kbd> (<kbd>cmd</kbd> + <kbd>c</kbd> on mac)
- **photos and quotes:** copying from the fullscreen photo view links that photo (`/photo/2`, optional); a post that quotes another copies the outer post
- **gifs without the post:** the star next to x's gif badge copies the bare gif; paste it into discord and star it there for your gif favourites
- **optional copy button** next to share, matching x's own icons, and a short message after copying that says which domain was used (can be turned off)
- **works on the new x layout (x-web) and the old one**, light and dark

## install (2 minutes)

1. get a userscript manager: [violentmonkey](https://violentmonkey.github.io/) (recommended), [tampermonkey](https://www.tampermonkey.net/) or [scriptcat](https://docs.scriptcat.org/en/).
   on chrome / edge, also open `chrome://extensions` (or `edge://extensions`), open your manager's **details** and turn on **allow user scripts** (on older versions: **developer mode**). without this, manifest v3 browsers don't run userscripts.
2. click **[install xembed](https://greasyfork.org/en/scripts/610190-xembed)** → confirm → reload x.com. done, updates come by themselves.

## how to use

| want to… | do this |
|---|---|
| share a post to discord | share → **copy embed link**, then paste |
| copy without opening a menu | select a post (<kbd>j</kbd> / <kbd>k</kbd> or a click) and press <kbd>ctrl</kbd> + <kbd>c</kbd> |
| link one photo of a post | open the photo, press <kbd>ctrl</kbd> + <kbd>c</kbd> |
| share or favourite only the gif | click the star next to the gif badge, paste it into discord |
| use another embed domain, or a copy button | **scripts** in x's more menu (or the userscript manager menu → **settings**) |

how it works inside: [docs/how-it-works.md](docs/how-it-works.md).

## faq

- **copy link still copies x.com?** the script isn't running: check it's enabled for x.com, and on chrome / edge that **allow user scripts** is on.
- **discord shows no preview?** the embed service may be down. switch the embed domain (vxtwitter.com ↔ fixupx.com or o.fixupx.com) in the settings.
- **want the download button and the photo viewer too?** [xtweaks](https://github.com/13c37/xtweaks) has xembed, xsave and twOpenOriginalImage in one script, with a switch each. if both are installed, xtweaks leaves embed links to xembed, so nothing runs twice.
- **can i install without greasy fork?** yes: the [latest github release](https://github.com/13c37/xembed/releases/latest/download/xembed.user.js) is published automatically for every version ([all releases](https://github.com/13c37/xembed/releases)).
- **is it safe?** open source, no tracking, no accounts. it only runs on x.com (and twitter.com) and sends nothing anywhere.

<details>
<summary><b>all settings</b> (click to open)</summary>

settings: **scripts** in x's more menu, right above settings and privacy (or the userscript manager menu → **settings**). with more than one 13c37 script installed, **scripts** lists them and each opens its own panel. the panel follows x's light / dark theme, and opening it closes the settings panels of [xsave](https://github.com/13c37/xsave) and [twOpenOriginalImage](https://github.com/13c37/twOpenOriginalImage) (and vice versa) so they never stack. changes save as you make them, **reset to defaults** asks once more before it resets, and `esc` closes it.

<img src="docs/settings.webp" alt="the xembed settings panel" width="300">

| setting | default | what it does |
|---|---|---|
| embed domain | vxtwitter.com | the domain links are copied with: vxtwitter.com ([vxtwitter](https://github.com/dylanpdx/BetterTwitFix)), fixupx.com, o.fixupx.com (old embed) ([fxembed](https://github.com/FxEmbed/FxEmbed)) or custom |
| custom domain | empty | used when embed domain is custom. a pasted url is cut down to its host; anything that isn't a host name falls back to vxtwitter.com |
| keep the photo number | on | from the photo viewer, link `/photo/n` so discord shows that photo |
| share menu: copy link | on | turns x's copy link into copy embed link |
| copy button next to share | off | one extra button in every post's action bar |
| star on gifs | on | a star next to x's gif badge that copies the bare gif (`gifconvert.vxtwitter.com/….avif`) instead of the post. always from vxtwitter, whatever the embed domain |
| ctrl + c on a focused post | on | copies the focused post's embed link when no text is selected |
| show a message after copying | on | the toast |

which domain: vxtwitter.com and fixvx.com are one service ([vxtwitter](https://github.com/dylanpdx/BetterTwitFix)); fixupx.com, fxtwitter.com and twittpr.com are another ([fxembed](https://github.com/FxEmbed/FxEmbed)), with [url modifiers](https://docs.fxembed.com/guide/url-modifiers/) like `o.` (old embed), `g.` (gallery), `d.` (media only), `m.` (mosaic), `t.` (text only), `i.` (telegram instant view) and translation (`/en` at the end). vxtwitter.com is the default because fxembed's discord embeds broke in december 2026 ([FxEmbed#2847](https://github.com/FxEmbed/FxEmbed/issues/2847)); `o.fixupx.com` still embeds there. when one service has an outage, switch to the other.

</details>

<details>
<summary><b>troubleshooting</b></summary>

- **copy link still copies x.com**: the script isn't running. check that it is enabled for x.com in the manager and, on chrome / edge, that **allow user scripts** is on (install step 1).
- **the menu says copy link, but the pasted link is an embed link**: x changed its menu markup or shows it in a language the script doesn't recognise. the clipboard fallback still rewrites the link; please open an issue with your x language so the label can follow.
- **discord shows no preview**: the embed service may be down. switch the embed domain (vxtwitter.com ↔ fixupx.com or o.fixupx.com) in the settings.
- **two toasts or two buttons**: two copies of the script are installed; a second copy of xembed stays inactive, but other embed-link extensions (twitembed, fxtwitter link rewrite, …) should be removed.
- **debug**: open devtools (`f12`) → console and filter for `[xembed]`.

</details>

## changelog

latest changes are on the [releases page](https://github.com/13c37/xembed/releases). full history: [CHANGELOG.md](CHANGELOG.md).

## credits · license

- **13c37**: author
- feature set inspired by the [twitembed](https://chromewebstore.google.com/detail/twitembed/iadammlbhfcjhbmeeeegdhljoojdhfea) and [vx twitter](https://addons.mozilla.org/en-US/firefox/addon/vx-twitter/) browser extensions (no code taken)
- the embeds themselves are made by [fxembed](https://github.com/FxEmbed/FxEmbed) and [bettertwitfix](https://github.com/dylanpdx/BetterTwitFix)

license: [mit](LICENSE).
