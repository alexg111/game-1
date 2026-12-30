// Browser check of the touch controls: real fingers on two sizes of phone, and a device that also has a keyboard and
// a mouse, which must get the ordinary game the moment they are used.
// Usage: node test/e2e/touch.mjs [--port 8141]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENEMIES } from '../../src/data/enemies.js';
import { MISSIONS } from '../../src/data/missions/index.js';
import { newSave, switchClass } from '../../src/game/save.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const at = process.argv.indexOf('--port');
const port = at > 0 ? Number(process.argv[at + 1]) : 8141;
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const outDir = resolve(root, 'test/e2e/out-touch');
mkdirSync(outDir, { recursive: true });

const server = spawn(process.execPath, ['tools/serve.js', String(port)], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok) => server.stdout.once('data', ok));
const browser = await chromium.launch();
const failures = [];

async function open(name, options, classId) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  if (classId) await page.addInitScript(([key, save]) => localStorage.setItem(key, save), ['bellbreakers.save', JSON.stringify(switchClass(newSave(), classId).save)]);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${port}/?seed=1`);
  await page.waitForFunction(() => window.__bb && document.querySelector('.bb-btn-main'));
  await page.waitForTimeout(500);
  const cdp = await context.newCDPSession(page);
  return {
    page,
    errors,
    wait: (ms) => page.waitForTimeout(ms),
    check(ok, what) { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${what}`); if (!ok) failures.push(`${name}: ${what}`); },
    shot: (what) => page.screenshot({ path: resolve(outDir, `${name}-${what}.png`) }),
    /** Every finger on the glass, as [id, x, y]; 'touchEnd' with none lifts them all. */
    fingers: (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([id, x, y]) => ({ id, x, y })) }),
    /** A tap by the events' own clock, however busy the machine. */
    async tap([id, x, y]) {
      const at = Date.now() / 1000;
      const send = (type, timestamp) => cdp.send('Input.dispatchTouchEvent', { type, timestamp, touchPoints: [{ id, x, y }] });
      await send('touchStart', at);
      await send('touchEnd', at + 0.05);
    },
    /** A tenth of a second from `from` to `to` by the events' own clock, however busy the machine; the finger `held` stays down. */
    async swipe(held, from, to) {
      const at = Date.now() / 1000;
      const send = (type, timestamp, ...points) => cdp.send('Input.dispatchTouchEvent', { type, timestamp, touchPoints: points.map(([id, x, y]) => ({ id, x, y })) });
      await send('touchStart', at, held, from);
      await send('touchMove', at + 0.05, held, to);
      await send('touchEnd', at + 0.1, to); // lifts only the finger it names
    },
    shown: () => page.locator('#touch').isVisible(),
    hero: () => page.evaluate(() => { const { x, y, charge } = window.__bb.view.heroes[0]; return { x, y, charge, shots: window.__bb.run.hero.debug.weapon.shots }; }),
    /** Put another weapon in the hero's hand, as it is at level 1. */
    give: (id) => page.evaluate(async (base) => { const { BASE_BY_ID } = await import('/src/data/items.js'); window.__bb.run.stats.primary = { ...BASE_BY_ID[base].weapon }; }, id),
    /** What the simulation was told on every tick since the last call. */
    inputs: () => page.evaluate(() => {
      if (window.__ticks) return window.__ticks.splice(0);
      window.__ticks = [];
      const { session } = window.__bb.run;
      const step = session.step.bind(session);
      session.step = (inputs, dt) => { const { x, y, anim } = window.__bb.view.heroes[0]; window.__ticks.push({ ...inputs['hero-1'], x, y, anim }); return step(inputs, dt); };
      return [];
    }),
    async start() {
      await page.locator('.bb-btn-main').first().tap();
      await page.waitForTimeout(500);
      await page.getByText("Let's go!").tap();
      await page.waitForFunction(() => window.__bb.view, null, { timeout: 60000 });
      await page.waitForTimeout(300);
    },
  };
}

