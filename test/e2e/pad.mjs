// Browser check of a controller: the whole way from the title to a fight and back with nothing else in hand, every
// control in the camp within its reach, and handing over to keyboard and mouse. The controller is made up: the page is
// handed one where the browser would hand it a real one.
// Usage: node test/e2e/pad.mjs [--port 8147]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const at = process.argv.indexOf('--port');
const port = at > 0 ? Number(process.argv[at + 1]) : 8147;
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const outDir = resolve(root, 'test/e2e/out-pad');
mkdirSync(outDir, { recursive: true });

const server = spawn(process.execPath, ['tools/serve.js', String(port)], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok) => server.stdout.once('data', ok));
const browser = await chromium.launch();
const failures = [];
const { A, B, X, Y, LB, RB, LT, RT, START, UP, DOWN, LEFT, RIGHT } = (await import('../../src/pad/read.js')).PAD;

async function open(name, path, { viewport = { width: 1280, height: 720 }, blocked = false } = {}) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((refuse) => {
    const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    window.__pad = pad;
    navigator.getGamepads = () => { if (refuse) throw new DOMException('not allowed', 'SecurityError'); return [null, pad]; };
  }, blocked);
  await page.goto(`http://localhost:${port}/${path}`);
  const frames = () => page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))); }));
  const hold = async (button, on) => { await page.evaluate(([i, pressed]) => { window.__pad.buttons[i] = { pressed, value: pressed ? 1 : 0 }; }, [button, on]); await frames(); };
  return {
    page,
    errors,
    hold,
    wait: (ms) => page.waitForTimeout(ms),
    check(ok, what) { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${what}`); if (!ok) failures.push(`${name}: ${what}`); },
    shot: (what) => page.screenshot({ path: resolve(outDir, `${name}-${what}.png`) }),
    async press(...buttons) { for (const button of buttons) { await hold(button, true); await hold(button, false); } },
    async sticks(...axes) { await page.evaluate((v) => { window.__pad.axes = v; }, axes); await frames(); },
    /** What has the focus, and whether it can be seen that it has. */
    focus: () => page.evaluate(() => {
      const el = document.activeElement;
      const style = getComputedStyle(el);
      return { action: el.dataset.action || '', tab: el.dataset.tab || '', slot: el.dataset.slot || '', uid: el.dataset.uid || '', ring: style.outlineStyle === 'solid' && parseFloat(style.outlineWidth) >= 2 };
    }),
    /** What the simulation was told on every tick since the last call. */
    inputs: () => page.evaluate(() => {
      if (window.__ticks) return window.__ticks.splice(0);
      window.__ticks = [];
      const { session } = window.__bb.run;
      const step = session.step.bind(session);
      session.step = (inputs, dt) => { const { x, y } = window.__bb.view.heroes[0]; window.__ticks.push({ ...inputs['hero-1'], x, y }); return step(inputs, dt); };
      return [];
    }),
  };
}

async function game() {
  const t = await open('game', '?seed=1');
  const { page, wait, check, press, hold, sticks, inputs } = t;
  await page.waitForFunction(() => window.__bb && document.querySelector('.bb-btn-main'));
  await wait(500);
  check(await page.getByText('Mouse', { exact: true }).isVisible(), 'until it is touched the title explains keys');
  await press(A);
  check(await page.evaluate(() => window.__bb.ui.screen) === 'title' && (await t.focus()).ring, 'the first press only shows what has the focus');
  check(await page.getByText('Right stick', { exact: true }).isVisible(), 'and the title explains the controller');
  check(await page.evaluate(() => document.querySelector('.bb-title-controls').getBoundingClientRect().bottom <= innerHeight), 'and all of it fits on the screen');
  await t.shot('title');
  await press(A);
  check(await page.evaluate(() => window.__bb.ui.screen) === 'camp' && (await t.focus()).action === 'start-mission', 'A plays, and the camp opens on the way out');
  await press(A);
  await page.waitForFunction(() => window.__bb.view, null, { timeout: 60000 });
  await page.evaluate(() => { window.__bb.run.stats.damageReduction = 0.9; }); // this is about buttons: nobody is to be knocked out half way through
  await wait(300);
  await inputs();

  await sticks(1, 0, 0, -1);
  await hold(RT, true);
  await wait(500);
  let ticks = await inputs();
  let last = ticks.at(-1);
  check(last.moveX === 1 && last.x - ticks[0].x > 60, 'the left stick runs');
  check(last.fire && last.aimY < last.y - 200 && Math.abs(last.aimX - last.x) < 60, 'while the right one shoots at the sky');
  await t.shot('fight');
  await sticks(0, 0, 0, 0);
  await hold(RT, false);
  await inputs();
  await hold(LB, true);
  await wait(300);
  await hold(LB, false);
  ticks = await inputs();
  check(ticks.some((i) => i.jump) && Math.min(...ticks.map((i) => i.y)) < 520, 'LB jumps');
  await wait(700);
  for (const [button, action, name] of [[RB, 'dodge', 'RB'], [X, 'shove', 'X'], [Y, 'ability', 'Y'], [LT, 'heavy', 'LT'], [B, 'interact', 'B']]) {
    await inputs();
    await press(button);
    ticks = await inputs();
    check(ticks.some((i) => i[action]) && !ticks.at(-1)[action], `${name} is ${action}`);
  }

  await press(START);
  check(await page.evaluate(() => window.__bb.paused && window.__bb.ui.screen === 'pause'), 'Start pauses');
  await t.shot('pause');
  await inputs();
  await hold(A, true);
  await wait(200);
  ticks = await inputs();
  check(!(await page.evaluate(() => window.__bb.paused)) && ticks.length > 3 && !ticks.some((i) => i.jump), 'A carries on, and is not a jump until it is let go');
  await hold(A, false);
  await hold(A, true);
  check((await inputs()).some((i) => i.jump), 'and then it is one');
  await hold(A, false);
  await press(START, START);
  check(!(await page.evaluate(() => window.__bb.paused)), 'Start carries on as well');
  await press(START, B);
  check(!(await page.evaluate(() => window.__bb.paused)), 'and so does B');
  await inputs();
  await page.evaluate(() => window.dispatchEvent(new Event('gamepaddisconnected')));
  check(await page.evaluate(() => window.__bb.paused), 'a controller that goes away pauses the game');
  await press(B);

  await page.mouse.move(700, 300);
  await page.mouse.move(900, 300);
  await wait(100);
  await inputs();
  await wait(100);
  last = (await inputs()).at(-1);
  const at = await page.evaluate(() => window.__bb.view.heroes[0]);
  check(!(await page.evaluate(() => document.documentElement.classList.contains('bb-pad'))) && last.aimX > at.x, 'the mouse takes over the moment it moves');
  await sticks(-1, 0, 0, 0);
  await wait(100);
  check((await inputs()).at(-1).moveX === -1, 'and the controller takes it back');
  await sticks(0, 0, 0, 0); // (first: a stick that is still pushed is a controller in use)
  await page.keyboard.down('KeyD');
  await wait(100);
  check((await inputs()).at(-1).moveX === 1, 'and so do the keys');
  await page.keyboard.up('KeyD');

  // over a shrine it says B, and B asks it
  await page.evaluate(() => { const { mission, hero } = window.__bb.run; const [shrine] = mission.shrines; const me = hero.debug.hero; me.x = shrine.x; me.y = shrine.y; });
  await sticks(0, 0, 0, 0.6);
  await wait(300);
  await t.shot('shrine');
  const ready = await page.evaluate(() => Boolean(window.__bb.view.hud.use?.ready));
  await press(B);
  await wait(200);
  check(ready && await page.evaluate(() => !window.__bb.view.hud.use?.ready), 'B asks a shrine');
  check(t.errors.length === 0, `no errors ${t.errors[0] || ''}`);
}

/** A screen by itself, with a stash worth looking at, and a controller driven as main.js drives it. `reach` says what no push gets to. */
async function screen(name, query, viewport) {
  const t = await open(name, `tools/camp.html?${query}&state=rich`, { viewport });
  const { page } = t;
  await page.waitForFunction(() => window.__ready);
  await page.evaluate(async () => {
    const { createPad } = await import('/src/pad/pad.js');
    const pad = createPad(document.getElementById('ui'), () => {});
    let last = performance.now();
    const frame = (now) => { pad.poll(now, (now - last) / 1000, true); last = now; requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
  });
  t.reach = () => page.evaluate(async () => {
    const { createMenu } = await import('/src/pad/menu.js');
    const root = document.getElementById('ui');
    const menu = createMenu(root);
    const all = [...root.querySelectorAll('button, select, input, textarea')].filter((el) => !el.closest('[inert]') && el.getClientRects().length > 0);
    const seen = new Set([document.activeElement]);
    for (const el of seen) {
      for (const way of ['up', 'down', 'left', 'right']) {
        if (el.type === 'range' && (way === 'left' || way === 'right')) continue;
        el.focus();
        menu.move(way);
        seen.add(document.activeElement);
      }
    }
    return { all: all.length, missed: all.filter((el) => !seen.has(el)).map((el) => el.dataset.action || el.dataset.uid || el.getAttribute('aria-label') || el.textContent) };
  });
  return t;
}

async function others() {
  for (const query of ['screen=results', 'screen=pause']) {
    const t = await screen(query.slice(7), query);
    await t.press(DOWN);
    const { all, missed } = await t.reach();
    t.check(all > 1 && missed.length === 0 && (await t.focus()).ring, `every one of its ${all} controls can be reached ${missed.join(', ')}`);
  }
  for (const [name, viewport] of [['tiers', undefined], ['tiers-phone', { width: 844, height: 390 }]]) { // a realm with harder tiers has three more buttons beside the way out
    const t = await screen(name, 'state=hard&screen=camp&tab=missions', viewport);
    for (const realm of ['deepwarren', 'barrowfields']) await t.page.click(`[data-realm="${realm}"]`);
    await t.press(DOWN);
    const { all, missed } = await t.reach();
    t.check(await t.page.locator('[data-action="pick-tier"]').count() === 3 && missed.length === 0, `every one of its ${all} controls can be reached ${missed.join(', ')}`);
    await t.page.focus('[data-action="pick-tier"][data-tier="2"]');
    await t.press(A);
    t.check(await t.page.locator('[data-tier="2"][aria-pressed="true"]').count() === 1 && (await t.focus()).ring, 'A picks a tier, and stays on it');
  }
}

async function camp(name, viewport) {
  const t = await screen(name, 'screen=camp&tab=missions', viewport);
  const { page, wait, check, press, sticks, reach } = t;
  await press(DOWN);
  for (const tab of ['missions', 'loadout', 'talents', 'merchant', 'save']) {
    check(await page.locator(`[data-tab="${tab}"][aria-selected="true"]`).count() === 1, `RB goes on to ${tab}`);
    await press(DOWN);
    const { all, missed } = await reach();
    check(all > 10 && missed.length === 0, `every one of its ${all} controls can be reached ${missed.join(', ')}`);
    await page.focus(`[data-tab="${tab}"]`);
    await t.shot(tab);
    await press(RB);
  }
  check((await t.focus()).tab === 'missions', 'and round to the first');
  await press(LB, LB, LB, LB);
  check((await t.focus()).tab === 'loadout', 'LB goes back');

  // put something on: twice on a tile, as with a mouse
  const tile = page.locator('[data-group="loose"] .bb-tile:not(.bb-is-off)').first();
  const uid = await tile.getAttribute('data-uid');
  await tile.focus();
  await press(A);
  check(await page.locator('.bb-loadout').getAttribute('data-side') === 'item' && (await t.focus()).uid === uid, 'A picks an item');
  await t.shot('picked');
  await wait(450);
  await press(A);
  check(!(await t.focus()).slot, 'pressed again, slowly, it is only picked');
  await wait(450);
  await press(A, A);
  check(Boolean((await t.focus()).slot) && (await t.focus()).uid === uid, 'and twice, quickly, puts it on');

  // a question
  await page.focus('[data-action="sell-weaker"]');
  await press(A);
  check(await page.locator('.bb-dialog').count() === 1 && (await reach()).missed.length === 0, 'a question can be answered');
  await page.locator('[data-action="confirm-no"]').focus();
  await press(B);
  check(await page.locator('.bb-dialog').count() === 0 && (await t.focus()).action === 'sell-weaker', 'B says no to it');

  await page.focus('[data-action="sort"]');
  const sort = await page.locator('[data-action="sort"]').inputValue();
  await press(A);
  check(await page.locator('[data-action="sort"]').inputValue() !== sort, 'A sorts the stash another way');
  await page.focus('[data-action="volume"]');
  const volume = Number(await page.locator('[data-action="volume"]').inputValue());
  await press(LEFT, LEFT);
  check(Number(await page.locator('[data-action="volume"]').inputValue()) === volume - 10, 'left turns the volume down');
  await press(RIGHT);
  check(Number(await page.locator('[data-action="volume"]').inputValue()) === volume - 5, 'and right up');

  await page.click('[data-tab="talents"]'); // (the mouse has it now)
  await press(UP);
  await page.focus('[data-action="rank-up"]');
  await sticks(0, 0, 0, 1);
  await wait(300);
  await sticks(0, 0, 0, 0);
  const scrolled = await page.evaluate(() => { const box = document.querySelector('.bb-branches'); return { top: box.scrollTop, room: box.scrollHeight - box.clientHeight }; });
  check(scrolled.room <= 1 || scrolled.top > 40, `the right stick scrolls (${Math.round(scrolled.top)} of ${scrolled.room})`);
  check(t.errors.length === 0, `no errors ${t.errors[0] || ''}`);
}

/** Inside another page the browser may refuse to say anything about controllers. The game has to run all the same. */
async function blocked() {
  const t = await open('refused', '?bot=1&seed=1', { blocked: true });
  await t.page.waitForFunction(() => window.__bb && window.__bb.view && window.__bb.view.hud.time > 0.5, null, { timeout: 60000 }).catch(() => {});
  t.check(await t.page.evaluate(() => Boolean(window.__bb.view && window.__bb.view.hud.time > 0.5)) && t.errors.length === 0, `the game runs where controllers are not allowed ${t.errors[0] || ''}`);
}

try {
  await Promise.all([game(), camp('camp', { width: 1280, height: 720 }), camp('small camp', { width: 1024, height: 600 }), others(), blocked()]);
} catch (e) {
  failures.push(e.message);
  console.error(e);
} finally {
  await browser.close();
  server.kill();
}
console.log(failures.length ? `pad: ${failures.length} failed` : 'pad: ok');
process.exitCode = failures.length ? 1 : 0;
