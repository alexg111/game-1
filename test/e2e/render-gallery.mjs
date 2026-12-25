// Browser check for the renderer: a picture of every gallery scene, and the draw time of the stress scene.
//
//   node test/e2e/render-gallery.mjs [--port 8124] [--frames 300] [--budget 8]
//
// It starts `node tools/serve.js <port>` itself, opens tools/gallery.html in headless Chromium at 1280 x 720 with
// a device scale factor of 1, saves PNGs to test/e2e/out/, measures the average time of renderer.draw over the
// crowd scene (150 enemies, about 200 projectiles and shots, effects), stops the server it started, and exits
// non-zero on any page error, failed check, or an average above the budget.
//
// Not a node:test file on purpose, so `npm test` stays browser-free.

import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import os from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// `node --test` with no file list runs every file under test/, this one included. It is a browser check, not a
// unit test, so under the test runner it steps aside and `npm test` stays browser-free.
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
  ['mockup', 'scene=mockup&frame=40'],
  ['closeups-1-enemies', 'scene=closeups&page=0&frame=20'],
  ['closeups-2-elites-statuses', 'scene=closeups&page=1&frame=20'],
  ['closeups-3-heroes', 'scene=closeups&page=2&frame=20'],
  ['closeups-4-pickups-projectiles', 'scene=closeups&page=3&frame=20'],
  ['closeups-5-spawners-gates-areas', 'scene=closeups&page=4&frame=20'],
  ['fx-1', 'scene=fx&page=0&frame=98'],
  ['fx-2', 'scene=fx&page=1&frame=100'],
  ['hud-1-fresh', 'scene=hud&frame=80'],
  ['hud-2-graves-toll', 'scene=hud&frame=230'],
  ['hud-3-holdout', 'scene=hud&frame=380'],
  ['hud-4-holdout-urgent', 'scene=hud&frame=530'],
  ['hud-5-slay-waiting', 'scene=hud&frame=680'],
  ['hud-6-slay', 'scene=hud&frame=838'],
  ['hud-7-gate-open', 'scene=hud&frame=980'],
  ['hud-8-complete', 'scene=hud&frame=1130'],
  ['hud-9-failed', 'scene=hud&frame=1280'],
  ['sparse', 'scene=sparse&frame=59'], // six rounds of broken and half-empty views: must draw without throwing
];
// The same scenes with every ViewState deep-frozen: any write to the input throws.
const FROZEN = ['scene=crowd&frame=45&freeze=1', 'scene=mockup&frame=35&freeze=1', 'scene=fx&frame=120&freeze=1', 'scene=hud&frame=1300&freeze=1'];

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

  console.log(`render gallery: ${SHOTS.length} pictures to ${outDir}`);
  for (const [name, query] of SHOTS) {
    const page = await open(query);
    await page.screenshot({ path: resolve(outDir, `${name}.png`) });
    await page.close();
    console.log(`  ${name}.png`);
  }

  console.log('checks');
  for (const query of FROZEN) { const page = await open(query); await page.close(); }
  console.log(`  ${FROZEN.length} scenes drawn from deep-frozen views (the renderer does not write to its input)`);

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
    const ok = near(got.cam.scale, 1000 / 1280) && near(got.centre.x, got.cam.x + 640) && near(got.centre.y, got.cam.y + 360)
      && near(got.corner.x, got.cam.x) && near(got.corner.y, got.cam.y) && got.w === 2000 && got.h === 1520;
    if (ok) console.log('  mockup-letterboxed-2x.png (1000 x 760 at 2x: letterboxed, screenToWorld agrees with the camera)');
    else fail(`letterbox check: ${JSON.stringify(got)}`);
  }

  // Draw time. The machine may be busy with other work, so an over-budget run gets one second chance.
  console.log(`draw time, crowd scene, ${frames} frames at 1280 x 720 (budget: ${budgetMs} ms average; load average ${os.loadavg()[0].toFixed(1)} on ${os.cpus().length} cores)`);
  let best = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const page = await open(`scene=crowd&perf=${frames}`);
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
    if (best.enemies < 150 || best.projectiles < 180) fail(`the crowd scene is lighter than it should be: ${best.enemies} enemies, ${best.projectiles} projectiles`);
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
