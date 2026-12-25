// Entry point in the page. render.mjs calls window.R2.render(level, board, scale, crop).

import { LEVELS, PAL } from './levels.js';
import { drawPlay } from './play.js';
import { drawRig, drawCast } from './rigsheet.js';
import { drawClose } from './close.js';
import { drawBench } from './bench.js';

const FACES = ['900 36px Grandstander', '800 17px Grandstander', '700 14px Grandstander', '800 18px Nunito', '700 15px Nunito', 'italic 700 15px Nunito'];

/** Everything a drawing function needs to know: the level, its light, the palette, the pixel scale. */
function kit(levelKey, S) {
  const level = LEVELS[levelKey];
  return { S, level, light: level.light, contour: level.contour, texK: level.texK, wear: level.wear, pal: PAL, skyQ: 1 };
}

const BOARDS = {
  play: { w: 1280, h: 720, draw: drawPlay },
  close: { w: 720, h: 720, draw: drawClose },
  rig: { w: 1280, h: 720, draw: drawRig },
  bench: { w: 1280, h: 720, draw: drawBench },
  cast: { w: 1280, h: 720, draw: drawCast },
};

async function render(levelKey, board, S, crop) {
  const b = BOARDS[board];
  if (!b) throw new Error(`no board "${board}"`);
  const K = kit(levelKey, S);
  const cv = document.createElement('canvas');
  cv.width = b.w * S;
  cv.height = b.h * S;
  const ctx = cv.getContext('2d');
  ctx.setTransform(S, 0, 0, S, 0, 0);
  const t0 = performance.now();
  const note = b.draw(ctx, K) || '';
  const ms = Math.round(performance.now() - t0);
  let outCv = cv;
  if (crop) {
    const [x, y, w, h] = crop;
    outCv = document.createElement('canvas');
    outCv.width = w * S;
    outCv.height = h * S;
    outCv.getContext('2d').drawImage(cv, x * S, y * S, w * S, h * S, 0, 0, w * S, h * S);
  }
  return { png: outCv.toDataURL('image/png'), w: outCv.width, h: outCv.height, note: `drawn in ${ms} ms${note ? `; ${note}` : ''}` };
}

await Promise.all(FACES.map((f) => document.fonts.load(f)));
await document.fonts.ready;
window.R2 = { ready: true, render };
