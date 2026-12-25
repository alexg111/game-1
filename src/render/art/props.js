// The things of the graveyard: ground, bell tower, headstones, timber ledges, the open grave and its sign,
// and what gets dropped (a gem, coins). Each is painted with paint(): local colour, material, light.

import { rng, fbm, clamp } from './rand.js';
import { rgba, mix, mul, darken, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, strand, spline, poly, ellipse, rrect, boxOf, glow, localDir, unitScale } from './paint.js';

const FONT = "'Grandstander', 'Trebuchet MS', sans-serif";

// ---- small helpers ---------------------------------------------------------------------------------------------

/** Blades of grass standing along a line from x0 to x1 at y: drawn dark first, then lit. */
/** A raw colour as it looks at this hour: for things drawn as strokes, outside the painter. */
export const hour = (K, col) => (K.light.amb ? mix(mul(col, K.light.amb), K.light.shadowCol, K.light.shadowAmt * 0.5) : col);

export function blades(ctx, K, x0, x1, y, o = {}) {
  const C = K.pal;
  const r = rng(o.seed || 1);
  const n = Math.round((x1 - x0) * (o.density || 1.1));
  const hi = o.h || 6;
  const base = hour(K, o.col || C.grass);
  const dark = mix(hour(K, o.dark || C.grassDark), K.light.shadowCol, 0.25);
  const lit = mix(base, K.light.keyCol, K.light.amb ? 0.14 : 0.25);
  ctx.save();
  ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      const x = x0 + r() * (x1 - x0);
      const h = hi * (0.35 + r() * r() * 1.1);
      const lean = (r() - 0.5) * h * 0.9;
      const tone = r();
      if ((pass === 0) !== (tone < 0.45)) continue;
      ctx.strokeStyle = pass === 0 ? dark : tone > 0.8 ? lit : base;
      ctx.lineWidth = 0.7 + r() * 0.7;
      ctx.beginPath();
      ctx.moveTo(x, y + 1);
      ctx.quadraticCurveTo(x + lean * 0.2, y - h * 0.6, x + lean, y - h);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Lettering cut into stone: the wall of the cut nearer the light is dark, the farther wall catches it. */
export function carve(ctx, K, text, x, y, px, o = {}) {
  const [lx, ly] = localDir(ctx, K.light.dir[0], K.light.dir[1]);
  const d = px * 0.055;
  ctx.save();
  ctx.font = `${o.weight || 800} ${px}px ${FONT}`;
  ctx.textAlign = o.align || 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = rgba(K.light.keyCol, 0.5);
  ctx.fillText(text, x - lx * d, y - ly * d);
  ctx.fillStyle = rgba(K.light.shadowCol, 0.85);
  ctx.fillText(text, x + lx * d * 0.6, y + ly * d * 0.6);
  ctx.fillStyle = rgba(mix(o.stone || K.pal.stone, mix(K.light.shadowCol, '#000000', 0.35), 0.86), 0.96);
  ctx.fillText(text, x, y);
  ctx.restore();
}

// ---- the ground ------------------------------------------------------------------------------------------------

export function ground(ctx, K, W, H, y0, o = {}) {
  const C = K.pal;
  const r = rng(o.seed || 77);
  const turf = o.turf || 26;
  const x0 = o.x0 ?? 0;
  const yS = y0 + turf;
  // soil, seen in section
  const soil = rrect(x0 - 4, yS - 3, W + 8, H - yS + 8, 0);
  paint(ctx, K, soil, {
    col: C.soil, box: [x0, yS - 3, x0 + W, H], kind: 'flat', face: [0, -0.2], tex: MAT.earth, texUnit: 0.6, ao: 0, contour: false, rim: false, cast: false,
    detail: (c) => {
      // strata, stones, roots, and what is buried here
      for (let i = 0; i < 5; i++) {
        const yy = yS + 12 + i * 15 + r() * 6;
        c.strokeStyle = rgba(i % 2 ? C.soilDark : lighten(C.soil, 0.12), 0.35);
        c.lineWidth = 2 + r() * 5;
        c.beginPath();
        for (let x = x0 - 10; x <= x0 + W + 10; x += 40) { const y = yy + 5 * Math.sin(x / 130 + i * 1.7) + (r() - 0.5) * 3; if (x === x0 - 10) c.moveTo(x, y); else c.lineTo(x, y); }
        c.stroke();
      }
      for (let i = 0; i < Math.round(W / 26); i++) {
        const x = x0 + r() * W;
        const y = yS + 8 + r() * (H - yS - 12);
        const rx = 2 + r() * r() * 9;
        const st = ellipse(x, y, rx, rx * (0.55 + r() * 0.3), (r() - 0.5) * 0.8);
        paint(c, K, st, { col: mix(C.stoneDark, C.soil, 0.35 + r() * 0.3), box: [x - rx, y - rx, x + rx, y + rx], kind: 'ball', tex: MAT.stone, ao: 0.8, contour: false, rim: false, cast: false, shade: 0.8 });
      }
    },
  });
  // soil darkens with depth
  const g = ctx.createLinearGradient(0, yS, 0, H);
  g.addColorStop(0, rgba(K.light.shadowCol, 0.1));
  g.addColorStop(1, rgba(K.light.shadowCol, 0.62));
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = g; ctx.fillRect(x0, yS - 2, W, H - yS + 2); ctx.restore();
  // roots hanging from the turf
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < Math.round(W / 16); i++) {
    const x = x0 + r() * W;
    const len = 5 + r() * r() * 26;
    ctx.strokeStyle = rgba(mix(C.woodDark, C.soilDark, 0.5), 0.75);
    ctx.lineWidth = 0.6 + r() * 0.9;
    ctx.beginPath(); ctx.moveTo(x, yS - 1); ctx.bezierCurveTo(x + (r() - 0.5) * 8, yS + len * 0.4, x + (r() - 0.5) * 12, yS + len * 0.7, x + (r() - 0.5) * 16, yS + len); ctx.stroke();
  }
  ctx.restore();
  // turf: the sward, lit from above, with a ragged lower lip that shadows the soil
  const lip = [[x0 - 6, y0]];
  lip.push([x0 + W + 6, y0]);
  for (let x = x0 + W + 6; x >= x0 - 6; x -= 9) lip.push([x, yS + (r() - 0.5) * 4.5]);
  const P = poly(lip);
  ctx.save();
  ctx.shadowColor = rgba(K.light.shadowCol, 0.7); ctx.shadowBlur = 5 * unitScale(ctx); ctx.shadowOffsetY = 3 * unitScale(ctx);
  ctx.fillStyle = C.grassDark; ctx.fill(P);
  ctx.restore();
  paint(ctx, K, P, {
    col: mix(C.grass, C.grassDark, 0.3), box: [x0, y0, x0 + W, yS + 3], kind: 'flat', face: [0, -1], tex: [['fiber', 0.35, 'overlay', 0.6], ['mottle', 0.7, 'overlay', 0.5], ['grain', 0.4, 'overlay', 0.3]], ao: 0, contour: false, rim: false, cast: false, shade: 0.5,
    over: (c) => {
      const gg = c.createLinearGradient(0, y0, 0, yS + 3);
      gg.addColorStop(0, rgba(K.light.keyCol, 0.22));
      gg.addColorStop(0.3, rgba(K.light.keyCol, 0));
      c.globalCompositeOperation = 'screen'; c.fillStyle = gg; c.fillRect(x0, y0, W, turf + 4);
      const gd = c.createLinearGradient(0, y0, 0, yS + 3);
      gd.addColorStop(0.45, rgba(K.light.shadowCol, 0));
      gd.addColorStop(1, rgba(K.light.shadowCol, 0.55));
      c.globalCompositeOperation = 'multiply'; c.fillStyle = gd; c.fillRect(x0, y0, W, turf + 4);
      c.globalCompositeOperation = 'source-over';
      // worn earth where the dead have trampled
      for (let i = 0; i < Math.round(W / 150); i++) {
        const x = x0 + r() * W;
        c.fillStyle = rgba(C.soil, 0.34);
        c.beginPath(); c.ellipse(x, y0 + 9 + r() * 8, 24 + r() * 40, 3 + r() * 3, 0, 0, Math.PI * 2); c.fill();
      }
      for (let i = 0; i < Math.round(W * 0.5); i++) {
        const x = x0 + r() * W;
        const y = y0 + 3 + r() * (turf - 4);
        c.strokeStyle = rgba(r() < 0.5 ? C.grassDark : mix(C.grass, K.light.keyCol, 0.2), 0.5);
        c.lineWidth = 0.8;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 2.4, y - 2 - r() * 3); c.stroke();
      }
    },
  });
  if (o.blades !== false) blades(ctx, K, x0, x0 + W, y0, { seed: (o.seed || 77) + 3, h: 6.5, density: 1.3 });
}