async function phone(name, width, height) {
  const t = await open(name, { viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const { page, wait, check, fingers, inputs, swipe } = t;
  const centre = async (what) => { const r = await page.locator(`#touch ${what}`).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const stick = [100, height - 90];
  const move = (id, dx, dy) => [id, stick[0] + dx, stick[1] + dy];

  check(!(await t.shown()), 'no controls on the title');
  check(await page.getByText('Tap Shoot').isVisible(), 'the title explains fingers, not keys');
  // browsers send one of these by themselves, at a time of their choosing: it must not end touch mode
  await page.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true })));
  check(await page.evaluate(() => document.querySelector('.bb-title-controls').getBoundingClientRect().bottom <= innerHeight), 'and all of it fits on the screen');
  await t.shot('title');
  await t.start();
  await page.evaluate(() => { window.__bb.run.stats.damageReduction = 0.9; }); // this is about fingers: nobody is to be knocked out half way through
  check(await t.shown(), 'controls in the mission');
  await inputs();
  const [sx, sy] = await centre('.shoot');

  await fingers('touchStart', move(1, 0, 0));
  await fingers('touchMove', move(1, 50, 0));
  const quiet = await t.hero();
  await fingers('touchStart', move(1, 50, 0), [2, sx, sy]);
  await wait(1000);
  let ticks = await inputs();
  check(ticks.at(-1).moveX === 1 && ticks.at(-1).x - ticks[0].x > 60, 'the stick runs');
  check(ticks.at(-1).fire && (await t.hero()).shots >= quiet.shots + 3, 'holding Shoot keeps a rapid bow going at the same time');
  await t.shot('rapid');
  await fingers('touchEnd');
  await t.give('longbow');
  await wait(300);
  const slow = await t.hero();
  await inputs();
  await fingers('touchStart', move(1, 0, 0));
  await fingers('touchMove', move(1, 50, 0));
  await fingers('touchStart', move(1, 50, 0), [2, sx, sy]);
  await wait(500);
  check((await t.hero()).charge > 0.2 && (await t.hero()).shots === slow.shots, 'and draws back one that wants drawing');
  await t.shot('charge');
  await fingers('touchEnd');
  await wait(150);
  ticks = await inputs();
  check(ticks.at(-1).moveX === 0 && !ticks.at(-1).fire && (await t.hero()).charge === 0, 'letting go stops, and looses the shot');

  await wait(500);
  await inputs();
  await fingers('touchStart', move(3, 0, 0));
  await fingers('touchEnd');
  await wait(300);
  ticks = await inputs();
  check(ticks.some((i) => i.jump) && Math.min(...ticks.map((i) => i.y)) < 500, 'a tap on the left is a full jump');

  await wait(800);
  await inputs();
  await fingers('touchStart', move(4, 0, 0));
  await fingers('touchMove', move(4, 60, -22));
  await wait(150);
  check(!(await inputs()).some((i) => i.jump), 'a thumb that drifts while running does not jump');
  await fingers('touchMove', move(4, 45, -50));
  await wait(200);
  ticks = await inputs();
  check(ticks.at(-1).jump && ticks.at(-1).moveX === 1, 'pushing up jumps, still running');
  await fingers('touchEnd');

  await wait(700);
  await inputs();
  await fingers('touchStart', [5, sx, sy]);
  await fingers('touchEnd');
  await wait(200);
  ticks = await inputs();
  check(ticks.some((i) => i.fire) && !ticks.at(-1).fire, 'a tap on Shoot is one shot');
  await wait(400);
  check(!(await inputs()).some((i) => i.fire), 'and nothing is shot without a thumb');
  await fingers('touchStart', [6, sx, sy]);
  await fingers('touchMove', [6, sx - 60, sy]);
  await wait(150);
  ticks = await inputs();
  check(ticks.at(-1).fire && ticks.at(-1).aimX < ticks.at(-1).x, 'dragging off Shoot aims');
  await fingers('touchEnd');

  // the left thumb dodges while the right one goes on shooting: a swipe the other way from the aim
  await wait(900);
  await inputs();
  await fingers('touchStart', [9, sx, sy]);
  await wait(400);
  await inputs();
  await swipe([9, sx, sy], move(10, 0, 0), move(10, 70, 6));
  ticks = [];
  for (let i = 0; i < 20 && !ticks.some((tick) => tick.anim === 'dodge'); i++) { await wait(100); ticks.push(...await inputs()); } // a slow machine can take a good while over a frame
  await wait(150);
  ticks.push(...await inputs());
  const dodges = ticks.filter((i) => i.dodge);
  const press = ticks.indexOf(dodges[0]);
  const knocked = ticks.slice(press, press + 5).some((i) => ['jump', 'fall'].includes(i.anim)); // it is a real mission: whoever has just been hit, or is hit that very moment, is off the ground, and there is no dodging there
  check(dodges.length === 1 && dodges[0].moveX === 1 && (knocked || ticks.some((i) => i.anim === 'dodge')), 'a swipe on the left dodges that way, once');
  check(ticks.every((i) => i.fire && !i.jump) && (await t.hero()).charge > 0.5, 'and the shot is held all the while');
  await t.shot('swipe');
  await fingers('touchEnd');
  await wait(100);

  const [vx, vy] = await centre('.ability');
  await inputs();
  await fingers('touchStart', [7, vx, vy]);
  await fingers('touchEnd');
  await wait(120);
  check((await inputs()).some((i) => i.ability), 'a very quick tap on a button still counts');

  const overlaps = await page.evaluate(() => {
    const all = [...document.querySelectorAll('#touch button')].map((el) => { const r = el.getBoundingClientRect(); return { name: el.className, x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2, out: r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight }; });
    return all.flatMap((a, i) => [...(a.out ? [`${a.name} off screen`] : []), ...all.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r).map((b) => `${a.name}/${b.name}`)]);
  });
  check(overlaps.length === 0, `every button on screen, none touching another ${overlaps.join(', ')}`);

  await fingers('touchStart', [8, ...await centre('.pause')]);
  await fingers('touchEnd');
  await wait(300);
  check(await page.evaluate(() => window.__bb.paused) && !(await t.shown()), 'the pause button pauses');
  await t.shot('pause');
  await page.getByText('Carry on').tap();
  await wait(300);
  check(!(await page.evaluate(() => window.__bb.paused)) && await t.shown(), 'and Carry on carries on');

  // A phone can leave the page shifted once it has loaded, been turned or come back from the background, so that it is
  // drawn in one place and touched in another. This browser never does it by itself, so shift the page by hand.
  const putBack = async (happens) => {
    await happens();
    const shifted = await page.evaluate(() => { document.body.style.height = 'calc(100% + 60px)'; scrollTo(0, 40); return scrollY; });
    const back = await page.waitForFunction(() => scrollY === 0, null, { timeout: 2000 }).then(() => true, () => false);
    await page.evaluate(() => { document.body.style.height = ''; });
    return shifted === 40 && back;
  };
  check(await putBack(() => page.evaluate(() => window.dispatchEvent(new Event('pageshow')))), 'a page shifted while loading is put back');
  check(await putBack(() => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))), 'and one shifted while away');
  check(await putBack(() => page.setViewportSize({ width: height, height: width })), 'and one shifted by turning the phone');
  // shifted or not, it can say it is at the top, where scrolling to the top does nothing: it has to move first
  const moves = await page.evaluate(() => {
    const real = window.scrollTo;
    const seen = [];
    window.scrollTo = (x, y) => { seen.push(y); real.call(window, x, y); };
    window.dispatchEvent(new Event('resize'));
    window.scrollTo = real;
    return seen;
  });
  check(moves.some((y) => y > 0) && moves.at(-1) === 0, 'even if it says it has not moved');
  check(await page.locator('#turn').isVisible(), 'held upright, it asks to be turned');
  check(t.errors.length === 0, `no errors ${t.errors[0] || ''}`);
}

