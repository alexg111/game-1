// The things of the graveyard: headstones, the bell tower and its bell, timber ledges, the open grave with its heap
// and its sign, and what gets dropped (a gem, coins). Each is painted with paint(): local colour, material, light.
// The ground itself is in ground.js, the scenery that only stands about in yard.js.

import { rng } from './rand.js';
import { rgba, mix, mul, darken, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { paint, strand, spline, poly, ellipse, rrect, glow, localDir, unitScale } from './paint.js';

const FONT = "'Grandstander', 'Trebuchet MS', sans-serif";
const TAU = Math.PI * 2;

// ---- small helpers ---------------------------------------------------------------------------------------------

/** A raw colour as it looks at this hour: for things drawn as strokes, outside the painter. */
export const hour = (K, col) => (K.light.amb ? mix(mul(col, K.light.amb), K.light.shadowCol, K.light.shadowAmt * 0.5) : col);

/** Blades of grass standing along a line from x0 to x1 at y: drawn dark first, then lit. */
export function blades(ctx, K, x0, x1, y, o = {}) {
  if (K.level.indoors) return; // no grass grows down there, or in the works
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

/** Clods and small stones scattered over dug earth, for a part's `detail`. */
export function clods(c, K, r, n, x0, y0, x1, y1) {
  const C = K.pal;
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0);
    const y = y0 + r() * (y1 - y0);
    const s = 0.8 + r() * r() * 2.6;
    const rot = r() * 3;
    c.fillStyle = rgba(K.light.shadowCol, 0.45);
    c.beginPath(); c.ellipse(x + 0.5, y + 0.6, s, s * 0.7, rot, 0, TAU); c.fill();
    c.fillStyle = rgba(r() < 0.6 ? mix(C.soil, C.soilDark, 0.4) : lighten(C.soil, 0.18), 0.8);
    c.beginPath(); c.ellipse(x, y, s, s * 0.7, rot, 0, TAU); c.fill();
  }
}

/** Moss creeping up from the ground over whatever stands between x0 and x1, to about h, for a part's `detail`. */
export function moss(c, K, r, x0, x1, h) {
  const C = K.pal;
  const g = c.createLinearGradient(0, -h * 0.85, 0, 0);
  g.addColorStop(0, rgba(C.moss, 0)); g.addColorStop(1, rgba(C.moss, 0.62));
  c.fillStyle = g; c.fillRect(x0, -h, x1 - x0, h + 2);
  for (let i = 0; i < (x1 - x0) * h * 0.09; i++) { // and in cushions, thickest at the foot
    const y = -h * r() * r();
    const s = 0.5 + r() * r() * 2;
    c.fillStyle = rgba(r() < 0.6 ? mix(C.moss, C.grassDark, 0.5) : mix(C.moss, C.lichen, 0.35), 0.5);
    c.beginPath(); c.ellipse(x0 + r() * (x1 - x0), y, s, s * 0.6, 0, 0, TAU); c.fill();
  }
}

// ---- stone -----------------------------------------------------------------------------------------------------

/** The outline of a headstone w wide and h high, going round from its left foot. Time has been at the edges. */
function slab(kind, w, h, r) {
  const hw = w / 2;
  const pts = [[-hw, 1]];
  const to = (x, y) => { // a worn edge: straight, more or less
    const [ax, ay] = pts[pts.length - 1];
    const n = Math.max(1, Math.round(Math.hypot(x - ax, y - ay) / 7));
    for (let i = 1; i <= n; i++) pts.push([ax + ((x - ax) * i) / n + (r() - 0.5) * 0.7, ay + ((y - ay) * i) / n + (r() - 0.5) * 0.7]);
  };
  const arch = (x0, y0, x1, y1, rise, n = 10) => { for (let i = 1; i <= n; i++) { const a = Math.PI * (1 - i / n); pts.push([(x0 + x1) / 2 + (Math.cos(a) * (x1 - x0)) / 2, y0 + ((y1 - y0) * i) / n - Math.sin(a) * rise + (r() - 0.5) * 0.4]); } };
  if (kind === 'cross') {
    const a = w * 0.17; // half width of the shaft
    const ay = -h * 0.56;
    const by = -h * 0.8;
    pts[0] = [-a * 1.15, 1];
    to(-a, ay); to(-hw, ay); to(-hw, by); to(-a, by); to(-a, -h); to(a, -h); to(a, by); to(hw, by); to(hw, ay); to(a, ay); to(a * 1.15, 1);
  } else if (kind === 'point') {
    to(-hw, -h * 0.78); to(0, -h); to(hw, -h * 0.78); to(hw, 1);
  } else if (kind === 'shoulder') { // a round head on square shoulders
    to(-hw, -h * 0.76); to(-hw * 0.72, -h * 0.76); arch(-hw * 0.72, -h * 0.76, hw * 0.72, -h * 0.76, h * 0.24); to(hw, -h * 0.76); to(hw, 1);
  } else if (kind === 'low') { // broad and squat
    to(-hw, -h * 0.72); arch(-hw, -h * 0.72, hw, -h * 0.72, h * 0.28, 14); to(hw, 1);
  } else {
    to(-hw, -h + hw * 0.8); arch(-hw, -h + hw * 0.8, hw, -h + hw * 0.8, hw * 0.8, 14); to(hw, 1);
  }
  for (let i = 0; i < 4; i++) { // knocks
    const p = pts[2 + Math.floor(r() * (pts.length - 4))];
    const d = 1 + r() * 1.6;
    p[0] -= Math.sign(p[0]) * d; p[1] += d * 0.6;
  }
  return pts;
}

