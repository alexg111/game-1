// Browser check for the renderer: a picture of every gallery scene, and the draw time of the stress scene.
//
//   node test/e2e/render-gallery.mjs [--port 8124] [--frames 300] [--budget 8]
//
// It starts `node tools/serve.js <port>` itself, opens tools/gallery.html in headless Chromium at 1280 x 720 with
// a device scale factor of 1, saves PNGs to test/e2e/out/, checks the portraits (src/render/portrait.js), measures
// the average time of renderer.draw over the crowd scene (150 enemies, about 200 projectiles and shots, effects), above and below ground,
// stops the server it started, and exits non-zero on any page error, failed check, or an average above the budget.
//
// Not a node:test file on purpose: `npm test` runs test/*.test.js and stays browser-free.

import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import os from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLASSES, CLASS_IDS } from '../../src/data/classes.js';
import { ZOOM } from '../../src/render/camera.js';

// Should the test runner ever be pointed at this file (`node --test` with no file list runs everything under test/),
// it steps aside: it is a browser check, not a unit test.
if (process.env.NODE_TEST_CONTEXT) {
  console.log('skipped: render-gallery.mjs is a browser check; run it with `node test/e2e/render-gallery.mjs`');
  process.exit(0);
}

const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); // installed globally: found through NODE_PATH, which a bare ESM import ignores

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const outDir = resolve(root, 'test/e2e/out');
const frames = Number(arg('frames', 300));
const budgetMs = Number(arg('budget', 8));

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

