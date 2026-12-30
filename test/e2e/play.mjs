// Browser check of the whole game in headless Chromium: title, camp, a mission played by the bot, results,
// the save, pause and leaving early; then every other mission, played through from a save that has got that far, and a tower at tier 2.
// Usage: node test/e2e/play.mjs [--speed 8] [--port 8123] [--class fletcher]   the full check
//        node test/e2e/play.mjs --perf                                         frame times at real speed
// Not a node:test file on purpose, so `npm test` stays browser-free.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { MISSIONS, MISSION_ORDER, REALMS } from '../../src/data/missions/index.js';
import { TALENT_TREES } from '../../src/data/talents.js';
import { generateItem } from '../../src/game/items.js';
import { xpToNext } from '../../src/game/progression.js';
import { applyMissionResult, equip, newSave, rankUpTalent, switchClass } from '../../src/game/save.js';
import { createRng } from '../../src/shared/rng.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const port = Number(arg('port', 8123));
const speed = Number(arg('speed', 8));
const classId = arg('class', 'fletcher');
const perfOnly = process.argv.includes('--perf');
const outDir = resolve(root, 'test/e2e/out-play');
mkdirSync(outDir, { recursive: true });
const url = (query = '') => `http://localhost:${port}/${query}`;
const SAVE_KEY = 'bellbreakers.save';

/** A save as a player has it on arriving at mission `id`: everything before it done, of the mission's level, with the talent points spent and in better gear than most have by then: this is about the browser, not about how hard a mission is. `ready` is for a harder tier. */
function savedAt(id, ready = false) {
  const before = MISSION_ORDER.slice(0, MISSION_ORDER.indexOf(id));
  const rng = createRng(41);
  let save = switchClass(newSave({ seed: 5 }), classId).save;
  before.forEach((done, n) => {
    let xp = 0;
    for (let level = save.characters[classId].level; level < MISSIONS[MISSION_ORDER[n + 1]].level; level++) xp += xpToNext(level);
    const { level: ilvl } = MISSIONS[done];
    const items = ['primary', 'heavy', 'helm', 'armor', 'boots', 'cloak', 'trinket'].map((slot) => generateItem({ ilvl: ilvl + 1, classId, rng, slot, rarity: ready ? 4 : 3 }));
    save = applyMissionResult(save, { missionId: done, state: 'complete', time: 400, kills: 300, gold: 2000, xp, downs: 1, score: 2000, stars: 2, items, fervorPeak: 4 }, []).save;
    for (const item of save.stash.slice(-items.length)) { const worn = equip(save, item.uid); if (worn.ok) save = worn.save; }
  });
  for (const { talents } of TALENT_TREES[classId]) for (const { id: talent } of talents) for (let up = rankUpTalent(save, talent); up.ok; up = rankUpTalent(save, talent)) save = up.save;
  return save;
}

const server = spawn(process.execPath, ['tools/serve.js', String(port)], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok) => server.stdout.once('data', ok));

const browser = await chromium.launch();
const errors = [];
const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };

async function newPage() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const quiet = /fonts\.(googleapis|gstatic)/;
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !quiet.test(m.text())) errors.push(`console: ${m.text()}`); });
  page.on('requestfailed', (r) => { if (!quiet.test(r.url())) errors.push(`request failed: ${r.url()}`); });
  return page;
}
const screen = (page) => page.evaluate(() => window.__bb.ui.screen);
const shot = (page, name) => page.screenshot({ path: resolve(outDir, `${name}.png`) });
const storedSave = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), SAVE_KEY);