/** Words cut into a stone, one to a line, as large as they will go in `w`; centred on y. */
function inscribe(c, K, text, w, y, maxPx, stone) {
  const lines = text.split('\n');
  c.font = `800 100px ${FONT}`;
  const widest = Math.max(...lines.map((s) => c.measureText(s).width));
  const px = Math.min(maxPx, (w * 100) / widest);
  const lead = px * 0.98;
  lines.forEach((s, i) => carve(c, K, s, 0, y + (i - (lines.length - 1) / 2) * lead + px * 0.34, px, { stone }));
}

/** A ragged line across a stone of half width hw at height y, from left to right: where it has cracked, or snapped. */
function fracture(r, x0, x1, y, drop, rough) {
  const pts = [];
  const n = 7;
  for (let i = 0; i <= n; i++) pts.push([x0 + ((x1 - x0) * i) / n + (r() - 0.5) * 3, y + drop * (i / n) + (i % 2 ? -1 : 1) * rough * (0.3 + r() * 0.7)]);
  return pts;
}

/**
 * A headstone standing at (0, 0): a slab with a face, and a side edge in shadow.
 * kind: 'round' | 'shoulder' | 'point' | 'low' | 'cross'. text: what is cut into it, one line per '\n', its middle at
 * textY of the height.
 * cracked: a break right across it. part: 'stump' or 'top', to paint only what stands below that break, or above it.
 */
