# changelog

user-facing changes of [xembed](README.md), newest first. each version is also a [github release](https://github.com/13c37/xembed/releases) with the script attached.

## 1.0.20

- settings panel: a quieter look with one colour, the same as in xtweaks, in the dark and the light theme. same settings, nothing to set again.
- settings that do nothing with the others as they are stay out of the way.

## 1.0.19

- fix: in the row beside an open photo, the counts no longer run into the next icon because of the copy button. rows in the feed look the same as before.

## 1.0.18

- the script is now built from the same source as xtweaks, so fixes reach both at once. your settings stay as they are.
- new: when x changes its page and the share button is no longer found, the browser console says so in one line. nothing is sent.

## 1.0.17

- fix: keys pressed in the open settings no longer reach x's own shortcuts behind them (`?` opened x's shortcut list).

## 1.0.16

- new: a star next to the gif badge copies the gif itself, not the post. pasted into discord it shows only the gif, ready for discord's own star. switch: **star on gifs**.

## 1.0.15

- fix: on the new layout, posts without any reply, repost or like had no copy embed button.

## 1.0.14

- the row reads share, download, copy embed again; the swap of the last version is undone.

## 1.0.13

- the row reads share, copy embed, download now: the copy embed button and the download button swapped places, with [xsave](https://github.com/13c37/xsave) 1.8.8.

## 1.0.12

- settings open from **scripts** in x's more menu now, right above settings and privacy, instead of x's left nav. new icons, and the list of several scripts looks like x's own menus.
- until every 13c37 script is updated, older ones show in that list without an icon.

## 1.0.11

- settings: changes saved in another tab are no longer undone by the next change here.
- the copy button keeps its place after the download button of [xtweaks](https://github.com/13c37/xtweaks) too.

## 1.0.10

- settings open from **scripts** in x's left nav, right above more. with more than one 13c37 script installed, it lists them and each opens its own panel. the userscript manager menu still works.

## 1.0.9

- lighter script description.

## 1.0.8

- shorter, lowercase script description.

## 1.0.7

- new buttons are sized in one go instead of one layout pass per post, so scrolling a timeline with many new posts does less work

## 1.0.6

- the copy embed button sits after xsave's download button, so the row reads download, copy embed, open image whichever scripts run
- a share without a post behind it (a profile's share) keeps x's own copy link; no button where no post resolves
- ctrl + c in any of x's media viewers copies the post from the address, not only on `/photo/n` and `/video/n`
- x-web posts without an inner article resolve through their wrapper
- ctrl + c leaves x's own layers alone: a post under an open menu or dialog, or a dialog that isn't a media viewer (likes, report), keeps x's ctrl + c

## 1.0.5

- settings panel, new layout shared by all 13c37 scripts: name (links to github) and version top left, close top right; reset to defaults bottom left, maintained by 13c37 bottom right
- changes save as you make them, no save button anymore. reset asks once more before it resets
- solid header and footer, a bit wider (600px), taller rows, keyboard focus stays in the panel; on small screens it fills the screen and fields sit under their label

## 1.0.4

- embed domain: vxtwitter.com is the new default, since fxembed's discord embeds are broken right now. new preset o.fixupx.com (fxembed's old embed, still works in discord). fxtwitter.com is gone from the list (same service as fixupx.com); if you had picked it, links switch to vxtwitter.com.

## 1.0.3

- settings: the header says "by 13c37" with a link to the repo, and "reset to defaults" is red

## 1.0.2

- settings: the panel follows x's theme while it is open (dark ↔ light), on both layouts.

## 1.0.1

- more robust: if an embed service ever shuts down and its domain is taken out of the list, links switch to fixupx.com instead of the dead domain.

## 1.0.0

- first version: copy embed link in the share menu, ctrl + c on a focused post, optional copy button, photo viewer links, domain setting, toast; old and new x layout

