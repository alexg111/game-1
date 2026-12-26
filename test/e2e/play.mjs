// Browser check of the whole game in headless Chromium: title, camp, a mission played by the bot, results,
// the save, pause and leaving early.
// Usage: node test/e2e/play.mjs [--speed 8] [--port 8123] [--class fletcher]   the full check
//        node test/e2e/play.mjs --perf                                         frame times at real speed
// Not a node:test file on purpose, so `npm test` stays browser-free.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';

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
  }
  if (errors.length) { console.log('PAGE ERRORS:\n' + errors.slice(0, 20).join('\n')); failures.push('page errors'); }
} finally {
  await browser.close();
  server.kill();
}
console.log(failures.length ? `e2e: FAILED (${failures.length})` : 'e2e: ok');
process.exit(failures.length ? 1 : 0);