export function headstone(ctx, K, o = {}) {
  const C = K.pal;
  const w = o.w || 40;
  const h = o.h || 72;
  const t = o.t || 5.5; // thickness, seen on the side away from the light
  const seed = o.seed || 5;
  const r = rng(seed * 7 + 1);
  const col = o.col || C.stone;
  const hw = w / 2;
  const face = poly(slab(o.kind, w, h, r));
  const at = (k) => new DOMMatrix([1, 0, 0, 1, t * k, -1.5 * k]);
  const solid = new Path2D(); // the slab with its thickness, and the back edge of it
  for (let i = 0; i <= 5; i++) solid.addPath(face, at(i / 5));
  const side = new Path2D();
  side.addPath(face, at(1));
  const box = [-hw - 1, -h - 2, hw + t + 1, 1];
  const gash = fracture(rng(seed + 40), -hw - 3, hw + t + 3, -h * 0.33, h * 0.07, h * 0.045);
  ctx.save();
  if (o.tilt) ctx.rotate(o.tilt);
  if (o.part) {
    const far = o.part === 'top' ? -h - 20 : 20;
    ctx.save();
    ctx.clip(poly([...gash, [hw + t + 12, far], [-hw - 12, far]]));
  }
  ctx.fillStyle = mix(hour(K, mix(col, C.stoneDark, 0.55)), K.light.shadowCol, 0.4); ctx.fill(solid);
  paint(ctx, K, side, { col: mix(col, C.stoneDark, 0.55), box, kind: 'flat', face: [1, -0.25], tex: MAT.stone, ao: 0.3, shade: 1.2, rimK: 0.6 });
  paint(ctx, K, face, {
    col, box, kind: 'flat', face: [-0.35, -0.2], tex: MAT.stone, ao: 0.55, shade: 0.75,
    detail: (c) => {
      // weather: streaks from the top, lichen, and moss creeping up from the ground
      c.globalAlpha = 0.5 * K.wear + 0.25;
      c.fillStyle = pattern(c, 'grime', 0.35, seed * 31, 0);
      c.fillRect(-hw, -h, w, h);
      c.globalAlpha = 0.62;
      c.fillStyle = pattern(c, 'lichen', 0.28, seed * 13, 7);
      c.fillRect(-hw, -h, w, h);
      c.globalAlpha = 1;
      moss(c, K, r, -hw, hw, h * 0.4);
      if (o.text) inscribe(c, K, o.text, w * 0.78, -h * (o.textY || 0.47), o.px || w * 0.42, col);
      else if (o.lines !== false && o.kind !== 'cross') { // an inscription too worn to read
        for (let i = 0; i < 3; i++) carve(c, K, i === 1 ? '\u2014\u2014' : '\u2014\u2014\u2014', 0, -h * 0.58 + i * h * 0.13, w * 0.2, { stone: col });
      }
      // a crack from the top
      c.strokeStyle = rgba(K.light.shadowCol, 0.75); c.lineWidth = 0.7; c.lineJoin = 'round';
      c.beginPath();
      let x = hw * (0.2 + r() * 0.5); let y = -h + hw * 0.3;
      c.moveTo(x, y);
      for (let i = 0; i < 4 + K.wear * 3; i++) { x += (r() - 0.6) * 5; y += 3 + r() * 5; c.lineTo(x, y); }
      c.stroke();
      if (o.cracked) { // and the one that matters
        const P = poly(gash, false);
        c.strokeStyle = rgba(K.light.keyCol, 0.6); c.lineWidth = 1.2; c.save(); c.translate(0.5, 1.3); c.stroke(P); c.restore();
        c.strokeStyle = rgba(mix(K.light.shadowCol, '#000000', 0.4), 0.95); c.lineWidth = 1.7; c.stroke(P);
        const [bx, by] = gash[3];
        c.lineWidth = 1; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - 4, by + 7); c.lineTo(bx - 2, by + 13); c.moveTo(gash[5][0], gash[5][1]); c.lineTo(gash[5][0] + 3, gash[5][1] - 8); c.stroke();
      }
    },
  });
  if (o.part) { // the break itself: clean stone, not yet weathered
    ctx.restore();
    ctx.save();
    ctx.clip(solid);
    const up = o.part === 'top' ? -1 : 1;
    ctx.translate(0, up * 0.8);
    ctx.strokeStyle = hour(K, lighten(col, 0.3)); ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.stroke(poly(gash, false));
    ctx.translate(0, up * 1.9);
    ctx.strokeStyle = rgba(K.light.shadowCol, 0.5); ctx.lineWidth = 1; ctx.stroke(poly(gash, false));
    ctx.restore();
  }
  ctx.restore();
}

/** Where the bell hangs, in the tower's own frame, and the opening it is seen through. */
export const BELL_AT = Object.freeze([-4, -334]);
export function belfryOpening() {
  const P = new Path2D();
  P.moveTo(-28, -278); P.lineTo(-28, -316); P.bezierCurveTo(-28, -346, 20, -346, 20, -316); P.lineTo(20, -278); P.closePath();
  return P;
}

/** The leaning bell tower without its bell, base centre at (0, 0). The face we see is lit; the side face is in shadow. */
export function tower(ctx, K) {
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
        if (r() < 0.03 + 0.03 * K.wear && !side) { // gone: a dark socket with a lit sill
          c.fillStyle = rgba(mix(K.light.shadowCol, '#000000', 0.55), 0.92); c.fillRect(x + 1, y - ch + 1.5, bw - 2, ch - 2);
          c.fillStyle = rgba(mix(col, K.light.shadowCol, 0.3), 0.9); c.fillRect(x + 1, y - 2.2, bw - 2, 1.7);
        }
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
  // belfry: the opening, the thickness of the wall, the arch stones. The bell is a sprite of its own: it swings
  const arch = belfryOpening();
  ctx.save();
  ctx.fillStyle = lit ? mix('#2a1c12', K.pal.gold, 0.22) : mix(K.light.shadowCol, '#000000', 0.55);
  ctx.fill(arch);
  ctx.clip(arch);
  if (lit) { glow(ctx, -4, -300, 42, '#ffb85a', 0.85, 'screen'); glow(ctx, -4, -300, 130, '#ff9a4a', 0.3, 'screen'); }
  // inner reveal: the thickness of the wall, seen on the side away from us
  ctx.fillStyle = rgba(mix(col, K.light.shadowCol, lit ? 0.45 : 0.7), 1);
  ctx.beginPath(); ctx.moveTo(20, -278); ctx.lineTo(20, -316); ctx.bezierCurveTo(20, -340, -6, -345, -10, -345); ctx.bezierCurveTo(4, -340, 13, -330, 13, -316); ctx.lineTo(13, -278); ctx.closePath(); ctx.fill();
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
  paint(ctx, K, roofF, { col: mix(C.slate, C.rust, 0.42), box: [-56, -476, 40, eave + 4], kind: 'soft', tex: MAT.stone, texUnit: 1.2, shade: 0.6, light: 0.9, detail: (c) => { tiles(c, -58, 42, false); c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'lichen', 0.8, 1, 1); c.fillRect(-58, -476, 100, 124); } });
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
    leaf(x, y, 1.6 + r() * 1.8, hour(K, mix(C.moss, K.light.shadowCol, 0.35 + r() * 0.35)));
    if (r() < 0.35) leaf(x - 0.8, y - 0.8, 1 + r(), hour(K, mix(C.moss, K.light.keyCol, 0.25)));
  }
}

