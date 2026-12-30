// The camp screens: everything the player uses between missions. main.js creates one of these and tells it
// what to show; the screens ask the host for the save and hand back a new one after every action that worked.
//
//   const ui = createUi(document.getElementById('ui'), host);
//   ui.showTitle()   ui.showCamp({ tab })   ui.showResults(summary)   ui.showPause()   ui.hide()
//   ui.showLoading(mission)   ui.loadingProgress(share)   ui.toast(text)   ui.screen   ui.ready
//
// Game rules live in src/game. Nothing here decides what can be worn, bought or learned: the screens try the
// (pure) action and read the answer.

import { rng } from '../render/art/rand.js';
import { glow } from '../render/art/paint.js';
import { h, tabbable } from './dom.js';
import { repaintPortraits } from './portrait.js';
import { mountCamp } from './screens/camp.js';
import { mountLoading } from './screens/loading.js';
import { mountPause } from './screens/pause.js';
import { mountResults } from './screens/results.js';
import { mountTitle } from './screens/title.js';
import { confirmDialog } from './widgets.js';

const TABS = ['missions', 'loadout', 'talents', 'merchant', 'save'];
const TOAST_TIME = 3400;

let stylesReady = null;
let stylesLoaded = false;

/** Load src/ui/ui.css once per page. Resolves when it is in (or has failed: the screens then show unstyled). */
function loadStyles() {
  if (stylesReady) return stylesReady;
  stylesReady = new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL('./ui.css', import.meta.url).href;
    link.setAttribute('data-bb-ui', '');
    const done = () => { stylesLoaded = true; resolve(); };
    link.addEventListener('load', done, { once: true });
    link.addEventListener('error', done, { once: true });
    document.head.append(link);
  });
  return stylesReady;
}

let grain = null;
/** A subtle paper grain for the cards, made here once: soft blotches, and a fine tooth over them. */
function paperGrain() {
  grain ||= new Promise((done) => {
    const size = 256;
    const canvas = h('canvas', { width: size, height: size });
    const c = canvas.getContext('2d');
    const random = rng(5);
    for (let i = 0; i < 140; i++) {
      const [x, y, r] = [random() * size, random() * size, 12 + random() * 40];
      for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) glow(c, x + dx, y + dy, r, i % 2 ? '#8a6a3c' : '#fffdf0', 0.016, 'source-over');
    }
    const img = c.getImageData(0, 0, size, size);
    for (let i = 3; i < img.data.length; i += 4) {
      img.data[i] = Math.max(0, img.data[i] + (random() - 0.5) * 10);
    }
    c.putImageData(img, 0, 0);
    canvas.toBlob((blob) => done(blob ? `url(${URL.createObjectURL(blob)})` : 'none'));
  });
  return grain;
}

/**
 * What main.js supplies.
 * @typedef {Object} UiHost
 * @property {Object<string, import('../shared/contracts.js').MissionDef>} missions
 * @property {string[]} missionOrder
 * @property {function():import('../shared/contracts.js').Save} getSave   the current save
 * @property {function(import('../shared/contracts.js').Save):void} setSave  called after every action that worked; getSave must return it at once
 * @property {'loaded'|'new'|'unreadable'|'no-storage'} saveStatus  read on every draw; the last two show a gentle warning
 * @property {function(string, number=):void} startMission  with a mission id and a tier, the first when left out; the active character goes
 * @property {function():void} resume    pause: carry on
 * @property {function():void} restart   pause: the same mission again
 * @property {function():void} quit      pause: leave the mission
 * @property {ReturnType<import('../party/party.js').createParty>|null} [party]  playing together; without it there is no word of it
 * @property {function():void} [startParty]
 * @property {function(string):boolean} [joinParty]  with a code as somebody typed it; false if it is none
 * @property {function():void} [leaveParty]
 * @property {function():void} [inviteToParty]
 */

/**
 * What showResults is given.
 * @typedef {Object} ResultsSummary
 * @property {import('../shared/contracts.js').MissionDef} mission   as it was played: at its tier
 * @property {import('../shared/contracts.js').MissionResult} result
 * @property {import('../shared/contracts.js').Item[]} chest   what rollMissionChest made (empty for a lost mission)
 * @property {boolean} [clapper]  this was the first time the realm's bell was broken at this tier
 * @property {Object} banked   what applyMissionResult returned: { ok, save, gained, levelUps, added, autoSold, newStars }
 */

/**
 * @param {HTMLElement} root  the #ui element: fixed, covering the window, letting clicks through except on its children
 * @param {UiHost} host
 * @returns {{showTitle:function():void, showCamp:function({tab?:string}=):void, showResults:function(ResultsSummary):void,
 *   showPause:function():void, showLoading:function(import('../shared/contracts.js').MissionDef):void, loadingProgress:function(number):void, hide:function():void, toast:function(string):void, screen:string|null, ready:Promise<void>}}
 */
