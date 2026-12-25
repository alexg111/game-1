// Screenshots of the real game, for judging the new art in place.
// From the project root:
//   node tools/art-prototype/shots.mjs gallery <name> "<query>" [--scale 2] [--crop x y w h]    a scene of tools/gallery.html
//   node tools/art-prototype/shots.mjs play <name> [--at 6,14,24] [--speed 1] [--scale 1] [--class id] [--light blueHour] [--mission id]
//                                                        the bot playing; one picture at each time (seconds), with draw times
// Pictures go to test/e2e/out-art/. Page errors are printed.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const game = resolve(here, '../..');
const out = resolve(game, 'test/e2e/out-art');
mkdirSync(out, { recursive: true });
const [mode, name, q] = process.argv.slice(2);
const opt = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const scale = Number(opt('scale', 1));
const cropI = process.argv.indexOf('--crop');
const crop = cropI > 0 ? process.argv.slice(cropI + 1, cropI + 5).map(Number) : null;
const port = 8300 + Math.floor(process.pid % 500);
const server = spawn(process.execPath, ['tools/serve.js', String(port)], { cwd: game, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok) => server.stdout.once('data', ok));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: scale });
const quiet = /fonts\.(googleapis|gstatic)/;
page.on('pageerror', (e) => console.log(`  page error: ${e.stack || e.message}`));
page.on('console', (m) => { if (m.type() === 'error' && !quiet.test(m.text())) console.log(`  console: ${m.text()}`); });
const clip = crop ? { x: crop[0], y: crop[1], width: crop[2], height: crop[3] } : undefined;
try {
  if (mode === 'gallery') {
    await page.goto(`http://localhost:${port}/tools/gallery.html?${q}`);
    await page.waitForFunction(() => window.__gallery && (window.__gallery.ready || window.__gallery.error), null, { timeout: 120000 });
    const err = await page.evaluate(() => window.__gallery.error);
    if (err) console.log(`  gallery error: ${err}`);
    await page.screenshot({ path: resolve(out, `${name}.png`), clip });
    console.log(resolve(out, `${name}.png`));
  } else {
    const times = String(opt('at', '6,14,24')).split(',').map(Number);
    const mission = opt('mission', '');
    await page.goto(`http://localhost:${port}/?bot=1&speed=${opt('speed', 1)}&seed=1&class=${opt('class', 'fletcher')}${mission ? `&mission=${mission}` : ''}${opt('light', '') ? `&light=${opt('light', '')}` : ''}`);
    let t = 0;
    for (const at of times) {
      await page.waitForTimeout((at - t) * 1000);
      t = at;
      const p = await page.evaluate(() => window.__bb.perf());
      await page.screenshot({ path: resolve(out, `${name}-${at}s.png`), clip });
      console.log(`${resolve(out, `${name}-${at}s.png`)}  enemies=${p.enemies} draw avg ${p.avgDrawMs.toFixed(2)} ms max ${p.maxDrawMs.toFixed(1)} ms, frame ${p.avgFrameMs.toFixed(1)} ms`);
    }
  }
} finally {
  await browser.close();
  server.kill();
}