// ---- stone -----------------------------------------------------------------------------------------------------

/**
 * A headstone standing at (0, 0): a slab with a face, a shadowed edge and a top that catches the light.
 * kind: 'round' | 'cross' | 'point'. `text`: what is cut into it.
 */
export function headstone(ctx, K, o = {}) {
  const C = K.pal;
  const w = o.w || 40;
  const h = o.h || 72;
  const t = o.t || 5.5; // thickness, seen on the side away from us
  const r = rng(o.seed || 5);
  const col = o.col || C.stone;
  const hw = w / 2;
  let face;
  let side;
  if (o.kind === 'cross') {
    const a = w * 0.17; // half width of the shaft
    const ay = h * 0.56;
    const by = h * 0.8;
    face = poly([[-a, 0], [-a, -ay], [-hw, -ay], [-hw, -by], [-a, -by], [-a, -h], [a, -h], [a, -by], [hw, -by], [hw, -ay], [a, -ay], [a, 0]]);
    side = poly([[a, 0], [a + t, -1.5], [a + t, -ay - 1.5], [hw + t, -ay - 1.5], [hw + t, -by - 1.5], [a + t, -by - 1.5], [a + t, -h - 1.5], [a, -h], [a, -by], [hw, -by], [hw, -ay], [a, -ay]]);
  } else if (o.kind === 'point') {
    face = poly([[-hw, 0], [-hw, -h * 0.78], [0, -h], [hw, -h * 0.78], [hw, 0]]);
    side = poly([[hw, 0], [hw + t, -1.5], [hw + t, -h * 0.78 - 1.5], [t, -h - 1.5], [0, -h], [hw, -h * 0.78]]);
  } else {
    face = new Path2D();
    face.moveTo(-hw, 0); face.lineTo(-hw, -h + hw * 0.9); face.bezierCurveTo(-hw, -h - hw * 0.15, hw, -h - hw * 0.15, hw, -h + hw * 0.9); face.lineTo(hw, 0); face.closePath();
    side = new Path2D();
    side.moveTo(hw, 0); side.lineTo(hw + t, -1.5); side.lineTo(hw + t, -h + hw * 0.9 - 1.5); side.bezierCurveTo(hw + t, -h - hw * 0.15 - 1.5, t, -h - hw * 0.2 - 1.5, t * 0.4, -h + hw * 0.02 - 1.5);
    side.lineTo(0, -h + hw * 0.1); side.bezierCurveTo(hw * 0.6, -h + hw * 0.1, hw, -h + hw * 0.4, hw, -h + hw * 0.9); side.closePath();
  }
  const box = [-hw - 1, -h - 2, hw + t + 1, 1];
  ctx.save();
  if (o.tilt) ctx.rotate(o.tilt);
  paint(ctx, K, side, { col: mix(col, C.stoneDark, 0.5), box, kind: 'flat', face: [1, -0.25], tex: MAT.stone, ao: 0.4, shade: 1.15, rimK: 0.9 });
  paint(ctx, K, face, {
    col, box, kind: 'flat', face: [-0.35, -0.2], tex: MAT.stone, ao: 0.55, shade: 0.75,
    detail: (c) => {
      // weather: streaks from the top, lichen, and moss creeping up from the ground
      c.globalAlpha = 0.5 * K.wear + 0.25;
      c.fillStyle = pattern(c, 'grime', 0.35, o.seed || 0, 0);
      c.fillRect(-hw, -h, w, h);
      c.globalAlpha = 0.55;
      c.fillStyle = pattern(c, 'lichen', 0.28, (o.seed || 0) * 13, 7);
      c.fillRect(-hw, -h, w, h);
      c.globalAlpha = 1;
      const g = c.createLinearGradient(0, -h * 0.34, 0, 0);
      g.addColorStop(0, rgba(C.moss, 0)); g.addColorStop(1, rgba(C.moss, 0.6 * K.wear + 0.25));
      c.fillStyle = g; c.fillRect(-hw, -h * 0.4, w, h * 0.4);
      if (o.text) carve(c, K, o.text, 0, -h * 0.36 + (o.textDy || 0), o.px || w * 0.36, { stone: col });
      else if (o.lines !== false && o.kind !== 'cross') { // an inscription too worn to read
        for (let i = 0; i < 3; i++) carve(c, K, i === 1 ? '\u2014\u2014' : '\u2014\u2014\u2014', 0, -h * 0.62 + i * h * 0.13, w * 0.22, { stone: col });
      }
      // chips and a crack
      c.strokeStyle = rgba(K.light.shadowCol, 0.75); c.lineWidth = 0.7; c.lineJoin = 'round';
      c.beginPath();
      let x = hw * (0.2 + r() * 0.5); let y = -h + hw * 0.3;
      c.moveTo(x, y);
      for (let i = 0; i < 4 + K.wear * 3; i++) { x += (r() - 0.6) * 5; y += 3 + r() * 5; c.lineTo(x, y); }
      c.stroke();
    },
  });
  ctx.restore();
}