/**
 * A Belfry goes up: a thumb has to be able to climb it, with a hero who has no air jump. `route` is the way up its first floor:
 * where to stand and how far to lean, ledge by ledge.
 */
async function tower(name, id, route) {
  const t = await open(name, { viewport: { width: 750, height: 340 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'reaver');
  const { page, check, fingers, hero } = t;
  await page.touchscreen.tap(300, 200); // fingers are what is being used
  await page.evaluate(async (mission) => {
    await window.__bb.startMission(mission);
    const { horde } = window.__bb.run.session; // only the climb is being tested: nobody else about, and the first hatch open
    horde.setSpawning(false);
    for (const s of horde.debug.spawners) if (s.zone === 0) horde.hurt(s.id, 1e9);
    for (const e of [...horde.debug.enemies]) horde.hurt(e.id, 1e9);
    const { session } = window.__bb.run; // from here on the game only moves while a gesture is being played
    const step = session.step.bind(session);
    window.__left = 0;
    session.step = (inputs, dt) => { if (window.__left > 0) { window.__left--; step(inputs, dt); } };
  }, id);
  const stick = [100, 250];
  /** So much of the game's own time, and no more: a scripted finger is slow to react, the more so on a busy machine. */
  const play = async (ms) => { await page.evaluate((n) => { window.__left = n; }, Math.ceil(ms * 0.06)); await page.waitForFunction(() => window.__left === 0, null, { timeout: 60000, polling: 16 }); };
  const lean = async (dx, dy, ms) => { await fingers('touchStart', [1, ...stick]); await fingers('touchMove', [1, stick[0] + dx, stick[1] + dy]); await play(ms); await fingers('touchEnd'); };
  const walkTo = async (x) => { for (let i = 0; i < 60; i++) { const off = x - (await hero()).x; if (Math.abs(off) < 22) return; await lean(off > 0 ? 40 : -40, 0, Math.min(400, Math.abs(off) * 2.4)); await play(100); } };
  const [, next] = MISSIONS[id].zones;
  for (const [x, dx] of route) {
    const from = (await hero()).y;
    for (let tries = 0; tries < 4 && (await hero()).y > from - 60; tries++) { await walkTo(x); await lean(dx, -55, 480); await play(500); }
  }
  check((await hero()).y === next.floor, `a thumb climbs a whole floor (to ${Math.round((await hero()).y)})`);
  await t.shot('climbed');
  const { timeLeft, targetHp } = await page.evaluate(() => window.__bb.view.hud.objective);
  check(next.lock.type === 'slay' ? targetHp !== null : timeLeft < next.lock.seconds, 'and that floor begins'); // its champion has come, or its clock is running
  check(t.errors.length === 0, `no errors ${t.errors[0] || ''}`);
}

/** The Warden's shield is up while nobody is shooting: on a phone, while no thumb is on Shoot, and it has to turn by itself. */
async function shield() {
  const t = await open('shield', { viewport: { width: 750, height: 340 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'warden');
  const { page, check, fingers, wait } = t;
  await t.start();
  await page.evaluate(() => {
    const { horde } = window.__bb.run.session;
    horde.setSpawning(false);
    for (const s of horde.debug.spawners) horde.hurt(s.id, 1e9);
    for (const e of [...horde.debug.enemies]) horde.hurt(e.id, 1e9);
    window.__bb.run.hero.debug.hero.x = 1400; // level ground, well clear of the edge of the world
  });
  await wait(800);
  /** An arrow from the left or the right, and what became of her: health lost, and whether the shield was seen up and facing it. */
  const arrow = (from) => page.evaluate((side) => new Promise((done) => {
    const { hero, session } = window.__bb.run;
    const me = hero.debug.hero;
    const hp = me.hp;
    session.horde.spawnShot({ x: me.x + side * 260, y: me.y - 28, vx: -side * 380, vy: 0, damage: 10 });
    const until = window.__bb.view.t + 1.4;
    let met = false;
    const look = () => { const h = window.__bb.view.heroes[0]; if (h.shield && h.facing === side) met = true; if (window.__bb.view.t < until) requestAnimationFrame(look); else done({ lost: hp - me.hp, met }); };
    look();
  }), from);
  for (const side of [-1, 1]) {
    const { lost, met } = await arrow(side);
    check(lost === 0 && met, `off Shoot, the shield turns to an arrow from the ${side < 0 ? 'left' : 'right'} and stops it (${lost} lost)`);
  }
  await t.shot('up');
  const r = await page.locator('#touch .shoot').boundingBox();
  await fingers('touchStart', [1, r.x + r.width / 2, r.y + r.height / 2]);
  await wait(300);
  const { lost, met } = await arrow(1);
  await t.shot('down');
  check(lost > 0 && !met, `with a thumb holding Shoot it is down (${lost} lost)`);
  await fingers('touchEnd');
  check(t.errors.length === 0, `no errors ${t.errors[0] || ''}`);
}

/** What can be used, and who can be caught, with two thumbs: a shrine, a chest, and a thief with somebody nearer in the way. */
async function using(name, width, height) {
  const t = await open(name, { viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const { page, check, fingers, wait } = t;
  await t.start();
  await page.evaluate(() => {
    const { horde } = window.__bb.run.session;
    horde.setSpawning(false);
    for (const s of horde.debug.spawners) horde.hurt(s.id, 1e9);
    for (const e of [...horde.debug.enemies]) horde.hurt(e.id, 1e9);
  });
  const stand = async (x, y) => { await page.evaluate(([px, py]) => Object.assign(window.__bb.run.hero.debug.hero, { x: px, y: py, vx: 0, vy: 0 }), [x, y]); await wait(700); };
  const button = page.locator('#touch .use');
  const tap = async () => { const r = await button.boundingBox(); await fingers('touchStart', [1, r.x + r.width / 2, r.y + r.height / 2]); await fingers('touchEnd'); await wait(400); };
  const hud = () => page.evaluate(() => { const { hud: h, chests } = window.__bb.view; return { use: h.use, blessing: h.blessing, keys: h.keys, gold: h.gold, open: chests.map((c) => c.open), items: window.__bb.view.pickups.filter((p) => p.kind === 'item').length + window.__bb.run.hero.debug.totals.items.length }; });
  const [shrine] = await page.evaluate(() => window.__bb.view.shrines);
  const [chest] = await page.evaluate(() => window.__bb.view.chests);

  await stand(shrine.x - 300, 600);
  check(!(await button.isVisible()), 'no button while there is nothing to use');
  await stand(shrine.x - 30, shrine.y);
  check(await button.isVisible() && (await button.textContent()) === 'Ask', 'one appears beside a shrine');
  const touching = await page.evaluate(() => {
    const all = [...document.querySelectorAll('#touch button')].filter((el) => !el.hidden).map((el) => { const r = el.getBoundingClientRect(); return { name: el.className, x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2, out: r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight }; });
    return all.flatMap((a, i) => [...(a.out ? [`${a.name} off screen`] : []), ...all.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r).map((b) => `${a.name}/${b.name}`)]);
  });
  check(touching.length === 0, `on screen, and touching no other ${touching.join(', ')}`);
  await t.shot('shrine');
  await tap();
  check((await hud()).blessing?.kind === shrine.gives && !(await button.isVisible()), 'a tap is enough, and then it is gone');
  await t.shot('blessed');

  await stand(chest.x - 20, chest.y);
  check((await hud()).use?.kind === 'chest' && !(await button.isVisible()), 'a chest without a key has no button');
  await t.shot('locked');
  await page.evaluate(() => { window.__bb.run.hero.debug.keys = 1; });
  await wait(200);
  check((await button.textContent()) === 'Open', 'with a key it has');
  await tap();
  const after = await hud();
  check(after.open[0] && after.keys === 0 && after.items >= 2, `a tap opens it (${after.items} items)`);
  await t.shot('chest');

  await stand(7350, 600);
  await page.evaluate(async () => {
    const { session, hero } = window.__bb.run;
    const { horde } = session;
    const { spawnPickup } = await import('/src/sim/pickups.js');
    const me = hero.debug.hero;
    window.__near = horde.spawnEnemy('shooter', me.x - 130, 600, { inert: true, hp: 1e6 });
    window.__thief = horde.spawnEnemy('thief', me.x + 330, 600);
    spawnPickup(hero.debug, 'gold', me.x + 300, 600, 40);
    hero.debug.totals.gold = 0;
  });
  const r = await page.locator('#touch .shoot').boundingBox();
  const shoot = [2, r.x + r.width / 2, r.y + r.height / 2];
  await wait(500);
  await fingers('touchStart', [1, 100, height - 90]);
  await fingers('touchMove', [1, 150, height - 90]); // the left thumb runs after it,
  await fingers('touchStart', [1, 150, height - 90], shoot);
  await fingers('touchMove', [1, 150, height - 90], [2, shoot[1] + 60, shoot[2] - 6]); // the right one drags that way
  await wait(300);
  await t.shot('thief');
  const caught = await page.waitForFunction(() => !window.__bb.view.enemies.some((e) => e.id === window.__thief) && window.__bb.view.hud.gold, null, { timeout: 15000 }).then((h) => h.jsonValue(), () => 0);
  await wait(900);
  await fingers('touchEnd');
  const gold = (await hud()).gold;
  check(caught !== 0 && gold >= 80, `two thumbs catch a thief with somebody else nearer, and his 40 gold comes back as 80 (${gold})`);
  check(t.errors.length === 0, `no errors ${t.errors[0] || ''}`);
}

/** The Great Escapement on its own floor: which of its parts is shot at is a matter of where the hero stands, with a thumb on Shoot that never drags. */
async function parts() {
  const t = await open('parts', { viewport: { width: 750, height: 340 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'fletcher');
  const { page, check, fingers, wait } = t;
  await page.touchscreen.tap(300, 200); // fingers are what is being used
  const { floor } = MISSIONS['foundry-5'].zones.find((z) => z.lock.enemy === 'escapement');
  await page.evaluate(async () => {
    await window.__bb.startMission('foundry-5');
    const { horde } = window.__bb.run.session; // only where the shots go is being tested: nobody else about, and it stands still
    horde.setSpawning(false);
    for (const s of horde.debug.spawners) horde.hurt(s.id, 1e9);
    for (const e of [...horde.debug.enemies]) horde.hurt(e.id, 1e9);
  });
  await page.locator('#touch .shoot').waitFor(); // it comes with the next frame
  const r = await page.locator('#touch .shoot').boundingBox();
  const shoot = [2, r.x + r.width / 2, r.y + r.height / 2];
  const { breakable } = ENEMIES.escapement;
  for (const [part, up, jumps] of [['pendulum', 0, false], ['weights', 120, false], ['key', 120, true]]) {
    await page.evaluate(([y, high]) => {
      const { session, hero } = window.__bb.run;
      if (window.__clock) session.horde.hurt(window.__clock, 1e9);
      Object.assign(hero.debug.hero, { x: 600, y: y - high, vx: 0, vy: 0 });
      window.__clock = session.horde.spawnEnemy('escapement', 800, y, { inert: true, hp: 450 });
      window.__went = 0; // the first to go: by the time anybody out here has heard of it, there may be a second
      const look = () => { window.__went = window.__bb.view.enemies.find((e) => e.id === window.__clock)?.broken || 0; if (!window.__went) requestAnimationFrame(look); };
      look();
    }, [floor, up]);
    await wait(600);
    const broken = () => page.evaluate(() => window.__went);
    if (!jumps) await fingers('touchStart', shoot);
    const hero = (is) => page.waitForFunction(is, floor, { timeout: 3000 }).then(() => true, () => false);
    const until = Date.now() + 40000;
    while (await broken() === 0 && Date.now() < until) {
      if (jumps) { // and shoots only up there: from the ledge it goes for the weights, and a slow machine is slow to jump again
        await hero(() => window.__bb.run.hero.debug.hero.onGround);
        await t.tap([3, 100, 250]);
        if (await hero((y) => window.__bb.run.hero.debug.hero.y < y - 145)) {
          await fingers('touchStart', shoot);
          await hero(() => window.__bb.run.hero.debug.hero.vy >= 0); // up to the top, so that the finger is off again before they land
          await fingers('touchEnd');
        }
      }
      await wait(100);
    }
    await t.shot(part);
    if (!jumps) await fingers('touchEnd');
    const bits = await broken();
    const gone = breakable.filter((p) => p.bit & bits).map((p) => p.id);
    check(gone.length === 1 && gone[0] === part, `without a drag, ${jumps ? 'jumping on a ledge' : up ? 'on a ledge' : 'on the floor'}, what goes is the ${part} (${gone.join(', ') || 'nothing'})`);
  }
  check(t.errors.length === 0, `no errors ${t.errors[0] || ''}`);
}

/** The Sexton at one of his ropes: a thumb on Shoot that never drags goes for him until he pulls it, and then for the rope. */
async function ropes() {
  const t = await open('ropes', { viewport: { width: 750, height: 340 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'fletcher');
  const { page, check, fingers, wait } = t;
  await page.touchscreen.tap(300, 200); // fingers are what is being used
  const { floor } = MISSIONS['barrowfields-5'].zones.find((z) => z.lock.enemy === 'sexton');
  await page.evaluate(async () => {
    await window.__bb.startMission('barrowfields-5');
    const { horde } = window.__bb.run.session; // only where the shots go is being tested: nobody else about, and he stands still
    horde.setSpawning(false);
    for (const s of horde.debug.spawners) horde.hurt(s.id, 1e9);
    for (const e of [...horde.debug.enemies]) horde.hurt(e.id, 1e9);
  });
  await page.locator('#touch .shoot').waitFor(); // it comes with the next frame
  const r = await page.locator('#touch .shoot').boundingBox();
  const shoot = [2, r.x + r.width / 2, r.y + r.height / 2];
  for (const [i, [weapon, away]] of [['shortbow', 220], ['handaxe', 60]].entries()) {
    const { x } = MISSIONS['barrowfields-5'].ropes[i];
    await t.give(weapon);
    await page.evaluate(([at, y, off]) => {
      const { session, hero } = window.__bb.run;
      if (window.__ringer) session.horde.hurt(window.__ringer, 1e9);
      Object.assign(hero.debug.hero, { x: at + off, y, vx: 0, vy: 0 });
      window.__ringer = session.horde.spawnEnemy('sexton', at, y, { inert: true, hp: 1e6 });
    }, [x, floor, away]);
    await wait(600);
    const now = () => page.evaluate((at) => { const { view } = window.__bb; return { hp: view.enemies.find((e) => e.id === window.__ringer).hp, rope: view.traps.some((p) => p.kind === 'rope' && p.x === at) }; }, x);
    const hold = async (ms, done) => {
      await fingers('touchStart', shoot);
      const until = Date.now() + ms;
      while (Date.now() < until && !(await done())) {
        if (i) { await fingers('touchStart', shoot, [3, 100, 250]); await fingers('touchEnd', [3, 100, 250]); } // it hangs over a hero's head
        await wait(100);
      }
    };
    await hold(3000, () => false);
    const before = await now();
    check(before.rope && before.hp < 1, `without a drag, ${weapon}: he is hit and his rope is not`);
    await page.evaluate(() => { window.__bb.run.session.horde.debug.enemies.find((e) => e.id === window.__ringer).state = 'pull'; });
    await hold(20000, async () => !(await now()).rope);
    await t.shot(weapon);
    await fingers('touchEnd');
    await wait(1200);
    const after = await page.evaluate(() => window.__bb.run.session.horde.debug.enemies.find((e) => e.id === window.__ringer).caught);
    check(!(await now()).rope && after === 'bell', `without a drag, ${weapon}: once he pulls it the bell comes down, on him (${after})`);
  }
  check(t.errors.length === 0, `no errors ${t.errors[0] || ''}`);
}

/** The Pit Boss, with thumbs that never drag: from a ledge what goes is his prop, and a tap on Dodge, into the cart he sends from the next one, sends it back, so that the roof lands on him. */
async function props() {
  const t = await open('props', { viewport: { width: 750, height: 340 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'fletcher');
  const { page, check, fingers, wait } = t;
  await page.touchscreen.tap(300, 200); // fingers are what is being used
  const { floor } = MISSIONS['deepwarren-5'].zones.find((z) => z.lock.enemy === 'pitboss');
  await page.evaluate(async (y) => {
    await window.__bb.startMission('deepwarren-5');
    const { session, hero, stats } = window.__bb.run; // nobody else about
    const { horde } = session;
    horde.setSpawning(false);
    for (const s of horde.debug.spawners) horde.hurt(s.id, 1e9);
    for (const e of [...horde.debug.enemies]) horde.hurt(e.id, 1e9);
    stats.damageReduction = 0.9;
    Object.assign(hero.debug.hero, { x: 640, y: y - 120, vx: 0, vy: 0 });
    window.__boss = horde.spawnEnemy('pitboss', 860, y, { inert: true });
    window.__got = []; // what has had hold of him, in the order it happened
    const step = session.step;
    session.step = (inputs, dt) => {
      const cart = window.__bb.view.shots.find((s) => s.kind === 'cart' && !s.deflected && s.vx < 0 && s.x > hero.debug.hero.x);
      if (cart && cart.x < hero.debug.hero.x + 75 && !inputs['hero-1'].dodge && !hero.debug.hero.move) return; // all of it waits for the finger, which is late on a slow machine
      step(inputs, dt);
      const { caught } = horde.debug.byId.get(window.__boss);
      if (caught && window.__got.at(-1) !== caught) window.__got.push(caught);
    };
  }, floor);
  await page.locator('#touch .shoot').waitFor(); // it comes with the next frame
  const middle = async (what) => { const r = await page.locator(`#touch ${what}`).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const shoot = [2, ...await middle('.shoot')];
  const dodge = [3, ...await middle('.dodge')];
  const boss = () => page.evaluate(() => { const { hp, maxHp, broken } = window.__bb.run.session.horde.debug.byId.get(window.__boss); return { hp: hp / maxHp, broken }; });
  const until = async (done) => { const end = Date.now() + 40000; while (!(await done()) && Date.now() < end) await wait(100); };
  await wait(600);
  await fingers('touchStart', shoot);
  await until(async () => (await boss()).broken !== 0);
  await fingers('touchEnd');
  const { hp, broken } = await boss();
  check(broken === 1 && hp > 0.8, `without a drag, on a ledge, what goes is his prop (${broken}, ${hp.toFixed(2)})`);
  await t.shot('prop');
  await page.evaluate((y) => {
    const { session, hero } = window.__bb.run;
    Object.assign(hero.debug.hero, { x: 640, y, vx: 0, vy: 0 });
    const boss = session.horde.debug.byId.get(window.__boss);
    Object.assign(boss, { inert: false, hp: boss.hp * 6, maxHp: boss.maxHp * 6 }); // the health he has in the tower, or one roof would be the end of him
  }, floor);
  await until(async () => {
    if (await page.evaluate(() => window.__bb.view.shots.some((s) => s.kind === 'cart' && !s.deflected && s.x < window.__bb.view.heroes[0].x + 90))) await t.tap(dodge);
    return page.evaluate(() => window.__bb.view.props.some((p) => p.left === 0));
  });
  await wait(300);
  await t.shot('roof');
  const got = await page.evaluate(() => window.__got);
  check(got.join() === 'cart,roof', `and a dodge into his cart sends it back to him, and the roof comes down on him (${got.join() || 'nothing'})`);
  check(t.errors.length === 0, `no errors ${t.errors[0] || ''}`);
}

/** The Bellfounder, with thumbs that never drag: his own bell comes down on him, one chain or the other goes by which ledge the hero is on, and a thumb gets up out of the bronze all the way. */
async function hoist() {
  const t = await open('hoist', { viewport: { width: 750, height: 340 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'fletcher');
  const { page, check, fingers, wait } = t;
  await page.touchscreen.tap(300, 200); // fingers are what is being used
  const { floor } = MISSIONS['siege-5'].bronze;
  await page.evaluate(async () => {
    await window.__bb.startMission('siege-5');
    const { session, stats } = window.__bb.run; // nobody else about, and he does nothing but hang there
    const { horde } = session;
    horde.setSpawning(false);
    for (const s of horde.debug.spawners) if (!s.bell) horde.hurt(s.id, 1e9);
    for (const e of [...horde.debug.enemies]) horde.hurt(e.id, 1e9);
    stats.damageReduction = 0.9;
    const { hang } = await import('/src/sim/traps.js');
    /** Him with all his health at x, the hero `off` px from him and `up` over the floor, and the bronze where it is after `ago` seconds, if there is any. */
    window.__meet = ({ x, off, up, ago, floor: y, hp }) => {
      if (window.__him) horde.hurt(window.__him, 1e9);
      horde.debug.bronze = ago === null ? null : { at: horde.debug.t - ago, down: null };
      Object.assign(window.__bb.run.hero.debug.hero, { x: x + off, y: y - up, vx: 0, vy: 0 });
      window.__him = horde.spawnEnemy('bellfounder', x, y, { inert: true });
      const him = horde.debug.byId.get(window.__him);
      Object.assign(him, { champion: true, hp, maxHp: hp });
      if (ago === null) hang(horde.debug, 'muster', x, y - him.def.musterHigh, him); else him.broken = 0;
      window.__went = null; // the first thing that happened to him
      window.__ago = ago;
    };
    window.__left = Infinity;
    window.__falls = new Set(); // a slow page plays several ticks a frame, and has the same event in each of them
    const step = session.step.bind(session);
    session.step = (inputs, dt) => {
      if (window.__left <= 0) return;
      window.__left--;
      if (window.__ago) horde.debug.bronze.at = horde.debug.t - window.__ago; // it waits
      step(inputs, dt);
      const him = horde.debug.byId.get(window.__him);
      if (him && !window.__went) window.__went = him.caught || (window.__ago && him.broken) || null;
      for (const e of window.__bb.run.hero.debug.events) if (e.type === 'heroHurt' && e.kind === 'bronze') window.__falls.add(e);
    };
  });
  await page.locator('#touch .shoot').waitFor(); // it comes with the next frame
  const r = await page.locator('#touch .shoot').boundingBox();
  const shoot = [2, r.x + r.width / 2, r.y + r.height / 2];
  for (const [what, name, at] of [
    ['muster', 'under a bell of his own, that is what comes down, on him', { x: 1240, off: -240, up: 0, ago: null, hp: 1e6 }],
    [1, 'from the ledge beside him what goes is the chain with the ladle', { x: 800, off: -150, up: 240, ago: 12, hp: 2000 }],
    [2, 'and from the one above it the one with the bells', { x: 800, off: -150, up: 360, ago: 12, hp: 2000 }],
  ]) {
    await page.evaluate((o) => window.__meet(o), { ...at, floor });
    await wait(600);
    await fingers('touchStart', shoot);
    const until = Date.now() + 30000;
    while (await page.evaluate(() => window.__went) === null && Date.now() < until) await wait(100);
    await t.shot(what);
    await fingers('touchEnd');
    const went = await page.evaluate(() => window.__went);
    check(went === what, `without a drag, ${name} (${went})`);
  }
  // and from here on the game only moves while a gesture is being played
  await page.evaluate((o) => { window.__left = 0; window.__falls.clear(); window.__meet(o); }, { x: 800, off: -200, up: 480, ago: 0, floor, hp: 1e6 });
  const play = async (ms) => { await page.evaluate((n) => { window.__left = n; }, Math.ceil(ms * 0.06)); await page.waitForFunction(() => window.__left === 0, null, { timeout: 60000, polling: 16 }); };
  const now = () => page.evaluate(() => { const { view } = window.__bb; return { y: view.heroes[0].y, next: view.bronze && view.bronze.next, wet: view.bronze ? view.bronze.y : Infinity }; });
  await play(100); // the bronze of the last scene is gone, and then the hero may go down
  await page.evaluate((y) => Object.assign(window.__bb.run.hero.debug.hero, { y, vy: 0 }), floor);
  for (let i = 0; i < 90; i++) {
    const { y, next, wet } = await now();
    if (y > Math.min(wet, next || Infinity) - 40) { await fingers('touchStart', [1, 100, 250]); await fingers('touchMove', [1, 100, 195]); await play(480); await fingers('touchEnd'); }
    await play(320);
  }
  const { y, wet } = await now();
  const falls = await page.evaluate(() => window.__falls.size);
  await t.shot('climbed');
  check(floor - wet > 350 && y < wet && falls === 0, `a thumb gets up out of the bronze all the way (${floor - y} px, over ${floor - wet} of it, in it ${falls} times)`);
  check(t.errors.length === 0, `no errors ${t.errors[0] || ''}`);
}

async function everything() {
  const t = await open('finger, keys and mouse', { viewport: { width: 1280, height: 720 }, hasTouch: true });
  const { page, wait, check } = t;
  await t.start();
  check(await t.shown(), 'a finger gets the touch controls');
  await t.give('longbow');
  const [x, y] = await page.locator('#touch .shoot').boundingBox().then((r) => [r.x + 40, r.y + 40]);
  await t.fingers('touchStart', [1, x, y]);
  await wait(200);
  const before = await t.hero();
  await page.keyboard.down('KeyD');
  await wait(500);
  const keys = await t.hero();
  check(before.charge > 0 && !(await t.shown()) && keys.x - before.x > 60, 'a key takes over at once, even in the middle of a charge');
  check(keys.charge === 0, 'and the shot is let go');
  await t.give('shortbow');
  await page.keyboard.up('KeyD');
  await t.fingers('touchEnd');
  await page.mouse.move(900, 400);
  await page.mouse.down();
  await wait(400);
  check(!(await t.shown()) && await page.evaluate(() => window.__bb.view.projectiles.length > 0), 'the mouse aims and shoots');
  await page.mouse.up();
  await page.touchscreen.tap(300, 500);
  await wait(200);
  check(await t.shown(), 'and a finger takes it back');
  check(t.errors.length === 0, `no errors ${t.errors[0] || ''}`);
}

try {
  await Promise.all([phone('phone', 750, 340), phone('short phone', 667, 280), everything(), tower('tower', 'barrowfields-5', [[290, 0], [410, 45], [745, 45], [830, -45], [610, 0]]), shield()]);
  await Promise.all([using('using', 750, 340), using('using, short', 667, 280), tower('shaft', 'deepwarren-5', [[240, 0], [350, 45], [710, 45], [950, 0]]), tower('clock tower', 'foundry-5', [[270, 0], [385, 45], [800, 0], [800, 0]]), parts(), tower('keep', 'siege-5', [[240, 0], [560, 0], [900, 0]])]);
  await ropes();
  await props();
  await hoist();
} catch (e) {
  failures.push(e.message);
  console.error(e);
} finally {
  await browser.close();
  server.kill();
}
console.log(failures.length ? `touch: ${failures.length} failed` : 'touch: ok');
process.exitCode = failures.length ? 1 : 0;