// name of the PNG -> gallery query. `frame` steps the scene deterministically, so these pictures are repeatable.
const SHOTS = [
  ['crowd', 'scene=crowd&frame=75'],
  ['crowd-burrow', 'scene=burrow&frame=75'],
  ['crowd-works', 'scene=works&frame=75'],
  ['crowd-camp', 'scene=camp&frame=75'],
  ['mockup', 'scene=mockup&frame=40'],
  ['mockup-dawn', 'scene=mockup&frame=40&light=dawn'],
  ['closeups-1-enemies', 'scene=closeups&page=0&frame=20'],
  ['closeups-2-elites-statuses', 'scene=closeups&page=1&frame=20'],
  ['closeups-3-heroes', 'scene=closeups&page=2&frame=20'],
  ['closeups-4-pickups-projectiles', 'scene=closeups&page=3&frame=20'],
  ['closeups-5-spawners-gates-areas', 'scene=closeups&page=4&frame=20'],
  ['closeups-6-hexer', 'scene=closeups&page=5&frame=20'],
  ['closeups-7-warden', 'scene=closeups&page=6&frame=20'],
  ['closeups-8-sexton', 'scene=closeups&page=7&frame=20'],
  ['closeups-9-champions-shields-aim', 'scene=closeups&page=8&frame=20'],
  ['closeups-11-parish-shrines-chests', 'scene=closeups&page=10&frame=20'],
  ['closeups-11-dusk', 'scene=closeups&page=10&frame=20&light=blueHour'],
  ['closeups-12-warren-folk', 'scene=closeups&page=11&frame=20'],
  ['closeups-13-pit-boss-tunnels', 'scene=closeups&page=12&frame=20'],
  ['closeups-14-clockwork-host', 'scene=closeups&page=13&frame=20'],
  ['closeups-15-escapement-forges', 'scene=closeups&page=14&frame=20'],
  ['closeups-16-standing-army', 'scene=closeups&page=15&frame=20'],
  ['closeups-17-bellfounder-tents', 'scene=closeups&page=16&frame=20'],
  ['closeups-18-two-modifiers', 'scene=closeups&page=17&frame=20'],
  ['closeups-19-moves-and-heavies', 'scene=closeups&page=18&frame=20'],
  ['closeups-20-two-of-each', 'scene=closeups&page=19&frame=20'],
  ['closeups-21-anybodys', 'scene=closeups&page=20&frame=20'],
  ['closeups-22-escapement-in-parts', 'scene=closeups&page=21&frame=20'],
  ['belfry-1', 'scene=belfry&page=0&frame=30'],
  ['belfry-2-sexton', 'scene=belfry&page=1&frame=30'],
  ['belfry-3-bell', 'scene=belfry&page=2&frame=30'],
  ['belfry-4-shaft', 'scene=belfry&page=3&frame=30'],
  ['belfry-5-pit-boss', 'scene=belfry&page=4&frame=30'],
  ['belfry-6-shaft-bell', 'scene=belfry&page=5&frame=30'],
  ['belfry-7-clock-tower', 'scene=belfry&page=6&frame=30'],
  ['belfry-8-escapement', 'scene=belfry&page=7&frame=30'],
  ['belfry-9-clock-bell', 'scene=belfry&page=8&frame=30'],
  ['belfry-10-keep', 'scene=belfry&page=9&frame=30'],
  ['belfry-11-bellfounder', 'scene=belfry&page=10&frame=30'],
  ['belfry-12-last-bell', 'scene=belfry&page=11&frame=30'],
  ['belfry-13-at-a-rope', 'scene=belfry&page=12&frame=30'],
  ['belfry-14-under-his-bell', 'scene=belfry&page=13&frame=30'],
  ['belfry-15-in-his-own-earth', 'scene=belfry&page=14&frame=30'],
  ['belfry-16-another-prop', 'scene=belfry&page=15&frame=30'],
  ['belfry-17-a-quarter-falls', 'scene=belfry&page=16&frame=20'],
  ['belfry-18-on-him', 'scene=belfry&page=17&frame=30'],
  ['belfry-19-his-cart-is-back', 'scene=belfry&page=18&frame=30'],
  ['belfry-20-the-last-prop', 'scene=belfry&page=19&frame=30'],
  ['belfry-21-one-of-his-own', 'scene=belfry&page=20&frame=30'],
  ['belfry-22-tips-the-furnace', 'scene=belfry&page=21&frame=30'],
  ['belfry-23-the-first-step', 'scene=belfry&page=22&frame=90'],
  ['belfry-24-no-ladle', 'scene=belfry&page=23&frame=30'],
  ['belfry-25-no-bells', 'scene=belfry&page=24&frame=30'],
  ['belfry-26-going-down', 'scene=belfry&page=25&frame=30'],
  ['belfry-27-set', 'scene=belfry&page=26&frame=30'],
  ['ground-1', 'scene=ground&page=0&frame=30'],
  ['ground-2-warren', 'scene=ground&page=1&frame=30'],
  ['ground-3-foundry', 'scene=ground&page=2&frame=30'],
  ['ground-4-siege', 'scene=ground&page=3&frame=30'],
  ['ground-5-hands', 'scene=ground&page=4&frame=50'],
  ['ground-6-carts', 'scene=ground&page=5&frame=50'],
  ['ground-7-belts-presses', 'scene=ground&page=6&frame=50'],
  ['ground-8-slings-boulders', 'scene=ground&page=7&frame=70'],
  ['ground-9-dark', 'scene=ground&page=8&frame=50'],
  ['fx-1', 'scene=fx&page=0&frame=98'],
  ['fx-2', 'scene=fx&page=1&frame=100'],
  ['fx-3', 'scene=fx&page=2&frame=95'],
  ['fx-4', 'scene=fx&page=3&frame=100'],
  ['fx-5', 'scene=fx&page=4&frame=98'],
  ['fx-6-legendaries', 'scene=fx&page=5&frame=98'],
  ['fx-7-thieves-clerks-shrines', 'scene=fx&page=6&frame=98'],
  ['fx-8-warren-folk', 'scene=fx&page=7&frame=98'],
  ['fx-9-clockwork-host', 'scene=fx&page=8&frame=98'],
  ['fx-10-standing-army', 'scene=fx&page=9&frame=98'],
  ['fx-11-risen-own', 'scene=fx&page=10&frame=98'],
  ['fx-12-warren-own', 'scene=fx&page=11&frame=98'],
  ['fx-13-clockwork-own', 'scene=fx&page=12&frame=98'],
  ['fx-14-army-own', 'scene=fx&page=13&frame=98'],
  ['hud-01-fresh', 'scene=hud&frame=80'],
  ['hud-02-graves-toll', 'scene=hud&from=130&frame=230'],
  ['hud-03-holdout', 'scene=hud&from=280&frame=380'],
  ['hud-04-holdout-urgent', 'scene=hud&from=430&frame=530'],
  ['hud-05-slay-waiting', 'scene=hud&from=580&frame=680'],
  ['hud-06-slay-coming', 'scene=hud&from=730&frame=830'],
  ['hud-07-slay', 'scene=hud&from=880&frame=988'],
  ['hud-08-gate-open', 'scene=hud&from=1030&frame=1130'],
  ['hud-09-complete', 'scene=hud&from=1180&frame=1280'],
  ['hud-10-failed', 'scene=hud&from=1330&frame=1430'],
  ['toll-ring', 'scene=mockup&frame=24'], // a third of a second after the bell: the rings at full strength
  ['sparse', 'scene=sparse&frame=71'], // six rounds of broken and half-empty views: must draw without throwing
  ['portraits', 'scene=portraits&frame=0'],
];
// The same scenes with every ViewState deep-frozen: any write to the input throws.
const FROZEN = [
  'scene=crowd&frame=45&freeze=1', 'scene=mockup&frame=35&freeze=1', 'scene=fx&frame=120&freeze=1', 'scene=fx&page=2&frame=100&freeze=1',
  'scene=hud&frame=1499&freeze=1', 'scene=burrow&frame=45&freeze=1', 'scene=works&frame=45&freeze=1', 'scene=camp&frame=45&freeze=1', 'scene=belfry&page=10&frame=60&freeze=1', 'scene=belfry&page=7&frame=60&freeze=1', 'scene=belfry&page=4&frame=60&freeze=1',
];

