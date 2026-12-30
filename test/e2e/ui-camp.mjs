// Browser check for the camp screens (src/ui): a picture of every screen and tab in every seeded state at three
// window sizes, a layout audit of each, and the flows a player goes through, checked against the save the screens
// hand back to the host.
//
//   node test/e2e/ui-camp.mjs [--port 8125] [--fonts <dir>] [--only shots|flows] [--quiet]
//
// It starts `node tools/serve.js <port>` itself, opens tools/camp.html in headless Chromium, saves PNGs to
// test/e2e/out-ui/, stops the server it started, and exits non-zero on any console error, page error, failed
// request, layout problem or failed flow.
//
// Fonts. The game's two web fonts come from Google Fonts, and this check never touches the network: by default the
// font stylesheet is answered with an empty one, so the pictures and the audit use the fallback fonts. With
// --fonts <dir>, a directory holding grandstander-latin-{700,800,900}-normal.woff2 and
// nunito-latin-{700,800}-normal.woff2, nunito-latin-700-italic.woff2 (the files of the @fontsource packages), the
// real fonts are served from there instead. Both ways must pass.
//
// Not a node:test file on purpose, so `npm test` stays browser-free.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import os from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { CLASSES, CLASS_IDS } from '../../src/data/classes.js';
import { BASES } from '../../src/data/items.js';
import { LEGENDARIES } from '../../src/data/legendaries.js';
import { generateItem, sellValue } from '../../src/game/items.js';
import { priceOf } from '../../src/game/merchant.js';
import { respecCost, talentPoints, xpToNext } from '../../src/game/progression.js';
import { EQUIP_LEVELS_ABOVE, applyMissionResult, exportSave, newSave, sanitizeSave } from '../../src/game/save.js';
import { equippedUids, outclassed, unequippedCount } from '../../src/game/stash.js';
import { computeHeroStats } from '../../src/game/stats.js';
import { createRng } from '../../src/shared/rng.js';
import { attributeLines, buyPlan, compareStats, levelProgress, resultsView, sellPlan, sheetSections, stashView, talentView, wearPlans } from '../../src/ui/model.js';

if (process.env.NODE_TEST_CONTEXT) {
  console.log('skipped: ui-camp.mjs is a browser check; run it with `node test/e2e/ui-camp.mjs`');
  process.exit(0);
}

const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); // installed globally: found through NODE_PATH, which a bare ESM import ignores

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const flag = (name) => process.argv.includes(`--${name}`);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const outDir = resolve(root, 'test/e2e/out-ui');
const fontDir = arg('fonts', '');
const only = arg('only', '');
const quiet = flag('quiet');

const SIZES = [[1280, 720], [1024, 600], [1920, 1080]];
const STATES = ['new', 'rich', 'full'];
const TABS = ['missions', 'loadout', 'talents', 'merchant', 'save'];
const FONT_FILES = [
  ['Grandstander', 700, 'normal', 'grandstander-latin-700-normal'], ['Grandstander', 800, 'normal', 'grandstander-latin-800-normal'],
  ['Grandstander', 900, 'normal', 'grandstander-latin-900-normal'], ['Nunito', 700, 'normal', 'nunito-latin-700-normal'],
  ['Nunito', 800, 'normal', 'nunito-latin-800-normal'], ['Nunito', 700, 'italic', 'nunito-latin-700-italic'],
];
const FONT_CSS = FONT_FILES.map(([family, weight, style, file]) => `@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};`
  + `font-display:block;src:url(https://fonts.gstatic.com/local/${file}.woff2) format('woff2');}`).join('\n');
if (fontDir) {
  for (const entry of FONT_FILES) {
    if (!existsSync(resolve(fontDir, `${entry[3]}.woff2`))) {
      console.error(`--fonts ${fontDir}: ${entry[3]}.woff2 is not there`);
      process.exit(2);
    }
  }
}

/** A port nobody is using, unless one was asked for. */
async function pickPort() {
  const asked = Number(arg('port', 0));
  if (asked) return asked;
  return new Promise((ok, fail) => {
    const probe = createServer();
    probe.on('error', fail);
    probe.listen(0, () => { const { port } = probe.address(); probe.close(() => ok(port)); });
  });
}

mkdirSync(outDir, { recursive: true });
const port = await pickPort();
const base = `http://localhost:${port}/tools/camp.html`;
const problems = [];
let passed = 0;
const fail = (text) => { problems.push(text); console.log(`  FAIL ${text}`); };
const pass = (text) => { passed += 1; if (!quiet) console.log(`  ok   ${text}`); };

// ---- the layout audit, run inside the page ----------------------------------------------------------------------
// Nothing may stick out of the window sideways; no box may scroll sideways; the words of every button, title and
// label must fit their own box; no text may spill out of the card, button or tile that frames it; and no button
// or card title may be cut off by a box that clips. Things inside a panel that scrolls up and down may be out of
// sight below its fold: that is what the panel is for.
function audit() {
  const found = [];
  const ui = document.getElementById('ui');
  const vw = document.documentElement.clientWidth;
  const say = (text) => { if (found.length < 12 && !found.includes(text)) found.push(text); };
  const name = (el) => {
    const cls = typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).join('.')}` : '';
    const words = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return `<${el.tagName.toLowerCase()}${cls}>${words ? ` "${words}"` : ''}`;
  };
  const shown = (el) => {
    if (el.getClientRects().length === 0) return false;
    const style = getComputedStyle(el);
    return style.visibility !== 'hidden' && style.display !== 'none';
  };
  const inPicture = (el) => Boolean(el.ownerSVGElement) || Boolean(el.closest('.bb-backdrop'));
  const TOL = 1.5;

  if (document.documentElement.scrollWidth > vw + 1) say(`the page scrolls sideways: ${document.documentElement.scrollWidth} px of content in a ${vw} px window`);

  const all = [...ui.querySelectorAll('*')].filter((el) => !inPicture(el) && shown(el));
  for (const el of all) {
    const box = el.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;
    if (box.right > vw + TOL || box.left < -TOL) say(`${name(el)} sticks out of the window sideways (${Math.round(box.left)} to ${Math.round(box.right)} of ${vw})`);
    const style = getComputedStyle(el);
    if (el.tagName !== 'TEXTAREA' && style.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) {
      say(`${name(el)} holds ${el.scrollWidth} px of content in ${el.clientWidth} px: it ${style.overflowX === 'hidden' || style.overflowX === 'clip' ? 'cuts it off' : 'scrolls sideways'}`);
    }
  }

  // every ancestor that clips, with whether what is inside it may be scrolled out of sight
  const clippers = (el) => {
    const out = [];
    let scrolled = false;
    for (let up = el.parentElement; up && ui.contains(up); up = up.parentElement) {
      const style = getComputedStyle(up);
      const scrollsY = style.overflowY === 'auto' || style.overflowY === 'scroll';
      const clips = style.overflowX !== 'visible' || style.overflowY !== 'visible';
      if (clips) out.push({ el: up, box: up.getBoundingClientRect(), checkY: !scrolled && !scrollsY });
      if (scrollsY) scrolled = true;
    }
    return out;
  };

  const FIT = 'button, .bb-btn, .bb-card-title, .bb-item-name, .bb-ware-name, .bb-talent-name, .bb-sheet-title, .bb-plan-title, .bb-dialog-title, '
    + '.bb-kicker, .bb-caps, .bb-label, .bb-banner, .bb-logo, .bb-pitch, .bb-key, .bb-badge, .bb-count, .bb-price, .bb-class-name, .bb-class-sub, '
    + '.bb-level-name, .bb-level-xp, .bb-purse-n, .bb-slot-name, .bb-tile-lv, .bb-tile-flag, .bb-toast, .bb-pause-title, .bb-results-line';
  for (const el of all) {
    if (!el.matches(FIT)) continue;
    const style = getComputedStyle(el);
    // (a tile holds a picture and corner stickers that overhang it on purpose: its words are the stickers', checked below)
    if (style.display !== 'inline' && !el.matches('.bb-tile') && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2)) {
      say(`the words of ${name(el)} do not fit it (${el.scrollWidth} x ${el.scrollHeight} in ${el.clientWidth} x ${el.clientHeight})`);
    }
    if (!el.matches('button, .bb-btn, .bb-card-title, .bb-item-name, .bb-ware-name, .bb-talent-name, .bb-dialog-title')) continue;
    const box = el.getBoundingClientRect();
    for (const clip of clippers(el)) {
      if (box.left < clip.box.left - TOL || box.right > clip.box.right + TOL) say(`${name(el)} is cut off sideways by ${name(clip.el).slice(0, 60)}`);
      else if (clip.checkY && (box.top < clip.box.top - TOL || box.bottom > clip.box.bottom + TOL)) say(`${name(el)} is cut off by ${name(clip.el).slice(0, 60)}`);
    }
  }

  // text against what frames it
  const FRAME = '.bb-card, button, .bb-btn, .bb-tile, .bb-chest-card, .bb-talent, .bb-tally-cell, .bb-key, .bb-badge, .bb-label, .bb-warning, .bb-toast, '
    + '.bb-dialog, .bb-level, .bb-purse, .bb-class, .bb-banner, .bb-logo, .bb-pitch, .bb-diff-row, .bb-stat, .bb-attr, .bb-levelup, .bb-results-line';
  const STICKER = '.bb-tile-lv, .bb-tile-flag, .bb-tile-who'; // these sit on a tile's corner on purpose
  const walker = document.createTreeWalker(ui, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.nodeValue.trim()) continue;
    const parent = node.parentElement;
    if (!parent || inPicture(parent) || !shown(parent)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const boxes = [...range.getClientRects()].filter((box) => box.width > 0 && box.height > 0);
    if (boxes.length === 0) continue;
    const sticker = parent.closest(STICKER);
    const tile = sticker ? sticker.closest('.bb-tile') : null;
    let scrolled = false;
    for (let up = parent; up && ui.contains(up) && up !== ui; up = up.parentElement) {
      const style = getComputedStyle(up);
      const scrollsY = style.overflowY === 'auto' || style.overflowY === 'scroll';
      const clips = style.overflowX !== 'visible' || style.overflowY !== 'visible';
      const skip = tile && (up === tile || tile.contains(up) || (up.tagName === 'BUTTON' && up.contains(tile)));
      if ((up.matches(FRAME) || clips) && !skip && up.tagName !== 'TEXTAREA') {
        const frame = up.getBoundingClientRect();
        for (const box of boxes) {
          if (box.left < frame.left - TOL || box.right > frame.right + TOL) say(`"${node.nodeValue.trim().slice(0, 40)}" spills sideways out of ${name(up).slice(0, 70)}`);
          else if (!scrolled && !scrollsY && (box.top < frame.top - TOL - 1 || box.bottom > frame.bottom + TOL + 1)) say(`"${node.nodeValue.trim().slice(0, 40)}" spills out of ${name(up).slice(0, 70)}`);
        }
      }
      if (scrollsY) scrolled = true;
    }
  }
  return found;
}

// ---- the screens' arithmetic, without a browser ---------------------------------------------------------------------
// src/ui/model.js turns a save into what the screens show. It has no DOM in it, so it is run here against a few
// hundred generated items for every class at both ends of the level range: nothing may throw, every line must be
// text, and trying something on must never change the save it was tried on.
function checkModel() {
  const rng = createRng(77);
  let lines = 0;
  for (const level of [1, 9, 30]) {
    const loot = [];
    for (let i = 0; i < 70; i++) loot.push(generateItem({ ilvl: 1 + ((i * 7 + level) % 30), classId: CLASS_IDS[i % CLASS_IDS.length], rng }));
    let xp = 0;
    for (let l = 1; l < level; l++) xp += xpToNext(l);
    const banked = applyMissionResult(newSave({ seed: level }), { missionId: 'barrowfields-1', state: 'complete', time: 300, kills: 500, gold: 4000, xp, downs: 0, score: 4000, stars: 3, items: loot, fervorPeak: 5 }, []);
    assert.ok(banked.ok);
    for (const classId of CLASS_IDS) {
      const save = { ...banked.save, activeClass: classId };
      const frozen = JSON.stringify(save);
      const hero = save.characters[classId];
      const stats = computeHeroStats(hero, save);
      assert.deepEqual(compareStats(stats, stats), [], 'the same numbers twice: nothing to say');
      for (const section of sheetSections(stats)) {
        assert.equal(typeof section.title, 'string');
        for (const line of section.rows) { assert.equal(typeof line.label, 'string'); assert.equal(typeof line.value, 'string'); lines += 1; }
      }
      assert.equal(attributeLines(hero).length, 4);
      assert.ok(levelProgress(hero).share >= 0 && levelProgress(hero).share <= 1);
      assert.ok(Array.isArray(talentView(save).branches));
      for (const sort of ['power', 'rarity', 'level', 'newest']) {
        const view = stashView(save, { sort, filter: 'all' });
        assert.equal(view.loose.length, view.count, 'the grid shows exactly the loose items the game counts');
        const usable = stashView(save, { sort, usable: true });
        assert.deepEqual(usable.loose, view.loose.filter((item) => (!item.classId || item.classId === classId) && item.ilvl <= hero.level + EQUIP_LEVELS_ABOVE), 'or those of them that this hero can put on');
        assert.deepEqual(usable.elsewhere, view.elsewhere.filter(({ item }) => !item.classId), 'and nothing that only its wearer could');
        assert.equal(usable.count, view.count, 'hidden or not, it takes up room');
      }
      for (const item of [...save.stash, ...save.merchant.items]) {
        const plans = wearPlans(save, item);
        assert.ok(plans.length >= 1 && plans.length <= 3);
        for (const plan of plans) {
          assert.equal(typeof plan.ok, 'boolean');
          if (!plan.ok) { assert.equal(typeof plan.error, 'string'); continue; }
          for (const line of plan.rows) {
            assert.equal(typeof line.label, 'string');
            assert.ok(line.from === null || typeof line.from === 'string');
            assert.ok(line.to === null || typeof line.to === 'string');
            assert.ok(['better', 'worse', 'neutral'].includes(line.tone));
            assert.ok(!/NaN|undefined|Infinity/.test(`${line.from}${line.to}${line.change}`), `${line.label}: ${line.from} -> ${line.to} ${line.change}`);
            lines += 1;
          }
        }
        assert.equal(typeof sellPlan(save, item).gold, 'number');
      }
      for (const item of save.merchant.items) assert.equal(buyPlan(save, item).price, priceOf(item));
      assert.equal(JSON.stringify(save), frozen, 'trying things on leaves the save as it was');
    }
  }
  assert.equal(resultsView({}).won, false, 'a missing summary is a quiet failure, not a crash');
  assert.equal(resultsView({ result: { state: 'complete', stars: 9, items: [null, {}] }, chest: [{ base: 'nope' }], banked: {} }).stars, 3);
  return lines;
}

// ---- the browser ----------------------------------------------------------------------------------------------------

const server = spawn(process.execPath, ['tools/serve.js', String(port)], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
let browser = null;

/** Open the harness. Any error on the page, failed request or request to the outside world is a failure. */
async function open(query, [width, height] = SIZES[0]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const label = `${query} @ ${width}x${height}`;
  page.on('pageerror', (error) => fail(`${label}: page error: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    // The renderer's portrait module is optional: the camp falls back to class emblems when it is not there.
    if (/\/src\/render\/portrait\.js$/.test(message.location().url) && /404/.test(message.text())) return;
    fail(`${label}: console error: ${message.text()} (${message.location().url})`);
  });
  page.on('requestfailed', (request) => fail(`${label}: request failed: ${request.url()}`));
  await page.route(/^https?:\/\/(?!localhost[:/])/, (route) => {
    const url = route.request().url();
    if (/^https:\/\/fonts\.googleapis\.com\//.test(url)) return route.fulfill({ contentType: 'text/css', body: fontDir ? FONT_CSS : '' });
    if (fontDir && /^https:\/\/fonts\.gstatic\.com\/local\/[a-z0-9-]+\.woff2$/.test(url)) {
      return route.fulfill({ contentType: 'font/woff2', body: readFileSync(resolve(fontDir, url.split('/').pop())) });
    }
    fail(`${label}: request to the outside world: ${url}`);
    return route.abort();
  });
  // Every listener put on window or document is counted, so the check can see that hide() leaves none behind.
  await page.addInitScript(() => {
    const live = new Set();
    for (const target of [window, document]) {
      const add = target.addEventListener.bind(target);
      const remove = target.removeEventListener.bind(target);
      target.addEventListener = (type, fn, options) => {
        const capture = options === true || Boolean(options && options.capture);
        const entry = { target, type, fn, capture };
        const same = [...live].some((other) => other.target === target && other.type === type && other.fn === fn && other.capture === capture);
        if (!same) {
          live.add(entry);
          if (options && options.signal) options.signal.addEventListener('abort', () => live.delete(entry));
        }
        return add(type, fn, options);
      };
      target.removeEventListener = (type, fn, options) => {
        const capture = options === true || Boolean(options && options.capture);
        for (const entry of live) if (entry.target === target && entry.type === type && entry.fn === fn && entry.capture === capture) live.delete(entry);
        return remove(type, fn, options);
      };
    }
    window.__listeners = () => [...live].map((entry) => `${entry.target === window ? 'window' : 'document'}:${entry.type}`).sort();
  });
  await page.goto(`${base}?${query}`);
  await page.waitForFunction(() => window.__ready === true || window.__error, null, { timeout: 60000 });
  const error = await page.evaluate(() => window.__error || null);
  if (error) fail(`${label}: ${error}`);
  await page.evaluate(() => document.fonts.ready);
  return page;
}