/** The leaning bell tower, base centre at (0, 0). The face we see is lit; the side face is in shadow. */
export function tower(ctx, K, o = {}) {
  const C = K.pal;
  const r = rng(909);
  const H = 360;
  const xl = (y) => -45 - y * (3 / H); // left edge (y is negative going up)
  const xr = (y) => 33 + y * (2 / H); // right edge of the front face
  const xs = (y) => 46 + y * (2.5 / H); // far edge of the side face
  const col = C.stoneTower;
  const lit = K.level.air.glow > 0;

  // roof: a four-sided spire with flared eaves. Front face lit, side face dark.
  const apex = [-3, -474];
  const eave = -356;
  const roofF = new Path2D();
  roofF.moveTo(-55, eave + 3); roofF.quadraticCurveTo(-30, eave - 26, apex[0], apex[1]); roofF.quadraticCurveTo(22, eave - 30, 39, eave + 3); roofF.closePath();
  const roofS = new Path2D();
  roofS.moveTo(39, eave + 3); roofS.quadraticCurveTo(22, eave - 30, apex[0], apex[1]); roofS.quadraticCurveTo(34, eave - 34, 53, eave + 2); roofS.closePath();
  const tiles = (c, x0, x1, flip) => {
    for (let row = 0; row < 15; row++) {
      const y = eave + 2 - row * 8.2;
      const half = ((y - apex[1]) / (eave - apex[1]));
      c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 0.9;
      c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
      c.strokeStyle = rgba(K.light.keyCol, 0.2); c.lineWidth = 0.6;
      c.beginPath(); c.moveTo(x0, y + 1); c.lineTo(x1, y + 1); c.stroke();
      const step = 6.4 * (0.5 + half * 0.6);
      for (let x = x0 + ((row % 2) * step) / 2; x < x1; x += step) {
        c.strokeStyle = rgba(K.light.shadowCol, 0.32); c.lineWidth = 0.6;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + (flip ? 0.6 : -0.6), y - 8.2); c.stroke();
        if (r() < 0.12 + 0.1 * K.wear) { c.fillStyle = rgba(r() < 0.5 ? K.light.shadowCol : C.moss, 0.3); c.fillRect(x, y - 8.2, step, 8.2); }
      }
    }
  };
  // the body: a front face and a side face
  const bodyF = poly([[xl(0), 0], [xl(-H), -H], [xr(-H), -H], [xr(0), 0]]);
  const bodyS = poly([[xr(0), 0], [xr(-H), -H], [xs(-H), -H - 3], [xs(0), -2]]);
  const courses = (c, xa, xb, side) => {
    const ch = 11.6;
    for (let row = 0; row * ch < H; row++) {
      const y = -row * ch;
      const xA = xa(y);
      const xB = xb(y);
      c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(xA, y + (r() - 0.5) * 0.5); c.lineTo(xB, y + (r() - 0.5) * 0.5); c.stroke();
      c.strokeStyle = rgba(K.light.keyCol, 0.25); c.lineWidth = 0.6;
      c.beginPath(); c.moveTo(xA, y + 0.9); c.lineTo(xB, y + 0.9); c.stroke();
      let x = xA - r() * 10;
      while (x < xB) {
        const bw = (side ? 9 : 17) + r() * (side ? 5 : 13);
        // every block its own tone; a few have gone
        const v = r();
        c.fillStyle = v < 0.5 ? rgba(K.light.shadowCol, v * 0.28) : rgba(K.light.keyCol, (v - 0.5) * 0.24);
        c.fillRect(x, y - ch, bw, ch);
        if (r() < 0.03 + 0.03 * K.wear && !side) { c.fillStyle = rgba(K.light.shadowCol, 0.8); c.fillRect(x + 1, y - ch + 1.5, bw - 2, ch - 2); }
        c.strokeStyle = rgba(K.light.shadowCol, 0.42); c.lineWidth = 0.7;
        c.beginPath(); c.moveTo(x + bw, y); c.lineTo(x + bw, y - ch); c.stroke();
        x += bw;
      }
    }
  };
  paint(ctx, K, bodyS, {
    col: mix(col, C.stoneDark, 0.45), box: [30, -H - 4, 48, 0], kind: 'flat', face: [1, -0.1], tex: MAT.stone, texUnit: 1.2, shade: 1.2, ao: 0.2, rimK: 0.5,
    detail: (c) => courses(c, xr, xs, true),
    over: (c) => { if (K.light.rim) { c.globalCompositeOperation = 'screen'; c.fillStyle = rgba(K.light.rim.col, 0.28); c.fillRect(28, -H - 6, 24, H + 8); } },
  });
  paint(ctx, K, bodyF, {
    col, box: [-49, -H, 34, 0], kind: 'soft', tex: MAT.stone, texUnit: 1.2, shade: 0.55, light: 0.7, ao: 0.25,
    detail: (c) => {
      courses(c, xl, xr, false);
      // rain has run down it for a long time
      c.globalAlpha = 0.5 + 0.3 * K.wear; c.fillStyle = pattern(c, 'grime', 1.1, 13, 0); c.fillRect(-50, -H, 90, H); c.globalAlpha = 1;
      c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'lichen', 0.9, 5, 60); c.fillRect(-50, -H, 90, H); c.globalAlpha = 1;
      const g = c.createLinearGradient(0, -90, 0, 0);
      g.addColorStop(0, rgba(C.moss, 0)); g.addColorStop(1, rgba(C.moss, 0.5));
      c.fillStyle = g; c.fillRect(-50, -90, 90, 90);
      // the crack: it follows the joints up from the ground
      c.strokeStyle = rgba(K.light.shadowCol, 0.85); c.lineWidth = 1.3; c.lineJoin = 'round';
      c.beginPath();
      let x = 12; let y = 0;
      c.moveTo(x, y);
      for (let i = 0; i < 17; i++) { if (i % 2) x += (r() - 0.45) * 13; else y -= 11.6; c.lineTo(x, y); }
      c.stroke();
    },
    over: (c) => {
      // shade under the eaves
      const g = c.createLinearGradient(0, -H, 0, -H + 30);
      g.addColorStop(0, rgba(K.light.shadowCol, 0.7)); g.addColorStop(1, rgba(K.light.shadowCol, 0));
      c.globalCompositeOperation = 'multiply'; c.fillStyle = g; c.fillRect(-50, -H, 90, 32);
    },
  });
  // belfry: the opening, the bell mid-swing, the arch stones
  const arch = new Path2D();
  arch.moveTo(-28, -278); arch.lineTo(-28, -316); arch.bezierCurveTo(-28, -346, 20, -346, 20, -316); arch.lineTo(20, -278); arch.closePath();
  ctx.save();
  ctx.fillStyle = lit ? mix('#2a1c12', K.pal.gold, 0.22) : mix(K.light.shadowCol, '#000000', 0.55);
  ctx.fill(arch);
  ctx.clip(arch);
  if (lit) { glow(ctx, -4, -300, 42, '#ffb85a', 0.85, 'screen'); glow(ctx, -4, -300, 130, '#ff9a4a', 0.3, 'screen'); }
  // inner reveal: the thickness of the wall, seen on the side away from us
  ctx.fillStyle = rgba(mix(col, K.light.shadowCol, lit ? 0.45 : 0.7), 1);
  ctx.beginPath(); ctx.moveTo(20, -278); ctx.lineTo(20, -316); ctx.bezierCurveTo(20, -340, -6, -345, -10, -345); ctx.bezierCurveTo(4, -340, 13, -330, 13, -316); ctx.lineTo(13, -278); ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.translate(-4, -334);
  ctx.rotate(0.3);
  ctx.strokeStyle = C.woodDark; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(-15, 1); ctx.lineTo(15, 1); ctx.stroke(); // headstock
  const bell = new Path2D();
  bell.moveTo(-4, 3); bell.bezierCurveTo(-9, 6, -10, 22, -16, 36); bell.lineTo(16, 36); bell.bezierCurveTo(10, 22, 9, 6, 4, 3); bell.closePath();
  paint(ctx, K, bell, {
    col: mix(C.brass, C.copper, 0.4), box: [-16, 3, 16, 36], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.9, ao: 0.6, cast: false, light: lit ? 1.6 : 1,
    detail: (c) => { c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 1; c.beginPath(); c.moveTo(-15, 31); c.lineTo(15, 31); c.moveTo(-9, 14); c.lineTo(9, 14); c.stroke(); c.globalAlpha = 0.4; c.fillStyle = pattern(c, 'rust', 0.4, 3, 9); c.fillRect(-16, 3, 32, 34); },
  });
  ctx.strokeStyle = C.ironDark; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(-7, 39); ctx.stroke();
  ctx.fillStyle = C.ironDark; ctx.beginPath(); ctx.arc(-7.6, 40.5, 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
  // arch stones round the opening
  ctx.save();
  ctx.strokeStyle = rgba(K.light.shadowCol, 0.6); ctx.lineWidth = 0.8;
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    const cx = -4 + Math.cos(a) * 24; const cy = -318 + Math.sin(a) * 27;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(-4 + Math.cos(a) * 31, -318 + Math.sin(a) * 34); ctx.stroke();
  }
  ctx.strokeStyle = rgba(K.light.keyCol, 0.4); ctx.lineWidth = 1.1; ctx.stroke(arch);
  ctx.strokeStyle = rgba(K.light.shadowCol, 0.8); ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-28.6, -278); ctx.lineTo(-28.6, -316); ctx.bezierCurveTo(-28.6, -340, -10, -346, -4, -346); ctx.stroke();
  ctx.restore();
  // arrow slits
  for (const y of [-212, -136]) {
    const slit = rrect(-10, y, 8, 30, 4);
    ctx.fillStyle = lit ? mix('#20140c', '#ffb85a', 0.5) : mix(K.light.shadowCol, '#000000', 0.6); ctx.fill(slit);
    ctx.strokeStyle = rgba(K.light.keyCol, 0.35); ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-1.6, y + 4); ctx.lineTo(-1.6, y + 27); ctx.stroke();
    ctx.strokeStyle = rgba(K.light.shadowCol, 0.8); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-10.4, y + 4); ctx.lineTo(-10.4, y + 27); ctx.stroke();
    if (lit) glow(ctx, -6, y + 15, 16, '#ffb85a', 0.35, 'screen');
  }
  // cornice, then the roof on top of it
  const corn = poly([[xl(-H) - 3.5, -H + 7], [xl(-H) - 3.5, -H - 2], [xr(-H) + 2, -H - 2], [xs(-H) + 3, -H - 5], [xs(-H) + 3, -H + 4], [xr(-H) + 2, -H + 7]]);
  paint(ctx, K, corn, { col: mix(col, C.stoneDark, 0.25), box: [-52, -H - 5, 50, -H + 7], kind: 'flat', face: [-0.2, -0.6], tex: MAT.stone, texUnit: 1.2, ao: 0.6 });
  paint(ctx, K, roofS, { col: mix(C.slate, K.light.shadowCol, 0.25), box: [-4, -476, 54, eave + 4], kind: 'flat', face: [1, -0.3], tex: MAT.stone, texUnit: 1.2, shade: 1.2, detail: (c) => tiles(c, -4, 56, true), rimK: 1.4 });
  paint(ctx, K, roofF, { col: o.roof || mix(C.slate, C.rust, 0.42), box: [-56, -476, 40, eave + 4], kind: 'soft', tex: MAT.stone, texUnit: 1.2, shade: 0.6, light: 0.9, detail: (c) => { tiles(c, -58, 42, false); c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'lichen', 0.8, 1, 1); c.fillRect(-58, -476, 100, 124); } });
  // a weathervane with opinions of its own
  ctx.save();
  ctx.strokeStyle = C.ironDark; ctx.lineCap = 'round'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(apex[0], apex[1] + 2); ctx.lineTo(apex[0], apex[1] - 22); ctx.stroke();
  ctx.translate(apex[0], apex[1] - 17); ctx.rotate(-0.18);
  ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(12, 0); ctx.moveTo(12, 0); ctx.lineTo(7, -3.4); ctx.moveTo(12, 0); ctx.lineTo(7, 3.4); ctx.moveTo(-11, 0); ctx.lineTo(-14, -3); ctx.moveTo(-11, 0); ctx.lineTo(-14, 3); ctx.stroke();
  ctx.restore();
  // ivy at the foot of the shadowed corner
  const leaf = (x, y, s, tone) => { ctx.fillStyle = tone; ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.7, r() * 3, 0, Math.PI * 2); ctx.fill(); };
  for (let i = 0; i < 150; i++) {
    const t = r();
    const y = -t * t * 150;
    const x = 30 + (r() - 0.5) * (34 - t * 20) - t * 8;
    leaf(x, y, 1.6 + r() * 1.8, mix(C.moss, K.light.shadowCol, 0.35 + r() * 0.35));
    if (r() < 0.35) leaf(x - 0.8, y - 0.8, 1 + r(), mix(C.moss, K.light.keyCol, 0.25));
  }
}