mkdirSync(outDir, { recursive: true });
const port = await pickPort();
const base = `http://localhost:${port}/tools/gallery.html`;
const problems = [];
const fail = (text) => { problems.push(text); console.log(`  FAIL ${text}`); };

const server = spawn(process.execPath, ['tools/serve.js', String(port)], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
let browser = null;
try {
  await new Promise((ok, bad) => {
    server.stdout.once('data', ok);
    server.once('exit', (code) => bad(new Error(`tools/serve.js exited early (code ${code}); is port ${port} taken?`)));
  });
  browser = await chromium.launch();

  /** Open one gallery URL and wait until it reports ready. Any error on the page is a failure. */
  async function open(query, viewport = { width: 1280, height: 720 }, deviceScaleFactor = 1) {
    const page = await browser.newPage({ viewport, deviceScaleFactor });
    page.on('pageerror', (e) => fail(`${query}: page error: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') fail(`${query}: console error: ${m.text()}`); });
    page.on('requestfailed', (r) => fail(`${query}: request failed: ${r.url()}`));
    page.on('request', (r) => { if (!r.url().startsWith(`http://localhost:${port}/`)) fail(`${query}: external request: ${r.url()}`); });
    await page.goto(`${base}?${query}`);
    await page.waitForFunction(() => window.__gallery && (window.__gallery.ready || window.__gallery.error), null, { timeout: 120000 });
    const error = await page.evaluate(() => window.__gallery.error);
    if (error) fail(`${query}: ${error}`);
    return page;
  }

  /** Work through a list a few pages at a time. The draw-time check at the end runs on its own. */
  const atOnce = (items, work) => {
    const queue = [...items];
    return Promise.all(Array.from({ length: Math.min(4, os.cpus().length) }, async () => { while (queue.length) await work(queue.shift()); }));
  };

  console.log(`render gallery: ${SHOTS.length} pictures to ${outDir}`);
  await atOnce(SHOTS, async ([name, query]) => {
    const page = await open(query);
    await page.screenshot({ path: resolve(outDir, `${name}.png`) });
    await page.close();
    console.log(`  ${name}.png`);
  });

  console.log('checks');
  await atOnce(FROZEN, async (query) => { const page = await open(query); await page.close(); });
  console.log(`  ${FROZEN.length} scenes drawn from deep-frozen views (the renderer does not write to its input)`);

  // every class with everything it can hold or wear, as a mission bakes it while it loads: whatever throws there leaves the loading screen up for good
  await atOnce(CLASS_IDS, async (classId) => {
    const page = await open('scene=portraits&frame=0');
    const got = await page.evaluate(async ({ classId, starter }) => {
      const [{ createGfx }, { warmHero }, { warmProjectiles }, { BASES }] = await Promise.all(['render/gfx', 'render/heroes', 'render/projectiles', 'data/items'].map((m) => import(`/src/${m}.js`)));
      const g = createGfx(document.createElement('canvas').getContext('2d'));
      const mine = BASES.filter((b) => b.slot !== 'trinket' && (!b.classId || b.classId === classId));
      const broken = [];
      for (const { id, slot, weapon } of mine) {
        const look = { primary: starter, [slot]: id };
        try {
          for (const job of [...warmHero(g, { classId, look }), ...warmProjectiles(g, look.primary, weapon ? weapon.element : null)]) job();
        } catch (e) { broken.push(`a ${classId} with the ${id}: ${e.message}`); }
      }
      return { n: mine.length, broken };
    }, { classId, starter: CLASSES[classId].starterPrimary });
    await page.close();
    for (const what of got.broken) fail(what);
    if (got.broken.length === 0) console.log(`  a ${classId} with each of ${got.n} things in hand or on, drawn as they are while a mission loads`);
  });

  { // the same URL twice must give the same pixels
    const a = await open('scene=crowd&frame=60');
    const b = await open('scene=crowd&frame=60');
    const same = Buffer.compare(await a.screenshot(), await b.screenshot()) === 0;
    await a.close(); await b.close();
    if (same) console.log('  the same scene and frame drew the same pixels twice');
    else fail('scene=crowd&frame=60 drew different pixels on two runs');
  }

  { // an odd-shaped window at 2x: letterboxed, and the mouse still maps to the right spot in the world
    const page = await open('scene=mockup&frame=20', { width: 1000, height: 760 }, 2);
    await page.screenshot({ path: resolve(outDir, 'mockup-letterboxed-2x.png') });
    const got = await page.evaluate(() => {
      const r = window.__gallery.renderer;
      const centre = r.screenToWorld(500, 380);
      const corner = r.screenToWorld(0, (760 - 562.5) / 2);
      const canvas = document.querySelector('canvas');
      return { centre, corner, cam: { x: r.camera.x, y: r.camera.y, scale: r.camera.scale }, w: canvas.width, h: canvas.height };
    });
    await page.close();
    const near = (a, b) => Math.abs(a - b) < 0.01;
    const ok = near(got.cam.scale, (1000 / 1280) * ZOOM) && near(got.centre.x, got.cam.x + 640 / ZOOM) && near(got.centre.y, got.cam.y + 360 / ZOOM)
      && near(got.corner.x, got.cam.x) && near(got.corner.y, got.cam.y) && got.w === 2000 && got.h === 1520;
    if (ok) console.log('  mockup-letterboxed-2x.png (1000 x 760 at 2x: letterboxed, screenToWorld agrees with the camera)');
    else fail(`letterbox check: ${JSON.stringify(got)}`);
  }

  { // portraits: the backing store follows the CSS size and the device's pixels, the background stays clear, a redraw changes nothing
    for (const dpr of [1, 2]) {
      const page = await open('scene=portraits&frame=0', { width: 1280, height: 720 }, dpr);
      const got = await page.evaluate(() => {
        const all = [...document.querySelectorAll('canvas.portrait')];
        const pixels = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        const report = all.map((c) => {
          const data = pixels(c);
          let painted = 0;
          for (let i = 3; i < data.length; i += 4) if (data[i] > 0) painted++;
          const corners = [3, (c.width - 1) * 4 + 3, data.length - c.width * 4 + 3, data.length - 1].map((i) => data[i]);
          return { css: [c.clientWidth, c.clientHeight], size: [c.width, c.height], painted: painted / (c.width * c.height), corners };
        });
        const before = all.map((c) => c.toDataURL());
        window.__gallery.redraw();
        window.__gallery.redraw();
        const same = all.every((c, i) => c.toDataURL() === before[i]);
        return { report, same, dpr: window.devicePixelRatio };
      });
      await page.close();
      const bad = got.report.filter((r) => r.size[0] !== Math.round(r.css[0] * dpr) || r.size[1] !== Math.round(r.css[1] * dpr)
        || r.corners.some((a) => a !== 0) || !(r.painted > 0.04 && r.painted < 0.7));
      if (got.report.length >= 12 && bad.length === 0 && got.same && got.dpr === dpr) {
        console.log(`  ${got.report.length} portraits at ${dpr}x: sized to their CSS box, transparent around the hero, unchanged by a redraw`);
      } else fail(`portraits at ${dpr}x: ${JSON.stringify({ count: got.report.length, bad, same: got.same, dpr: got.dpr })}`);
    }
  }

  // Draw time. The machine may be busy with other work, so an over-budget run gets one second chance.
  for (const scene of ['crowd', 'burrow', 'works', 'camp']) {
    console.log(`draw time, ${scene} scene, ${frames} frames at 1280 x 720 (budget: ${budgetMs} ms average; load average ${os.loadavg()[0].toFixed(1)} on ${os.cpus().length} cores)`);
    let best = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
      const page = await open(`scene=${scene}&perf=${frames}`);
      const perf = await page.evaluate(() => window.__gallery.perf);
      await page.close();
      if (!perf) { fail('the perf run reported nothing'); break; }
      console.log(`  run ${attempt}: average ${perf.avgMs.toFixed(2)} ms, median ${perf.medianMs.toFixed(2)} ms, 95th percentile ${perf.p95Ms.toFixed(2)} ms, max ${perf.maxMs.toFixed(2)} ms`
        + `; ${perf.enemies} enemies, ${perf.projectiles} projectiles and shots; ${perf.avgFrameGapMs.toFixed(1)} ms between frames`);
      if (!best || perf.avgMs < best.avgMs) best = perf;
      if (perf.avgMs <= budgetMs) break;
    }
    if (best) {
      console.log(`average draw time: ${best.avgMs.toFixed(2)} ms`);
      if (best.avgMs > budgetMs) fail(`average draw time ${best.avgMs.toFixed(2)} ms is over the ${budgetMs} ms budget`);
      if (best.enemies < 150 || best.projectiles < 180) fail(`the ${scene} scene is lighter than it should be: ${best.enemies} enemies, ${best.projectiles} projectiles`);
    }
  }
} catch (e) {
  fail(`the check itself broke: ${e && e.stack ? e.stack : e}`);
} finally {
  if (browser) await browser.close();
  server.kill(); // only the server this script started
}

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of [...new Set(problems)]) console.log(`- ${p}`);
  process.exit(1);
}
console.log('\nall good');