try {
  if (perfOnly) {
    // Real-time run: script time per frame once the crowd has built up.
    const page = await newPage();
    await page.goto(url(`?bot=1&speed=1&seed=1&class=${classId}`));
    await page.mouse.click(640, 360); // sound only starts from a click, and it is part of the cost
    let peak = 0;
    for (let s = 0; s < 75; s += 5) {
      await page.waitForTimeout(5000);
      const p = await page.evaluate(() => window.__bb.perf());
      peak = Math.max(peak, p.enemies);
      console.log(`t=${s + 5}s enemies=${p.enemies} step=${p.avgStepMs.toFixed(2)}ms draw=${p.avgDrawMs.toFixed(2)}ms frame=${p.avgFrameMs.toFixed(1)}ms maxDraw=${p.maxDrawMs.toFixed(1)}ms`);
    }
    await shot(page, 'perf');
    console.log(`peak enemies seen: ${peak}`);
  } else {
    // 1. A new player: title, camp, start a mission by hand.
    let page = await newPage();
    await page.goto(url());
    check(await screen(page) === 'title', 'a new visit opens on the title');
    await shot(page, 'flow-1-title');
    await page.click('[data-action="play"]');
    check(await screen(page) === 'camp', 'Play leads to the camp');
    await shot(page, 'flow-2-camp');
    await page.click('[data-tab="missions"]');
    await page.click('[data-action="start-mission"]');
    check(await screen(page) === 'loading', 'Start shows the loading card while the art is painted');
    await page.waitForFunction(() => window.__bb.run && window.__bb.view, null, { timeout: 60000 });
    check(await screen(page) === null, 'Start hides the camp and runs the mission');

    // 2. Pause, carry on, pause, leave: what was collected is banked and the mission counts as failed.
    await page.waitForTimeout(1500);
    await page.keyboard.press('Escape');
    check(await screen(page) === 'pause', 'Escape pauses');
    const t1 = await page.evaluate(() => window.__bb.view.t);
    await page.waitForTimeout(400);
    check(await page.evaluate(() => window.__bb.view.t) === t1, 'time stands still while paused');
    await shot(page, 'flow-3-pause');
    await page.click('[data-action="resume"]');
    await page.waitForTimeout(400);
    check(await page.evaluate((t) => window.__bb.view.t > t, t1), 'carry on resumes the mission');
    await page.keyboard.press('Escape');
    await page.click('[data-action="leave"]');
    check(await screen(page) === 'results', 'leaving shows the results');
    check(await page.evaluate(() => window.__bb.result.state) === 'failed', 'a mission left early counts as failed');
    await page.close();

    // 3. The bot plays the mission through; the result is banked, stored and survives a reload.
    page = await newPage();
    await page.goto(url(`?bot=1&speed=${speed}&seed=1&class=${classId}`));
    const before = await page.evaluate(() => ({ gold: window.__bb.save.gold, stash: window.__bb.save.stash.length }));
    const started = Date.now();
    let shots = 0;
    while (Date.now() - started < 240000 && errors.length === 0) {
      await page.waitForTimeout(4000);
      if (await screen(page) === 'results') break;
      if (shots < 10) await shot(page, `play-${String(shots++).padStart(2, '0')}`);
    }
    await shot(page, 'flow-4-results');
    const result = await page.evaluate(() => window.__bb.result);
    console.log('result:', JSON.stringify(result && { ...result, items: result.items.length }));
    check(Boolean(result), 'the mission ended in time');
    if (result) {
      check(result.state === 'complete', `the bot completed the mission (${result.state})`);
      const save = await page.evaluate(() => window.__bb.save);
      const hero = save.characters[classId];
      check(save.gold === before.gold + result.gold, `the purse grew by what was collected (${before.gold} + ${result.gold} = ${save.gold})`);
      check(hero.level > 1 || hero.xp > 0, `the hero gained experience (level ${hero.level}, ${hero.xp} XP)`);
      check(save.stash.length > before.stash, `loot reached the stash (${before.stash} -> ${save.stash.length} items)`);
      check(save.missions[result.missionId] && save.missions[result.missionId].stars === result.stars, 'the stars were recorded');
      const stored = await storedSave(page);
      check(Boolean(stored) && stored.gold === save.gold, 'the save was written to browser storage');
      await page.click('[data-action="back-to-camp"]');
      check(await screen(page) === 'camp', 'back to camp');
      await page.click('[data-tab="loadout"]');
      await shot(page, 'flow-5-loadout-after');
      await page.goto(url());
      check(await page.evaluate(() => window.__bb.save.gold) === save.gold, 'the save survives a reload');
    }
    await page.close();

    // 4. The rest of them, a realm at a time and side by side within it.
    for (const realm of REALMS) await Promise.all(MISSION_ORDER.slice(1).filter((id) => MISSIONS[id].realm === realm.id).map(async (id) => {
      const other = await newPage();
      await other.addInitScript(([key, save]) => localStorage.setItem(key, save), [SAVE_KEY, JSON.stringify(savedAt(id))]);
      const { type } = MISSIONS[id];
      let ended = false;
      let end = null;
      for (let go = 0; go < 3 && !(ended && end.result.state === 'complete'); go++) { // it may take the bot more than one go
        await other.goto(url(`?bot=1&speed=${speed}&seed=${2 + go}&class=${classId}&mission=${id}`));
        ended = false;
        for (let s = 0; s < 240 && !ended; s += 2) { await other.waitForTimeout(2000); ended = await screen(other) === 'results'; }
        await shot(other, `realm-${id}`);
        end = await other.evaluate(() => ({ result: window.__bb.result, stars: Object.keys(window.__bb.save.missions).length, words: document.body.textContent }));
      }
      check(ended && end.result.state === 'complete', `${id}: the bot completed it (${end.result ? `${end.result.state}, ${(end.result.time / 60).toFixed(1)} min` : 'still going'})`);
      check(end.stars === MISSION_ORDER.indexOf(id) + 1, `${id}: it went into the save`);
      if (type === 'vigil') check(/Sun up/.test(end.words), `${id}: the sun came up`);
      if (type === 'belfry') check(/clapper is yours/.test(end.words) && /epic/i.test(end.words), `${id}: it yielded the clapper and an epic item`);
      await other.close();
    }));

    // 5. A realm's tower again, at the tier that opens once it has been climbed.
    const hard = await newPage();
    await hard.addInitScript(([key, save]) => localStorage.setItem(key, save), [SAVE_KEY, JSON.stringify(savedAt('deepwarren-5', true))]);
    await hard.goto(url(`?bot=1&speed=${speed}&seed=2&class=${classId}&mission=barrowfields-5&tier=2`));
    let elite = null;
    let over = false;
    for (let s = 0; s < 240 && !over; s += 1) {
      await hard.waitForTimeout(1000);
      over = await screen(hard) === 'results';
      if (!elite && !over && await hard.evaluate(() => Boolean(window.__bb.view?.enemies.some((e) => e.elite2)))) { elite = true; await shot(hard, 'tier-2-elite'); }
    }
    await shot(hard, 'tier-2-results');
    const end = await hard.evaluate(() => ({ result: window.__bb.result, level: window.__bb.run.mission.level, hero: window.__bb.run.stats.level, missions: window.__bb.save.missions, words: document.body.textContent }));
    check(over && end.result.state === 'complete' && end.result.tier === 2, `barrowfields-5 at tier 2: the bot completed it (${end.result ? `${end.result.state}, ${(end.result.time / 60).toFixed(1)} min` : 'still going'})`);
    check(end.level > end.hero && elite, `its enemies were above the hero (${end.level} and ${end.hero}), and an elite had two modifiers`);
    check(end.missions['barrowfields-5@2']?.stars === end.result?.stars && end.missions['barrowfields-5'].bestScore === 2000, 'it has a record of its own, and the first tier\'s is as it was');
    check(/Tier 3 of the Barrowfields is open/.test(end.words) && /epic/i.test(end.words) && !/clapper is yours/.test(end.words), 'and it opened the next tier');
    await hard.close();
  }
  if (errors.length) { console.log('PAGE ERRORS:\n' + errors.slice(0, 20).join('\n')); failures.push('page errors'); }
} finally {
  await browser.close();
  server.kill();
}
console.log(failures.length ? `e2e: FAILED (${failures.length})` : 'e2e: ok');
process.exit(failures.length ? 1 : 0);