// ---- timber ----------------------------------------------------------------------------------------------------

/** A ledge: a turfed timber deck at (x, y) w wide on two posts down to `floor`. Posts stand at px[] (their left edges). */
export function ledge(ctx, K, x, y, w, floor, posts, seed = 1) {
  const C = K.pal;
  const r = rng(seed * 31);
  const pw = 14;
  for (const px of posts) {
    // knee braces first, then the post
    for (const dir of [-1, 1]) {
      const bx = px + pw / 2 + dir * 5;
      if ((dir < 0 && px - x < 34) || (dir > 0 && x + w - px - pw < 34)) continue;
      ctx.save();
      ctx.translate(bx, y + 62);
      ctx.rotate(dir * -0.72);
      const br = rrect(-3.2, -62, 6.4, 62, 1);
      paint(ctx, K, br, { col: mix(C.woodOld, C.woodDark, 0.3), box: [-3.2, -62, 3.2, 0], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5, shade: 0.9 });
      ctx.restore();
    }
    const post = poly([[px + r() * 0.8, y + 18], [px + pw - r() * 0.8, y + 18], [px + pw + 0.6, floor + 2], [px - 0.6, floor + 2]]);
    paint(ctx, K, post, {
      col: C.woodOld, box: [px - 1, y + 18, px + pw + 1, floor + 2], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5,
      detail: (c) => {
        c.strokeStyle = rgba(K.light.shadowCol, 0.55); c.lineWidth = 0.7;
        for (let i = 0; i < 3; i++) { const sx = px + 3 + r() * 8; const sy = y + 30 + r() * (floor - y - 60); c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + (r() - 0.5) * 1.5, sy + 14 + r() * 30); c.stroke(); } // checks in the timber
        const ky = y + 50 + r() * (floor - y - 90);
        c.fillStyle = rgba(K.light.shadowCol, 0.5); c.beginPath(); c.ellipse(px + 4 + r() * 6, ky, 2, 3, 0, 0, Math.PI * 2); c.fill(); // a knot
        const g = c.createLinearGradient(0, floor - 26, 0, floor + 2);
        g.addColorStop(0, rgba(C.moss, 0)); g.addColorStop(1, rgba(C.moss, 0.55)); c.fillStyle = g; c.fillRect(px - 1, floor - 26, pw + 2, 28);
      },
      over: (c) => { // the deck's shadow falls across the top of the post
        const g = c.createLinearGradient(0, y + 18, 0, y + 46);
        g.addColorStop(0, rgba(K.light.shadowCol, 0.75)); g.addColorStop(1, rgba(K.light.shadowCol, 0));
        c.globalCompositeOperation = 'multiply'; c.fillStyle = g; c.fillRect(px - 1, y + 18, pw + 2, 30);
      },
    });
  }
  // the beam: one long timber, its end grain showing
  const beam = new Path2D();
  beam.moveTo(x + 2, y + 2);
  for (let bx = x + 20; bx < x + w; bx += 26) beam.lineTo(bx, y + 2 + (r() - 0.5) * 0.9);
  beam.lineTo(x + w - 2, y + 2); beam.quadraticCurveTo(x + w + 1.5, y + 11, x + w - 2, y + 20);
  for (let bx = x + w - 20; bx > x; bx -= 26) beam.lineTo(bx, y + 20 + (r() - 0.5) * 1.1);
  beam.lineTo(x + 2, y + 20); beam.quadraticCurveTo(x - 1.5, y + 11, x + 2, y + 2); beam.closePath();
  ctx.save(); // the shadow under the deck
  ctx.shadowColor = rgba(K.light.shadowCol, 0.6); ctx.shadowBlur = 6 * unitScale(ctx); ctx.shadowOffsetY = 4 * unitScale(ctx); ctx.shadowOffsetX = 2 * unitScale(ctx);
  ctx.fillStyle = C.woodDark; ctx.fill(beam);
  ctx.restore();
  paint(ctx, K, beam, {
    col: C.wood, box: [x, y + 2, x + w, y + 20], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.4,
    detail: (c) => {
      c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 0.7;
      for (let i = 0; i < w / 60; i++) { const sx = x + 14 + r() * (w - 40); const sy = y + 5 + r() * 12; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + 16 + r() * 30, sy + (r() - 0.5) * 1.6); c.stroke(); }
      for (const ex of [x + 3.5, x + w - 3.5]) { c.fillStyle = rgba(K.light.shadowCol, 0.4); c.beginPath(); c.ellipse(ex, y + 11, 2.4, 7.5, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = rgba(K.light.shadowCol, 0.4); c.beginPath(); c.ellipse(ex, y + 11, 1.2, 4, 0, 0, Math.PI * 2); c.stroke(); }
      c.globalAlpha = 0.35; c.fillStyle = pattern(c, 'grime', 0.6, seed * 7, 0); c.fillRect(x, y, w, 22); c.globalAlpha = 1;
    },
  });
  // iron straps where beam meets post, a nail or two
  for (const px of posts) {
    const strap = rrect(px + 2, y + 1, 10, 20, 1);
    paint(ctx, K, strap, { col: C.ironDark, box: [px + 2, y + 1, px + 12, y + 21], kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0.5, detail: (c) => { c.globalAlpha = 0.75; c.fillStyle = pattern(c, 'rust', 0.25, px, 3); c.fillRect(px, y, 14, 22); } });
    ctx.fillStyle = rgba(K.light.keyCol, 0.6); ctx.beginPath(); ctx.arc(px + 7, y + 6.5, 1, 0, Math.PI * 2); ctx.arc(px + 7, y + 15.5, 1, 0, Math.PI * 2); ctx.fill();
  }
  // turf on top
  const sod = new Path2D();
  sod.moveTo(x + 4, y + 3);
  sod.quadraticCurveTo(x + 2, y - 5, x + 9, y - 6);
  for (let sx = x + 24; sx < x + w - 10; sx += 22) sod.lineTo(sx, y - 6.5 + (r() - 0.5) * 1.6);
  sod.quadraticCurveTo(x + w - 2, y - 5, x + w - 4, y + 3);
  sod.closePath();
  paint(ctx, K, sod, { col: mix(C.grass, C.grassDark, 0.35), box: [x + 2, y - 8, x + w - 2, y + 3], kind: 'flat', face: [0, -1], tex: [['fiber', 0.3, 'overlay', 0.5], ['mottle', 0.6, 'overlay', 0.5]], ao: 0.3, shade: 0.5 });
  blades(ctx, K, x + 6, x + w - 6, y - 6, { seed: seed * 91, h: 5.5, density: 1.25 });
  // some of it hangs over the edge
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < w / 9; i++) {
    const sx = x + 6 + r() * (w - 12);
    ctx.strokeStyle = r() < 0.5 ? mix(C.grassDark, K.light.shadowCol, 0.2) : C.grass; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(sx, y - 2); ctx.quadraticCurveTo(sx + (r() - 0.5) * 3, y + 2, sx + (r() - 0.5) * 4, y + 3 + r() * 5); ctx.stroke();
  }
  ctx.restore();
}