/** The bell on its headstock, hanging from its pivot at (0, 0). Swing it by turning it. */
export function bell(ctx, K) {
  const C = K.pal;
  const lit = K.level.air.glow > 0;
  const stock = rrect(-15, -1.2, 30, 4, 1);
  paint(ctx, K, stock, { col: C.woodDark, box: [-15, -1.2, 15, 2.8], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.4 });
  const P = new Path2D();
  P.moveTo(-4, 3); P.bezierCurveTo(-10, 5, -9, 22, -14, 31); P.quadraticCurveTo(-15.4, 33.4, -17, 35); P.quadraticCurveTo(0, 39, 17, 35); P.quadraticCurveTo(15.4, 33.4, 14, 31); P.bezierCurveTo(9, 22, 10, 5, 4, 3); P.closePath();
  ctx.fillStyle = hour(K, C.ironDark); ctx.beginPath(); ctx.arc(0, 38.5, 3.2, 0, TAU); ctx.fill(); // the clapper, just showing
  paint(ctx, K, P, {
    col: mix(C.brass, C.copper, 0.4), box: [-17, 3, 17, 37], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.9, ao: 0.6, light: lit ? 1.6 : 1,
    detail: (c) => {
      c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 1; c.beginPath(); c.moveTo(-14, 30); c.quadraticCurveTo(0, 33, 14, 30); c.moveTo(-9, 13); c.quadraticCurveTo(0, 15, 9, 13); c.stroke();
      c.globalAlpha = 0.4; c.fillStyle = pattern(c, 'rust', 0.4, 3, 9); c.fillRect(-16, 3, 32, 34);
      c.globalAlpha = 0.45; c.fillStyle = '#5f9a80'; for (const [x, y, a, b] of [[-7, 26, 4, 6], [6, 11, 2, 5], [11, 33, 3, 2]]) { c.beginPath(); c.ellipse(x, y, a, b, 0.2, 0, TAU); c.fill(); } // verdigris
    },
  });
}

// ---- timber ----------------------------------------------------------------------------------------------------

/** How far in from the end of a ledge its posts stand, and how wide they are. A ledge narrower than ONE_POST has one, in the middle. */
export const POST = Object.freeze({ in: 33, w: 14, one: 96 });

/**
 * A post holding a ledge up: its foot at (0, 0), `h` from the ground to the turf on top. `braces`: which sides have a
 * knee brace under the deck, e.g. [1] for the right.
 */
