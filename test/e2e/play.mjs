// Browser smoke test: a bot plays the first mission in headless Chromium.
// Usage: node test/e2e/play.mjs [--speed 8] [--port 8123] [--perf]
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
const perfOnly = process.argv.includes('--perf');
const outDir = resolve(root, 'test/e2e/out-play');
mkdirSync(outDir, { recursive: true });

const server = spawn(process.execPath, ['tools/serve.js', String(port)], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok) => server.stdout.once('data', ok));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(`console: ${m.text()}`); });
page.on('requestfailed', (r) => { if (!/fonts\.(googleapis|gstatic)/.test(r.url())) errors.push(`request failed: ${r.url()}`); });

let exitCode = 0;
try {
  if (perfOnly) {
    // Real-time run: measure script time per frame once the crowd has built up.
    await page.goto(`http://localhost:${port}/?bot=1&speed=1&seed=1`);
    let peak = 0;
    for (let s = 0; s < 75; s += 5) {
      await page.waitForTimeout(5000);
      const p = await page.evaluate(() => window.__bb.perf());
      peak = Math.max(peak, p.enemies);
      console.log(`t=${s + 5}s enemies=${p.enemies} step=${p.avgStepMs.toFixed(2)}ms draw=${p.avgDrawMs.toFixed(2)}ms frame=${p.avgFrameMs.toFixed(1)}ms maxDraw=${p.maxDrawMs.toFixed(1)}ms`);
    }
    await page.screenshot({ path: resolve(outDir, 'perf.png') });
    console.log(`peak enemies seen: ${peak}`);
  } else {
    await page.goto(`http://localhost:${port}/?bot=1&speed=${speed}&seed=1`);
    const started = Date.now();
    let shot = 0;
    let result = null;
    while (Date.now() - started < 240000) {
      await page.waitForTimeout(4000);
      if (shot < 12) await page.screenshot({ path: resolve(outDir, `play-${String(shot++).padStart(2, '0')}.png`) });
      result = await page.evaluate(() => window.__bb.result);
      if (result) break;
      if (errors.length) break;
    }
    await page.screenshot({ path: resolve(outDir, 'play-end.png') });
    const hud = await page.evaluate(() => window.__bb.view && window.__bb.view.hud);
    console.log('result:', JSON.stringify(result));
    console.log('hud:', JSON.stringify(hud));
    if (!result) { console.log('FAIL: the mission did not end in time'); exitCode = 1; }
    else if (result.state !== 'complete') { console.log(`FAIL: mission ${result.state}`); exitCode = 1; }
  }
  if (errors.length) { console.log('PAGE ERRORS:\n' + errors.slice(0, 20).join('\n')); exitCode = 1; }
} finally {
  await browser.close();
  server.kill();
}
console.log(exitCode ? 'e2e: FAILED' : 'e2e: ok');
process.exit(exitCode);