/** A board on a post with words painted on it. Base of the post at (0, 0). */
export function signpost(ctx, K, line1, line2, o = {}) {
  const C = K.pal;
  const r = rng(o.seed || 86);
  const post = poly([[-3.2, 3], [-2.8, -62], [2.8, -62], [3.2, 3]]);
  paint(ctx, K, post, { col: C.woodOld, box: [-3.2, -62, 3.2, 3], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5 });
  ctx.save();
  ctx.translate(0, -66);
  ctx.rotate(-0.07);
  const bw = 35; const bh = 17;
  const board = new Path2D();
  board.moveTo(-bw, -bh + 1); board.lineTo(-bw * 0.3, -bh - 0.6); board.lineTo(bw * 0.4, -bh + 0.4); board.lineTo(bw, -bh - 0.4);
  board.lineTo(bw + 0.8, bh * 0.2); board.lineTo(bw - 0.6, bh);
  board.lineTo(bw * 0.2, bh + 0.7); board.lineTo(-bw * 0.5, bh - 0.3); board.lineTo(-bw, bh + 0.5); board.lineTo(-bw - 0.9, -bh * 0.1); board.closePath();
  paint(ctx, K, board, {
    col: mix(C.woodOld, C.woodDark, 0.35), box: [-bw - 1, -bh - 1, bw + 1, bh + 1], kind: 'flat', face: [-0.3, -0.3], tex: MAT.woodAcross, ao: 0.5, shade: 0.7,
    detail: (c) => {
      c.strokeStyle = rgba(K.light.shadowCol, 0.6); c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(-bw, -0.4); c.lineTo(bw, 0.3); c.stroke(); // two planks
      c.strokeStyle = rgba(K.light.keyCol, 0.22); c.beginPath(); c.moveTo(-bw, 0.6); c.lineTo(bw, 1.3); c.stroke();
      // whitewash lettering, brushed on by somebody in a hurry
      c.font = `900 10.5px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      c.fillStyle = rgba(K.light.shadowCol, 0.55);
      c.fillText(line1, 0.5, -3.3); c.fillText(line2, 0.5, 11.2);
      c.fillStyle = mix(C.bone, C.woodOld, 0.12 + 0.12 * K.wear);
      c.fillText(line1, 0, -4); c.fillText(line2, 0, 10.5);
      c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.3, 5, 5); c.fillRect(-bw, -bh, bw * 2, bh * 2);
    },
  });
  for (const [nx, ny] of [[0, -11], [0, 11]]) { ctx.fillStyle = C.ironDark; ctx.beginPath(); ctx.arc(nx + (r() - 0.5), ny, 1.3, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = rgba(K.light.keyCol, 0.6); ctx.beginPath(); ctx.arc(nx - 0.4, ny - 0.4, 0.45, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

/** A heap of dug earth, centre of its base at (0, 0), with the spade left standing in it. */
export function heap(ctx, K, o = {}) {
  const C = K.pal;
  const r = rng(o.seed || 9);
  const w = o.w || 30;
  // the spade first, so the heap buries its blade
  ctx.save();
  ctx.translate(w * 0.22, -7);
  ctx.rotate(0.24);
  const shaft = rrect(-1.5, -46, 3, 44, 1.2);
  paint(ctx, K, shaft, { col: C.wood, box: [-1.5, -46, 1.5, -2], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5 });
  const grip = rrect(-5.5, -49.5, 11, 4, 1.8);
  paint(ctx, K, grip, { col: C.woodDark, box: [-5.5, -49.5, 5.5, -45.5], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.5 });
  const blade = new Path2D();
  blade.moveTo(-6.5, -4); blade.lineTo(6.5, -4); blade.lineTo(6, 8); blade.quadraticCurveTo(0, 14, -6, 8); blade.closePath();
  paint(ctx, K, blade, { col: C.iron, box: [-6.5, -4, 6.5, 13], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.5, ao: 0.5, detail: (c) => { c.globalAlpha = 0.8; c.fillStyle = pattern(c, 'rust', 0.2, 3, 3); c.fillRect(-7, -4, 14, 18); } });
  ctx.restore();
  const pts = [[-w, 1], [-w * 0.78, -5], [-w * 0.42, -11.5], [-w * 0.05, -13.5], [w * 0.3, -10.5], [w * 0.52, -12], [w * 0.8, -6], [w, 1]];
  const P = spline(pts.map(([x, y]) => [x + (r() - 0.5) * 2, y + (r() - 0.5) * 1.2]), true, 0.7);
  paint(ctx, K, P, {
    col: mix(C.soil, C.soilDark, 0.2), box: [-w, -14, w, 2], kind: 'ball', tex: MAT.earth, texUnit: 0.5, ao: 0.7,
    detail: (c) => {
      for (let i = 0; i < 26; i++) { // clods and small stones
        const x = (r() - 0.5) * w * 1.7; const y = -r() * 11;
        c.fillStyle = rgba(r() < 0.6 ? C.soilDark : lighten(C.soil, 0.2), 0.55);
        c.beginPath(); c.ellipse(x, y, 1 + r() * 2.2, 0.8 + r() * 1.4, r() * 3, 0, Math.PI * 2); c.fill();
      }
    },
  });
}

/**
 * The open grave: the pit, seen at a shallow angle. Centre of the pit on the ground line at (0, 0).
 * `tenant(ctx)` draws whoever is climbing out, between the far wall and the near lip.
 */
export function pit(ctx, K, tenant, o = {}) {
  const C = K.pal;
  const hole = ellipse(0, 6, 46, 11);
  ctx.save();
  ctx.fillStyle = '#07060b'; ctx.fill(hole);
  ctx.clip(hole);
  // the far wall: raw earth, falling away into the dark
  const g = ctx.createLinearGradient(0, -5, 0, 17);
  g.addColorStop(0, mix(C.soil, K.light.keyCol, 0.12)); g.addColorStop(0.45, rgba(C.soilDark, 0.9)); g.addColorStop(1, 'rgba(7,6,11,1)');
  ctx.fillStyle = g; ctx.fillRect(-48, -6, 96, 24);
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.6; ctx.fillStyle = pattern(ctx, 'stone', 0.4, 9, 9); ctx.fillRect(-48, -6, 96, 24);
  ctx.restore();
  if (tenant) tenant(ctx);
  // the near lip: turf that hides the tenant's legs
  const lip = new Path2D();
  lip.moveTo(-47, 7); lip.quadraticCurveTo(0, 21, 47, 7); lip.lineTo(52, o.lip ?? 26); lip.lineTo(-52, o.lip ?? 26); lip.closePath();
  paint(ctx, K, lip, { col: mix(C.grass, C.grassDark, 0.42), box: [-52, 7, 52, 27], kind: 'flat', face: [0, -1], tex: [['fiber', 0.35, 'overlay', 0.6], ['mottle', 0.7, 'overlay', 0.5]], ao: 0, contour: false, rim: false, cast: false, shade: 0.75 });
  ctx.save();
  ctx.strokeStyle = rgba(C.soilDark, 0.9); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-46, 7.5); ctx.quadraticCurveTo(0, 21.5, 46, 7.5); ctx.stroke();
  ctx.strokeStyle = rgba(mix(C.soil, K.light.keyCol, 0.2), 0.8); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-45, 8.6); ctx.quadraticCurveTo(0, 22.6, 45, 8.6); ctx.stroke();
  ctx.restore();
  for (let i = 0; i < 12; i++) blades(ctx, K, -44 + i * 7.4, -37 + i * 7.4, 9.2 + 12.2 * (1 - ((i - 5.5) / 6.2) ** 2) * 0.98, { seed: 500 + i, h: 4.5, density: 1.2 });
}

// ---- what gets dropped -----------------------------------------------------------------------------------------

/** A gold coin lying at (0, 0), radius 7, seen nearly face on. */
export function coin(ctx, K, k = 0) {
  const C = K.pal;
  const edge = ellipse(0.8, 1.1, 7, 7);
  paint(ctx, K, edge, { col: darken(C.gold, 0.4), box: [-7, -6, 8, 9], kind: 'ball', ao: 0.3 });
  const face = ellipse(0, 0, 7, 7);
  paint(ctx, K, face, {
    col: '#f4c247', box: [-7, -7, 7, 7], kind: 'ball', tex: MAT.tin, texK: 0.7, gloss: 1, ao: 0.4, shade: 0.6, light: 1.4,
    detail: (c) => {
      c.strokeStyle = rgba(darken(C.gold, 0.5), 0.75); c.lineWidth = 0.7; c.beginPath(); c.arc(0, 0, 5.3, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = rgba('#fff6c8', 0.7); c.lineWidth = 0.5; c.beginPath(); c.arc(-0.4, -0.4, 5.3, 2.6, 4.6); c.stroke();
      // a little bell, struck into it
      c.fillStyle = rgba(darken(C.gold, 0.45), 0.8);
      c.beginPath(); c.moveTo(-2.6, 2.2); c.quadraticCurveTo(-2.4, -3.2, 0, -3.4); c.quadraticCurveTo(2.4, -3.2, 2.6, 2.2); c.closePath(); c.fill();
      c.beginPath(); c.arc(0, 3.1, 0.9, 0, Math.PI * 2); c.fill();
      if (k % 3 === 2) { c.strokeStyle = rgba(darken(C.gold, 0.6), 0.8); c.lineWidth = 0.6; c.beginPath(); c.moveTo(3, -6); c.lineTo(1.6, -2.4); c.lineTo(3.4, 0.6); c.stroke(); }
    },
  });
}

/** A cut gem about its middle, 26 wide and 28 tall, lit from within by `col`. */
export function gem(ctx, K, col = K.pal.gem) {
  const deep = darken(col, 0.66);
  const P = poly([[0, -14], [9, -7], [13, 0], [0, 14], [-13, 0], [-9, -7]]);
  glow(ctx, 0, 0, 30, col, 0.5, 'screen');
  paint(ctx, K, P, {
    col, box: [-13, -14, 13, 14], kind: 'soft', shade: 0.9, light: 1.6, ao: 0.2, gloss: 0.6,
    detail: (c) => {
      const fac = (pts, tone, a) => { c.fillStyle = rgba(tone, a); c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
      fac([[0, -14], [9, -7], [0, -5], [-9, -7]], '#ffffff', 0.5); // table
      fac([[-9, -7], [0, -5], [0, 14], [-13, 0]], '#ffffff', 0.18);
      fac([[9, -7], [13, 0], [0, 14], [0, -5]], deep, 0.4);
      fac([[-13, 0], [-5, 1], [0, 14]], deep, 0.22);
      c.strokeStyle = rgba(lighten(col, 0.86), 0.75); c.lineWidth = 0.6;
      c.beginPath(); c.moveTo(-9, -7); c.lineTo(0, -5); c.lineTo(9, -7); c.moveTo(0, -5); c.lineTo(0, 14); c.moveTo(-13, 0); c.lineTo(-5, 1); c.lineTo(0, -5); c.moveTo(13, 0); c.lineTo(5, 1); c.lineTo(0, -5); c.moveTo(-5, 1); c.lineTo(0, 14); c.lineTo(5, 1); c.stroke();
    },
  });
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  for (const [x, y, s] of [[-5, -9, 2.6], [8, -2, 1.5]]) { ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.22, y - s * 0.22); ctx.lineTo(x + s, y); ctx.lineTo(x + s * 0.22, y + s * 0.22); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.22, y + s * 0.22); ctx.lineTo(x - s, y); ctx.lineTo(x - s * 0.22, y - s * 0.22); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

/** The shaft of light over a gem, standing on (x, y): h tall, w wide at most. */
export function beam(ctx, K, x, y, h, w = 24, col = K.pal.gem) {
  ctx.save();
  const g = ctx.createLinearGradient(0, y - h, 0, y);
  g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.55, rgba(lighten(col, 0.35), 0.4)); g.addColorStop(1, rgba(lighten(col, 0.6), 0.9));
  ctx.fillStyle = g;
  ctx.globalAlpha = 0.2;
  for (let i = 0; i < 6; i++) { const ww = w * (1 - i * 0.15); ctx.fillRect(x - ww / 2, y - h, ww, h); } // layer on layer, so it has no hard side
  ctx.restore();
  glow(ctx, x, y - 4, 34, lighten(col, 0.3), 0.5, 'source-over', 0.5);
}

/**
 * The Sturdy Kettle Helm: it was a kettle, and it is still mostly a kettle. Somebody took the bottom out and put
 * a chin strap on it. Centred on (0, 0), about 56 across, spout to the left.
 */
export function kettleHelm(ctx, K) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  // the chin strap, hanging from inside
  for (const sx of [-1, 1]) { const S = new Path2D(); S.moveTo(sx * 13, 7); S.quadraticCurveTo(sx * 12, 19, sx * 2.5, 24.5); strand(ctx, K, S, C.leather, 2.3, { dark: mix(C.leatherDark, Ls, 0.4) }); }
  const bk = rrect(-2.6, 22.2, 5.2, 4.6, 1);
  paint(ctx, K, bk, { col: C.brass, box: [-2.6, 22.2, 2.6, 26.8], kind: 'ball', gloss: 1, ao: 0.6 });
  // the dark of the opening underneath
  ctx.save(); ctx.fillStyle = mix(Ls, '#000000', 0.55); ctx.beginPath(); ctx.ellipse(0, 9.4, 21.5, 4.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  // the spout
  const spout = spline([[-15, 3.5], [-24.5, -1], [-30.5, -12.5, 0.3], [-27.6, -15.2, 0.3], [-22.6, -7.4], [-15.5, -6]], true, 0.55);
  paint(ctx, K, spout, { col: C.copper, box: [-30.5, -15.2, -15, 3.5], kind: 'cyl', axis: 'x', tex: MAT.iron, gloss: 0.7, ao: 0.7, detail: (c) => { c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'lichen', 0.1, 2, 2); c.fillRect(-31, -16, 17, 20); c.globalAlpha = 1; c.fillStyle = rgba('#120d0b', 0.9); c.beginPath(); c.ellipse(-29.2, -13.9, 1.9, 1.0, 0.75, 0, Math.PI * 2); c.fill(); } });
  // the handle: an iron bail, hinged at the shoulders, standing up over the lid
  const bail = new Path2D(); bail.moveTo(-13.4, -11); bail.bezierCurveTo(-13, -31, 14, -31, 13.6, -11);
  strand(ctx, K, bail, C.ironDark, 2.4, { dark: mix(C.ironDark, Ls, 0.5), light: mix(C.iron, K.light.keyCol, 0.3) });
  const gripW = new Path2D(); gripW.moveTo(-5.4, -25.4); gripW.quadraticCurveTo(0, -27.4, 5.4, -25.4);
  strand(ctx, K, gripW, C.wood, 4.2, { dark: mix(C.woodDark, Ls, 0.3), light: mix(C.wood, K.light.keyCol, 0.2) });
  // the body
  const body = spline([[-21.6, 9.6, 0.3], [-23, 5.4], [-19.6, -5.6], [-10.6, -14], [0, -16], [10.6, -14], [19.6, -5.6], [23, 5.4], [21.6, 9.6, 0.3], [0, 13.6]], true, 0.6);
  paint(ctx, K, body, {
    col: C.copper, box: [-23, -16, 23, 13.6], kind: 'ball', tex: MAT.iron, gloss: 0.9, ao: 0.7, light: 1.3,
    detail: (c) => {
      // soot from its years on the fire, verdigris in the seams, a dent, and a patch riveted on
      const g = c.createLinearGradient(0, 0, 0, 13.6); g.addColorStop(0, rgba('#17110e', 0)); g.addColorStop(1, rgba('#17110e', 0.8));
      c.fillStyle = g; c.fillRect(-24, 0, 48, 14);
      c.globalAlpha = 0.5 + 0.3 * K.wear; c.fillStyle = pattern(c, 'lichen', 0.12, 7, 3); c.fillRect(-24, -17, 48, 31); c.globalAlpha = 1;
      c.fillStyle = rgba(Ls, 0.5); c.beginPath(); c.ellipse(7.5, -4, 4.4, 3.2, 0.3, 0, Math.PI * 2); c.fill();
      c.strokeStyle = rgba(K.light.keyCol, 0.5); c.lineWidth = 0.5; c.beginPath(); c.ellipse(7.5, -4, 4.4, 3.2, 0.3, 0.4, 2.5); c.stroke();
      c.fillStyle = rgba(mix(C.iron, C.copper, 0.3), 0.95); c.beginPath(); c.moveTo(-12.6, -1.6); c.lineTo(-4.4, -2.6); c.lineTo(-3.6, 4.4); c.lineTo(-12.2, 5.2); c.closePath(); c.fill();
      c.strokeStyle = rgba(Ls, 0.6); c.lineWidth = 0.5; c.stroke();
      c.fillStyle = rgba(lighten(C.iron, 0.35), 0.95); for (const [px, py] of [[-11.4, -0.4], [-5.4, -1.2], [-4.8, 3.2], [-11.2, 4]]) { c.beginPath(); c.arc(px, py, 0.7, 0, Math.PI * 2); c.fill(); }
      c.strokeStyle = rgba(Ls, 0.55); c.lineWidth = 0.9; c.beginPath(); c.moveTo(-22.4, 6.6); c.quadraticCurveTo(0, 11.4, 22.4, 6.6); c.stroke(); // the rolled foot, now the brim
      c.strokeStyle = rgba(K.light.keyCol, 0.4); c.lineWidth = 0.6; c.beginPath(); c.moveTo(-22, 7.8); c.quadraticCurveTo(0, 12.6, 22, 7.8); c.stroke();
    },
  });
  // the lid, and its knob
  const lid = ellipse(0, -15.6, 8.8, 2.7);
  paint(ctx, K, lid, { col: mix(C.copper, C.brass, 0.4), box: [-8.8, -18.3, 8.8, -12.9], kind: 'cyl', axis: 'x', tex: MAT.tin, gloss: 0.9, ao: 0.7 });
  const knob = ellipse(0, -19.2, 2.3, 2.1);
  paint(ctx, K, knob, { col: C.brass, box: [-2.3, -21.3, 2.3, -17.1], kind: 'ball', gloss: 1.1, ao: 0.7, light: 1.5 });
}
