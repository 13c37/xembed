# how it works

xembed copies `https://<domain>/<user>/status/<id>[/photo/<n>]` in three ways. all three find the post the same way. gifs also get a [star](#star-on-gifs) for the bare gif.

## which post

1. x-web: the post's `[role=link][data-href="/user/status/id"]` wrapper (the element that gets focus with `j` / `k`).
2. old layout: the article's own status link (the one around `<time>`), ignoring links inside a quoted post.
3. no article (x's photo / video viewer, a dialog whose action bar sits outside any article): the page url, `/user/status/id/photo/n`.

quoted posts (x-web: `[data-slot="embedded-tweet-frame"]`; old layout: a `[role=link]` box without `data-href` inside the article) are skipped, so copying always gives the outer post.

## share menu

- x-web: share is `button[data-engagement-action="share"]`, a base-ui menu trigger. its menu is portalled to `<body>` as `[role=menu][aria-labelledby=<share button id>]`, and copy link is the `[role=menuitem]` holding `svg[data-icon="icon-link"]`, whatever the language. checked on x.com in dec 2026.
- old layout: share is the bar's `button[aria-haspopup=menu]` that isn't repost; its menu opens in `#layers` without a link to the button, so the script remembers the last share button pressed (3 s) and finds copy link by its label in a few languages.
- the item's text node becomes `Copy embed link`. clicks, pointer events and enter / space on it are caught on `window` in the capture phase, before x's handler, so x copies nothing and shows no toast of its own. the script copies with `GM_setClipboard` (fallback `navigator.clipboard`) and closes the menu with a synthetic `esc`, which x's menus honour.
- fallback: `navigator.clipboard.writeText` on the page is wrapped. when x itself writes a bare post link (`https://x.com/user/status/id?…`), it is rewritten to the embed link. this catches menus the lookup above can't read: other languages on the old layout, a renamed icon. that's why the script runs in the page (`@inject-into page`, `@sandbox JavaScript`), like xsave.

## ctrl + c

a capture-phase `keydown` for `ctrl/cmd + c` (no shift / alt) copies when the focused element is a post (old layout: the article; x-web: the `[data-href]` wrapper), or the photo viewer dialog, and nothing is selected. inside inputs, text areas and contenteditable it does nothing.

## copy button

off by default. one per action bar (found from the like button, `[data-testid=like|unlike]` or `[data-engagement-action=like]`: its `[role=group]` inside the same post, or on x-web its parent, because x sets the role there only once the post has a reply, repost or like), inserted after the share button's slot and after xsave's (or xtweaks') download button when that sits there, so the row reads share, download, copy embed. icon size, hit area and colour are copied from x's share icon. states: idle → done (green check) / fail (red x), back to idle after 2 s.

## star on gifs

on by default: it only shows on gifs. the star copies `https://gifconvert.vxtwitter.com/tweet_video/<id>.avif?name=orig`, the picture in vxtwitter's gif embed and what discord's own star saves. pasted, discord shows the bare gif with a star of its own. the address needs no request: `<id>` is in x's `video.twimg.com/tweet_video/<id>.mp4` or, before the video loads, in the poster `pbs.twimg.com/tweet_video_thumb/<id>`.

- it doesn't follow the embed domain. fxembed has its own converter (`gif.fxtwitter.com`), but the same gif was 908 kb there as `.gif` and 508 kb as `.webp`, against 60 kb as `.avif` (23 dec 2026).
- player: x-web: the video's parent; old layout: `[data-testid=videoPlayer]`. the star goes right after the box of the `GIF` badge, before x's alt button, and takes its height, colour and corners.
- the id is read on click, because x reuses players for other gifs. a star whose player shows no gif any more, or whose badge was redrawn, is removed and added again where it belongs.
- checked on x.com on 23 dec 2026 (new layout: post, profile, a post with photo, video and gif). the old layout's markup comes from public userscripts and isn't checked live.

## page changes

one `MutationObserver` on `document` batches rescans with `requestAnimationFrame`: new menus get relabelled, new action bars get the button, new gifs the star. a second copy of the script (installed twice) sets nothing up: the first copy marks the page window.