const hostOf = (page) => page.evaluate(() => ({ save: window.__host.save, calls: window.__host.calls.map((call) => ({ name: call.name, id: call.id, ...(call.tier ? { tier: call.tier } : {}) })) }));
const settle = (page) => page.waitForTimeout(120);
/** Click something the game would refuse right now: it is marked aria-disabled, which Playwright will not click unless told to. */
const press = (page, selector) => page.click(selector, { force: true });
const toastText = (page) => page.evaluate(() => { const note = document.querySelector('#ui .bb-toast'); return note ? note.textContent : ''; });

async function runAudit(page, label) {
  const found = await page.evaluate(audit);
  for (const text of found) fail(`${label}: ${text}`);
  return found.length === 0;
}

/** Work through a list a few pages at a time: each opens a page of its own and shares nothing with the others. */
function atOnce(items, work) {
  const queue = [...items];
  return Promise.all(Array.from({ length: Math.min(4, os.cpus().length) }, async () => { while (queue.length) await work(queue.shift()); }));
}

const flows = [];
/** Put a check in the queue; runFlows() plays them all. */
const flow = (name, fn) => { flows.push([name, fn]); };
const runFlows = () => atOnce(flows.splice(0), ([name, fn]) => playFlow(name, fn));

async function playFlow(name, fn) {
  const before = problems.length;
  try {
    await fn();
    if (problems.length === before) pass(name);
  } catch (error) {
    fail(`${name}: ${error && error.message ? error.message.split('\n').slice(0, 6).join(' | ') : error}`);
  }
}

