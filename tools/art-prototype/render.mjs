// The art-direction prototype: the looks the owner was shown, painted with Canvas 2D in headless Chromium and written
// out as PNGs: "Illustrated" (r1), "Rendered" (r2), and the mix of the two they chose, in the afternoon (m1) and at
// the blue hour (m2). The game's art (src/render/art) grew out of it; it is kept so that the approved pictures can be
// made again. See docs/art/HOW.md.
//
// From the project root:
//   node tools/art-prototype/render.mjs                      the four boards at twice size
//   node tools/art-prototype/render.mjs r1 play              one board: level m1|m2|r1|r2, board play|close|rig|cast|bench
//   node tools/art-prototype/render.mjs r1 play --scale 1    at 1280 x 720 (a quick look)
//   node tools/art-prototype/render.mjs r1 play --crop 250 480 430 160   a region, in 1280 x 720 units
//   node tools/art-prototype/render.mjs r1 bench --scale 1   bake times, sprite sizes and frame times, printed
// Pictures go to test/e2e/out-art/ (not committed). The same input gives the same bytes every run.
//
// The drawing code is plain JavaScript in web/ (ES modules, no dependencies, no image files). It is served to
// the page from disk by request interception; the only thing fetched from the network is the two web fonts.

import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const web = resolve(here, 'web');
const out = resolve(here, '../../test/e2e/out-art');
mkdirSync(out, { recursive: true });

// arguments: plain words pick the level and the board; --scale n, --crop x y w h, --tag name
const ARITY = { scale: 1, crop: 4, tag: 1 };
const opt = {};
const plain = [];
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) { const n = ARITY[a.slice(2)] ?? 0; opt[a.slice(2)] = process.argv.slice(i + 1, i + 1 + n); i += n; } else plain.push(a);
}
const scale = Number((opt.scale || [2])[0]);
const crop = opt.crop || null;
const tag = (opt.tag || [''])[0];
const NAMES = { r1: 'r1-illustrated', r2: 'r2-rendered' };
const jobs = plain.length >= 2 ? [[plain[0], plain[1]]] : [['m1', 'play'], ['m1', 'close'], ['m2', 'play'], ['m2', 'close']];

const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' };
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const browser = await chromium.launch(proxy ? { proxy: { server: proxy } } : {});
const page = await browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' || m.text().startsWith('[r2]')) console.log(`  page: ${m.text()}`); });
page.on('pageerror', (e) => console.log(`  page error: ${e.stack || e}`));
await page.route('http://r2.test/**', (route) => {
  const path = resolve(web, new URL(route.request().url()).pathname.slice(1) || 'index.html');
  if (!path.startsWith(web) || !existsSync(path)) return route.fulfill({ status: 404, body: 'not found' });
  return route.fulfill({ status: 200, contentType: TYPES[extname(path)] || 'application/octet-stream', body: readFileSync(path) });
});
await page.goto('http://r2.test/index.html', { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.R2 && window.R2.ready === true, null, { timeout: 60000 });

let failed = false;
for (const [level, board] of jobs) {
  const t0 = Date.now();
  let res;
  try {
    res = await page.evaluate(async ([lv, bd, sc, cr]) => window.R2.render(lv, bd, sc, cr), [level, board, scale, crop ? crop.map(Number) : null]);
  } catch (e) {
    console.log(`${level} ${board}: FAILED ${String(e).slice(0, 2000)}`);
    failed = true;
    continue;
  }
  const final = scale === 2 && !crop && NAMES[level] && (board === 'play' || board === 'close') && !tag;
  const file = final ? resolve(out, `${NAMES[level]}-${board}.png`) : resolve(out, `${level}-${board}${crop ? '-crop' : ''}${tag ? `-${tag}` : ''}${scale !== 2 && !crop ? `-${scale}x` : ''}.png`);
  writeFileSync(file, Buffer.from(res.png.split(',')[1], 'base64'));
  console.log(`${file}  ${res.w} x ${res.h}  ${((Date.now() - t0) / 1000).toFixed(1)} s${res.note ? `  ${res.note}` : ''}`);
}
await browser.close();
if (failed) process.exit(1);
