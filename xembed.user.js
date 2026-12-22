// ==UserScript==
// @name         xembed
// @namespace    https://github.com/13c37/xembed
// @version      1.0.11
// @description  copy x (twitter) links that embed in discord and telegram · old and new layout
// @author       13c37
// @license      MIT
// @homepageURL  https://github.com/13c37/xembed
// @supportURL   https://github.com/13c37/xembed/issues
// @downloadURL  https://raw.githubusercontent.com/13c37/xembed/main/xembed.user.js
// @updateURL    https://raw.githubusercontent.com/13c37/xembed/main/xembed.user.js
// @match        https://x.com/*
// @match        https://twitter.com/*
// @exclude      https://x.com/i/flow/*
// @grant        GM_setClipboard
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @sandbox      JavaScript
// @inject-into  page
// @run-at       document-start
// @noframes
// ==/UserScript==

(() => {
  'use strict';

  // a second copy (installed twice, or in two managers) would add a second button and copy twice
  // (a flag on the page's window: at document-start there is no <html> element yet)
  if (unsafeWindow.xembedLoaded) return;
  unsafeWindow.xembedLoaded = true;

  // ── settings ─────────────────────────────────────────────────────────────
  const DOMAINS = [
    ['vxtwitter.com', 'vxtwitter.com'],
    ['fixupx.com', 'fixupx.com (fxembed)'],
    ['o.fixupx.com', 'o.fixupx.com (fxembed, old embed)'],
    ['custom', 'custom…'],
  ];
  const DEFAULTS = { domain: 'vxtwitter.com', custom: '', shareMenu: true, button: false, ctrlC: true, toast: true, photo: true };
  const settings = { ...DEFAULTS, ...GM_getValue('settings', {}) };
  // a preset taken out of DOMAINS (service shut down) falls back to the default, also for users who picked it
  const checkDomain = () => { if (!DOMAINS.some(([value]) => value === settings.domain)) settings.domain = DEFAULTS.domain; };
  checkDomain();
  /** [section, [[key, label, control, hint?]]]; control: 'switch' | 'text' | [[value, text]] */
  const FIELDS = [
    ['link', [
      ['domain', 'embed domain', DOMAINS],
      ['custom', 'custom domain', 'text', 'used when embed domain is custom, e.g. g.fixupx.com (gallery) or d.fixupx.com (media only)'],
      ['photo', 'keep the photo number', 'switch', 'from the photo viewer, link /photo/2 instead of the whole post'],
    ]],
    ['copy with', [
      ['shareMenu', 'share menu: copy link', 'switch', 'turns x\'s copy link into copy embed link'],
      ['button', 'copy button next to share', 'switch'],
      ['ctrlC', 'ctrl + c on a focused post', 'switch', 'select a post with j / k or a click, nothing selected'],
      ['toast', 'show a message after copying', 'switch'],
    ]],
  ];

  /** "fixupx.com" from "https://FixupX.com/foo"; '' if it doesn't look like a host name */
  function cleanDomain(value) {
    const host = String(value || '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').split(/[/?#]/)[0];
    return /^[a-z\d-]+(\.[a-z\d-]+)+$/.test(host) ? host : '';
  }

  const domain = () => (settings.domain === 'custom' ? cleanDomain(settings.custom) : settings.domain) || DEFAULTS.domain;

  function h(tag, props, ...children) {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...children.filter(Boolean));
    return el;
  }

  function isDark() {
    const theme = document.documentElement.dataset.theme;
    if (theme) return theme !== 'light';
    const [r, g, b] = (getComputedStyle(document.body).backgroundColor.match(/\d+/g) || [255, 255, 255]).map(Number);
    return r + g + b < 384;
  }

  // shared with the author's other userscripts (xsave, twOpenOriginalImage): opening one settings panel closes the others
  const PANEL_EVENT = '13c37:settings-open';
  let announcing = false;

  function openSettings() {
    if (document.querySelector('.xembed-overlay')) return;
    announcing = true;
    document.dispatchEvent(new CustomEvent(PANEL_EVENT));
    announcing = false;
    const inputs = {};
    const row = ([key, label, control, hint]) => {
      const input = control === 'switch' ? h('input', { type: 'checkbox', role: 'switch', className: 'xembed-switch' })
        : control === 'text' ? h('input', { type: 'text', placeholder: 'd.fixupx.com', spellcheck: false })
        : h('select', {}, ...control.map(([value, text]) => h('option', { value, textContent: text })));
      inputs[key] = input;
      return h('label', { className: 'xembed-row' }, h('span', { textContent: label }, hint && h('small', { textContent: hint })), input);
    };
    // the custom domain only counts when "custom…" is picked
    const syncCustom = () => { inputs.custom.disabled = inputs.domain.value !== 'custom'; };
    const fill = (values) => {
      for (const [key, input] of Object.entries(inputs)) input[input.type === 'checkbox' ? 'checked' : 'value'] = values[key];
      syncCustom();
    };
    // changes save as they are made (switches act at once); see 13c37/xtweaks docs/settings-panel.md
    let filling = true;
    const save = () => {
      if (filling) return;
      for (const [key, input] of Object.entries(inputs)) {
        settings[key] = input.type === 'checkbox' ? input.checked : key === 'custom' ? cleanDomain(input.value) : input.value;
      }
      GM_setValue('settings', { ...settings });
      queueScan();
    };
    const close = () => {
      overlay.remove();
      theme.disconnect();
      clearTimeout(resetTimer);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener(PANEL_EVENT, onOtherPanel);
    };
    const onOtherPanel = () => announcing || close();
    // keep tab inside the dialog
    const trapTab = (e) => {
      const all = [...panel.querySelectorAll('a[href], button, input, select')].filter((el) => !el.disabled && el.offsetParent);
      const first = all[0];
      const last = all[all.length - 1];
      const at = document.activeElement;
      if (e.shiftKey && (at === first || at === panel)) (e.preventDefault(), last.focus());
      else if (!e.shiftKey && at === last) (e.preventDefault(), first.focus());
    };
    const onKey = (e) => {
      if (e.key === 'Escape') (e.stopPropagation(), close());
      else if (e.key === 'Tab') trapTab(e);
    };
    // reset applies at once, so it asks twice
    let resetTimer;
    const resetLabel = 'reset to defaults';
    const reset = h('button', { type: 'button', textContent: resetLabel, className: 'xembed-link xembed-reset', onclick: () => {
      if (reset.textContent === resetLabel) {
        reset.textContent = 'click again to reset';
        resetTimer = setTimeout(() => (reset.textContent = resetLabel), 3000);
        return;
      }
      clearTimeout(resetTimer);
      reset.textContent = resetLabel;
      filling = true;
      fill(DEFAULTS);
      filling = false;
      save();
    } });
    const link = (href, textContent, title) => h('a', { href, textContent, title, target: '_blank', rel: 'noopener' });

    const panel = h('div', { className: `xembed-panel${isDark() ? ' xembed-dark' : ''}`, role: 'dialog', ariaModal: 'true', tabIndex: -1 },
      h('header', {},
        h('h2', { id: 'xembed-title' }, link('https://github.com/13c37/xembed', 'xembed', 'xembed on github'),
          h('span', { className: 'xembed-version', textContent: `v${GM_info.script.version}` })),
        h('button', { type: 'button', className: 'xembed-x', ariaLabel: 'close', title: 'close', onclick: close })),
      h('main', {}, ...FIELDS.map(([title, rows]) => h('section', {}, h('h3', { textContent: title }), ...rows.map(row)))),
      h('footer', {},
        reset,
        h('span', { className: 'xembed-by' }, 'maintained by ', link('https://github.com/13c37', '13c37', '13c37 on github'))));
    panel.setAttribute('aria-labelledby', 'xembed-title');
    const overlay = h('div', { className: 'xembed-overlay', onclick: (e) => { if (e.target === overlay) close(); } }, panel);
    inputs.domain.addEventListener('change', syncCustom);
    // follow x's theme while the panel is open: new x sets <html data-theme>, old x the body background
    const theme = new MutationObserver(() => panel.classList.toggle('xembed-dark', isDark()));
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    theme.observe(document.body, { attributes: true, attributeFilter: ['style'] });
    overlay.addEventListener('change', save);
    overlay.addEventListener('input', save);
    // another tab may have saved since this page loaded: take its values over first, or the next change here would undo them
    Object.assign(settings, DEFAULTS, GM_getValue('settings', {}));
    checkDomain();
    queueScan();
    fill(settings);
    filling = false;
    document.addEventListener('keydown', onKey, true);
    document.addEventListener(PANEL_EVENT, onOtherPanel);
    document.body.append(overlay);
    panel.focus();
  }

  // ── settings entry in x's nav ────────────────────────────────────────────
  // one "Scripts" entry above x's own "More" for all of the author's x scripts (xtweaks docs/x-ui-rules.md, rule 10): a
  // copy of x's More button, so it looks and collapses like x's own entries. a click asks every script for its row
  // (13c37:settings-menu); each one that runs adds a button that opens its panel. one script: its panel opens at once.
  // the attribute names and the event are a contract between all of them; whichever script comes first adds the entry.
  // the same block is in every single script; xtweaks has it in src/core.js.
  function navSettings(name, open) {
    const EVENT = '13c37:settings-menu', ENTRY = 'data-13c37-settings', MENU = 'data-13c37-menu';
    const GEAR = 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm-1.5 3.5a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0zM13.33 3h-2.66l-.5 2.4a7 7 0 0 0-1.6.93l-2.33-.78-1.33 2.3 1.83 1.63a7.1 7.1 0 0 0 0 1.84l-1.83 1.63 1.33 2.3 2.33-.78c.48.38 1.02.7 1.6.93l.5 2.4h2.66l.5-2.4a7 7 0 0 0 1.6-.93l2.33.78 1.33-2.3-1.83-1.63a7.1 7.1 0 0 0 0-1.84l1.83-1.63-1.33-2.3-2.33.78a7 7 0 0 0-1.6-.93zm-1.54 2h.42l.42 2.03.53.18c.62.21 1.18.54 1.66.96l.42.37 1.97-.66.21.36-1.55 1.38.11.55a5 5 0 0 1 0 1.92l-.11.55 1.55 1.38-.21.36-1.97-.66-.42.37c-.48.42-1.04.75-1.66.96l-.53.18-.42 2.03h-.42l-.42-2.03-.53-.18a5 5 0 0 1-1.66-.96l-.42-.37-1.97.66-.21-.36 1.55-1.38-.11-.55a5 5 0 0 1 0-1.92l.11-.55-1.55-1.38.21-.36 1.97.66.42-.37c.48-.42 1.04-.75 1.66-.96l.53-.18z';
    const CSS = `
      .x13-menu { position: fixed; z-index: 2147483646; min-width: 180px; padding: 4px 0; border-radius: 16px; background: #fff; color: #0f1419;
        box-shadow: rgba(101, 119, 134, .2) 0 0 15px, rgba(101, 119, 134, .15) 0 0 3px 1px;
        font: 700 15px/20px TwitterChirp, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
      .x13-menu.x13-dark { background: #000; color: #e7e9ea; box-shadow: rgba(255, 255, 255, .2) 0 0 15px, rgba(255, 255, 255, .15) 0 0 3px 1px; }
      .x13-menu button { display: block; width: 100%; padding: 12px 16px; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
      .x13-menu button:hover, .x13-menu button:focus-visible { outline: 0; background: rgba(15, 20, 25, .1); }
      .x13-menu.x13-dark button:hover, .x13-menu.x13-dark button:focus-visible { background: rgba(231, 233, 234, .1); }`;

    const dark = () => {
      const theme = document.documentElement.dataset.theme;
      if (theme) return theme !== 'light';
      const [r, g, b] = (getComputedStyle(document.body).backgroundColor.match(/\d+/g) || [255, 255, 255]).map(Number);
      return r + g + b < 384;
    };

    // x's More button: the old layout's by test id, x-web's as the menu button of the nav that holds the home link
    const moreButton = () => {
      const old = document.querySelector('[data-testid="AppTabBar_More_Menu"]');
      if (old) return old;
      const nav = document.querySelector('nav a[href="/home"]')?.closest('nav');
      return nav ? [...nav.querySelectorAll(':scope > button[aria-haspopup="menu"]')].pop() || null : null;
    };

    const toggleMenu = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const open = document.querySelector(`[${MENU}]`);
      if (open) return open.remove();
      const entry = e.currentTarget;
      if (!document.querySelector('style[data-x13-menu]')) {
        const style = document.createElement('style');
        style.setAttribute('data-x13-menu', '');
        style.textContent = CSS;
        document.head.append(style);
      }
      const menu = document.createElement('div');
      menu.className = `x13-menu${dark() ? ' x13-dark' : ''}`;
      menu.setAttribute('role', 'menu');
      menu.setAttribute(MENU, '');
      document.body.append(menu);
      // every script of the set adds its row now
      document.dispatchEvent(new CustomEvent(EVENT));
      const rows = [...menu.children];
      if (rows.length < 2) {
        menu.remove();
        return rows[0]?.click();
      }
      rows.sort((a, b) => a.textContent.localeCompare(b.textContent)).forEach((row) => menu.append(row));
      const box = entry.getBoundingClientRect();
      menu.style.left = `${Math.round(box.left)}px`;
      menu.style.bottom = `${Math.round(innerHeight - box.top + 4)}px`;
      const close = (ev) => {
        if (ev.type === 'keydown' ? ev.key !== 'Escape' : ev.type === 'pointerdown' && (menu.contains(ev.target) || entry.contains(ev.target))) return;
        menu.remove();
      };
      const off = new MutationObserver(() => {
        if (menu.isConnected) return;
        off.disconnect();
        document.removeEventListener('pointerdown', close, true);
        document.removeEventListener('keydown', close, true);
        window.removeEventListener('resize', close);
      });
      off.observe(document.body, { childList: true });
      document.addEventListener('pointerdown', close, true);
      document.addEventListener('keydown', close, true);
      window.addEventListener('resize', close);
      menu.querySelector('button')?.focus();
    };

    const navEntry = () => {
      if (document.querySelector(`[${ENTRY}]`)) return;
      const more = moreButton();
      if (!more) return;
      const entry = more.cloneNode(true);
      for (const attr of ['id', 'aria-haspopup', 'aria-expanded', 'aria-controls', 'data-testid', 'data-slot', 'data-state', 'data-popup-open'])
        entry.removeAttribute(attr);
      for (const el of entry.querySelectorAll('[id], [data-testid]')) (el.removeAttribute('id'), el.removeAttribute('data-testid'));
      entry.setAttribute(ENTRY, '');
      entry.setAttribute('aria-label', 'Scripts');
      entry.title = 'settings of the 13c37 scripts';
      // the icon: x's own svg element with a gear inside, so its size and colour stay x's
      const svg = entry.querySelector('svg');
      if (svg) {
        svg.removeAttribute('data-icon');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.innerHTML = `<path d="${GEAR}"></path>`;
      }
      // the label: the last element with text and no children ("More", in any language)
      const label = [...entry.querySelectorAll('*')].filter((el) => !el.children.length && el.textContent.trim()).pop();
      if (label) (label.textContent = 'Scripts', label.removeAttribute('data-label'));
      entry.addEventListener('click', toggleMenu);
      more.before(entry);
    };

    // this script's row in the menu
    document.addEventListener(EVENT, () => {
      const menu = document.querySelector(`[${MENU}]`);
      if (!menu) return;
      const row = document.createElement('button');
      row.type = 'button';
      row.setAttribute('role', 'menuitem');
      row.textContent = name;
      row.onclick = () => (menu.remove(), open());
      menu.append(row);
    });
    // x renders its nav late and again on some pages: add the entry whenever it's missing
    let queued = false;
    const check = () => {
      queued = false;
      navEntry();
    };
    // the script starts before the page has a body
    const watch = () => {
      new MutationObserver(() => queued || ((queued = true), requestAnimationFrame(check))).observe(document.body, { childList: true, subtree: true });
      check();
    };
    if (document.body) watch();
    else document.addEventListener('DOMContentLoaded', watch, { once: true });
  }

  GM_registerMenuCommand('settings', openSettings);
  navSettings('xembed', openSettings);

  // ── which post ───────────────────────────────────────────────────────────
  const STATUS = /^\/(\w{1,20})\/status\/(\d+)(?:\/(photo|video)\/(\d+))?/;
  // quoted posts: x-web frames them as their own article, the old layout as a [role=link] box without a status link
  // (x-web's post wrapper is a [role=link] too, but it has data-href)
  const QUOTE = '[data-slot="embedded-tweet-frame"], article div[role="link"]:not([data-href])';

  function parse(path) {
    const m = STATUS.exec(path || '');
    return m && { user: m[1], id: m[2], photo: m[3] === 'photo' ? Number(m[4]) : 0 };
  }

  /** the post an article shows: x-web's [data-href] wrapper, else its own status link, else the page url */
  function postOf(article) {
    const wrapper = article?.closest('[data-href]');
    if (wrapper && !wrapper.closest(QUOTE)) {
      const post = parse(wrapper.getAttribute('data-href'));
      if (post) return { ...post, photo: 0 };
    }
    if (article) {
      const own = [...article.querySelectorAll('a[href*="/status/"]')]
        .filter((a) => a.closest('article') === article && !a.parentElement.closest(QUOTE));
      const link = own.find((a) => a.querySelector('time')) || own[0];
      const post = link && parse(new URL(link.href, location.href).pathname);
      if (post) return { ...post, photo: 0 };
    }
    return parse(location.pathname);
  }

  /** the post behind a control: its article or x-web wrapper, else the page url (x's photo / video viewer) */
  const postAt = (el) => postOf(el.closest('article, [data-href]'));

  function embedLink(post) {
    const photo = settings.photo && post.photo ? `/photo/${post.photo}` : '';
    return `https://${domain()}/${post.user}/status/${post.id}${photo}`;
  }

  // ── copy + toast ─────────────────────────────────────────────────────────
  async function copy(post) {
    if (!post) return false;
    const link = embedLink(post);
    try {
      if (typeof GM_setClipboard === 'function') GM_setClipboard(link, 'text');
      else await navigator.clipboard.writeText(link);
      toast(`Copied ${domain()} link`);
      return true;
    } catch (err) {
      console.error('[xembed] copy failed', err);
      toast('Copy failed');
      return false;
    }
  }

  let toastTimer;
  function toast(text) {
    if (!settings.toast) return;
    let el = document.querySelector('.xembed-toast');
    if (!el) document.body.append((el = h('div', { className: 'xembed-toast', role: 'status' })));
    el.textContent = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.remove(), 2500);
  }

  // ── share menu ───────────────────────────────────────────────────────────
  // x-web: [data-engagement-action=share], the menu's aria-labelledby points at it, "copy link" has icon-link.
  // old layout: the share button is the bar's menu button that isn't the repost one; its menu isn't linked to it.
  function isShare(el) {
    if (!el) return false;
    if (el.matches('[data-engagement-action="share"], [data-testid="share"]')) return true;
    return el.matches('[role="group"] button[aria-haspopup="menu"]') && !el.closest('[data-engagement-action]')
      && !/retweet|caret/i.test(el.dataset.testid || '');
  }

  let lastShare = null;
  document.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest?.('button, [role="button"]');
    if (isShare(btn)) lastShare = { el: btn, at: Date.now() };
  }, true);
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && isShare(e.target.closest?.('button'))) lastShare = { el: e.target.closest('button'), at: Date.now() };
  }, true);

  const COPY_LINK = /^(copy link|link kopieren|copier le lien|copiar enlace|copiar link|copia link|link kopiëren|kopiuj link|リンクをコピー|링크 복사|复制链接|複製連結)/i;

  function copyItem(menu) {
    const items = [...menu.querySelectorAll('[role="menuitem"]')];
    return items.find((i) => 'xembed' in i.dataset) || items.find((i) => i.querySelector('[data-icon="icon-link"]')) || items.find((i) => COPY_LINK.test(i.textContent.trim()));
  }

  function menuOwner(menu) {
    const trigger = document.getElementById(menu.getAttribute('aria-labelledby') || '');
    if (isShare(trigger)) return trigger;
    if (!trigger && lastShare && Date.now() - lastShare.at < 3000 && lastShare.el.isConnected) return lastShare.el;
  }

  function processMenu(menu) {
    const item = copyItem(menu);
    const share = item && menuOwner(menu);
    if (!share) return;
    // no post behind this share (a profile's share): leave x's item alone
    const post = postAt(share);
    if (!post) return;
    item.dataset.xembed = '';
    item.xembedPost = post;
    // relabel x's own text node, so react keeps owning it; done again if x re-renders it
    const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.trim() ? 1 : 3) });
    const text = walker.nextNode();
    if (text && text.nodeValue !== 'Copy embed link') text.nodeValue = 'Copy embed link';
  }

  function closeMenu(item) {
    const menu = item.closest('[role="menu"]');
    const esc = { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true };
    (menu || document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', esc));
  }

  // x's own handler must not run: it would copy the x.com link and show its own message
  function onItem(e) {
    if (!settings.shareMenu) return;
    const item = e.target.closest?.('[role="menuitem"][data-xembed]');
    if (!item) return;
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'click' || e.type === 'keydown') {
      copy(item.xembedPost);
      closeMenu(item);
    }
  }
  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'keydown']) window.addEventListener(type, onItem, true);

  // fallback for menus the item lookup above doesn't know (other languages on the old layout, future markup):
  // when x itself puts a bare post link on the clipboard, rewrite it on the way
  const X_LINK = /^https:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com(\/\w{1,20}\/status\/\d+(?:\/(?:photo|video)\/\d+)?)\/?(?:\?[^\s#]*)?$/;
  function rewrite(text) {
    const m = settings.shareMenu && typeof text === 'string' && X_LINK.exec(text.trim());
    const post = m && parse(m[1]);
    if (!post) return text;
    toast(`Copied ${domain()} link`);
    return embedLink(post);
  }
  try {
    const clipboard = unsafeWindow.navigator.clipboard;
    const writeText = clipboard?.writeText;
    if (writeText) {
      const wrapped = function (text) { return writeText.call(clipboard, rewrite(text)); };
      // firefox + a manager that runs scripts in an isolated world needs exportFunction
      if (typeof exportFunction === 'function') exportFunction(wrapped, clipboard, { defineAs: 'writeText' });
      else clipboard.writeText = wrapped;
    }
  } catch (err) {
    console.warn('[xembed] clipboard fallback unavailable', err);
  }

  // ── copy button ──────────────────────────────────────────────────────────
  // old layout: data-testid; x-web: data-engagement-action (see insin/control-panel-for-twitter "xweb:" commits)
  const LIKE_SELECTOR = '[data-testid="like"], [data-testid="unlike"], [data-engagement-action="like"]';
  const ICONS = {
    idle: [null, 'M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2'],
    done: ['Copied', 'M5 12.5l4.5 4.5L19 7'],
    fail: ['Copy failed', 'M7 7l10 10M17 7 7 17'],
  };

  function setState(btn, state) {
    const [fixed, d] = ICONS[state];
    const label = fixed ?? 'Copy embed link';
    btn.dataset.state = state;
    btn.title = label;
    btn.setAttribute('aria-label', label);
    btn.querySelector('path').setAttribute('d', d);
  }

  function createButton() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.append(document.createElementNS(ns, 'path'));
    const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'xembed-btn' });
    btn.append(svg);
    btn.addEventListener('click', onButton);
    setState(btn, 'idle');
    return btn;
  }

  async function onButton(e) {
    e.preventDefault();
    e.stopPropagation();
    const btn = e.currentTarget;
    const ok = await copy(postAt(btn));
    setState(btn, ok ? 'done' : 'fail');
    clearTimeout(btn.xembedTimer);
    btn.xembedTimer = setTimeout(() => setState(btn, 'idle'), 2000);
  }

  // buttons waiting for the native look. scan() measures them all first, then styles them: reading layout between
  // dom writes would force a fresh layout for every post
  let unstyled = [];

  /** copy icon size, hit area and colour from x's share icon */
  function matchNative() {
    const looks = unstyled.map(([, share]) => {
      const icon = share.querySelector('svg');
      const size = icon?.getBoundingClientRect().width;
      if (!size) return null;
      const box = share.getBoundingClientRect();
      return { size, box: box.height > size ? box.height : 0, color: getComputedStyle(icon).color };
    });
    unstyled.forEach(([btn], i) => {
      const look = looks[i];
      if (!look) return;
      btn.style.setProperty('--xembed-size', `${look.size}px`);
      if (look.box) btn.style.setProperty('--xembed-box', `${look.box}px`);
      btn.style.setProperty('--xembed-color', look.color);
      btn.dataset.styled = '';
    });
    unstyled = [];
  }

  function processBar(bar) {
    let btn = bar.querySelector(':scope > .xembed-btn');
    if (!settings.button) return btn?.remove();
    const share = [...bar.querySelectorAll('button, [role="button"]')].find(isShare);
    if (!share || !postAt(share)) return btn?.remove();
    if (!btn) {
      btn = createButton();
      // shared order after share: download (xsave), copy embed (xembed), open image (twOpenOriginalImage)
      let slot = [...bar.children].find((c) => c.contains(share));
      while (slot?.nextElementSibling?.matches('.xsave-btn, .xt-save-btn')) slot = slot.nextElementSibling;
      slot ? slot.after(btn) : bar.append(btn);
    }
    if (!('styled' in btn.dataset)) unstyled.push([btn, share]);
  }

  // ── ctrl + c on a focused post ───────────────────────────────────────────
  // x's own layers on top (menus, dialogs, listboxes) keep their keys: a post under one doesn't take ctrl + c
  const LAYER = '[role="menu"], [role="dialog"], [role="listbox"]';
  const underLayer = (el) => [...document.querySelectorAll(LAYER)].some((l) => !l.contains(el) && l.getClientRects().length);
  // a dialog stands for a post only when it shows the post's action row (x's media viewers), not likes, report, …
  const isViewer = (dialog) => !!dialog?.querySelector('[data-engagement-action="like"], [data-testid="like"], [data-testid="unlike"]');

  document.addEventListener('keydown', (e) => {
    if (!settings.ctrlC || e.code !== 'KeyC' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
    const el = document.activeElement;
    if (!el || el.isContentEditable || /^(input|textarea|select)$/i.test(el.tagName)) return;
    if (String(getSelection()) !== '') return;
    if (underLayer(el)) return;
    // old layout focuses the article, x-web its [data-href] wrapper; x's media viewers have neither, so any status url.
    // a focused quoted post copies the post that quotes it, like the share menu does
    const base = el.closest(QUOTE)?.parentElement || el;
    const article = base.querySelector(':scope > article') || base.closest('article');
    const post = article ? postOf(article) : isViewer(el.closest('[role="dialog"]')) && parse(location.pathname);
    if (!post) return;
    e.preventDefault();
    copy(post);
  }, true);

  // ── scan ─────────────────────────────────────────────────────────────────
  let queued = false;
  function queueScan() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(scan);
  }

  function scan() {
    queued = false;
    if (settings.shareMenu) for (const menu of document.querySelectorAll('[role="menu"]')) processMenu(menu);
    const bars = new Set();
    for (const like of document.querySelectorAll(LIKE_SELECTOR)) {
      if (like.closest(QUOTE)) continue;
      const bar = like.closest('[role="group"]');
      if (bar) bars.add(bar);
    }
    for (const bar of bars) processBar(bar);
    matchNative();
  }

  new MutationObserver(queueScan).observe(document, { childList: true, subtree: true, characterData: true });

  GM_addStyle(`
    .xembed-btn { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; align-self: center;
      width: var(--xembed-box, 34.75px); height: var(--xembed-box, 34.75px); border-radius: 9999px;
      color: var(--xembed-color, rgb(113, 118, 123)); cursor: pointer; flex: none;
      transition: color .2s, background-color .2s; }
    .xembed-btn:hover, .xembed-btn:focus-visible { color: rgb(29, 155, 240); background-color: rgba(29, 155, 240, .1); }
    .xembed-btn svg { width: var(--xembed-size, 18.75px); height: var(--xembed-size, 18.75px); fill: none; stroke: currentColor;
      stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .xembed-btn[data-state="done"] { color: rgb(0, 186, 124); }
    .xembed-btn[data-state="fail"] { color: rgb(244, 33, 46); }
    .xembed-toast { position: fixed; left: 50%; bottom: 32px; transform: translateX(-50%); z-index: 2147483647; pointer-events: none;
      padding: 12px 16px; border-radius: 4px; background: var(--x-fg-brand, rgb(29, 155, 240)); color: #fff;
      font: 15px/20px var(--x-font-sans, TwitterChirp, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif);
      box-shadow: rgba(101, 119, 134, .2) 0 0 15px, rgba(101, 119, 134, .15) 0 0 3px 1px; animation: xembed-in .15s ease-out; }
    @keyframes xembed-in { from { opacity: 0; transform: translate(-50%, 8px); } }
    .xembed-overlay { position: fixed; inset: 0; z-index: 2147483647; display: grid; place-items: center; background: rgba(91, 112, 131, .4);
      font: 15px/1.35 var(--x-font-sans, TwitterChirp, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif); }
    .xembed-panel { color-scheme: light; --bg: #fff; --fg: #0f1419; --muted: #536471; --line: #cfd9de; --accent: var(--x-fg-brand, #1d9bf0);
      position: relative; inset: auto; display: block; margin: 0; padding: 0; border: 0;
      box-sizing: border-box; width: min(600px, calc(100vw - 32px)); max-height: calc(100vh - 32px); max-height: calc(100dvh - 32px);
      overflow: auto; overscroll-behavior: contain; outline: none;
      background: var(--bg); color: var(--fg); border-radius: 16px; box-shadow: 0 8px 28px rgba(0, 0, 0, .25); }
    .xembed-panel.xembed-dark { color-scheme: dark; --bg: #000; --fg: #e7e9ea; --muted: #71767b; --line: #333639; box-shadow: 0 0 0 1px #333639, 0 8px 28px rgba(0, 0, 0, .5); }
    .xembed-panel * { box-sizing: border-box; font: inherit; color: inherit; }
    /* solid bars: nothing see-through (13c37/xtweaks docs/settings-panel.md) */
    .xembed-panel header, .xembed-panel footer { position: sticky; z-index: 1; display: flex; align-items: center; gap: 12px; background: var(--bg); }
    .xembed-panel header { top: 0; height: 53px; padding: 0 12px 0 20px; border-bottom: 1px solid var(--line); }
    .xembed-panel footer { bottom: 0; flex-wrap: wrap; justify-content: space-between; gap: 4px 16px; padding: 12px 20px;
      border-top: 1px solid var(--line); color: var(--muted); font-size: 13px; }
    .xembed-panel h2 { display: flex; align-items: baseline; gap: 8px; min-width: 0; margin: 0 auto 0 0; }
    .xembed-panel h2 a { font-size: 17px; font-weight: 700; text-decoration: none; white-space: nowrap; }
    .xembed-panel h2 a:hover, .xembed-by a:hover { text-decoration: underline; }
    .xembed-version { color: var(--muted); font-size: 13px; }
    .xembed-panel .xembed-by a { color: inherit; text-decoration: none; }
    .xembed-panel main { padding: 4px 20px 12px; }
    .xembed-panel h3 { margin: 14px 0 4px; font-size: 17px; font-weight: 800; }
    .xembed-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 44px; padding: 8px 0; cursor: pointer; }
    .xembed-row:has(:disabled) { opacity: .5; cursor: default; }
    .xembed-row small { display: block; color: var(--muted); font-size: 13px; }
    .xembed-row input[type="text"], .xembed-row select { flex: none; width: 230px; padding: 8px 10px; border: 1px solid var(--line);
      border-radius: 6px; background: var(--bg); outline: none; }
    .xembed-row input[type="text"]:focus, .xembed-row select:focus { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
    .xembed-switch { appearance: none; flex: none; position: relative; width: 44px; height: 24px; margin: 0; border-radius: 12px;
      background: var(--line); cursor: pointer; transition: background-color .2s; }
    .xembed-switch::before { content: ""; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%;
      background: #fff; transition: transform .2s; }
    .xembed-switch:checked { background: var(--accent); }
    .xembed-switch:checked::before { transform: translateX(20px); }
    .xembed-panel button, .xembed-link { border: 0; background: none; cursor: pointer; text-decoration: none; }
    .xembed-link { color: var(--muted) !important; font-size: 14px; }
    .xembed-link:hover { text-decoration: underline; }
    .xembed-panel footer .xembed-reset { padding: 0; color: #f4212e !important; font-size: 13px; }
    .xembed-panel :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    /* round icon button, the cross drawn in css: no svg markup for x's trusted types */
    .xembed-panel .xembed-x { position: relative; flex: none; width: 36px; height: 36px; border-radius: 50%; transition: background-color .2s; }
    .xembed-panel .xembed-x:hover { background: color-mix(in srgb, var(--fg) 10%, transparent); }
    .xembed-x::before, .xembed-x::after { content: ""; position: absolute; top: 17px; left: 9px; width: 18px; height: 2px; border-radius: 1px;
      background: var(--fg); transform: rotate(45deg); }
    .xembed-x::after { transform: rotate(-45deg); }
    /* small screens: fill the screen, stack text fields and selects under their label */
    @media (max-width: 600px) {
      .xembed-overlay { place-items: stretch; }
      .xembed-panel { width: 100vw; max-height: none; height: 100vh; height: 100dvh; border-radius: 0; }
      .xembed-row:has(input[type="text"], select) { flex-direction: column; align-items: stretch; gap: 8px; }
      .xembed-row input[type="text"], .xembed-row select { width: 100%; }
    }
    @media (prefers-reduced-motion: reduce) { .xembed-panel *, .xembed-panel *::before { transition: none !important; } }
  `);
})();