export function post(ctx, K, h, braces, seed = 1) {
  const C = K.pal;
  const r = rng(seed * 31 + Math.round(h));
  const hw = POST.w / 2;
  const top = -h + 23;
  for (const dir of braces) { // knee braces first, then the post over their feet
    ctx.save();
    ctx.translate(dir * 5, -h + 67);
    ctx.rotate(dir * 0.72);
    paint(ctx, K, rrect(-3.2, -62, 6.4, 62, 1), { col: mix(C.woodOld, C.woodDark, 0.3), box: [-3.2, -62, 3.2, 0], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5, shade: 0.9 });
    ctx.restore();
  }
  const P = poly([[-hw + r() * 0.8, top], [hw - r() * 0.8, top], [hw + 0.6, 2], [-hw - 0.6, 2]]);
  paint(ctx, K, P, {
    col: C.woodOld, box: [-hw - 1, top, hw + 1, 2], kind: 'cyl', axis: 'y', tex: MAT.wood, ty: r() * 60, ao: 0.5,
    detail: (c) => {
      c.strokeStyle = rgba(K.light.shadowCol, 0.55); c.lineWidth = 0.7;
      for (let i = 0; i < 2 + h / 70; i++) { const sx = -4 + r() * 8; const sy = top + 12 + r() * (h - 60); c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + (r() - 0.5) * 1.5, sy + 14 + r() * 30); c.stroke(); } // checks in the timber
      c.fillStyle = rgba(K.light.shadowCol, 0.5); c.beginPath(); c.ellipse(-3 + r() * 6, top + 32 + r() * (h - 90), 2, 3, 0, 0, TAU); c.fill(); // a knot
      c.globalAlpha = 0.6; c.fillStyle = pattern(c, 'grime', 0.4, seed * 17, 0); c.fillRect(-hw - 1, top, POST.w + 2, h); c.globalAlpha = 1;
      const g = c.createLinearGradient(0, -30, 0, 2);
      g.addColorStop(0, rgba(C.moss, 0)); g.addColorStop(1, rgba(C.moss, 0.6)); c.fillStyle = g; c.fillRect(-hw - 1, -30, POST.w + 2, 32);
    },
    over: (c) => { // the deck's shadow falls across the top of the post
      const g = c.createLinearGradient(0, top, 0, top + 28);
      g.addColorStop(0, rgba(K.light.shadowCol, 0.75)); g.addColorStop(1, rgba(K.light.shadowCol, 0));
      c.globalCompositeOperation = 'multiply'; c.fillStyle = g; c.fillRect(-hw - 1, top, POST.w + 2, 30);
    },
  });
}

/** Turf along the top of something, from x0 to x1, to stand on at y = 0, with some of it hanging over the edge. */
export function sod(ctx, K, x0, x1, seed) {
  const C = K.pal;
  const r = rng(seed * 57 + 5);
  if (K.level.indoors) { // nothing grows on these: planks laid across, and what has fallen off people's feet
    for (let x = x0 - 3; x < x1 + 2; x += 15) { const w = Math.min(14.2, x1 + 3 - x); const y = -0.6 + r() * 1.4; paint(ctx, K, rrect(x, y, w, 8.4, 1), { col: mix(C.woodOld, C.woodDark, 0.15 + r() * 0.4), box: [x, y, x + w, y + 8.4], kind: 'flat', face: [-0.2, -0.8], tex: MAT.wood, tx: x, ao: 0.6, rimK: 0.4 }); }
    clods(ctx, K, r, Math.round((x1 - x0) / 11), x0, -1.4, x1, 2);
    return;
  }
  const P = new Path2D();
  P.moveTo(x0, 8);
  P.quadraticCurveTo(x0 - 2, 0, x0 + 5, -1);
  for (let x = x0 + 20; x < x1 - 6; x += 22) P.lineTo(x, -1.5 + (r() - 0.5) * 1.6);
  P.quadraticCurveTo(x1 + 2, 0, x1, 8);
  P.closePath();
  paint(ctx, K, P, { col: mix(C.grass, C.grassDark, 0.35), box: [x0 - 2, -3, x1 + 2, 8], kind: 'flat', face: [0, -1], tex: [['fiber', 0.3, 'overlay', 0.5], ['mottle', 0.6, 'overlay', 0.5]], tx: seed * 23, ao: 0.3, shade: 0.5, rimK: 0.3 });
  blades(ctx, K, x0 + 2, x1 - 2, -1, { seed: seed * 91, h: 5.5, density: 1.25 });
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < (x1 - x0) / 9; i++) {
    const x = x0 + 2 + r() * (x1 - x0 - 4);
    ctx.strokeStyle = hour(K, r() < 0.5 ? mix(C.grassDark, K.light.shadowCol, 0.2) : C.grass); ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(x, 3); ctx.quadraticCurveTo(x + (r() - 0.5) * 3, 7, x + (r() - 0.5) * 4, 8 + r() * 6); ctx.stroke();
  }
  ctx.restore();
}

