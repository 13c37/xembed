# tests

release checks: the userscript runs on simulated x.com pages in headless chromium, for the old layout (`fixture.html`, `#react-root` with `data-testid`) and the x-web layout (`fixture_new.html`, modelled on x.com in dec 2026: base-ui share menu, `icon-link`, the photo viewer dialog). the userscript manager's `GM_*` functions and the page's clipboard are stand-ins that record what gets copied. no real x traffic.

```
pip install -r tests/requirements.txt
python -m playwright install chromium
python tests/suite.py
python tests/nav_suite.py
```

`python tests/suite.py path/to/other.user.js` runs the checks against another copy of the script, e.g. the one on `main`, to see whether a check catches a bug.

covers, on both layouts: relabelling and taking over x's copy link (click and enter), the menu closing, the toast, quoted posts, ctrl + c on a focused post and a focused quote, ctrl + c with a text selection, the clipboard fallback for a menu the script can't read (tracking parameters dropped), the optional button (placement, also on a post without counts, whose bar has no role on x-web, and in the photo viewer, x's icon size and colour, states), the star on gifs (placement, quoted gifs, none on videos, a reused player, a redrawn badge, switched off), everything switched off; the photo viewer with and without `/photo/n`, preset, custom and invalid domains, the settings panel (defaults, theme, also when x switches it while the panel is open, save, reset, esc, the shared `13c37:settings-open` event), a second copy of the script, and page errors.

`python tests/nav_suite.py` checks the **scripts** entry in x's more menu (`nav_fixture.html`, both layouts): one copy of x's settings row right above it with its own icon and no link, x's menu closing, the panel opening at once with one script and holding the focus, the shared list with two where x's menu was, arrow keys in both, closing, x re-rendering its rows, and an older script's nav entry staying hidden.