export function createUi(root, host) {
  const ready = loadStyles();
  /** What the screens remember between visits. None of it is in the save. */
  const state = {
    tab: 'missions',
    loadout: { filter: 'all', usable: false, sort: 'power', pick: null, side: 'hero' },
    merchant: { pick: null },
    fresh: new Set(), // ids of items that arrived in the last mission and have not been looked at
    harder: null, // { realm, tier } after a mission at a harder tier: where the camp opens next
    warned: false, // the save warning has been read
  };
  let app = null; // holds the screen and any dialog; exists only while a screen is up
  let current = null; // { name, view, abort }
  let toasts = null;
  let toastTimer = 0;
  let toastGone = 0;
  let resizeFrame = 0;

  const ctx = {
    host,
    state,
    ready,
    toast,
    /** Where a card over the screen goes. */
    get layer() { return app; },
    /** Ask before something that cannot be taken back. Resolves true or false. */
    confirm: (options) => (app && current ? confirmDialog(app, { ...options, signal: current.abort.signal }) : Promise.resolve(false)),
    /** Aborted when the screen goes away: pass it to anything added outside the screen's own elements. */
    get signal() { return current.abort.signal; },
    show: {
      title: () => showTitle(),
      camp: (options) => showCamp(options),
      results: (summary) => showResults(summary),
      pause: () => showPause(),
    },
  };

  function onResize() {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => { if (app) repaintPortraits(app); });
  }

  function close() {
    cancelAnimationFrame(resizeFrame);
    if (current) {
      current.abort.abort();
      if (current.view && current.view.destroy) current.view.destroy();
      current = null;
    }
    if (app) {
      app.remove();
      app = null;
    }
  }

  function open(name, mount, params) {
    close();
    current = { name, abort: new AbortController(), view: null };
    app = h('div', { class: 'bb-app', 'data-screen': name });
    const mine = app;
    paperGrain().then((url) => mine.style.setProperty('--grain', url));
    if (!stylesLoaded) {
      mine.style.opacity = '0'; // no flash of bare markup while the stylesheet is on its way
      ready.then(() => { mine.style.opacity = ''; });
    }
    // Keys pressed inside the camp are the camp's: the game's own key handling (which swallows Space, the arrows
    // and half the letters for the hero) never hears them. Escape alone goes on up, because pausing is main.js's.
    app.addEventListener('keydown', (event) => { if (event.key !== 'Escape') event.stopPropagation(); });
    // The camp covers the game, so Tab goes round inside it instead of wandering off to the canvas underneath.
    app.addEventListener('keydown', (event) => {
      if (event.key !== 'Tab' || event.defaultPrevented) return;
      const stops = tabbable(event.currentTarget);
      if (stops.length === 0) return;
      const first = stops[0];
      const last = stops[stops.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    root.prepend(app);
    current.view = mount(ctx, params || {});
    app.append(current.view.el);
    window.addEventListener('resize', onResize, { signal: current.abort.signal });
    if (current.view.focus) current.view.focus();
  }

  function showTitle() { open('title', mountTitle); }

  function showCamp({ tab } = {}) {
    const wanted = TABS.includes(tab) ? tab : undefined;
    if (current && current.name === 'camp') { // already up: draw it again from the host's save, on the tab asked for
      current.view.refresh();
      current.view.showTab(wanted || state.tab, { focus: true });
      return;
    }
    open('camp', mountCamp, { tab: wanted });
  }

  function showResults(summary) {
    const added = summary && summary.banked && Array.isArray(summary.banked.added) ? summary.banked.added : [];
    state.fresh = new Set(added.map((item) => item && item.uid).filter(Boolean));
    state.loadout.pick = null;
    state.merchant.pick = null; // the shelf has been restocked
    open('results', mountResults, { summary });
  }

  function showPause() { open('pause', mountPause); }

  /** A mission is about to be painted: its name, a line, and a bar that loadingProgress moves. */
  function showLoading(mission) { open('loading', mountLoading, { mission }); }

  function clearToast() {
    clearTimeout(toastTimer);
    clearTimeout(toastGone);
    if (toasts) {
      toasts.remove();
      toasts = null;
    }
  }

  /** A short message that fades. A new one replaces the one showing. */
  function toast(text) {
    if (text === null || text === undefined || text === '') return;
    clearToast();
    const note = h('div', { class: 'bb-toast', text: String(text) });
    toasts = h('div', { class: 'bb-toasts', role: 'status', 'aria-live': 'polite' }, note);
    root.append(toasts);
    toastTimer = setTimeout(() => {
      note.classList.add('bb-is-leaving');
      toastGone = setTimeout(clearToast, 320);
    }, TOAST_TIME);
  }

  return {
    showTitle,
    showCamp,
    showResults,
    showPause,
    showLoading,
    /** How far along the loading card's bar is, 0 to 1. Ignored when that card is not up. */
    loadingProgress(share) { if (current && current.name === 'loading') current.view.progress(share); },
    /** A mission is running: nothing of the camp's on screen, no listeners or timers left behind. */
    hide() {
      close();
      clearToast();
    },
    toast,
    /** Somebody has come or gone, or set off: whatever shows the party is drawn again. */
    partyChanged() { if (current && current.view && current.view.partyChanged) current.view.partyChanged(); },
    /** 'title' | 'camp' | 'results' | 'pause' | 'loading' | null */
    get screen() { return current ? current.name : null; },
    /** Resolves once the stylesheet has loaded. Screens can be shown before that; they appear when it has. */
    ready,
  };
}