/** The timber deck of a ledge w wide, its left end at x = 0 and its turf at y = 0. `posts`: where the posts under it are. */
export function deck(ctx, K, w, posts, seed = 1) {
  const C = K.pal;
  const r = rng(seed * 31 + w);
  // the beam: one long timber, its end grain showing
  const beam = new Path2D();
  beam.moveTo(2, 7);
  for (let x = 20; x < w; x += 26) beam.lineTo(x, 7 + (r() - 0.5) * 0.9);
  beam.lineTo(w - 2, 7); beam.quadraticCurveTo(w + 1.5, 16, w - 2, 25);
  for (let x = w - 20; x > 0; x -= 26) beam.lineTo(x, 25 + (r() - 0.5) * 1.1);
  beam.lineTo(2, 25); beam.quadraticCurveTo(-1.5, 16, 2, 7); beam.closePath();
  const S = unitScale(ctx);
  ctx.save(); // the shadow under the deck
  ctx.shadowColor = rgba(K.light.shadowCol, 0.32); ctx.shadowBlur = 5 * S; ctx.shadowOffsetY = 3 * S; ctx.shadowOffsetX = 1.5 * S;
  ctx.fillStyle = C.woodDark; ctx.fill(beam);
  ctx.restore();
  paint(ctx, K, beam, {
    col: C.wood, box: [0, 7, w, 25], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, tx: seed * 41, ao: 0.4,
    detail: (c) => {
      c.strokeStyle = rgba(K.light.shadowCol, 0.5); c.lineWidth = 0.7;
      for (let i = 0; i < w / 60; i++) { const sx = 14 + r() * (w - 40); const sy = 10 + r() * 12; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + 16 + r() * 30, sy + (r() - 0.5) * 1.6); c.stroke(); }
      for (const ex of [3.5, w - 3.5]) { c.fillStyle = rgba(K.light.shadowCol, 0.4); c.beginPath(); c.ellipse(ex, 16, 2.4, 7.5, 0, 0, TAU); c.fill(); c.strokeStyle = rgba(K.light.shadowCol, 0.4); c.beginPath(); c.ellipse(ex, 16, 1.2, 4, 0, 0, TAU); c.stroke(); }
      c.globalAlpha = 0.55; c.fillStyle = pattern(c, 'grime', 0.6, seed * 57, 0); c.fillRect(0, 5, w, 22); c.globalAlpha = 1;
    },
  });
  // iron straps where beam meets post, a nail or two
  for (const px of posts) {
    paint(ctx, K, rrect(px - 5, 6, 10, 20, 1), { col: C.ironDark, box: [px - 5, 6, px + 5, 26], kind: 'cyl', axis: 'x', tex: MAT.iron, ao: 0.5, detail: (c) => { c.globalAlpha = 0.9; c.fillStyle = pattern(c, 'rust', 0.25, px, 3); c.fillRect(px - 7, 5, 14, 22); } });
    ctx.fillStyle = rgba(K.light.keyCol, 0.6); ctx.beginPath(); ctx.arc(px, 11.5, 1, 0, TAU); ctx.arc(px, 20.5, 1, 0, TAU); ctx.fill();
  }
  sod(ctx, K, 4, w - 4, seed + w);
}

