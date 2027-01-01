// ==UserScript==
// @name         xembed
// @namespace    https://github.com/13c37/xembed
// @version      1.0.20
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

// built from src/ in github.com/13c37/xtweaks by build.js, edit the sources there

(() => {
  'use strict';

  const APP = { name: 'xembed', single: true,
    icon: 'M1 12a7 7 0 0 1 7-7h2v2H8a5 5 0 1 0 0 10h2v2H8a7 7 0 0 1-7-7m20 0a5 5 0 0 0-5-5h-2V5h2a7 7 0 1 1 0 14h-2v-2h2a5 5 0 0 0 5-5m-4-1v2H7v-2z' };

  // ── core: modules, settings, settings panel, toast ─────────────────────────
  // APP (written by build.js) says which script this is: xtweaks with every module, or a single script with one.
  // every tweak is a module (src/modules/*.js) that registers itself with defineModule().
  // the core loads each module's settings, starts the switched-on ones (each on its own, so one
  // broken module can't take the others down) and builds one settings panel for all of them.

  // a second copy (installed twice, or in two managers) would run every tweak twice
  // (a flag on the page's window: at document-start there is no <html> element yet)
  if (unsafeWindow[`${APP.name}Loaded`]) return;
  unsafeWindow[`${APP.name}Loaded`] = true;

  const LOG = `[${APP.name}]`;
  const IMAGE_PAGE = location.hostname === 'pbs.twimg.com';

  /**
   * @typedef {object} Module
   * @property {string} id         storage key and css prefix (`xembed-<id>-…`), never renamed
   * @property {string} name       switch label in the panel
   * @property {string} [hint]     one short line under the name
   * @property {(settings: object) => string} [summary]  what it does right now, shown instead of the hint while it is on; '' = the hint
   * @property {object} defaults   the module's settings
   * @property {Array} fields      [[section, [[key, label, control, hint?]]]]; control: 'switch' | 'text' | 'text:<placeholder>' | [[value, text]]
   * @property {(settings: object) => void} [load]   fixes stored values after loading (e.g. a removed preset)
   * @property {(key: string, value: any) => any} [clean]  cleans a form value before it is saved
   * @property {(inputs: object) => void} [sync]     disables fields that do nothing with the others as they are; the panel hides them
   * @property {(key: string, input: HTMLElement) => HTMLElement | void} [helper]  extra controls under a field's row
   * @property {(settings: object) => ({ refresh?: () => void, spots?: () => Spot[] } | void)} start  runs once, if
   *   switched on; without refresh, changed settings apply after reloading x. spots: see watchSpots()
   * @property {() => boolean} [startsOff]  asked once, before a switch is stored for it: true switches the tweak off (a
   *   setting that became a tweak of its own keeps the user's choice)
   * @property {() => string | false} [standalone]  name of the single script that does this tweak's work on this page instead
   * @property {boolean} [imagePages]  also runs on photo pages (pbs.twimg.com/media/…)
   */
  /**
   * something a module must find on x's pages to work
   * @typedef {[message: string, place: string, found: () => boolean | null]} Spot  place: selector of what has the spot in it;
   *   found: null when this page can't tell
   */
  /** @type {Module[]} */
  const MODULES = [];
  const defineModule = (mod) => MODULES.push(mod);

  const enabled = GM_getValue('modules', {});
  const isOn = (mod) => APP.single || enabled[mod.id] !== false; // a single script has no module switch
  // single scripts keep the key they had before they were built from here: users' settings live under it
  const storageKey = (mod) => (APP.single ? 'settings' : mod.id);
  const store = {};
  const running = {};
  // what the page runs with until its next load: the panel offers a reload while the settings say something else
  const atStart = {};
  /** the settings a running module has read once and for all */
  const readOnce = (mod) => (running[mod.id] && !running[mod.id].refresh ? JSON.stringify(store[mod.id]) : '');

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

  let toastTimer;
  function toast(text) {
    let el = document.querySelector('.xembed-toast');
    if (!el) document.body.append((el = h('div', { className: 'xembed-toast', role: 'status' })));
    el.textContent = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.remove(), 2500);
  }

  function startModules() {
    for (const mod of MODULES) {
      store[mod.id] = { ...mod.defaults, ...GM_getValue(storageKey(mod), {}) };
      if (IMAGE_PAGE && !mod.imagePages) continue;
      try {
        if (!APP.single && enabled[mod.id] === undefined && mod.startsOff?.()) {
          enabled[mod.id] = false;
          GM_setValue('modules', { ...enabled });
        }
        mod.load?.(store[mod.id]);
        if (isOn(mod)) running[mod.id] = mod.start(store[mod.id]) || {};
      } catch (err) {
        console.error(LOG, `${mod.id} failed to start`, err);
      }
      atStart[mod.id] = { on: isOn(mod), read: readOnce(mod) };
    }
  }

  // ── self-check ──────────────────────────────────────────────────────────
  // x changes its pages without notice, and a module that no longer finds its spot just does nothing. so every few seconds
  // the core looks for each module's spots and writes one line to the console when one is missing although its places are
  // there. only on the home feed and on post pages: other pages have posts without photos, buttons or rows of their own.
  // it only reads the page: nothing is sent, and the line holds nothing about the posts.
  function watchSpots() {
    const PAGES = /^\/(?:home|\w{1,20}\/status\/\d+)\/?$/;
    const EVERY = 5000; // ms
    const PLACES = 3; // so many places without the spot on the page …
    const TIMES = 3; // … on so many looks in a row: a page still loading is not a changed page
    const misses = new Map();
    const settled = new Set(); // found or reported: done until the next page load
    setInterval(() => {
      if (document.hidden) return;
      for (const mod of MODULES) {
        for (const [message, place, found] of running[mod.id]?.spots?.() || []) {
          const key = `${mod.id}: ${message}`;
          if (settled.has(key)) continue;
          const there = PAGES.test(location.pathname) && document.querySelectorAll(place).length >= PLACES ? found() : null;
          if (there === null) misses.delete(key);
          else if (there) settled.add(key);
          else {
            misses.set(key, (misses.get(key) || 0) + 1);
            if (misses.get(key) < TIMES) continue;
            settled.add(key);
            const layout = document.getElementById('react-root') ? 'old' : 'new';
            console.warn(LOG, `${GM_info.script.version}: ${key} (${layout} layout). x may have changed its page`);
          }
        }
      }
    }, EVERY);
  }

  // ── settings panel ───────────────────────────────────────────────────────
  // shared with the author's standalone userscripts (xembed, xsave, twOpenOriginalImage): opening one settings
  // panel closes the others. the name is a contract between all of them.
  const PANEL_EVENT = '13c37:settings-open';
  let announcing = false;
  // the tweaks as people meet them: the feed, then what is in it, then taking something out of x. only the panel's order:
  // the modules start in the order of build.js
  const PANEL_ORDER = ['filter', 'viewer', 'drag', 'volume', 'save', 'embed'];
  // the search finds a setting by any word of its line here, whichever one its label uses
  const SAME_WORDS = [
    ['post', 'posts', 'tweet', 'tweets'],
    ['repost', 'reposts', 'retweet', 'retweets'],
    ['photo', 'photos', 'image', 'images', 'picture', 'pictures'],
    ['download', 'downloads', 'save'],
    ['volume', 'sound', 'loudness', 'audio', 'mute'],
    ['hide', 'hides', 'filter', 'block', 'remove'],
    ['ads', 'promoted', 'sponsored'],
    ['blue check', 'verified'],
    ['ai generated', 'ai labels'],
    ['words', 'keywords', 'muted words'],
    ['file name', 'file names', 'filename'],
    ['direct messages', 'dm', 'chat'],
    ['timeline', 'feed'],
    ['message after copying', 'toast', 'notification'],
    ['ctrl', 'shortcut', 'hotkey', 'keyboard'],
  ];
  /** lowercase words with one space before each, so that ' ad' finds "ads" but not "download" */
  const searchable = (text) => ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()}`;

  function openSettings() {
    if (document.querySelector('.xembed-overlay')) return;
    announcing = true;
    document.dispatchEvent(new CustomEvent(PANEL_EVENT));
    announcing = false;

    /** inputs[module id] = { '': module switch, [key]: field } */
    const inputs = {};
    const control = (id, key, kind) => {
      const input = kind === 'switch' ? h('input', { type: 'checkbox', role: 'switch', className: 'xembed-switch' })
        : typeof kind === 'string' ? h('input', { type: 'text', spellcheck: false, placeholder: kind.slice(5) })
        : h('select', {}, ...kind.map(([value, text]) => h('option', { value, textContent: text })));
      input.dataset.key = key ? `${id}.${key}` : id;
      (inputs[id] ||= {})[key] = input;
      return input;
    };
    const row = (input, label, hint, className = 'xembed-row') =>
      h('label', { className }, h('span', { textContent: label }, hint && h('small', { textContent: hint })), input);
    /** what the search goes through, per module: { mod, section, head, body, text, rows: [{ el, input, text }] } */
    const index = [];
    const indexed = (...parts) => {
      const text = searchable(parts.flat().join(' '));
      const same = SAME_WORDS.filter((words) => words.some((word) => `${text} `.includes(` ${word} `)));
      return text + searchable(same.flat().join(' '));
    };
    const section = (mod) => {
      const entry = { mod, text: indexed(mod.name, mod.hint || ''), rows: [] };
      const fields = mod.fields.map(([title, rows]) => h('div', { className: 'xembed-fields' },
        h('h3', { textContent: title }),
        ...rows.map(([key, label, kind, hint]) => {
          const input = control(mod.id, key, kind);
          const more = mod.helper?.(key, input);
          const el = more ? h('div', { className: 'xembed-field' }, row(input, label, hint), more) : row(input, label, hint);
          entry.rows.push({ el, input, text: indexed(mod.name, title, label, hint || '', Array.isArray(kind) ? kind.map(([, text]) => text) : '') });
          return el;
        })));
      if (!APP.single) {
        const on = control(mod.id, '', 'switch');
        const other = mod.standalone?.();
        if (other) {
          // nothing here would have an effect: no switch and no settings to open, only who does the work
          entry.text += entry.rows.map(({ text }) => text).join('');
          entry.rows = [];
          entry.head = h('div', { className: 'xembed-head' }, h('div', { className: 'xembed-open' },
            h('span', { textContent: mod.name }, h('small', { textContent: `${other} is installed and does this, with its own settings` }))));
          entry.body = h('div', { className: 'xembed-body', hidden: true });
          entry.section = h('section', { className: 'xembed-module' }, entry.head);
          index.push(entry);
          return entry.section;
        }
        const name = h('span', { textContent: mod.name }, (entry.hint = h('small', {})));
        on.ariaLabel = mod.name;
        on.id = `xembed-on-${mod.id}`;
        // without settings of its own there is nothing to open: the row switches the tweak
        entry.head = fields.length ? h('button', { type: 'button', className: 'xembed-open', ariaExpanded: 'false', onclick: () => open(entry, entry.body.hidden) }, name)
          : h('label', { className: 'xembed-open', htmlFor: on.id }, name);
        entry.head = h('div', { className: 'xembed-head' }, entry.head, on);
      }
      entry.body = h('div', { className: 'xembed-body', hidden: !APP.single }, ...fields);
      entry.section = h('section', { className: 'xembed-module' }, entry.head, entry.body);
      index.push(entry);
      return entry.section;
    };
    const open = ({ head, body }, opened) => {
      body.hidden = !opened;
      const button = head?.querySelector('button');
      if (button) button.ariaExpanded = String(opened);
    };

    // while there is text in the search, only what it finds shows, under its tweak's name; afterwards all tweaks are closed
    const search = !APP.single && h('input', { type: 'search', className: 'xembed-search', placeholder: 'search settings', ariaLabel: 'search settings', spellcheck: false, autocomplete: 'off' });
    const none = h('p', { className: 'xembed-none', role: 'status', hidden: true });
    const find = () => {
      const words = searchable(search.value).split(' ').filter(Boolean).map((word) => ` ${word}`);
      const fits = (text) => words.every((word) => text.includes(word));
      let found = false;
      for (const entry of index) {
        for (const { el, text } of entry.rows) el.hidden = !fits(text);
        for (const group of entry.body.children) group.hidden = [...group.children].every((el) => el.tagName === 'H3' || el.hidden);
        const rows = entry.rows.some(({ el }) => !el.hidden);
        entry.section.hidden = !rows && !fits(entry.text);
        open(entry, words.length > 0 && rows);
        found ||= !entry.section.hidden;
      }
      panel.classList.toggle('xembed-searching', words.length > 0);
      none.hidden = found;
      none.textContent = found ? '' : `no setting for “${search.value.trim()}”`;
      panel.scrollTop = 0;
    };

    const value = (input) => (input.type === 'checkbox' ? input.checked : input.value);
    const sync = () => {
      for (const mod of MODULES) {
        const { '': on = { checked: true }, ...fields } = inputs[mod.id];
        for (const input of Object.values(fields)) input.disabled = false;
        mod.sync?.(fields);
        // off because of another setting of the tweak: out of the way. off with the whole tweak: greyed out
        for (const { el, input } of index.find((entry) => entry.mod === mod).rows) {
          el.classList.toggle('xembed-idle', input.disabled);
        }
        if (!on.checked) for (const input of Object.values(fields)) input.disabled = true;
      }
    };
    const fill = (values, modules) => {
      for (const mod of MODULES) {
        for (const [key, input] of Object.entries(inputs[mod.id])) {
          input[input.type === 'checkbox' ? 'checked' : 'value'] = key ? values(mod)[key] : modules(mod);
          if (input.type === 'text') input.dispatchEvent(new Event('input'));
        }
      }
      sync();
    };
    // changes save as they are made (switches act at once, see docs/settings-panel.md); a reload hint waits for close
    const switched = (mod) => isOn(mod) !== atStart[mod.id].on;
    const due = (mod) => !mod.standalone?.() && (switched(mod) || readOnce(mod) !== atStart[mod.id].read);
    const state = (mod) => isOn(mod) + readOnce(mod);
    const atOpen = Object.fromEntries(MODULES.map((mod) => [mod.id, state(mod)]));
    /** what the panel says about the settings as they are saved */
    const showState = () => {
      for (const { mod, hint } of index) if (hint) hint.textContent = (isOn(mod) && mod.summary?.(store[mod.id])) || mod.hint;
      if (reload) reload.hidden = !(by.hidden = MODULES.some(due));
    };
    // another tab may have saved since this page loaded: take its values over first, or the next change here would undo them
    Object.assign(enabled, GM_getValue('modules', {}));
    for (const mod of MODULES) {
      const settings = store[mod.id];
      const before = JSON.stringify(settings);
      Object.assign(settings, mod.defaults, GM_getValue(storageKey(mod), {}));
      mod.load?.(settings);
      if (JSON.stringify(settings) !== before) running[mod.id]?.refresh?.();
    }
    let filling = true;
    const save = () => {
      if (filling) return;
      for (const mod of MODULES) {
        const { '': on, ...fields } = inputs[mod.id];
        const settings = store[mod.id];
        const before = JSON.stringify(settings);
        for (const [key, input] of Object.entries(fields)) settings[key] = mod.clean ? mod.clean(key, value(input)) : value(input);
        if (on) enabled[mod.id] = on.checked;
        if (JSON.stringify(settings) === before) continue;
        GM_setValue(storageKey(mod), { ...settings });
        running[mod.id]?.refresh?.();
      }
      if (!APP.single) GM_setValue('modules', { ...enabled });
      showState();
    };
    const close = () => {
      overlay.remove();
      theme.disconnect();
      clearTimeout(resetTimer);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener(PANEL_EVENT, onOtherPanel);
      // only what changed since the panel opened: closing it again doesn't ask again
      const changed = MODULES.filter((mod) => due(mod) && state(mod) !== atOpen[mod.id]);
      if (changed.some(switched)) toast('Reload x to switch tweaks on or off');
      else if (changed.length) toast('Reload x to apply the changes');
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
      e.stopPropagation(); // x's shortcuts must not run behind the dialog
      const at = document.activeElement;
      if (e.key === 'Escape') {
        if (!search?.value) return close();
        e.preventDefault(); // the first esc only clears the search
        search.value = '';
        find();
        search.focus();
      } else if (e.key === 'Tab') trapTab(e);
      else if (!search || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      else if (at === search && (e.key === 'Enter' || e.key === 'ArrowDown')) {
        e.preventDefault();
        const usable = [...panel.querySelectorAll('main input, main button, main select')].filter((el) => !el.disabled && el.offsetParent);
        // a search goes straight to the first setting it found
        (usable.find((el) => search.value.trim() && el.closest('.xembed-body')) || usable[0])?.focus();
      } else if (/^\S$/u.test(e.key) && !at.matches?.('input:not([type="checkbox"]), select')) search.focus(); // typing anywhere searches
    };
    // reset applies at once, so it asks twice
    let resetTimer;
    const resetLabel = 'reset to defaults';
    const calm = () => {
      reset.textContent = resetLabel;
      reset.classList.remove('xembed-sure');
    };
    const reset = h('button', { type: 'button', textContent: resetLabel, className: 'xembed-link xembed-reset', onclick: () => {
      if (reset.textContent === resetLabel) {
        reset.textContent = 'click again to reset';
        reset.classList.add('xembed-sure');
        resetTimer = setTimeout(calm, 3000);
        return;
      }
      clearTimeout(resetTimer);
      calm();
      filling = true;
      fill((mod) => mod.defaults, () => true);
      filling = false;
      save();
    } });
    const link = (href, textContent, title) => h('a', { href, textContent, title, target: '_blank', rel: 'noopener' });
    const by = h('span', { className: 'xembed-by' }, 'maintained by ', link('https://github.com/13c37', '13c37', '13c37 on github'));
    // a single script applies everything at once
    const reload = !APP.single && h('button', { type: 'button', className: 'xembed-reload', hidden: true, textContent: 'reload x to apply', onclick: () => location.reload() });
    const sorted = [...MODULES].sort((a, b) => PANEL_ORDER.indexOf(a.id) - PANEL_ORDER.indexOf(b.id));

    const panel = h('div', { className: `xembed-panel${isDark() ? ' xembed-dark' : ''}`, role: 'dialog', ariaModal: 'true', tabIndex: -1 },
      h('header', {},
        h('h2', { id: 'xembed-title' }, link(`https://github.com/13c37/${APP.name}`, APP.name, `${APP.name} on github`),
          h('span', { className: 'xembed-version', textContent: `v${GM_info.script.version}` })),
        search,
        h('button', { type: 'button', className: 'xembed-x', ariaLabel: 'close', title: 'close', onclick: close })),
      h('main', {}, ...sorted.map(section), none),
      h('footer', {}, reset, by, reload));
    panel.setAttribute('aria-labelledby', 'xembed-title');
    const overlay = h('div', { className: 'xembed-overlay', onclick: (e) => { if (e.target === overlay) close(); } }, panel);
    // follow x's theme while the panel is open: new x sets <html data-theme>, old x the body background
    const theme = new MutationObserver(() => panel.classList.toggle('xembed-dark', isDark()));
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    theme.observe(document.body, { attributes: true, attributeFilter: ['style'] });
    // the search is not a setting: it never reaches the listeners that save
    if (search) {
      search.addEventListener('input', (e) => (e.stopPropagation(), find()));
      search.addEventListener('change', (e) => e.stopPropagation());
    }
    overlay.addEventListener('change', () => (sync(), save()));
    overlay.addEventListener('input', save);
    fill((mod) => store[mod.id], isOn);
    filling = false;
    showState();
    document.addEventListener('keydown', onKey, true);
    document.addEventListener(PANEL_EVENT, onOtherPanel);
    document.body.append(overlay);
    // ready to type; on a touch screen that would only bring up the keyboard
    (search && matchMedia('(hover: hover) and (pointer: fine)').matches ? search : panel).focus();
  }

  // ── settings entry in x's More menu ──────────────────────────────────────
  // one "Scripts" row above "Settings and privacy" for all of the author's x scripts (docs/x-ui-rules.md, rule 10): a
  // copy of x's settings row, so it looks like x's own. a click closes x's menu and asks every script for its row
  // (13c37:settings-menu); each one that runs adds a button that opens its panel. one script: its panel opens at once.
  // the attribute names and the event are a contract between all of them; whichever script comes first adds the entry.
  // the same block is in every script.
  function navSettings(name, icon, open) {
    const EVENT = '13c37:settings-menu', ENTRY = 'data-13c37-settings', MENU = 'data-13c37-menu';
    // x's own icon-code
    const CODE = 'm10.85 10.5-3.11 3.42-1.48-1.34 1.89-2.08-1.89-2.08 1.48-1.34zM14.1 2.5q1.65-.02 2.7.06c.74.06 1.38.18 1.97.48a5 5 0 0 1 2.19 2.19c.3.6.42 1.23.48 1.96q.08 1.06.06 2.71v4.2q.02 1.65-.06 2.7a5 5 0 0 1-.48 1.97 5 5 0 0 1-2.19 2.19c-.6.3-1.23.42-1.96.48q-1.06.08-2.71.06H9.9q-1.65.02-2.7-.06a5 5 0 0 1-1.97-.48 5 5 0 0 1-2.19-2.19c-.3-.6-.42-1.23-.48-1.96q-.07-1.06-.06-2.71V9.9q-.02-1.65.06-2.7c.06-.74.18-1.38.48-1.97a5 5 0 0 1 2.19-2.19c.6-.3 1.23-.42 1.96-.48q1.06-.07 2.71-.06zm-4.2 2c-1.14 0-1.93 0-2.55.05-.6.05-.95.14-1.21.28a3 3 0 0 0-1.31 1.3 3 3 0 0 0-.28 1.22c-.05.62-.05 1.41-.05 2.55v4.2c0 1.14 0 1.93.05 2.55.05.6.14.95.28 1.21a3 3 0 0 0 1.3 1.31c.27.14.62.23 1.22.28.62.05 1.41.05 2.55.05h4.2c1.14 0 1.93 0 2.55-.05.6-.05.95-.14 1.21-.28a3 3 0 0 0 1.31-1.3c.14-.27.23-.62.28-1.22.05-.62.05-1.41.05-2.55V9.9c0-1.14 0-1.93-.05-2.55a3 3 0 0 0-.28-1.21 3 3 0 0 0-1.3-1.31 3 3 0 0 0-1.22-.28c-.62-.05-1.41-.05-2.55-.05z';
    // x-web's own menu values; the fallbacks are the old layout's look.
    // the nav rule hides the entry older versions of the scripts still add there
    const CSS = `
      nav [${ENTRY}] { display: none !important; }
      [${ENTRY}] { cursor: pointer; }
      [${ENTRY}]:hover, [${ENTRY}]:focus-visible { outline: 0; background-color: var(--x-hover-subtle, rgba(127, 127, 127, .15)); }
      .x13-list { --bg: #fff; --fg: #0f1419; --glow: rgba(101, 119, 134, .2) 0 0 15px, rgba(101, 119, 134, .15) 0 0 3px 1px;
        position: fixed; z-index: 2147483646; box-sizing: border-box; min-width: 180px; padding: 4px; border: .5px solid var(--x-border-normal, transparent);
        border-radius: calc(16px * var(--x-radius-m, 1)); background: var(--x-bg-modal, var(--bg)); color: var(--x-fg-primary, var(--fg)); box-shadow: var(--x-shadow-lg, var(--glow));
        font: 500 calc(15px * var(--x-font-scale, 1))/calc(20px * var(--x-font-scale, 1)) var(--x-font-sans, TwitterChirp, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif); }
      .x13-list.x13-dark { --bg: #000; --fg: #e7e9ea; --glow: rgba(255, 255, 255, .2) 0 0 15px, rgba(255, 255, 255, .15) 0 0 3px 1px; }
      .x13-list button { display: flex; align-items: center; gap: 12px; width: 100%; margin: 0; padding: 10px 12px; border: 0; border-radius: calc(16px * var(--x-radius-m, 1));
        background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
      .x13-list button:hover, .x13-list button:focus-visible { outline: 0; background: var(--x-hover-subtle, rgba(127, 127, 127, .15)); }
      .x13-list svg, .x13-list button:not(:has(svg))::before { content: ""; flex: none; width: 20px; height: 20px; }`;

    const dark = () => {
      const theme = document.documentElement.dataset.theme;
      if (theme) return theme !== 'light';
      const [r, g, b] = (getComputedStyle(document.body).backgroundColor.match(/\d+/g) || [255, 255, 255]).map(Number);
      return r + g + b < 384;
    };
    const stop = (e) => (e.preventDefault(), e.stopPropagation());
    const draw = (svg, d) => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      path.setAttribute('fill-rule', 'evenodd');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'currentColor');
      svg.setAttribute('aria-hidden', 'true');
      svg.replaceChildren(path);
      return svg;
    };

    // x's menu fades out and hands the focus back to More: once it's gone, return it to what we opened
    const keepFocus = (menu) => {
      const ours = document.activeElement;
      if (ours === document.body || menu.contains(ours)) return;
      const gone = new MutationObserver(() => {
        if (menu.isConnected) return;
        gone.disconnect();
        requestAnimationFrame(() => ours.isConnected && !ours.closest('body > *').contains(document.activeElement) && ours.focus());
      });
      gone.observe(document.body, { childList: true, subtree: true });
    };

    const openList = (box) => {
      document.querySelector(`[${MENU}]`)?.remove();
      const list = document.createElement('div');
      list.className = `x13-list${dark() ? ' x13-dark' : ''}`;
      list.setAttribute('role', 'menu');
      list.setAttribute('aria-label', 'Scripts');
      list.setAttribute(MENU, '');
      document.body.append(list);
      // every script of the set adds its row now
      document.dispatchEvent(new CustomEvent(EVENT));
      const rows = [...list.children].sort((a, b) => a.textContent.localeCompare(b.textContent));
      if (rows.length < 2) {
        list.remove();
        return rows[0]?.click();
      }
      list.append(...rows);
      // where x's menu was, growing up from the same corner
      list.style.left = `${box.left}px`;
      list.style.bottom = `${innerHeight - box.bottom}px`;
      const close = (e) => {
        if (e.type === 'pointerdown' && list.contains(e.target)) return;
        if (e.type === 'keydown') {
          const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
          if (step) return stop(e), rows.at((rows.indexOf(document.activeElement) + step) % rows.length).focus();
          if (e.key !== 'Escape') return;
        }
        list.remove();
      };
      const off = new MutationObserver(() => {
        if (list.isConnected) return;
        off.disconnect();
        document.removeEventListener('pointerdown', close, true);
        document.removeEventListener('keydown', close, true);
        window.removeEventListener('resize', close);
      });
      off.observe(document.body, { childList: true });
      document.addEventListener('pointerdown', close, true);
      document.addEventListener('keydown', close, true);
      window.addEventListener('resize', close);
      rows[0].focus();
    };

    const addEntry = () => {
      const settings = document.querySelector('[role="menu"] a[role="menuitem"][href="/settings"]');
      const menu = settings?.closest('[role="menu"]');
      if (!menu || menu.querySelector(`[${ENTRY}]`)) return;
      // x-web wraps every row in a div of its own, the old layout doesn't
      const wrapped = settings.parentElement.children.length === 1;
      const row = wrapped ? settings.parentElement : settings;
      const copy = row.cloneNode(true);
      const entry = wrapped ? copy.firstElementChild : copy;
      for (const el of [copy, ...copy.querySelectorAll('*')]) for (const attr of ['id', 'data-testid', 'href']) el.removeAttribute(attr);
      entry.setAttribute(ENTRY, '');
      // x's hover style wants it; x sets it itself on its own rows
      entry.setAttribute('data-highlighted', '');
      entry.tabIndex = -1;
      entry.title = 'settings of the 13c37 scripts';
      // x's own svg element with another path inside, so its size and colour stay x's
      const svg = entry.querySelector('svg');
      if (svg) (svg.removeAttribute('data-icon'), draw(svg, CODE));
      // the label: the last element with text and no children ("Settings and privacy", in any language)
      const label = [...entry.querySelectorAll('*')].filter((el) => !el.children.length && el.textContent.trim()).pop();
      if (label) label.textContent = 'Scripts';

      const go = (e) => {
        stop(e);
        const box = menu.getBoundingClientRect();
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true }));
        openList(box);
        keepFocus(menu);
      };
      entry.addEventListener('click', go);
      // x's arrow keys only know x's rows: step onto and off ours here, leave the rest to x
      menu.addEventListener('keydown', (e) => {
        if (!entry.isConnected) return;
        const at = document.activeElement;
        if (at === entry && (e.key === 'Enter' || e.key === ' ')) return go(e);
        const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
        const rows = [...menu.querySelectorAll('[role="menuitem"]')].filter((el) => el.offsetHeight);
        const next = step && rows.includes(at) && rows[rows.indexOf(at) + step];
        if (next && (at === entry || next === entry)) (stop(e), next.focus());
      }, true);
      row.before(copy);
    };

    // this script's row in the list
    document.addEventListener(EVENT, () => {
      const list = document.querySelector(`[${MENU}]`);
      if (!list) return;
      const row = document.createElement('button');
      row.type = 'button';
      row.setAttribute('role', 'menuitem');
      row.append(draw(document.createElementNS('http://www.w3.org/2000/svg', 'svg'), icon), name);
      row.onclick = () => (list.remove(), open());
      list.append(row);
    });
    // x builds its menu on every open: add the entry whenever it's missing
    let queued = false;
    const check = () => {
      queued = false;
      addEntry();
    };
    // the script starts before the page has a body
    const watch = () => {
      if (!document.querySelector('style[data-x13-list]')) {
        const style = document.createElement('style');
        style.setAttribute('data-x13-list', '');
        style.textContent = CSS;
        document.head.append(style);
      }
      new MutationObserver(() => queued || ((queued = true), requestAnimationFrame(check))).observe(document.body, { childList: true, subtree: true });
      check();
    };
    if (document.body) watch();
    else document.addEventListener('DOMContentLoaded', watch, { once: true });
  }

  const CORE_CSS = `
    .xembed-toast { position: fixed; left: 50%; bottom: 32px; transform: translateX(-50%); z-index: 2147483647; pointer-events: none;
      padding: 12px 16px; border-radius: 4px; background: var(--x-fg-brand, rgb(29, 155, 240)); color: #fff;
      font: 15px/20px var(--x-font-sans, TwitterChirp, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif);
      box-shadow: rgba(101, 119, 134, .2) 0 0 15px, rgba(101, 119, 134, .15) 0 0 3px 1px; animation: xembed-in .15s ease-out; }
    @keyframes xembed-in { from { opacity: 0; transform: translate(-50%, 8px); } }
    .xembed-overlay { position: fixed; inset: 0; z-index: 2147483647; display: grid; place-items: start center; padding-top: 10vh; background: rgba(0, 0, 0, .55);
      font: 15px/1.35 var(--x-font-sans, TwitterChirp, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif); }
    /* its own quiet look, one colour (docs/settings-panel.md) */
    .xembed-panel { color-scheme: light; --bg: #fff; --fg: #16181a; --muted: #62676c; --line: #e6e8ea; --off: #c3c8cc; --hover: #f1f2f4; --raised: #f7f8f9;
      position: relative; inset: auto; display: block; margin: 0; padding: 0; border: 0;
      box-sizing: border-box; width: min(560px, calc(100vw - 32px)); max-height: calc(90vh - 16px); max-height: calc(90dvh - 16px);
      overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; outline: none;
      background: var(--bg); color: var(--fg); border-radius: 16px; box-shadow: 0 16px 48px rgba(0, 0, 0, .25); }
    .xembed-panel.xembed-dark { color-scheme: dark; --bg: #0b0a09; --fg: #ecebea; --muted: #8f8c89; --line: #242220; --off: #3b3836; --hover: #1c1a18; --raised: #141211;
      box-shadow: 0 0 0 1px #242220, 0 16px 48px rgba(0, 0, 0, .6); }
    .xembed-panel * { box-sizing: border-box; font: inherit; color: inherit; }
    .xembed-panel [hidden] { display: none !important; }
    /* solid bars: nothing see-through (docs/settings-panel.md) */
    .xembed-panel header, .xembed-panel footer { position: sticky; z-index: 1; display: flex; align-items: center; gap: 12px; background: var(--bg); }
    .xembed-panel header { top: 0; height: 56px; padding: 0 12px 0 20px; border-bottom: 1px solid var(--line); }
    .xembed-panel footer { bottom: 0; flex-wrap: wrap; justify-content: space-between; gap: 4px 16px; min-height: 48px; padding: 8px 20px;
      border-top: 1px solid var(--line); color: var(--muted); font-size: 13px; }
    .xembed-panel h2 { display: flex; align-items: baseline; gap: 8px; margin: 0 auto 0 0; }
    .xembed-panel h2 a { font-weight: 700; text-decoration: none; white-space: nowrap; }
    .xembed-panel h2 a:hover, .xembed-by a:hover { text-decoration: underline; }
    .xembed-version { color: var(--muted); font-size: 13px; }
    .xembed-panel .xembed-by a { color: inherit; text-decoration: none; }
    .xembed-panel .xembed-search { flex: 0 1 240px; min-width: 0; height: 36px; padding: 0 12px; border: 0; border-radius: 10px; background: var(--hover); outline: none; }
    .xembed-panel .xembed-search::placeholder { color: var(--muted); opacity: 1; }
    .xembed-panel main { padding: 8px; }
    /* no lines between the tweaks: an open one is a raised block, its name stays in sight while its settings scroll */
    .xembed-module { padding: 0 12px; border-radius: 12px; }
    .xembed-module:has(> .xembed-head) { scroll-margin: 64px; }
    .xembed-module:has(> .xembed-head button[aria-expanded="true"]) { --bg: var(--raised); background: var(--raised); }
    .xembed-module:has(> .xembed-head button[aria-expanded="true"]) + .xembed-module:has(> .xembed-head button[aria-expanded="true"]) { margin-top: 8px; }
    .xembed-module:has(> .xembed-head button[aria-expanded="true"]) > .xembed-head { position: sticky; top: 56px; z-index: 1; margin: 0 -12px; padding: 0 12px; border-radius: 12px; background: var(--raised); }
    /* a tweak: the row opens its settings, the switch beside it turns it on or off */
    .xembed-head { display: flex; align-items: center; gap: 16px; }
    .xembed-panel .xembed-open { flex: 1; min-width: 0; display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 64px;
      padding: 10px 0; text-align: left; cursor: pointer; }
    .xembed-panel div.xembed-open { cursor: default; }
    .xembed-open > span { font-weight: 600; transition: opacity .15s; }
    .xembed-head:has(.xembed-switch:not(:checked)) .xembed-open > span { opacity: .55; }
    .xembed-open small { font-weight: 400; }
    .xembed-panel button.xembed-open::after { content: ""; flex: none; width: 7px; height: 7px; margin: -4px 4px 0 0; border: solid var(--muted); border-width: 0 1.5px 1.5px 0;
      transform: rotate(45deg); transition: transform .15s; }
    .xembed-panel button.xembed-open:hover::after { border-color: var(--fg); }
    .xembed-panel button.xembed-open[aria-expanded="true"]::after { margin-top: 4px; transform: rotate(-135deg); }
    .xembed-body { padding-bottom: 16px; animation: xembed-body .15s ease-out; }
    @keyframes xembed-body { from { opacity: 0; transform: translateY(-4px); } }
    .xembed-panel h3 { margin: 12px 0 2px; color: var(--muted); font-size: 13px; font-weight: 400; }
    .xembed-body > .xembed-fields:first-child h3 { margin-top: 0; }
    /* a single script's sections have no module name above them */
    .xembed-module:not(:has(> .xembed-head)) .xembed-fields h3 { margin: 16px 0 2px; }
    .xembed-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 44px; padding: 8px 0; cursor: pointer; }
    .xembed-row:has(:disabled) { opacity: .45; cursor: default; }
    .xembed-fields:not(:has(:enabled)) h3 { opacity: .45; }
    .xembed-panel small { display: block; color: var(--muted); font-size: 13px; }
    /* a setting that does nothing with the choice above it: only a search still shows it */
    .xembed-panel:not(.xembed-searching) .xembed-idle { display: none; }
    .xembed-none { margin: 0; padding: 32px 0; color: var(--muted); text-align: center; overflow-wrap: anywhere; }
    .xembed-row input[type="text"], .xembed-row select { flex: none; width: 230px; height: 36px; padding: 0 10px; border: 1px solid var(--line);
      border-radius: 10px; background: var(--bg); outline: none; }
    .xembed-row input[type="text"]:focus { border-color: var(--fg); }
    /* a select reads as its value, the arrow drawn in css */
    .xembed-row select { appearance: none; width: auto; max-width: 250px; margin: -4px -10px -4px 0; padding-right: 28px; border-color: transparent; text-align-last: right; text-overflow: ellipsis; cursor: pointer;
      background: linear-gradient(45deg, transparent 50%, var(--muted) 50%) right 15px center / 5px 5px no-repeat,
        linear-gradient(-45deg, transparent 50%, var(--muted) 50%) right 10px center / 5px 5px no-repeat, var(--bg); }
    .xembed-row select:enabled:hover { background-color: var(--hover); }
    .xembed-row select option { background: var(--bg); color: var(--fg); }
    .xembed-switch { appearance: none; flex: none; position: relative; width: 40px; height: 24px; margin: 0; border-radius: 12px;
      background: var(--off); cursor: pointer; transition: background-color .15s; }
    .xembed-switch::before { content: ""; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%;
      background: #fff; transition: transform .15s, background-color .15s; }
    /* a setting weighs less than the tweak it belongs to */
    .xembed-row .xembed-switch { width: 34px; height: 20px; }
    .xembed-row .xembed-switch::before { width: 14px; height: 14px; }
    .xembed-row .xembed-switch:checked::before { transform: translateX(14px); }
    .xembed-switch:checked { background: var(--fg); }
    .xembed-switch:checked::before { background: var(--bg); }
    .xembed-head .xembed-switch:checked::before { transform: translateX(16px); }
    .xembed-panel button, .xembed-link { border: 0; background: none; cursor: pointer; text-decoration: none; }
    .xembed-link:hover { text-decoration: underline; }
    .xembed-help { padding: 0 0 8px; }
    .xembed-field:has(:disabled) .xembed-help { opacity: .45; pointer-events: none; }
    .xembed-example { margin-bottom: 8px; color: var(--muted); font-size: 13px; overflow-wrap: anywhere; }
    .xembed-tokens { display: flex; flex-wrap: wrap; gap: 6px; }
    .xembed-panel .xembed-token { padding: 3px 10px; border: 1px solid var(--line); border-radius: 9999px; color: var(--fg); font-size: 13px; }
    .xembed-panel .xembed-token:hover { border-color: var(--fg); }
    .xembed-panel footer .xembed-reset { min-height: 24px; padding: 0; color: var(--muted); font-size: 13px; }
    .xembed-panel footer .xembed-reset.xembed-sure { color: #f4212e; }
    .xembed-panel footer .xembed-reload { min-height: 32px; padding: 0 14px; border-radius: 9999px; background: var(--fg); color: var(--bg); font-size: 13px; font-weight: 600; }
    .xembed-panel :focus-visible { outline: 2px solid var(--fg); outline-offset: 2px; }
    .xembed-panel .xembed-search:focus-visible { outline: 1px solid var(--off); outline-offset: 0; }
    /* round icon button, the cross drawn in css: no svg markup for x's trusted types */
    .xembed-panel .xembed-x { position: relative; flex: none; width: 36px; height: 36px; border-radius: 50%; transition: background-color .15s; }
    .xembed-panel .xembed-x:hover { background: var(--hover); }
    .xembed-x::before, .xembed-x::after { content: ""; position: absolute; top: 17px; left: 10px; width: 16px; height: 1.5px; border-radius: 1px;
      background: var(--fg); transform: rotate(45deg); }
    .xembed-x::after { transform: rotate(-45deg); }
    /* small screens: fill the screen, stack text fields under their label */
    @media (max-width: 600px) {
      .xembed-overlay { place-items: stretch; padding: 0; }
      .xembed-panel { display: flex; flex-flow: column; align-items: stretch; justify-content: flex-start; gap: 0; width: 100vw; max-height: none; height: 100vh; height: 100dvh; border-radius: 0; }
      .xembed-panel main { flex: 1 0 auto; }
      .xembed-panel header, .xembed-panel footer { flex: none; }
      .xembed-row:has(input[type="text"]) { flex-direction: column; align-items: stretch; gap: 8px; }
      .xembed-row input[type="text"] { width: 100%; }
      .xembed-row select { max-width: 50vw; }
    }
    @media (prefers-reduced-motion: reduce) { .xembed-panel *, .xembed-panel *::before, .xembed-panel *::after { transition: none !important; animation: none !important; } }
  `;

  // ── embed: copy link copies an embed link (vxtwitter, fixupx, …) ─
  // also built into the single script xembed (github.com/13c37/xembed), whose docs/how-it-works.md explains it.
  // in sync with xembed 1.0.20
  defineModule((() => {
    const DOMAINS = [
      ['vxtwitter.com', 'vxtwitter.com'],
      ['fixupx.com', 'fixupx.com (fxembed)'],
      ['o.fixupx.com', 'o.fixupx.com (fxembed, old embed)'],
      ['custom', 'custom…'],
    ];
    let ours = false; // this module does the work, not the standalone script
    const DEFAULTS = { domain: 'vxtwitter.com', custom: '', shareMenu: true, button: false, gif: true, ctrlC: true, toast: true, photo: true };

    /** "fixupx.com" from "https://FixupX.com/foo"; '' if it doesn't look like a host name */
    function cleanDomain(value) {
      const host = String(value || '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').split(/[/?#]/)[0];
      return /^[a-z\d-]+(\.[a-z\d-]+)+$/.test(host) ? host : '';
    }

    return {
      id: 'embed',
      name: 'embed links',
      hint: 'copied links show the post in discord and telegram',
      defaults: DEFAULTS,
      fields: [
        ['link', [
          ['domain', 'embed domain', DOMAINS],
          ['custom', 'custom domain', 'text:d.fixupx.com', 'e.g. g.fixupx.com (gallery) or d.fixupx.com (media only)'],
          ['photo', 'keep the photo number', 'switch', 'from the photo viewer, link /photo/2 instead of the whole post'],
        ]],
        ['copy with', [
          ['shareMenu', 'share menu: copy link', 'switch', 'turns x\'s copy link into copy embed link'],
          ['button', 'copy button next to share', 'switch'],
          ['gif', 'star on gifs', 'switch', 'copies the bare gif for discord, ready for its gif favourites'],
          ['ctrlC', 'ctrl + c on a focused post', 'switch', 'select a post with j / k or a click, nothing selected'],
          ['toast', 'show a message after copying', 'switch'],
        ]],
      ],
      // a preset taken out of DOMAINS (service shut down) falls back to the default, also for users who picked it
      load(settings) {
        if (!DOMAINS.some(([value]) => value === settings.domain)) settings.domain = DEFAULTS.domain;
      },
      clean: (key, value) => (key === 'custom' ? cleanDomain(value) : value),
      // the custom domain only counts when "custom…" is picked
      sync(inputs) {
        inputs.custom.disabled = inputs.domain.value !== 'custom';
      },
      standalone: () => !ours && unsafeWindow.xembedLoaded && 'xembed',
      start,
    };

    function start(settings) {
      // the standalone xembed in the same browser: the first one to run does the work, the other stays inactive
      if (!APP.single && unsafeWindow.xembedLoaded) return console.info(LOG, 'embed: the standalone xembed is running, embed links stay off here');
      unsafeWindow.xembedLoaded = ours = true;

      const domain = () => (settings.domain === 'custom' ? cleanDomain(settings.custom) : settings.domain) || DEFAULTS.domain;
      const notify = (text) => settings.toast && toast(text);

      // ── which post ─────────────────────────────────────────────────────────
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

      // ── copy ───────────────────────────────────────────────────────────────
      const copy = async (post) => !!post && copyLink(embedLink(post), domain());

      async function copyLink(link, name) {
        try {
          if (typeof GM_setClipboard === 'function') GM_setClipboard(link, 'text');
          else await navigator.clipboard.writeText(link);
          notify(`Copied ${name} link`);
          return true;
        } catch (err) {
          console.error(LOG, 'embed: copy failed', err);
          notify('Copy failed');
          return false;
        }
      }

      // ── share menu ─────────────────────────────────────────────────────────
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
        notify(`Copied ${domain()} link`);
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
        console.warn(LOG, 'embed: clipboard fallback unavailable', err);
      }

      // ── copy button ────────────────────────────────────────────────────────
      // old layout: data-testid; x-web: data-engagement-action (see insin/control-panel-for-twitter "xweb:" commits)
      const LIKE_SELECTOR = '[data-testid="like"], [data-testid="unlike"], [data-engagement-action="like"]';
      const ICONS = {
        embed: ['Copy embed link', 'M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2'],
        gif: ['Copy GIF link', 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z'],
        done: ['Copied', 'M5 12.5l4.5 4.5L19 7'],
        fail: ['Copy failed', 'M7 7l10 10M17 7 7 17'],
      };

      function setState(btn, state) {
        const [label, d] = ICONS[state === 'idle' ? btn.xembedIdle : state];
        btn.dataset.state = state;
        btn.title = label;
        btn.setAttribute('aria-label', label);
        btn.querySelector('path').setAttribute('d', d);
      }

      function createButton(className, idle, copyFrom) {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('aria-hidden', 'true');
        svg.append(document.createElementNS(ns, 'path'));
        const btn = Object.assign(document.createElement('button'), { type: 'button', className, xembedIdle: idle, xembedCopy: copyFrom });
        btn.append(svg);
        btn.addEventListener('click', onButton);
        setState(btn, 'idle');
        return btn;
      }

      async function onButton(e) {
        e.preventDefault();
        e.stopPropagation();
        const btn = e.currentTarget;
        const ok = await btn.xembedCopy(btn);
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

      // a narrow row on x-web (the post beside an open photo): x gives every cell the same share of the width, so an added
      // button pushes the counts into the next icon. there the cells are as wide as their content and the icons sit closer.
      // 470 px: where x's icons, five-character counts and two added buttons stop fitting at x's own spacing
      const TIGHT = 470;
      const rows = new ResizeObserver((entries) => {
        for (const { target, contentRect } of entries) target.toggleAttribute('data-xembed-tight', contentRect.width < TIGHT);
      });

      function fitRow(bar, on) {
        if (on && bar.querySelector(':scope > [data-engagement-action]')) return rows.observe(bar);
        rows.unobserve(bar);
        bar.removeAttribute('data-xembed-tight');
      }

      function processBar(bar) {
        let btn = bar.querySelector(':scope > .xembed-btn');
        const share = settings.button && [...bar.querySelectorAll('button, [role="button"]')].find(isShare);
        if (!share || !postAt(share)) {
          if (btn) fitRow(bar, false);
          return btn?.remove();
        }
        if (!btn) {
          btn = createButton('xembed-btn', 'embed', (el) => copy(postAt(el)));
          // shared order after share: download (save), copy embed (embed), open image (viewer)
          let slot = [...bar.children].find((c) => c.contains(share));
          while (slot?.nextElementSibling?.matches('.xt-save-btn, .xsave-btn')) slot = slot.nextElementSibling;
          slot ? slot.after(btn) : bar.append(btn);
          fitRow(bar, true);
        }
        if (!('styled' in btn.dataset)) unstyled.push([btn, share]);
      }

      // ── gif star ───────────────────────────────────────────────────────────
      // copies the picture link of vxtwitter's gif embed, the one discord's own star saves: pasted, it shows the bare gif
      // with a star. it doesn't follow the embed domain: only vxtwitter turns x's mp4 into an avif under a fixed address
      const GIF_MEDIA = 'video[src*="/tweet_video/"], video[poster*="/tweet_video_thumb/"], [data-testid="videoPlayer"] img[src*="/tweet_video_thumb/"]';

      /** x's id of the gif a player shows, undefined when it shows something else */
      function gifIn(player) {
        const media = player.querySelector(GIF_MEDIA);
        return media && /\/tweet_video(?:_thumb)?\/([\w-]+)/.exec(`${media.getAttribute('src')} ${media.poster}`)?.[1];
      }

      async function copyGif(btn) {
        const id = gifIn(btn.xembedPlayer);
        return !!id && copyLink(`https://gifconvert.vxtwitter.com/tweet_video/${id}.avif?name=orig`, 'GIF');
      }

      const isGifBadge = (el) => el?.textContent.trim() === 'GIF';

      /** the box of x's "GIF" badge: the text itself on x-web, a box around it on the old layout */
      function gifBadge(player) {
        // most scans have nothing to do here: don't walk a player that shows no badge (yet)
        if (!player.textContent.includes('GIF')) return;
        const text = [...player.querySelectorAll('div, span')].find((el) => !el.firstElementChild && isGifBadge(el));
        for (let el = text; el && el !== player; el = el.parentElement) {
          const look = getComputedStyle(el);
          if (look.backgroundColor !== 'rgba(0, 0, 0, 0)') return { el, size: el.offsetHeight, background: look.backgroundColor, radius: look.borderRadius, corners: look.cornerShape };
        }
      }

      function processGifs() {
        // x reuses players and redraws badges: a star without its gif or badge goes, and comes back below when there is one
        for (const btn of document.querySelectorAll('.xembed-gif')) {
          if (!settings.gif || !gifIn(btn.xembedPlayer) || !isGifBadge(btn.previousElementSibling)) btn.remove();
        }
        if (!settings.gif) return;
        // x-web: the player is the video's parent
        const players = new Set([...document.querySelectorAll(GIF_MEDIA)].map((el) => el.closest('[data-testid="videoPlayer"]') || el.parentElement));
        // all measured first, then added, like the copy buttons
        const badges = [...players].filter((player) => !player.querySelector('.xembed-gif')).map((player) => [player, gifBadge(player)]);
        for (const [player, badge] of badges) {
          if (!badge) continue;
          const btn = createButton('xembed-gif', 'gif', copyGif);
          btn.xembedPlayer = player;
          if (badge.size) btn.style.setProperty('--xembed-box', `${badge.size}px`);
          btn.style.setProperty('--xembed-radius', badge.radius);
          if (badge.corners) btn.style.setProperty('--xembed-corners', badge.corners);
          btn.style.setProperty('--xembed-bg', badge.background);
          badge.el.after(btn);
        }
      }

      // ── ctrl + c on a focused post ─────────────────────────────────────────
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

      // ── scan ───────────────────────────────────────────────────────────────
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
          // x-web's bar is a role=group only once the post has a reply, repost or like, before that a plain div around the
          // buttons. in the photo viewer each button has a wrapper of its own, so the group comes first
          const post = like.closest('article, [data-href], [role="dialog"]');
          const group = like.closest('[role="group"]');
          if (group && (!post || post.contains(group))) bars.add(group);
          else if (like.dataset.engagementAction) bars.add(like.parentElement);
        }
        for (const bar of bars) processBar(bar);
        matchNative();
        processGifs();
      }

      new MutationObserver(queueScan).observe(document, { childList: true, subtree: true, characterData: true });

      GM_addStyle(`
        .xembed-btn { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; align-self: center;
          width: var(--xembed-box, 34.75px); height: var(--xembed-box, 34.75px); border-radius: 9999px;
          color: var(--xembed-color, rgb(113, 118, 123)); cursor: pointer; flex: none;
          transition: color .2s, background-color .2s; }
        .xembed-btn:hover, .xembed-btn:focus-visible { color: rgb(29, 155, 240); background-color: rgba(29, 155, 240, .1); }
        [data-xembed-tight] > [data-engagement-action] { flex: 0 1 auto; }
        [data-xembed-tight] [data-engagement-action] > button > :first-child { padding-inline: 3px; }
        [data-xembed-tight] button[data-engagement-action="share"], [data-xembed-tight] button[data-engagement-action="share"] > :first-child { width: 30px; min-width: 0; padding-inline: 0; }
        [data-xembed-tight] > .xembed-btn { width: 26px; }
        .xembed-btn svg { width: var(--xembed-size, 18.75px); height: var(--xembed-size, 18.75px); fill: none; stroke: currentColor;
          stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
        .xembed-gif { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; flex: none;
          width: var(--xembed-box, 24px); height: var(--xembed-box, 24px); border-radius: var(--xembed-radius, 4px); corner-shape: var(--xembed-corners, round);
          background: var(--xembed-bg, rgba(0, 0, 0, .8)); color: #fff; cursor: pointer; pointer-events: auto; transition: color .2s; }
        .xembed-gif:hover, .xembed-gif:focus-visible { color: rgb(255, 212, 0); }
        .xembed-gif:focus-visible { outline: 2px solid currentColor; }
        .xembed-gif svg { width: 62%; height: 62%; fill: none; stroke: currentColor; stroke-width: 2.25; stroke-linecap: round; stroke-linejoin: round; }
        .xembed-btn[data-state="done"], .xembed-gif[data-state="done"] { color: rgb(0, 186, 124); }
        .xembed-btn[data-state="fail"], .xembed-gif[data-state="fail"] { color: rgb(244, 33, 46); }
      `);

      return {
        refresh: queueScan,
        spots: () => (settings.shareMenu || settings.button ? [['share button not found', 'article:has(a[href*="/status/"])',
          () => [...document.querySelectorAll('article button, article [role="button"]')].some(isShare)]] : []),
      };
    }
  })());

  // ── start ────────────────────────────────────────────────────────────────
  GM_addStyle(CORE_CSS);
  // photo pages (pbs.twimg.com) only run the modules that work there, and have no settings
  if (!IMAGE_PAGE) {
    GM_registerMenuCommand('settings', openSettings);
    navSettings(APP.name, APP.icon, openSettings);
  }
  startModules();
  if (!IMAGE_PAGE) watchSpots();
})();