try {
  await new Promise((ok, bad) => {
    server.stdout.once('data', ok);
    server.once('exit', (code) => bad(new Error(`tools/serve.js exited early (code ${code}); is port ${port} taken?`)));
  });
  flow('the screens\' arithmetic holds for every class at levels 1, 9 and 30 over 210 generated items', async () => {
    const lines = checkModel();
    assert.ok(lines > 800, `only ${lines} lines were checked`);
  });
  browser = await chromium.launch();
  console.log(`camp screens: pictures to ${outDir} (${fontDir ? `fonts from ${fontDir}` : 'fallback fonts; pass --fonts <dir> for the real ones'})`);

  // ---- every screen, every tab, every state, three window sizes ---------------------------------------------------
  if (only !== 'flows') {
    const shots = [];
    for (const size of SIZES) {
      for (const state of STATES) {
        shots.push([`${state}-title`, `state=${state}&screen=title`, size]);
        for (const tab of TABS) shots.push([`${state}-camp-${tab}`, `state=${state}&screen=camp&tab=${tab}`, size]);
        shots.push([`${state}-results`, `state=${state}&screen=results`, size]);
        shots.push([`${state}-pause`, `state=${state}&screen=pause`, size]);
      }
      shots.push(['loading', 'state=new&screen=loading', size]);
      // an item picked, so the close look and the comparison are in the picture
      shots.push(['rich-camp-loadout-picked', 'state=rich&screen=camp&tab=loadout', size, ['[data-filter="armor"]', '.bb-grid-wrap button.bb-tile:not(.bb-is-off)']]);
      shots.push(['rich-camp-loadout-trinket', 'state=rich&screen=camp&tab=loadout', size, ['[data-filter="trinket"]', '.bb-grid-wrap button.bb-tile']]);
      shots.push(['rich-camp-loadout-worn', 'state=rich&screen=camp&tab=loadout', size, ['[data-slot="helm"]']]);
      shots.push(['rich-camp-loadout-not-yet', 'state=rich&screen=camp&tab=loadout', size, ['.bb-grid-wrap button.bb-tile.bb-is-off']]);
      shots.push(['rich-camp-loadout-usable', 'state=rich&screen=camp&tab=loadout', size, ['[data-action="usable-only"]']]);
      shots.push(['full-camp-loadout-picked', 'state=full&screen=camp&tab=loadout', size, ['.bb-grid-wrap button.bb-tile:nth-child(7)']]);
      shots.push(['rich-camp-merchant-picked', 'state=rich&screen=camp&tab=merchant', size, ['.bb-ware:nth-child(2)']]);
      shots.push(['new-camp-merchant-too-dear', 'state=new&screen=camp&tab=merchant', size, ['.bb-ware:nth-child(6)']]);
      shots.push(['rich-results-failed', 'state=rich&screen=results&outcome=failed', size]);
      shots.push(['new-results-no-stars', 'state=new&screen=results&stars=0', size]);
      shots.push(['rich-camp-confirm', 'state=rich&screen=camp&tab=loadout', size, ['[data-action="sell-weaker"]']]);
      shots.push(['rich-camp-start-over', 'state=rich&screen=camp&tab=save', size, ['[data-action="start-over"]']]);
      shots.push(['deep-camp-missions', 'state=deep&screen=camp&tab=missions', size]);
      shots.push(['works-camp-missions', 'state=works&screen=camp&tab=missions', size]);
      shots.push(['hard-camp-missions', 'state=hard&screen=camp&tab=missions', size, ['[data-realm="deepwarren"]', '[data-realm="barrowfields"]', '[data-tier="2"]']]);
      shots.push(['hard-results', 'state=hard&screen=results&mission=barrowfields-5&tier=2', size]);
      shots.push(['siege-camp-missions', 'state=siege&screen=camp&tab=missions', size]);
      shots.push(['new-camp-save-warning', 'state=new&screen=camp&tab=missions&status=unreadable', size]);
      shots.push(['rich-camp-no-storage', 'state=rich&screen=camp&tab=save&status=no-storage', size]);
      for (const cls of ['hexer', 'warden']) for (const tab of ['loadout', 'talents', 'missions']) shots.push([`${cls}-camp-${tab}`, `state=rich&screen=camp&tab=${tab}&class=${cls}`, size]);
      for (const cls of ['hexer', 'warden']) shots.push([`${cls}-camp-talents-at-the-cap`, `state=rich&screen=camp&tab=talents&class=${cls}&cap=1`, size]);
      shots.push(['cap-camp-talents', 'state=rich&screen=camp&tab=talents&cap=1', size]);
      shots.push(['cap-camp-loadout', 'state=full&screen=camp&tab=loadout&cap=1', size]);
    }
    console.log(`${shots.length} pictures, each audited for overflow and clipped text`);
    let clean = 0;
    await atOnce(shots, async ([name, query, size, clicks = []]) => {
      const label = `${name}-${size[0]}x${size[1]}`;
      const page = await open(query, size);
      for (const selector of clicks) {
        await page.click(selector);
        await settle(page);
      }
      await page.mouse.move(2, 2); // no hover state in the picture
      await page.waitForTimeout(200);
      if (await runAudit(page, label)) clean += 1;
      await page.screenshot({ path: resolve(outDir, `${label}.png`) });
      await page.close();
    });
    if (clean === shots.length) pass(`${shots.length} screens: nothing overflows the window, no button or title is clipped, no text leaves its card`);
    else fail(`${shots.length - clean} of ${shots.length} screens have layout problems (listed above)`);

    // The audit itself: plant four faults and see that each is caught.
    flow('the audit catches planted faults: overflow, words that do not fit, spilled text, a clipped button', async () => {
      const plant = async (query, clicks, breakIt, expect) => {
        const page = await open(query);
        for (const selector of clicks) await page.click(selector);
        assert.deepEqual(await page.evaluate(audit), [], 'clean before the fault is planted');
        await page.evaluate(breakIt);
        const found = await page.evaluate(audit);
        assert.ok(found.some((text) => expect.test(text)), `expected ${expect}, found: ${found.join(' / ') || 'nothing'}`);
        await page.close();
      };
      await plant('state=rich&screen=camp&tab=missions', [], () => { document.querySelector('.bb-camp-body').style.width = '125vw'; document.querySelector('.bb-camp-body').style.maxWidth = 'none'; }, /sticks out of the window sideways/);
      await plant('state=rich&screen=camp&tab=missions', [], () => { const b = document.querySelector('[data-action="start-mission"]'); b.style.cssText = 'width:40px;min-height:0;height:20px;padding:0;white-space:nowrap;overflow:hidden'; }, /words of <button.*do not fit/);
      await plant('state=rich&screen=camp&tab=merchant', [], () => { const t = document.querySelector('.bb-ware-name'); t.style.whiteSpace = 'nowrap'; t.textContent = 'Pristine Quilted Coat of Reasonable Caution and Then Some More'; }, /spills sideways out of <button\.bb-card\.bb-ware/);
      await plant('state=rich&screen=camp&tab=loadout', ['.bb-grid-wrap button.bb-tile'], () => { const a = document.querySelector('.bb-actions'); a.style.height = '14px'; a.style.overflow = 'hidden'; }, /<button.*is cut off by <div\.bb-actions/);
    });

    // Names come out of saves, and a save can be pasted in: 80 letters with no space to break at must still stay inside.
    flow('an 80-letter name with no spaces stays inside its card: in the stash, on the hero and at the merchant', async () => {
      for (const size of [SIZES[1], SIZES[0]]) {
        const page = await open('state=rich&screen=camp&tab=loadout', size);
        const uids = await page.evaluate(() => {
          const long = 'Supercalifragilisticexpialidocious'.repeat(3).slice(0, 80);
          const save = window.__host.save;
          const worn = new Set(Object.values(save.characters).flatMap((character) => Object.values(character.equipped)));
          const loose = save.stash.find((item) => !worn.has(item.uid) && item.slot === 'helm');
          const helm = save.characters.fletcher.equipped.helm;
          window.__host.save = {
            ...save,
            stash: save.stash.map((item) => (item.uid === loose.uid || item.uid === helm ? { ...item, name: long } : item)),
            merchant: { ...save.merchant, items: save.merchant.items.map((item, index) => (index === 0 ? { ...item, name: long } : item)) },
          };
          window.__ui.hide();
          window.__ui.showCamp({ tab: 'loadout' });
          return { loose: loose.uid, helm };
        });
        await page.click(`.bb-grid-wrap [data-uid="${uids.loose}"]`);
        await runAudit(page, `long name picked in the stash @ ${size[0]}`);
        await page.screenshot({ path: resolve(outDir, `long-name-loadout-${size[0]}x${size[1]}.png`) });
        await page.click('[data-slot="helm"]');
        await runAudit(page, `long name worn @ ${size[0]}`);
        await page.click('[data-tab="merchant"]');
        await page.click('.bb-ware');
        await runAudit(page, `long name at the merchant @ ${size[0]}`);
        await page.screenshot({ path: resolve(outDir, `long-name-merchant-${size[0]}x${size[1]}.png`) });
        await page.close();
      }
    });

    // The same at an odd size in between and at the largest the brief names, without pictures.
    const queries = ['state=rich&screen=title', 'state=full&screen=camp&tab=loadout', 'state=rich&screen=camp&tab=talents', 'state=rich&screen=camp&tab=merchant', 'state=rich&screen=camp&tab=missions', 'state=rich&screen=camp&tab=save', 'state=full&screen=results', 'state=rich&screen=pause'];
    await atOnce([[1366, 768], [2560, 1440], [1100, 620]].flatMap((size) => queries.map((query) => [query, size])), async ([query, size]) => {
      const page = await open(query, size);
      await runAudit(page, `${query} @ ${size[0]}x${size[1]}`);
      if (query.includes('loadout') && size[0] === 2560) await page.screenshot({ path: resolve(outDir, 'full-camp-loadout-2560x1440.png') });
      await page.close();
    });
    pass('the audit also holds at 1366 x 768, 1100 x 620 and 2560 x 1440');
    await runFlows();
  }

  // ---- flows: what a player does, checked against the save handed to host.setSave ------------------------------------
  if (only !== 'shots') {
    console.log('flows');

    flow('title: Play goes to the camp', async () => {
      const page = await open('state=new&screen=title');
      assert.equal(await page.evaluate(() => window.__ui.screen), 'title');
      assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.dataset.action), 'play', 'Play has the keyboard focus');
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => window.__ui.screen), 'camp');
      assert.equal(await page.locator('[data-tab][aria-selected="true"]').getAttribute('data-tab'), 'missions');
      await page.close();
    });

    flow('items: every base and every legendary has a painting of its own, drawn sharp at the size it is shown', async () => {
      const page = await open('screen=icons', SIZES[0]);
      assert.deepEqual(await page.evaluate(() => window.__undrawn), []);
      const pictures = await page.evaluate(() => [...document.querySelectorAll('#sheet .bb-tile[data-base] canvas')].map((canvas) => {
        const { width, height } = canvas;
        const data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
        let painted = 0;
        let hash = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] > 128) painted += 1;
          hash = (Math.imul(hash, 31) + data[i] * 65536 + data[i + 1] * 256 + data[i + 2]) | 0;
        }
        return { base: canvas.parentElement.dataset.base, width, height, shown: canvas.clientWidth, share: painted / (width * height), hash };
      }));
      const large = pictures.filter((one) => one.shown > 100);
      const all = BASES.length + LEGENDARIES.length;
      assert.equal(large.length, all);
      assert.equal(new Set(large.map((one) => one.hash)).size, all, 'no two share a picture');
      for (const one of pictures) {
        assert.ok(Math.abs(one.width - one.shown) <= 1 && one.width === one.height, `${one.base}: ${one.width} px of picture in ${one.shown} px`);
        assert.ok(one.share > 0.12, `${one.base} at ${one.shown} px: only ${(one.share * 100).toFixed(0)}% of the tile is painted`);
      }
      await page.screenshot({ path: resolve(outDir, 'icons.png') });
      await page.close();
    });

    flow('loading: the mission\'s name, a line, and a bar that moves; ignored when another screen is up', async () => {
      const page = await open('state=new&screen=loading');
      assert.equal(await page.evaluate(() => window.__ui.screen), 'loading');
      assert.equal(await page.locator('.bb-loading h1').textContent(), 'Nobody Stays Buried');
      const line = await page.locator('.bb-loading-line').textContent();
      assert.ok(line.length > 10, 'the narrator says something');
      const gauge = page.locator('.bb-loading [role="progressbar"]');
      for (const [share, now] of [[0, '0'], [0.25, '25'], [1, '100'], [7, '100'], [-3, '0'], [NaN, '0']]) {
        await page.evaluate((value) => window.__ui.loadingProgress(value), share);
        assert.equal(await gauge.getAttribute('aria-valuenow'), now, `at ${share}`);
      }
      await page.evaluate(() => { window.__ui.loadingProgress(1); });
      await page.waitForTimeout(400);
      const full = await page.evaluate(() => { const fill = document.querySelector('.bb-loading .bb-bar-fill').getBoundingClientRect(); const bar = document.querySelector('.bb-loading .bb-bar').getBoundingClientRect(); return fill.width / bar.width; });
      assert.ok(full > 0.95, `a full bar is full (${full.toFixed(2)})`);
      await page.evaluate(() => { window.__ui.showCamp(); window.__ui.loadingProgress(0.5); });
      assert.equal(await page.evaluate(() => window.__ui.screen), 'camp');
      await page.evaluate(() => { window.__ui.showLoading({ name: 'Again' }); });
      assert.notEqual(await page.locator('.bb-loading-line').textContent(), line, 'a different line the next time');
      await page.evaluate(() => { window.__ui.showLoading(undefined); window.__ui.hide(); window.__ui.loadingProgress(0.5); });
      assert.equal(await page.evaluate(() => window.__ui.screen), null);
      await page.close();
    });

    flow('the painted world: one canvas, painted once, that moves with the screens', async () => {
      const page = await open('state=rich&screen=title');
      await page.waitForSelector('.bb-backdrop canvas.bb-is-painted');
      await page.evaluate(() => { document.querySelector('.bb-backdrop canvas').__same = true; });
      for (const show of ['showCamp()', 'showLoading({ name: "x" })', 'showTitle()']) {
        await page.evaluate(`window.__ui.${show}`);
        assert.equal(await page.evaluate(() => { const all = document.querySelectorAll('.bb-backdrop canvas'); return all.length === 1 && all[0].__same && all[0].classList.contains('bb-is-painted'); }), true, `${show}: the same picture, ready at once`);
      }
      await page.close();
    });

    flow('missions: Start calls host.startMission with the mission id', async () => {
      const page = await open('state=new&screen=camp&tab=missions');
      await page.click('[data-action="start-mission"]');
      const { calls } = await hostOf(page);
      assert.deepEqual(calls, [{ name: 'startMission', id: 'barrowfields-1' }]);
      assert.equal(await page.locator('[data-action="start-mission"]').getAttribute('data-mission'), 'barrowfields-1');
      await page.close();
    });

    flow('missions: the next open one is picked; a shut one says what opens it and does not start', async () => {
      const page = await open('state=rich&screen=camp&tab=missions');
      const start = page.locator('[data-action="start-mission"]');
      assert.equal(await start.getAttribute('data-mission'), 'barrowfields-2', 'one is done, so the second is next');
      await page.click('[data-action="pick-mission"][data-mission="barrowfields-3"]');
      assert.equal(await start.getAttribute('data-mission'), 'barrowfields-3');
      assert.match(await page.locator('.bb-mission').textContent(), /Opens once "A Grave Shortage" is done/);
      await press(page, '[data-action="start-mission"]');
      assert.deepEqual((await hostOf(page)).calls, []);
      assert.match(await toastText(page), /Opens once "A Grave Shortage" is done/);
      await page.click('[data-action="pick-mission"][data-mission="barrowfields-1"]');
      await page.click('[data-action="start-mission"]');
      assert.deepEqual((await hostOf(page)).calls, [{ name: 'startMission', id: 'barrowfields-1' }], 'an earlier one can be played again');
      await page.close();
    });

    flow('missions: the road shows one realm, with a way to the next at its end, and what opens it', async () => {
      const page = await open('state=rich&screen=camp&tab=missions');
      const stops = () => page.locator('[data-action="pick-mission"]').evaluateAll((all) => all.map((el) => el.dataset.mission.replace(/-\d+$/, '')));
      assert.deepEqual(await stops(), Array(5).fill('barrowfields'));
      await page.click('[data-action="pick-realm"][data-realm="deepwarren"]');
      assert.deepEqual(await stops(), Array(5).fill('deepwarren'));
      assert.match(await page.locator('.bb-mission').textContent(), /Deepwarren.*Mind Your Head.*close the tunnels.*Opens with the clapper from the Barrowfields/s);
      assert.equal(await page.evaluate(() => document.activeElement.dataset.mission), 'deepwarren-1', 'the keyboard goes along');
      await press(page, '[data-action="start-mission"]');
      assert.deepEqual((await hostOf(page)).calls, []);
      await page.click('[data-action="pick-realm"][data-realm="barrowfields"]');
      assert.equal(await page.locator('[data-action="start-mission"]').getAttribute('data-mission'), 'barrowfields-2', 'back where the road is open');
      await page.close();
      const deep = await open('state=deep&screen=camp&tab=missions');
      assert.equal(await deep.locator('[data-action="start-mission"]').getAttribute('data-mission'), 'deepwarren-2', 'with the clapper in hand the camp opens on the second realm');
      await deep.click('[data-action="pick-realm"][data-realm="foundry"]'); // the one in the middle has a way on at either end
      assert.match(await deep.locator('.bb-mission').textContent(), /The Foundry.*Dinner Was at Eight.*close the forges.*Opens with the clapper from Deepwarren/s);
      await deep.close();
      const works = await open('state=works&screen=camp&tab=missions');
      assert.equal(await works.locator('[data-action="start-mission"]').getAttribute('data-mission'), 'foundry-2', 'and with the next one, on the third');
      assert.match(await works.locator('.bb-mission').textContent(), /Against The Clockwork Host\. Weak to storm and frost\. Shrugs off fire\./);
      assert.deepEqual(await works.locator('[data-action="pick-realm"]').evaluateAll((all) => all.map((el) => el.dataset.realm)), ['deepwarren', 'siege'], 'and there is a way on');
      await works.close();
      const siege = await open('state=siege&screen=camp&tab=missions');
      assert.equal(await siege.locator('[data-action="start-mission"]').getAttribute('data-mission'), 'siege-2', 'and the one after that, on the fourth');
      assert.match(await siege.locator('.bb-mission').textContent(), /The Long Siege.*Hold the Line.*Against The Standing Army\. Weak to storm and blight\. Shrugs off frost\./s);
      assert.deepEqual(await siege.locator('[data-action="pick-realm"]').evaluateAll((all) => all.map((el) => el.dataset.realm)), ['foundry'], 'there is nowhere further to go');
      await siege.close();
    });

    flow('missions: a realm whose bell is broken has harder tiers, and the whole road goes by the one picked', async () => {
      const plain = await open('state=rich&screen=camp&tab=missions');
      assert.equal(await plain.locator('[data-action="pick-tier"]').count(), 0, 'with one tier there is nothing to choose');
      await plain.close();
      const page = await open('state=hard&screen=camp&tab=missions');
      const mission = page.locator('.bb-mission');
      const starsOf = (id) => page.locator(`[data-action="pick-mission"][data-mission="${id}"] .bb-stars`).getAttribute('aria-label');
      const picked = () => page.locator('[data-action="pick-tier"][aria-pressed="true"]').getAttribute('data-tier');
      assert.equal(await page.locator('[data-action="start-mission"]').getAttribute('data-mission'), 'foundry-2', 'the camp still opens on the furthest mission of the first tier');
      assert.equal(await page.locator('[data-action="pick-tier"]').count(), 0, 'the Foundry has not been cleared');
      assert.match(await page.locator('[data-realm="deepwarren"]').textContent(), /Deepwarren.*Tier 2/, 'the way back says there is a harder tier there');
      await page.click('[data-action="pick-realm"][data-realm="deepwarren"]');
      assert.ok(!/Tier/.test(await page.locator('[data-realm="foundry"]').textContent()));
      await page.click('[data-action="pick-realm"][data-realm="barrowfields"]');
      await page.click('[data-action="pick-mission"][data-mission="barrowfields-1"]');
      assert.equal(await picked(), '1');
      assert.equal(await starsOf('barrowfields-2'), '2 of 3 stars');
      assert.ok(!/Tier \d:/.test(await mission.textContent()), 'the first tier says nothing about itself');
      await page.click('[data-action="pick-tier"][data-tier="2"]');
      assert.equal(await picked(), '2');
      assert.equal(await page.evaluate(() => document.activeElement.dataset.tier), '2', 'the keyboard stays where it was');
      assert.equal(await page.locator('[data-action="start-mission"]').getAttribute('data-mission'), 'barrowfields-1', 'and so does the mission');
      assert.equal(await starsOf('barrowfields-2'), '3 of 3 stars', 'the stars are those of the tier');
      assert.match(await mission.textContent(), /Tier 2 · Level 15.*Tier 2: enemies two levels above whoever is going, who hit 1\.8 times as hard\. Twice as many elites, with two modifiers each/s);
      assert.match(await mission.textContent(), /Best score 14,250/);
      await press(page, '[data-action="pick-tier"][data-tier="3"]');
      assert.match(await toastText(page), /Opens once the bell of the Barrowfields is broken at tier 2/);
      assert.equal(await picked(), '2');
      await page.click('[data-class="reaver"]'); // the enemies go by whoever is going
      assert.match(await mission.textContent(), /Tier 2 · Level 4.*enemies level with whoever is going/s);
      await page.click('[data-action="pick-realm"][data-realm="deepwarren"]');
      assert.equal(await picked(), '2', 'the next realm is looked at the same way');
      await page.click('[data-action="pick-mission"][data-mission="deepwarren-5"]');
      assert.match(await mission.textContent(), /Opens at 8 of the realm's other 12 stars at this tier\. You have 0\./);
      await press(page, '[data-action="start-mission"]');
      assert.deepEqual((await hostOf(page)).calls.filter((call) => call.name === 'startMission'), []);
      await page.click('[data-action="pick-mission"][data-mission="deepwarren-4"]');
      await page.click('[data-action="start-mission"]');
      assert.deepEqual((await hostOf(page)).calls.filter((call) => call.name === 'startMission'), [{ name: 'startMission', id: 'deepwarren-4', tier: 2 }]);
      await page.evaluate(() => { window.__ui.hide(); window.__ui.showCamp({ tab: 'missions' }); });
      assert.deepEqual([await picked(), await page.locator('[data-action="start-mission"]').getAttribute('data-mission')], ['2', 'deepwarren-1'], 'afterwards the camp opens where they were, on what is left to do there');
      await page.click('[data-action="pick-tier"][data-tier="1"]');
      await page.click('[data-action="start-mission"]');
      await page.evaluate(() => { window.__ui.hide(); window.__ui.showCamp({ tab: 'missions' }); });
      assert.equal(await page.locator('[data-action="start-mission"]').getAttribute('data-mission'), 'foundry-2', 'and after one of the first tier, where it always did');
      await page.close();
    });

    flow('missions: the card says what each star takes, and what the score is made of', async () => {
      const page = await open('state=rich&screen=camp&tab=missions');
      for (const [id, goals] of [['barrowfields-1', '500, 1,000 and 1,600'], ['barrowfields-4', '1,600, 3,300 and 4,900']]) {
        await page.click(`[data-action="pick-mission"][data-mission="${id}"]`);
        const facts = await page.locator('.bb-mission-facts').textContent();
        assert.ok(facts.includes(`Stars at a score of ${goals}.`), `${id}: ${facts}`);
        assert.ok(facts.includes('Score is the gold you pick up, less 150 each time you go down.'), `${id}: ${facts}`);
      }
      await page.close();
    });

    flow('missions: on a phone held sideways every mission and the start button are on screen at once', async () => {
      for (const [state, size] of [['rich', [844, 340]], ['rich', [750, 340]], ['rich', [667, 300]], ['deep', [844, 340]], ['deep', [667, 300]], ['works', [844, 340]], ['works', [667, 300]], ['hard', [844, 340]], ['hard', [667, 300]], ['siege', [667, 300]]]) {
        const page = await open(`state=${state}&screen=camp&tab=missions`, size);
        if (state === 'hard') for (const press of ['[data-realm="deepwarren"]', '[data-realm="barrowfields"]', '[data-tier="2"]']) await page.click(press);
        const seen = await page.evaluate(() => [...document.querySelectorAll('.bb-stop, .bb-tier, [data-action="start-mission"], .bb-mission-intro')].map((el) => {
          const r = el.getBoundingClientRect();
          return { what: el.textContent, fits: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, h: r.height, words: el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1 };
        }));
        for (const { what, fits, h, words } of seen) assert.ok(fits && words && h >= 30, `${state} ${size.join('x')}: ${what} fits (${h} px high)`);
        await page.screenshot({ path: resolve(outDir, `phone-missions-${state}-${size.join('x')}.png`) });
        await page.close();
      }
    });

    flow('loadout: equip from the stash, and the character sheet changes', async () => {
      const page = await open('state=rich&screen=camp&tab=loadout');
      const before = await hostOf(page);
      const sheetBefore = await page.locator('[data-stat="maxHealth"] dd').first().textContent();
      await page.click('[data-filter="armor"]');
      await page.click('.bb-grid-wrap button.bb-tile:not(.bb-is-off)');
      const uid = await page.locator('.bb-grid-wrap button.bb-tile.bb-is-selected').getAttribute('data-uid');
      const promised = await page.locator('.bb-plan [data-stat="maxHealth"] .bb-diff-vals').textContent();
      await page.click('[data-action="equip"]');
      const after = await hostOf(page);
      assert.deepEqual(after.calls, [{ name: 'setSave', id: undefined }]);
      assert.equal(after.save.characters.fletcher.equipped.armor, uid, 'the picked item is in the armor slot');
      assert.notEqual(before.save.characters.fletcher.equipped.armor, uid);
      assert.equal(after.save.gold, before.save.gold);
      assert.equal(after.save.stash.length, before.save.stash.length, 'nothing is created or destroyed by putting something on');
      const expected = String(computeHeroStats(after.save.characters.fletcher, after.save).maxHealth);
      const sheetAfter = await page.locator('[data-stat="maxHealth"] dd').first().textContent();
      assert.notEqual(sheetAfter, sheetBefore, 'the sheet shows a different health');
      assert.equal(sheetAfter, expected, 'the sheet shows the health the game computes');
      assert.ok(promised.trim().endsWith(expected), `the comparison promised ${expected} (it said "${promised}")`);
      assert.equal(await page.locator(`[data-slot="armor"][data-uid="${uid}"]`).count(), 1, 'the slot shows the item');
      assert.equal(await page.locator(`.bb-grid-wrap [data-uid="${uid}"]`).count(), 0, 'the item has left the stash grid');
      assert.match(await toastText(page), /Equipped/);
      await page.close();
    });

    flow('loadout: take off', async () => {
      const page = await open('state=rich&screen=camp&tab=loadout');
      const before = await hostOf(page);
      const uid = before.save.characters.fletcher.equipped.helm;
      assert.ok(uid, 'the seeded Fletcher wears a helm');
      await page.click('[data-slot="helm"]');
      assert.equal(await page.locator('.bb-plan').getAttribute('data-plan'), 'unequip');
      await page.click('[data-action="unequip"]');
      const after = await hostOf(page);
      assert.equal(after.save.characters.fletcher.equipped.helm, null);
      assert.equal(unequippedCount(after.save), unequippedCount(before.save) + 1);
      assert.equal(await page.locator(`.bb-grid-wrap [data-uid="${uid}"]`).count(), 1, 'the item is back in the stash grid');
      assert.equal(await page.locator('[data-slot="helm"].bb-is-empty').count(), 1);
      await page.close();
    });

    flow('loadout: the primary cannot be taken off, and says why', async () => {
      const page = await open('state=rich&screen=camp&tab=loadout');
      await page.click('[data-slot="primary"]');
      await press(page, '[data-action="unequip"]');
      assert.deepEqual((await hostOf(page)).calls, []);
      assert.match(await toastText(page), /primary stays on/i);
      assert.match(await page.locator('.bb-detail-card .bb-reason').first().textContent(), /primary stays on/i);
      await page.close();
    });

    flow('loadout: a trinket asks which slot', async () => {
      const page = await open('state=rich&screen=camp&tab=loadout');
      const before = await hostOf(page);
      await page.click('[data-filter="trinket"]');
      await page.click('.bb-grid-wrap button.bb-tile:not(.bb-is-off)');
      const uid = await page.locator('.bb-grid-wrap button.bb-tile.bb-is-selected').getAttribute('data-uid');
      assert.equal(await page.locator('.bb-plan[data-plan="equip"]').count(), 2, 'one comparison for each slot');
      await page.click('[data-action="equip"][data-slot="trinket2"]');
      const after = await hostOf(page);
      assert.equal(after.save.characters.fletcher.equipped.trinket2, uid);
      assert.equal(after.save.characters.fletcher.equipped.trinket1, before.save.characters.fletcher.equipped.trinket1);
      await page.close();
    });

    flow('loadout: sell (purse up, item gone)', async () => {
      const page = await open('state=rich&screen=camp&tab=loadout');
      const before = await hostOf(page);
      await page.click('.bb-grid-wrap button.bb-tile:nth-child(6)');
      const uid = await page.locator('.bb-grid-wrap button.bb-tile.bb-is-selected').getAttribute('data-uid');
      const item = before.save.stash.find((entry) => entry.uid === uid);
      await page.click('[data-action="sell"]');
      const after = await hostOf(page);
      assert.equal(after.save.gold, before.save.gold + sellValue(item));
      assert.ok(!after.save.stash.some((entry) => entry.uid === uid), 'the item is gone from the save');
      assert.equal(await page.locator(`[data-uid="${uid}"]`).count(), 0, 'and from the screen');
      assert.equal(await page.locator('.bb-purse').getAttribute('data-gold'), String(after.save.gold));
      assert.equal(await page.locator('.bb-detail-card [data-action="sell"]').count(), 0, 'no second Sell under the pointer');
      await page.close();
    });

    flow('loadout: sell everything weaker, after asking; Escape backs out', async () => {
      const page = await open('state=rich&screen=camp&tab=loadout');
      const before = await hostOf(page);
      const worn = equippedUids(before.save);
      const weaker = outclassed(before.save);
      const worth = weaker.reduce((sum, item) => sum + sellValue(item), 0);
      const loose = before.save.stash.length - worn.size;
      assert.ok(weaker.length > 2 && weaker.length < loose, `the seeded stash has things that are weaker, and things that are not (${weaker.length} of ${loose})`);
      const label = await page.locator('[data-action="sell-weaker"]').textContent();
      assert.ok(label.includes(`${weaker.length} items`) && label.includes(worth.toLocaleString('en-US')), `the button says how many and how much ("${label}")`);
      await page.click('[data-action="sell-weaker"]');
      assert.equal(await page.locator('.bb-dialog').count(), 1);
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('.bb-dialog').count(), 0, 'Escape closes the confirmation');
      assert.deepEqual((await hostOf(page)).calls, [], 'and nothing was sold');
      assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.dataset.action), 'sell-weaker', 'focus returns to the button');
      await page.click('[data-action="sell-weaker"]');
      await page.click('[data-action="confirm-yes"]');
      const after = await hostOf(page);
      assert.equal(after.calls.length, 1, 'one save for the whole sale');
      assert.equal(after.save.gold, before.save.gold + worth);
      const sold = new Set(weaker.map((item) => item.uid));
      assert.deepEqual(after.save.stash, before.save.stash.filter((item) => !sold.has(item.uid)), 'those are gone and nothing else is');
      for (const uid of worn) assert.ok(after.save.stash.some((item) => item.uid === uid), 'what characters wear is untouched');
      assert.equal(await page.locator('[data-action="sell-weaker"]').textContent(), 'Nothing weaker to sell');
      assert.equal(await page.locator('[data-action="sell-weaker"]').getAttribute('aria-disabled'), 'true');
      await page.close();
    });

    flow('loadout: what is marked to be kept cannot be sold, by itself or with the rest, until the mark is off', async () => {
      const page = await open('state=rich&screen=camp&tab=loadout');
      const before = await hostOf(page);
      const [item] = outclassed(before.save);
      const n = outclassed(before.save).length;
      await page.click(`.bb-grid-wrap [data-uid="${item.uid}"]`);
      await page.click('[data-action="keep"]');
      assert.equal((await hostOf(page)).save.stash.find((entry) => entry.uid === item.uid).keep, true);
      assert.equal(await page.locator(`.bb-grid-wrap [data-uid="${item.uid}"] .bb-is-kept`).count(), 1, 'the tile says so');
      assert.equal(await page.locator('.bb-detail-card [data-action="sell"]').count(), 0);
      assert.match(await page.locator('.bb-actions').textContent(), /not for sale/);
      assert.equal(await page.evaluate(() => document.activeElement.dataset.action), 'keep', 'the keyboard stays on the button');
      assert.match(await page.locator('[data-action="sell-weaker"]').textContent(), new RegExp(`${n - 1} items`));
      await page.click('[data-action="keep"]');
      assert.deepEqual((await hostOf(page)).save, before.save);
      assert.equal(await page.locator('.bb-detail-card [data-action="sell"]').count(), 1);
      await page.close();
    });

    flow('loadout: filter and sort; picking an item does not rebuild the grid', async () => {
      const page = await open('state=full&screen=camp&tab=loadout');
      const { save } = await hostOf(page);
      assert.equal(await page.locator('.bb-count').textContent(), '80 / 80');
      assert.equal(await page.locator('.bb-grid[data-group="loose"] button.bb-tile').count(), 80);
      // newest first is the stash's own order, backwards
      await page.selectOption('[data-action="sort"]', 'newest');
      const worn = equippedUids(save);
      const newest = save.stash.filter((item) => !worn.has(item.uid)).map((item) => item.uid).reverse();
      const shown = await page.locator('.bb-grid[data-group="loose"] button.bb-tile').evaluateAll((nodes) => nodes.map((node) => node.dataset.uid));
      assert.deepEqual(shown, newest);
      await page.selectOption('[data-action="sort"]', 'level');
      const levels = await page.locator('.bb-grid[data-group="loose"] button.bb-tile').evaluateAll((nodes) => nodes.map((node) => Number(node.querySelector('.bb-tile-lv').textContent)));
      assert.deepEqual(levels, [...levels].sort((a, b) => b - a), 'by level, highest first');
      await page.click('[data-filter="boots"]');
      const boots = save.stash.filter((item) => item.slot === 'boots' && !worn.has(item.uid)).length;
      assert.equal(await page.locator('.bb-grid[data-group="loose"] button.bb-tile').count(), boots);
      await page.click('[data-filter="all"]');
      // picking: the tiles that were there stay there
      await page.evaluate(() => {
        window.__added = 0;
        const grid = document.querySelector('.bb-grid-wrap');
        new MutationObserver((records) => { for (const record of records) window.__added += record.addedNodes.length + record.removedNodes.length; })
          .observe(grid, { childList: true, subtree: true });
        document.querySelector('.bb-hero').__mark = true;
        new MutationObserver((records) => { for (const record of records) window.__added += record.addedNodes.length; })
          .observe(document.querySelector('.bb-hero'), { childList: true, subtree: true });
      });
      await page.click('.bb-grid-wrap button.bb-tile:nth-child(12)');
      await page.click('.bb-grid-wrap button.bb-tile:nth-child(40)');
      await page.hover('.bb-grid-wrap button.bb-tile:nth-child(3)');
      await settle(page);
      assert.equal(await page.evaluate(() => window.__added), 0, 'no node of the stash grid or the hero card was added or removed');
      assert.equal(await page.locator('.bb-grid-wrap button.bb-tile.bb-is-selected').count(), 1);
      assert.ok((await page.locator('.bb-detail-card .bb-item-name').textContent()).length > 0);
      await page.close();
    });

    flow('loadout: what the hero being played cannot equip can be hidden', async () => {
      const page = await open('state=rich&screen=camp&tab=loadout');
      const toggle = page.locator('[data-action="usable-only"]');
      const tiles = page.locator('.bb-grid-wrap button.bb-tile');
      const off = page.locator('.bb-grid-wrap button.bb-tile.bb-is-off');
      const [all, unusable, count] = [await tiles.count(), await off.count(), await page.locator('.bb-count').textContent()];
      assert.ok(unusable > 2 && unusable < all, `the seeded stash has both kinds (${unusable} of ${all})`);
      assert.equal(await toggle.getAttribute('aria-pressed'), 'false', 'everything shows to begin with');
      await toggle.click();
      assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
      assert.deepEqual([await tiles.count(), await off.count()], [all - unusable, 0]);
      assert.equal(await page.locator('.bb-count').textContent(), count, 'what is hidden still takes up room');
      await page.click('[data-class="reaver"]');
      assert.equal(await off.count(), 0, 'it goes by whoever is being played');
      assert.ok(await tiles.count() > 0);
      await page.click('[data-class="fletcher"]');
      await page.click('[data-tab="talents"]');
      await page.click('[data-tab="loadout"]');
      assert.equal(await toggle.getAttribute('aria-pressed'), 'true', 'and is remembered, like the order');
      await toggle.click();
      assert.equal(await tiles.count(), all, 'and everything is back');
      await page.close();
    });

    flow('loadout: a full stash sells its weakest to take something in, and says so', async () => {
      const page = await open('state=full&screen=camp&tab=loadout');
      const before = await hostOf(page);
      await page.click('[data-slot="heavy"]');
      await page.click('[data-action="unequip"]');
      const after = await hostOf(page);
      assert.equal(after.save.stash.length, before.save.stash.length - 1);
      assert.ok(after.save.gold > before.save.gold);
      assert.ok(after.save.stash.some((item) => item.uid === before.save.characters.fletcher.equipped.heavy), 'what came off is there');
      const gone = before.save.stash.find((item) => !after.save.stash.some((entry) => entry.uid === item.uid));
      const said = await toastText(page);
      assert.ok(/stash was full/i.test(said) && said.includes(gone.name), said);
      await page.close();
    });

    flow('loadout: another class\'s weapon is refused in plain words, and can be handed over', async () => {
      const page = await open('state=new&screen=results'); // a first mission: mixed loot, some of it for other classes
      await page.click('[data-action="back-to-camp"]');
      const before = await hostOf(page);
      const theirs = before.save.stash.find((item) => item.classId && item.classId !== 'fletcher' && !equippedUids(before.save).has(item.uid));
      assert.ok(theirs, "the seeded mission dropped somebody else's weapon");
      await page.click(`.bb-grid-wrap [data-uid="${theirs.uid}"]`);
      assert.match(await page.locator('.bb-plan .bb-reason').first().textContent(), new RegExp(`Only the ${CLASSES[theirs.classId].name} can use this`));
      assert.equal(await page.locator('[data-action="equip"]').count(), 0);
      await page.click('[data-action="give"]');
      const after = await hostOf(page);
      assert.equal(after.save.characters[theirs.classId].equipped.primary, theirs.uid);
      assert.equal(after.save.activeClass, 'fletcher');
      await page.close();
    });

    flow('merchant: buy (purse down, item in the stash)', async () => {
      const page = await open('state=rich&screen=camp&tab=merchant');
      const before = await hostOf(page);
      assert.equal(await page.locator('.bb-ware').count(), 6);
      const ware = before.save.merchant.items.find((item) => priceOf(item) <= before.save.gold);
      assert.ok(ware, 'the seeded purse can afford something');
      await page.click(`.bb-ware[data-uid="${ware.uid}"]`);
      assert.ok((await page.locator('.bb-plan').count()) >= 1, 'the merchant shows the same comparison as the loadout');
      await page.click('[data-action="buy"]');
      const after = await hostOf(page);
      assert.equal(after.save.gold, before.save.gold - priceOf(ware));
      assert.equal(after.save.stash.length, before.save.stash.length + 1);
      const bought = after.save.stash[after.save.stash.length - 1];
      assert.equal(bought.name, ware.name);
      assert.equal(after.save.merchant.items.length, 5);
      assert.equal(await page.locator('.bb-ware').count(), 5);
      await page.click('[data-tab="loadout"]');
      assert.equal(await page.locator(`.bb-grid-wrap [data-uid="${bought.uid}"]`).count(), 1, 'the loadout shows what was bought');
      await page.close();
    });

    flow('merchant: buying without enough gold is refused, says so, and changes nothing', async () => {
      const page = await open('state=new&screen=camp&tab=merchant');
      const before = await hostOf(page);
      const dear = before.save.merchant.items.find((item) => priceOf(item) > before.save.gold);
      assert.ok(dear, 'a new purse cannot afford everything on the shelf');
      await page.click(`.bb-ware[data-uid="${dear.uid}"]`);
      assert.equal(await page.locator('[data-action="buy"]').getAttribute('aria-disabled'), 'true');
      assert.match(await page.locator('.bb-actions .bb-reason').textContent(), /Not enough gold/);
      await press(page, '[data-action="buy"]');
      const after = await hostOf(page);
      assert.deepEqual(after.calls, [], 'host.setSave was not called');
      assert.deepEqual(after.save, before.save);
      assert.match(await toastText(page), /Not enough gold/);
      assert.ok((await toastText(page)).includes(priceOf(dear).toLocaleString('en-US')), 'the message names the price');
      await page.close();
    });

    flow('merchant: a full stash sells its weakest for a purchase, and says so', async () => {
      const page = await open('state=full&screen=camp&tab=merchant');
      const before = await hostOf(page);
      const ware = before.save.merchant.items.find((item) => priceOf(item) <= before.save.gold);
      assert.ok(ware, 'the seeded purse can afford something');
      await page.click(`.bb-ware[data-uid="${ware.uid}"]`);
      await page.click('[data-action="buy"]');
      const after = await hostOf(page);
      assert.equal(after.save.stash.length, before.save.stash.length);
      assert.equal(after.save.stash.at(-1).name, ware.name);
      assert.match(await toastText(page), /stash was full/i);
      await page.close();
    });

    flow('talents: raise a talent', async () => {
      const page = await open('state=rich&screen=camp&tab=talents');
      const before = await hostOf(page);
      const free = talentPoints(before.save.characters.fletcher).free;
      assert.ok(free >= 1, 'the seeded Fletcher has a point to spend');
      assert.equal(await page.locator('.bb-points').getAttribute('data-free'), String(free));
      assert.equal(await page.locator('[data-tab="talents"] .bb-badge').textContent(), String(free), 'the tab shows the unspent points');
      const button = page.locator('[data-action="rank-up"]:not([aria-disabled="true"])').first();
      const talent = await button.getAttribute('data-talent');
      await button.click();
      const after = await hostOf(page);
      assert.equal(after.save.characters.fletcher.talents[talent], (before.save.characters.fletcher.talents[talent] || 0) + 1);
      assert.equal(await page.locator('.bb-points').getAttribute('data-free'), String(free - 1));
      assert.equal(await page.locator(`[data-talent-row="${talent}"]`).getAttribute('data-rank'), String(after.save.characters.fletcher.talents[talent]));
      await page.close();
    });

    flow('talents: a talent that cannot be raised says why', async () => {
      const page = await open('state=new&screen=camp&tab=talents');
      assert.equal(await page.locator('[data-action="rank-up"]:not([aria-disabled="true"])').count(), 0, 'a level 1 character has no points');
      await press(page, '[data-action="rank-up"] >> nth=0');
      assert.match(await toastText(page), /No points to spend/);
      await press(page, '[data-action="rank-up"] >> nth=1');
      assert.match(await toastText(page), /Needs a rank in /);
      assert.deepEqual((await hostOf(page)).calls, []);
      await page.close();
    });

    flow('talents: reset, with its cost, after asking', async () => {
      const page = await open('state=rich&screen=camp&tab=talents');
      const before = await hostOf(page);
      const cost = respecCost(before.save.characters.fletcher);
      const spent = talentPoints(before.save.characters.fletcher).spent;
      assert.ok(spent > 0 && cost > 0);
      assert.ok((await page.locator('[data-action="reset-talents"]').textContent()).includes(cost.toLocaleString('en-US')), 'the button names the cost');
      await page.click('[data-action="reset-talents"]');
      await page.click('[data-action="confirm-no"]');
      assert.deepEqual((await hostOf(page)).calls, []);
      await page.click('[data-action="reset-talents"]');
      await page.click('[data-action="confirm-yes"]');
      const after = await hostOf(page);
      assert.deepEqual(after.save.characters.fletcher.talents, {});
      assert.equal(after.save.gold, before.save.gold - cost);
      assert.equal(await page.locator('.bb-points').getAttribute('data-spent'), '0');
      await page.close();
    });

    flow('header: switch class; every class can be picked, and is dressed to set out', async () => {
      const page = await open('state=rich&screen=camp&tab=loadout');
      for (const [i, cls] of ['reaver', 'hexer', 'warden', 'fletcher'].entries()) {
        await page.click(`[data-class="${cls}"]`);
        const now = await hostOf(page);
        assert.equal(now.save.activeClass, cls);
        assert.equal(now.calls.length, i + 1);
        assert.ok(now.save.characters[cls].equipped.primary && now.save.characters[cls].equipped.heavy, `the ${cls} has a primary and a heavy`);
        assert.equal(await page.locator(`[data-class="${cls}"]`).getAttribute('aria-pressed'), 'true');
        assert.equal((await page.locator('.bb-hero .bb-card-title').textContent()).toLowerCase(), cls);
      }
      await page.close();
    });

    flow('save: export, then import, gives back an equal save', async () => {
      const page = await open('state=rich&screen=camp&tab=save');
      const before = await hostOf(page);
      const code = await page.locator('[data-field="export"]').inputValue();
      assert.equal(code, exportSave(before.save), 'the box holds the game\'s export code');
      // a bad code first: refused in plain words
      await page.fill('[data-field="import"]', `${code.slice(0, 40)}x${code.slice(41)}`);
      await page.click('[data-action="import-code"]');
      assert.match(await page.locator('.bb-save .bb-reason').textContent(), /damaged/);
      assert.equal(await page.locator('.bb-dialog').count(), 0);
      await page.fill('[data-field="import"]', 'hello');
      await page.click('[data-action="import-code"]');
      assert.match(await page.locator('.bb-save .bb-reason').textContent(), /not a Bellbreakers code/);
      // start over, then bring the old save back
      await page.click('[data-action="start-over"]');
      await press(page, '[data-action="confirm-yes"]');
      assert.equal(await page.locator('.bb-dialog').count(), 1, 'the box has to be ticked first');
      await page.check('[data-action="confirm-check"]');
      await page.click('[data-action="confirm-yes"]');
      const wiped = await hostOf(page);
      assert.equal(wiped.calls.length, 1);
      assert.equal(wiped.save.characters.fletcher.level, 1);
      assert.notDeepEqual(wiped.save, before.save);
      await page.fill('[data-field="import"]', `  ${code.slice(0, 300)}\n${code.slice(300)}  `);
      await page.click('[data-action="import-code"]');
      assert.equal(await page.locator('.bb-dialog').count(), 1, 'importing asks before replacing the save');
      await page.click('[data-action="confirm-no"]');
      assert.equal((await hostOf(page)).calls.length, 1, 'saying no keeps the save');
      await page.click('[data-action="import-code"]');
      await page.click('[data-action="confirm-yes"]');
      const after = await hostOf(page);
      assert.equal(after.calls.length, 2);
      assert.deepEqual(after.save, before.save, 'the imported save equals the exported one');
      assert.equal(await page.locator('[data-field="export"]').inputValue(), code);
      await page.close();
    });

    flow('save: Copy puts the code on the clipboard, or says that it could not', async () => {
      const page = await open('state=new&screen=camp&tab=save');
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
      await page.click('[data-action="copy-code"]');
      await settle(page);
      const note = await page.locator('.bb-save [role="status"]').textContent();
      assert.match(note, /Copied|would not copy/);
      if (/Copied/.test(note)) {
        const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null);
        if (clip !== null) assert.equal(clip, await page.locator('[data-field="export"]').inputValue());
      }
      await page.close();
    });

    flow('save: a gentle warning when the save could not be read or kept', async () => {
      for (const [status, words] of [['unreadable', /could not be read/], ['no-storage', /will not let the game keep anything/]]) {
        const page = await open(`state=new&screen=camp&tab=missions&status=${status}`);
        assert.match(await page.locator('.bb-warning').textContent(), words);
        await page.click('[data-action="dismiss-warning"]');
        assert.equal(await page.locator('.bb-warning:visible').count(), 0);
        await page.click('[data-tab="save"]');
        assert.match(await page.locator('.bb-warning:visible').textContent(), words, 'the Save tab keeps showing it');
        await page.close();
      }
      const page = await open('state=new&screen=camp&tab=missions&status=loaded');
      assert.equal(await page.locator('.bb-warning:visible').count(), 0);
      await page.close();
    });

    flow('results: what happened, then back to camp with the new items marked', async () => {
      const page = await open('state=new&screen=results');
      assert.equal(await page.evaluate(() => window.__ui.screen), 'results');
      assert.equal(await page.locator('.bb-results').getAttribute('data-outcome'), 'complete');
      const { save } = await hostOf(page);
      assert.equal(await page.locator('.bb-results .bb-stars .bb-star').count(), 3);
      assert.equal(await page.locator('[data-loot="chest"] .bb-chest-card').count(), 3, 'one chest item for every star');
      assert.equal(await page.locator('[data-loot="found"] .bb-tile').count(), 17);
      assert.equal(await page.locator('[data-levelup]').count(), 1);
      assert.match(await page.locator('[data-levelup]').textContent(), new RegExp(`level ${save.characters.fletcher.level}`));
      for (const cell of ['score', 'time', 'bonked', 'gold', 'xp', 'peak-fervor', 'downed']) assert.equal(await page.locator(`[data-tally="${cell}"]`).count(), 1, `the tally has ${cell}`);
      assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.dataset.action), 'back-to-camp');
      await page.click('[data-action="back-to-camp"]');
      assert.equal(await page.evaluate(() => window.__ui.screen), 'camp');
      assert.equal(await page.locator('[data-tab][aria-selected="true"]').getAttribute('data-tab'), 'loadout');
      assert.equal(await page.locator('[data-tab="loadout"] .bb-badge').textContent(), '20', 'the tab counts the new items');
      assert.equal(await page.locator('.bb-grid-wrap .bb-tile-flag').count(), 20);
      await page.click('.bb-grid-wrap button.bb-tile');
      assert.equal(await page.locator('[data-tab="loadout"] .bb-badge').textContent(), '19', 'looking at one takes its mark off');
      assert.deepEqual((await hostOf(page)).calls, [], 'none of that touches the save');
      await page.close();
    });

    flow('results: the first time the bell is broken pays one more item, epic or better, and the clapper; the second time does not', async () => {
      const page = await open('state=new&screen=results&mission=barrowfields-5&stars=2');
      assert.equal(await page.locator('.bb-chest-card').count(), 3, 'two stars, and the boss');
      assert.match(await page.locator('.bb-chest-card').first().textContent(), /Epic/i);
      assert.match(await page.locator('[data-clapper]').textContent(), /clapper is yours\. It opens Deepwarren/);
      await page.click('[data-action="back-to-camp"]');
      await page.click('[data-tab="missions"]');
      assert.equal(await page.locator('[data-action="start-mission"]').getAttribute('data-mission'), 'deepwarren-1', 'and the camp looks to the next realm');
      await page.click('[data-action="pick-realm"][data-realm="barrowfields"]');
      await page.click('[data-action="pick-mission"][data-mission="barrowfields-5"]');
      assert.match(await page.locator('.bb-mission').textContent(), /You have its clapper/);
      assert.equal(await page.evaluate(async () => { const { firstBell } = await import('/src/game/unlocks.js'); return firstBell(window.__host.save, 'barrowfields-5'); }), false);
      await page.close();
    });

    flow('results: at a harder tier they say which, a boss pays for each, and Again is the same tier', async () => {
      let page = await open('state=hard&screen=results&mission=barrowfields-5&tier=2&stars=2');
      assert.match(await page.locator('.bb-results-words').textContent(), /Kindly Stop Ringing · Tier 2/);
      assert.equal(await page.locator('.bb-chest-card').count(), 3, 'two stars, and the boss');
      const said = await page.locator('[data-clapper]').textContent();
      assert.match(said, /Tier 3 of the Barrowfields is open/);
      assert.ok(!/clapper/.test(said), 'the clapper was won at the first tier');
      await page.click('[data-action="again"]');
      assert.deepEqual((await hostOf(page)).calls, [{ name: 'startMission', id: 'barrowfields-5', tier: 2 }]);
      await page.close();
      page = await open('state=new&screen=results&mission=barrowfields-5&stars=2');
      assert.match(await page.locator('[data-clapper]').textContent(), /It opens Deepwarren.*Tier 2 of the Barrowfields is open/);
      await page.close();
      // somebody who came along with a friend has won at a tier that is not open to them: it counts, and opens nothing yet
      page = await open('state=new&screen=results&mission=barrowfields-5&tier=2&stars=2');
      const along = await page.locator('[data-clapper]').textContent();
      assert.match(along, /still up at tier 1/);
      assert.ok(!/is open/.test(along), `it says that a tier is open which is not: ${along}`);
      await page.close();
      page = await open('state=hard&screen=loading&mission=barrowfields-5&tier=2');
      assert.match(await page.locator('.bb-loading-card').textContent(), /Tier 2/);
      await page.close();
    });

    flow('results: a lost mission has no chest; a full stash says what was sold; Again starts the mission', async () => {
      let page = await open('state=rich&screen=results&outcome=failed');
      assert.equal(await page.locator('.bb-results').getAttribute('data-outcome'), 'failed');
      assert.equal(await page.locator('[data-loot="chest"]').count(), 0);
      assert.match(await page.locator('.bb-results-line').textContent(), /chest stays shut/);
      await page.click('[data-action="again"]');
      assert.deepEqual((await hostOf(page)).calls, [{ name: 'startMission', id: 'barrowfields-1' }]);
      await page.close();
      page = await open('state=full&screen=results&stars=2');
      assert.equal(await page.locator('[data-autosold]').getAttribute('data-autosold'), '11');
      assert.match(await page.locator('[data-autosold]').textContent(), /the weakest 11 items were sold .* of them out of what was there already/);
      assert.equal(await page.locator('.bb-chest-card').count(), 2);
      assert.equal(await page.locator('.bb-chest-card.bb-is-sold').count(), 0, 'the chest is better than what was lying about');
      await page.click('[data-action="back-to-camp"]');
      assert.equal(await page.locator('[data-tab][aria-selected="true"]').getAttribute('data-tab'), 'loadout', 'there is something new to look at');
      await page.close();
    });

    flow('pause: carry on, start again and leave call the host', async () => {
      const page = await open('state=rich&screen=pause');
      assert.equal(await page.evaluate(() => window.__ui.screen), 'pause');
      assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.dataset.action), 'resume');
      assert.match(await page.locator('.bb-pause').textContent(), /yours to keep.*no mission chest/i);
      await page.click('[data-action="resume"]');
      await page.click('[data-action="restart"]');
      await page.click('[data-action="leave"]');
      assert.deepEqual((await hostOf(page)).calls, [{ name: 'resume', id: undefined }, { name: 'restart', id: undefined }, { name: 'quit', id: undefined }]);
      await page.close();
    });

    flow('keyboard: Tab moves a visible focus; arrows move between tabs, filters and tiles', async () => {
      const page = await open('state=rich&screen=camp&tab=missions');
      const seen = new Set();
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press('Tab');
        const at = await page.evaluate(() => {
          const el = document.activeElement;
          const style = getComputedStyle(el);
          return { inside: document.getElementById('ui').contains(el), ring: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2, what: el.dataset.action || el.dataset.tab || el.dataset.class || el.tagName };
        });
        assert.ok(at.inside, 'focus stays in the camp');
        assert.ok(at.ring, `${at.what} shows a focus ring`);
        seen.add(at.what);
      }
      assert.ok(seen.size >= 6, 'Tab reaches different controls');
      await page.focus('[data-tab="missions"]');
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('[data-tab][aria-selected="true"]').getAttribute('data-tab'), 'loadout');
      assert.equal(await page.evaluate(() => document.activeElement.dataset.tab), 'loadout');
      await page.focus('[data-filter="all"]');
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('[data-filter][aria-checked="true"]').getAttribute('data-filter'), 'primary');
      await page.keyboard.press('ArrowLeft');
      await page.focus('.bb-grid-wrap button.bb-tile[tabindex="0"]');
      const first = await page.evaluate(() => document.activeElement.dataset.uid);
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowDown');
      const moved = await page.evaluate(() => document.activeElement.dataset.uid);
      assert.notEqual(moved, first);
      await page.keyboard.press('Enter');
      assert.equal(await page.locator('.bb-grid-wrap button.bb-tile.bb-is-selected').getAttribute('data-uid'), moved);
      assert.equal(await page.locator('.bb-grid-wrap button.bb-tile[tabindex="0"]').count(), 1, 'one tile takes Tab');
      // Escape in a confirmation is the confirmation's alone: main.js listens for Escape on window to pause and resume
      await page.evaluate(() => { window.__escapes = 0; window.addEventListener('keydown', (event) => { if (event.key === 'Escape') window.__escapes += 1; }); });
      await page.click('[data-action="sell-weaker"]');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      assert.ok(await page.evaluate(() => Boolean(document.activeElement.closest('.bb-dialog'))), 'Tab stays inside an open confirmation');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('.bb-dialog').count(), 0);
      assert.equal(await page.evaluate(() => window.__escapes), 0, 'the game did not hear the Escape that closed the confirmation');
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(() => window.__escapes), 1, 'with nothing to close, Escape reaches the game');
      // The game's own key handler (src/input.js) cancels Space, the arrows and half the alphabet on window.
      // Inside the camp those keys must still type, and Space must still press a button.
      await page.evaluate(() => {
        const taken = new Set(['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyE', 'KeyQ', 'KeyF', 'KeyR', 'Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
        window.addEventListener('keydown', (event) => { if (taken.has(event.code)) event.preventDefault(); });
      });
      await page.click('[data-tab="save"]');
      await page.click('[data-field="import"]');
      await page.keyboard.type('wears a red sash');
      assert.equal(await page.locator('[data-field="import"]').inputValue(), 'wears a red sash', 'letters the game uses can still be typed into the import box');
      await page.focus('[data-tab="missions"]');
      await page.keyboard.press('Space');
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('[data-tab][aria-selected="true"]').getAttribute('data-tab'), 'loadout');
      await page.focus('[data-filter="helm"]');
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement.dataset.filter), 'helm', 'pressing a filter keeps the keyboard on it');
      await page.focus('[data-action="sell-weaker"]');
      await page.keyboard.press('Space');
      assert.equal(await page.locator('.bb-dialog').count(), 1, 'Space presses the focused button');
      await page.keyboard.press('Escape');
      await page.close();
    });

    flow('keyboard: pressing Enter on any control never drops the focus on the floor', async () => {
      for (const tab of TABS) {
        const page = await open(`state=rich&screen=camp&tab=${tab}`);
        const dropped = await page.evaluate(async () => {
          const ui = document.getElementById('ui');
          const lost = [];
          for (let i = 0; i < 70; i++) {
            const buttons = [...ui.querySelectorAll('button')].filter((node) => node.getClientRects().length > 0 && !node.closest('[inert]') && node.dataset.tab === undefined);
            if (i >= buttons.length) break;
            const node = buttons[i];
            const what = `${node.dataset.action || node.dataset.slot || node.dataset.filter || node.dataset.class || node.dataset.side || 'item'} "${(node.getAttribute('aria-label') || node.textContent).trim().slice(0, 30)}"`;
            node.focus();
            node.click(); // what Enter does to a focused button
            await new Promise((done) => { setTimeout(done, 0); });
            if (!ui.contains(document.activeElement)) lost.push(what);
            const dialog = ui.querySelector('.bb-dialog');
            if (dialog) {
              if (!dialog.contains(document.activeElement)) lost.push(`${what}: its dialog did not take the focus`);
              dialog.querySelector('[data-action="confirm-no"]').click();
              await new Promise((done) => { setTimeout(done, 0); });
              if (!ui.contains(document.activeElement)) lost.push(`${what}: after its dialog closed`);
            }
          }
          return lost;
        });
        assert.deepEqual(dropped, [], `${tab} tab`);
        await page.close();
      }
    });

    flow('a fortune of any size fits the header', async () => {
      const page = await open('state=rich&screen=camp&tab=loadout', SIZES[1]);
      await page.evaluate(() => { window.__host.save = { ...window.__host.save, gold: Number.MAX_SAFE_INTEGER }; window.__ui.hide(); window.__ui.showCamp({ tab: 'merchant' }); });
      await runAudit(page, 'a purse of 9,007,199,254,740,991 gold at 1024 x 600');
      assert.match(await page.locator('.bb-purse').getAttribute('aria-label'), /9,007,199,254,740,991/);
      await page.close();
    });

    flow('hide: nothing left on screen, no listeners left behind; toast shows and goes', async () => {
      const page = await open('state=rich&screen=title');
      await page.evaluate(() => window.__ui.hide());
      const baseline = await page.evaluate(() => window.__listeners());
      assert.equal(await page.evaluate(() => document.getElementById('ui').childElementCount), 0);
      assert.equal(await page.evaluate(() => window.__ui.screen), null);
      for (const show of ['showTitle()', 'showCamp({ tab: "loadout" })', 'showCamp({ tab: "save" })', 'showPause()', 'showLoading({ name: "Nobody" })', 'showCamp()']) {
        await page.evaluate(`window.__ui.${show}`);
        await settle(page);
        if (show.includes('loadout')) {
          await page.click('[data-action="sell-weaker"]'); // leave a dialog open, with its own key listener
          assert.equal(await page.locator('.bb-dialog').count(), 1);
        }
        await page.evaluate(() => { window.__ui.toast('Saving failed. The browser said no.'); window.__ui.hide(); });
        assert.equal(await page.evaluate(() => document.getElementById('ui').childElementCount), 0, `${show}, then hide: #ui is empty`);
        assert.deepEqual(await page.evaluate(() => window.__listeners()), baseline, `${show}, then hide: listeners are back to what they were`);
        assert.equal(await page.evaluate(() => window.__ui.screen), null);
      }
      // a toast with no screen up (main.js may say something while a mission runs)
      await page.evaluate(() => window.__ui.toast('Saving failed. The browser said no.'));
      assert.equal(await toastText(page), 'Saving failed. The browser said no.');
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#ui .bb-toasts')).pointerEvents), 'none', 'a toast never eats a click meant for the game');
      await page.waitForFunction(() => !document.querySelector('#ui .bb-toast'), null, { timeout: 8000 });
      assert.equal(await page.evaluate(() => document.getElementById('ui').childElementCount), 0);
      // showCamp while the camp is up only changes the tab
      await page.evaluate(() => { window.__ui.showCamp({ tab: 'talents' }); document.querySelector('.bb-camp').__same = true; window.__ui.showCamp({ tab: 'merchant' }); });
      assert.equal(await page.evaluate(() => document.querySelector('.bb-camp').__same), true);
      assert.equal(await page.locator('[data-tab][aria-selected="true"]').getAttribute('data-tab'), 'merchant');
      // ... and draws the camp again from whatever save the host holds by then
      await page.evaluate(() => { window.__host.save = { ...window.__host.save, gold: 123456 }; window.__ui.showCamp(); });
      assert.equal(await page.locator('.bb-purse').getAttribute('data-gold'), '123456');
      assert.equal(await page.locator('[data-tab][aria-selected="true"]').getAttribute('data-tab'), 'merchant');
      await page.close();
    });

    flow('robustness: 1,200 random presses across the camp leave every save one the game accepts as it is', async () => {
      for (const [query, seed] of [['state=rich', 13], ['state=full', 23], ['state=new', 37]]) {
        const page = await open(`${query}&screen=camp`, seed === 23 ? SIZES[1] : SIZES[0]);
        const pressed = await page.evaluate(async ({ seed: start, steps }) => {
          let a = start >>> 0;
          const random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
          const ui = document.getElementById('ui');
          const kinds = {};
          let last = '';
          for (let i = 0; i < steps; i++) {
            const dialog = ui.querySelector('.bb-dialog');
            const scope = dialog || ui;
            const box = scope.querySelector('input[type="checkbox"]');
            if (box && random() < 0.6) box.click();
            if (!dialog && random() < 0.04) { // paste a code into the import box now and then: this save's own, or rubbish
              const field = ui.querySelector('[data-field="import"]');
              const code = ui.querySelector('[data-field="export"]');
              if (field && code) { field.value = random() < 0.7 ? code.value : `BB1.${code.value.slice(9, 60)}`; }
            }
            const select = scope.querySelector('select');
            if (select && random() < 0.05) { select.selectedIndex = Math.floor(random() * select.options.length); select.dispatchEvent(new Event('change', { bubbles: true })); }
            const buttons = [...scope.querySelectorAll('button')].filter((node) => node.getClientRects().length > 0 && !node.closest('[inert]')
              && node.dataset.action !== 'mute' // (mute: sound.mjs)
              && (node.dataset.action !== 'start-over' || i > steps * 0.75)); // starting over leaves nothing to equip or sell: only toward the end
            if (buttons.length === 0) break;
            // whoever picks an item usually does something with it: half the time the next press is one of its own buttons
            const acts = last === 'item' && random() < 0.5 ? buttons.filter((button) => button.closest('.bb-actions')) : [];
            const choice = acts.length > 0 ? acts : buttons;
            const node = choice[Math.floor(random() * choice.length)];
            const kind = node.dataset.action || (node.dataset.tab ? 'tab' : node.dataset.uid ? 'item' : node.dataset.slot ? 'slot' : node.dataset.class ? 'class' : node.dataset.filter ? 'filter' : 'other');
            kinds[kind] = (kinds[kind] || 0) + 1;
            last = kind;
            node.click();
            if (random() < 0.08) node.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
            await new Promise((done) => { setTimeout(done, 0); });
          }
          return kinds;
        }, { seed, steps: 400 });
        const acted = Object.keys(pressed);
        for (const wanted of ['equip', 'sell', 'buy', 'rank-up', 'tab', 'item', 'slot', 'class', 'confirm-yes']) assert.ok(acted.includes(wanted) || query !== 'state=rich', `the walk never pressed ${wanted} (${acted.join(', ')})`);
        await page.keyboard.press('Escape');
        const saves = await page.evaluate(() => window.__host.calls.filter((call) => call.name === 'setSave').map((call) => call.save));
        assert.ok(saves.length >= 10, `${query}: only ${saves.length} saves came out of the walk`);
        for (const save of saves) assert.deepEqual(sanitizeSave(save), save, 'a save handed to the host is one the game\'s own repair pass leaves alone');
        await runAudit(page, `${query} after the walk`);
        await page.close();
      }
    });

    flow('robustness: unusual saves open every tab without an error', async () => {
      for (const query of ['state=new&class=hexer', 'state=rich&class=warden', 'state=full&cap=1', 'state=rich&cap=1', 'state=new']) {
        const page = await open(`${query}&screen=camp`);
        for (const tab of TABS) {
          await page.click(`[data-tab="${tab}"]`);
          await settle(page);
          if (tab === 'loadout') {
            const tiles = page.locator('.bb-grid-wrap button.bb-tile');
            const n = await tiles.count();
            for (let i = 0; i < Math.min(n, 30); i += 3) await tiles.nth(i).click();
            for (const slot of ['primary', 'heavy', 'helm', 'trinket1']) await page.click(`[data-slot="${slot}"]`);
          }
          if (tab === 'merchant') for (let i = 0; i < await page.locator('.bb-ware').count(); i++) await page.locator('.bb-ware').nth(i).click();
        }
        if (query.includes('cap=1')) assert.match(await page.locator('.bb-level-xp').textContent(), /Top level/);
        await page.close();
      }
    });
    await runFlows();
  }
} catch (error) {
  fail(`the check itself broke: ${error && error.stack ? error.stack : error}`);
} finally {
  if (browser) await browser.close();
  server.kill(); // only the server this script started
}

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const text of [...new Set(problems)]) console.log(`- ${text}`);
  process.exit(1);
}
console.log(`\nall good: ${passed} checks passed`);