/** A board on a post, the words brushed on by somebody in a hurry. Base of the post at (0, 0). `h`: how high the board's middle is. */
export function signpost(ctx, K, lines, o = {}) {
  const C = K.pal;
  const r = rng(o.seed || 86);
  const h = o.h || 66;
  const bw = o.bw || 35;
  const px = o.px || 10.5;
  const lead = px * 1.38;
  const bh = o.bh || (lines.length * lead) / 2 + 2.6;
  const P = poly([[-3.2, 3], [-2.8, 4 - h], [2.8, 4 - h], [3.2, 3]]);
  paint(ctx, K, P, { col: C.woodOld, box: [-3.2, 4 - h, 3.2, 3], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5 });
  ctx.save();
  ctx.translate(0, -h);
  ctx.rotate(o.tilt ?? -0.07);
  const board = new Path2D();
  board.moveTo(-bw, -bh + 1); board.lineTo(-bw * 0.3, -bh - 0.6); board.lineTo(bw * 0.4, -bh + 0.4); board.lineTo(bw, -bh - 0.4);
  board.lineTo(bw + 0.8, bh * 0.2); board.lineTo(bw - 0.6, bh);
  board.lineTo(bw * 0.2, bh + 0.7); board.lineTo(-bw * 0.5, bh - 0.3); board.lineTo(-bw, bh + 0.5); board.lineTo(-bw - 0.9, -bh * 0.1); board.closePath();
  paint(ctx, K, board, {
    col: mix(C.woodOld, C.woodDark, 0.35), box: [-bw - 1, -bh - 1, bw + 1, bh + 1], kind: 'flat', face: [-0.3, -0.3], tex: MAT.woodAcross, ao: 0.5, shade: 0.7,
    detail: (c) => {
      for (let i = 1; i < lines.length; i++) { // one plank to a line
        const y = -bh + (2 * bh * i) / lines.length;
        c.strokeStyle = rgba(K.light.shadowCol, 0.6); c.lineWidth = 0.8; c.beginPath(); c.moveTo(-bw, y - 0.4); c.lineTo(bw, y + 0.3); c.stroke();
        c.strokeStyle = rgba(K.light.keyCol, 0.22); c.beginPath(); c.moveTo(-bw, y + 0.6); c.lineTo(bw, y + 1.3); c.stroke();
      }
      c.font = `900 ${px}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      lines.forEach((s, i) => {
        const y = (i - (lines.length - 1) / 2) * lead + px * 0.34;
        c.fillStyle = rgba(K.light.shadowCol, 0.55); c.fillText(s, 0.5, y + 0.7);
        c.fillStyle = mix(C.bone, C.woodOld, 0.12 + 0.12 * K.wear); c.fillText(s, 0, y);
      });
      c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.5; c.fillStyle = pattern(c, 'grime', 0.3, 5, 5); c.fillRect(-bw, -bh, bw * 2, bh * 2);
    },
  });
  for (const ny of [-bh * 0.66, bh * 0.66]) { ctx.fillStyle = hour(K, C.ironDark); ctx.beginPath(); ctx.arc((r() - 0.5), ny, 1.3, 0, TAU); ctx.fill(); ctx.fillStyle = rgba(K.light.keyCol, 0.6); ctx.beginPath(); ctx.arc(-0.4, ny - 0.4, 0.45, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// ---- earth -----------------------------------------------------------------------------------------------------

/** A heap of dug earth 2w wide and h high, the centre of its base at (0, 0), with the spade left standing in it. */
export function heap(ctx, K, o = {}) {
  const C = K.pal;
  const r = rng(o.seed || 9);
  const w = o.w || 30;
  const h = o.h || 13.5;
  if (o.spade !== false) { // the spade first, so the heap buries its blade
    ctx.save();
    ctx.translate(w * 0.22, -h * 0.5);
    ctx.rotate(0.24);
    paint(ctx, K, rrect(-1.5, -46, 3, 44, 1.2), { col: C.wood, box: [-1.5, -46, 1.5, -2], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.5 });
    paint(ctx, K, rrect(-5.5, -49.5, 11, 4, 1.8), { col: C.woodDark, box: [-5.5, -49.5, 5.5, -45.5], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, ao: 0.5 });
    const blade = new Path2D();
    blade.moveTo(-6.5, -4); blade.lineTo(6.5, -4); blade.lineTo(6, 8); blade.quadraticCurveTo(0, 14, -6, 8); blade.closePath();
    paint(ctx, K, blade, { col: C.iron, box: [-6.5, -4, 6.5, 13], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.5, ao: 0.5, detail: (c) => { c.globalAlpha = 0.8; c.fillStyle = pattern(c, 'rust', 0.2, 3, 3); c.fillRect(-7, -4, 14, 18); } });
    ctx.restore();
  }
  const pts = [[-1, 1], [-0.78, -0.37], [-0.42, -0.85], [-0.05, -1], [0.3, -0.78], [0.52, -0.89], [0.8, -0.44], [1, 1]];
  const P = spline(pts.map(([x, y]) => [x * w + (r() - 0.5) * 2, (y > 0 ? 1.5 : y * h) + (r() - 0.5) * 1.2]), true, 0.7);
  paint(ctx, K, P, { col: mix(C.soil, C.soilDark, 0.2), box: [-w, -h - 0.5, w, 2], kind: 'ball', tex: MAT.earth, texUnit: 0.5, ao: 0.7, detail: (c) => clods(c, K, r, Math.round(w * h * 0.075), -w, -h, w, 2) });
}

/** The size of the hole of an open grave: half width, half height, and how far its middle lies below the ground line. */
export const PIT = Object.freeze({ rx: 46, ry: 11, y: 6 });

/**
 * An open grave cut into the turf, seen at a shallow angle: the middle of it on the ground line at (0, 0).
 * `wear` 0..2: how far its rim has crumbled.
 */
export function pit(ctx, K, wear = 0) {
  const C = K.pal;
  const r = rng(610 + wear);
  const { rx, ry, y } = PIT;
  const ring = (a, b, rough) => { const pts = []; for (let i = 0; i < 22; i++) { const t = (i / 22) * TAU; const k = 1 + (r() - 0.5) * rough; pts.push([Math.cos(t) * a * k, y + Math.sin(t) * b * k]); } return spline(pts); };
  blades(ctx, K, -38, 38, y - ry + 0.5, { seed: 501, h: 5, density: 0.9 }); // grass on the far side
  // trodden earth all round it, thrown up by the digging
  const bare = ring(rx + 5 + wear * 3, ry + 2.6 + wear * 1.2, 0.09 + wear * 0.05);
  paint(ctx, K, bare, { col: mix(C.soil, C.grassDark, 0.12), box: [-rx - 14, y - ry - 6, rx + 14, y + ry + 7], kind: 'flat', face: [0, -1], tex: MAT.earth, texUnit: 0.5, ao: 0, rim: false, cast: false, shade: 0.8, detail: (c) => clods(c, K, r, 34 + wear * 26, -rx - 12, y - ry - 4, rx + 12, y + ry + 6) });
  const hole = ring(rx, ry, 0.03 + wear * 0.045);
  ctx.save();
  ctx.fillStyle = '#07060b'; ctx.fill(hole);
  ctx.clip(hole);
  // the far wall: raw earth, falling away into the dark
  const g = ctx.createLinearGradient(0, y - ry, 0, y + ry);
  g.addColorStop(0, hour(K, mix(C.soil, K.light.keyCol, 0.12))); g.addColorStop(0.45, rgba(hour(K, C.soilDark), 0.9)); g.addColorStop(1, 'rgba(7,6,11,1)');
  ctx.fillStyle = g; ctx.fillRect(-rx - 4, y - ry - 2, rx * 2 + 8, ry * 2 + 4);
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.6; ctx.fillStyle = pattern(ctx, 'stone', 0.4, 9, 9); ctx.fillRect(-rx - 4, y - ry - 2, rx * 2 + 8, ry * 2 + 4);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = rgba(hour(K, C.woodDark), 0.8); ctx.lineCap = 'round'; // roots the spade went through
  for (let i = 0; i < 9; i++) { const x = -34 + r() * 68; ctx.lineWidth = 0.5 + r() * 0.8; ctx.beginPath(); ctx.moveTo(x, y - ry); ctx.quadraticCurveTo(x + (r() - 0.5) * 5, y - ry + 3, x + (r() - 0.5) * 6, y - ry + 4 + r() * 5); ctx.stroke(); }
  ctx.restore();
  // earth sliding back in where the rim has gone
  for (let i = 0; i < wear * 2; i++) {
    const x = [-24, 27, 4, -40][i];
    const s = 8 + r() * 5;
    const yy = y + ry * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
    const P = spline([[x - s, yy + 1], [x - s * 0.5, yy - 3], [x + 1, yy - 5 - wear], [x + s * 0.6, yy - 2.5], [x + s, yy + 1], [x, yy + 3]]);
    paint(ctx, K, P, { col: mix(C.soil, C.soilDark, 0.15), box: [x - s, yy - 7, x + s, yy + 3], kind: 'ball', tex: MAT.earth, texUnit: 0.5, ao: 0.5, rim: false, detail: (c) => clods(c, K, r, 9, x - s, yy - 6, x + s, yy + 3) });
  }
  // the near rim, and the grass that stands on it
  ctx.strokeStyle = rgba(hour(K, mix(C.soil, K.light.keyCol, 0.25)), 0.75); ctx.lineWidth = 0.9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.ellipse(0, y + 0.7, rx, ry, 0, 0.12, Math.PI - 0.12); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    if (wear && (i * 7 + wear) % 5 < wear) continue; // gone, with the bit of rim it stood on
    const x = -44 + i * 7.4;
    blades(ctx, K, x, x + 7, y + 1.5 + ry * Math.sqrt(Math.max(0, 1 - ((x + 3.5) / (rx + 3)) ** 2)), { seed: 500 + i, h: 4.6, density: 1.1 });
  }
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
 * a chin strap on it. Centred on (0, 0), about 56 across, spout to the left. `worn`: somebody's head is in the way of the
 * strap and the dark inside.
 */
export function kettleHelm(ctx, K, worn) {
  const C = K.pal;
  const Ls = K.light.shadowCol;
  if (!worn) {
    // the chin strap, hanging from inside
    for (const sx of [-1, 1]) { const S = new Path2D(); S.moveTo(sx * 13, 7); S.quadraticCurveTo(sx * 12, 19, sx * 2.5, 24.5); strand(ctx, K, S, C.leather, 2.3, { dark: mix(C.leatherDark, Ls, 0.4) }); }
    const bk = rrect(-2.6, 22.2, 5.2, 4.6, 1);
    paint(ctx, K, bk, { col: C.brass, box: [-2.6, 22.2, 2.6, 26.8], kind: 'ball', gloss: 1, ao: 0.6 });
    // the dark of the opening underneath
    ctx.save(); ctx.fillStyle = mix(Ls, '#000000', 0.55); ctx.beginPath(); ctx.ellipse(0, 9.4, 21.5, 4.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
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
