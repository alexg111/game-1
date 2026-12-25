// The level itself, at world depth: the leaning bell tower, the scenery placed from the mission's seed, gates (and
// the ward over a closed one), ledges on their posts, lumps of old masonry, and the ground. Everything is drawn back
// to front, tucked a couple of pixels into the ground so that its grass covers the feet of things, and painted once
// into sprites (art/props.js, art/yard.js, art/ground.js).

import { VIEW_W } from '../shared/contracts.js';
import { createRng, hash32 } from '../shared/rng.js';
import { mix, rgba } from './art/color.js';
import { CURIOS, TILE, curio, groundTile, growth } from './art/ground.js';
import { ellipse, glow, paint, spline } from './art/paint.js';
import { BELL_AT, POST, belfryOpening, bell, deck, headstone, hour, post, tower } from './art/props.js';
import { MAT } from './art/tex.js';
import { GATE, LAMP, VEIL, bareTree, block, bush, fence, gateLeaf, lampGlow, lantern, padlock, pillars, veil } from './art/yard.js';
import { warmGraves } from './spawners.js';
import { castShadow, makeCanvas } from './sprites.js';
import { clamp01, easeOutBack, hash2, list, num, rand2 } from './util.js';

const TOWER_TILT = -0.052; // 3 degrees, and counting
const TOWER_SINK = 10; // how far below the ground line its foot is
const GATE_OPEN_TIME = 0.7;
const LOCK_Y = -74;
const MARGIN = 150; // cull distance beyond the view edges
const CURIO_CELL = 830; // about one buried thing to this many pixels of ground
const SLICE = 8; // the veils of a ward are drawn in slices this high

// ---- scenery ----------------------------------------------------------------------------------------------------
// Each kind: how often it turns up by chance (0: it is placed by distance), the box it is painted in, how it is painted (v: which of its variants), how many
// variants there are, and whether it is tall (its shadow must not reach past the turf).

const HEADSTONES = [
  { kind: 'round', w: 36, h: 62, tilt: -0.08 }, { kind: 'round', w: 34, h: 46, tilt: 0.05, lines: false }, { kind: 'round', w: 40, h: 58, tilt: 0.03 },
  { kind: 'shoulder', w: 40, h: 62, tilt: -0.03 }, { kind: 'shoulder', w: 36, h: 52, tilt: 0.1 }, { kind: 'point', w: 32, h: 52, tilt: 0.06 }, { kind: 'point', w: 34, h: 58, tilt: -0.05, lines: false },
  { kind: 'low', w: 54, h: 34, tilt: 0.02 }, { kind: 'low', w: 48, h: 30, tilt: -0.05, lines: false },
];
const CROSSES = [{ w: 36, h: 56, tilt: 0.1 }, { w: 34, h: 64, tilt: -0.04 }, { w: 38, h: 50, tilt: -0.13 }];
const TREES = [[190, 7], [176, 21], [168, 5], [182, 3]]; // height, seed
const stoneAt = (c, K, o, v) => headstone(c, K, { ...o, seed: v + 11 });
const SCENERY = {
  headstone: { weight: 8, variants: HEADSTONES.length, box: [-36, -72, 40, 6], paint: (c, kit, v) => stoneAt(c, kit.K, HEADSTONES[v], v) },
  cross: { weight: 3, variants: CROSSES.length, box: [-32, -72, 36, 6], paint: (c, kit, v) => stoneAt(c, kit.K, { ...CROSSES[v], kind: 'cross' }, v) },
  tree: { weight: 0, variants: TREES.length, box: [-132, -205, 132, 6], tall: true, paint: (c, kit, v) => bareTree(c, kit.K, ...TREES[v]) },
  fence: { weight: 2, variants: 3, box: [-46, -48, 46, 6], paint: (c, kit, v) => fence(c, kit.KF, v + 1) },
  lantern: { weight: 0, variants: 2, box: [-8, -104, 32, 6], tall: true, paint: (c, kit, v) => lantern(c, kit.KF, v + 1) },
  bush: { weight: 2, variants: 3, box: [-46, -50, 46, 4], paint: (c, kit, v) => bush(c, kit.K, 25 + v * 4, v + 1) },
};
const BACK_WEIGHTS = Object.fromEntries(Object.entries(SCENERY).map(([kind, s]) => [kind, s.weight]));
const FRONT_WEIGHTS = { tuft: 6, flower: 2, mushroom: 1, pebble: 2 };
// Here and there, a stone that can still be read. Each turns up once before any turns up twice.
const LAST_WORDS = ['WRONG\nPLOT', 'WORTH\nIT', 'PTO', 'MOST\nOF TOM', 'STILL\nHERE', 'ASK\nMAUD'];
const WORDS_EVERY = 4; // headstones to an inscription
// The landmarks are not left to chance: somebody lit the road, once, and the trees stand well apart.
const LAMP_EVERY = 900;
const TREE_EVERY = 1150;

/** Things behind the fighting sit back in the air a little, so that whatever is in front of them reads first. */
function setBack(c, K, amt) {
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = rgba(mix(K.level.hills[2], K.light.shadowCol, 0.35), amt);
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  c.restore();
}

function scenerySprite(g, d) {
  const { box, paint: draw, tall } = SCENERY[d.kind];
  const key = d.words ? `@dec|${d.words}` : `dec|${d.kind}|${d.v}`;
  return g.sprite(key, box[0], box[1], box[2], box[3], (c) => {
    if (d.words) headstone(c, g.kit.K, { kind: d.v % 2 ? 'shoulder' : 'round', w: 48, h: 62, tilt: d.v % 3 ? -0.04 : 0.05, seed: 30 + d.v, text: d.words, px: 17 });
    else draw(c, g.kit, d.v);
    setBack(c, g.kit.K, tall ? 0.16 : 0.27);
  });
}

// ---- sprites of the rest ------------------------------------------------------------------------------------------

const tileSprite = (g, v) => g.sprite(`ground|${v}`, -TILE.seam, -TILE.up, TILE.step, TILE.down, (c) => groundTile(c, g.kit.K, v));
const curioSprite = (g, i) => g.sprite(`@curio|${i}`, -40, -30, 40, 30, (c) => curio(c, g.kit.K, CURIOS[i]));
const growthSprite = (g, kind, v) => g.sprite(`front|${kind}|${v}`, -17, -24, 18, 6, (c) => growth(c, g.kit.K, kind, v));
const lampSprite = (g) => g.sprite('lampglow', -92, -92, 92, 92, lampGlow);
/** What a sprite throws on the ground, kept with the sprite. Tall things throw it along the turf, not over its edge. */
const shadeOf = (g, s, tall) => s.shade || (s.shade = castShadow(s, g.S, g.kit.K, 0, tall ? 0.05 : undefined));

const size = (v, most) => Math.min(most, Math.max(1, Math.round(v)));
/** How a ledge w wide is held up: where its posts stand, and which way their braces lean. */
function postsOf(w) {
  if (w < POST.one) return [[w / 2, []]];
  return w < 170 ? [[POST.in, []], [w - POST.in, []]] : [[POST.in, [1]], [w - POST.in, [-1]]];
}
const deckSprite = (g, w, v) => g.sprite(`deck|${w}|${v}`, -4, -11, w + 6, 36, (c) => deck(c, g.kit.K, w, postsOf(w).map((p) => p[0]), v));
const postSprite = (g, h, braces) => g.sprite(`post|${h}|${braces}`, braces.includes(-1) ? -52 : -10, 20 - h, braces.includes(1) ? 52 : 10, 5, (c) => post(c, g.kit.KF, h, braces, 1 + braces.length + (braces[0] || 0)));
/** (its anchor is its left foot, not its top: that is where its shadow starts) */
const blockSprite = (g, w, h) => g.sprite(`block|${w}|${h}`, -4, -12 - h, w + 4, 27, (c) => { c.translate(0, -h); block(c, g.kit.KF, w, h, 1 + (w % 7)); });
const deckVariant = (p) => hash2(num(p.x), 5) % 2;

const towerSprite = (g) => g.sprite('tower', -92, -506, 72, 6, (c) => { c.rotate(TOWER_TILT); tower(c, g.kit.K); setBack(c, g.kit.K, 0.1); });
const bellSprite = (g) => g.sprite('bell', -20, -4, 20, 44, (c) => bell(c, g.kit.K));

const gateParts = (g) => ({
  pillars: g.sprite('gate|pillars', -66, -240, 74, 6, (c) => pillars(c, g.kit.KF)),
  leafL: g.sprite('gate|leafL', -6, -200, 34, 4, (c) => gateLeaf(c, g.kit.KF, 1)),
  leafR: g.sprite('gate|leafR', -34, -200, 6, 4, (c) => gateLeaf(c, g.kit.KF, -1)), // painted, not mirrored: the light comes from one side
  locked: g.sprite('gate|locked', -20, -22, 20, 14, (c) => padlock(c, g.kit.KF, true)),
  lock: g.sprite('gate|lock', -14, -18, 14, 14, (c) => padlock(c, g.kit.KF, false)),
});
const veilSprite = (g, v) => g.sprite(`gate|veil${v}`, -VEIL.half, 0, VEIL.half, VEIL.h, (c) => veil(c, g.kit.K, v));
const moteSprite = (g) => g.sprite('gate|mote', -7, -7, 7, 7, (c) => { glow(c, 0, 0, 7, g.kit.K.level.air.glow ? '#cfe6ff' : '#fffaf0', 0.8); glow(c, 0, 0, 2.4, '#ffffff', 0.9); });

const dustSprite = (g) => g.sprite('bell|dust', -14, -14, 14, 14, (c) => {
  const col = hour(g.kit.K, mix(g.kit.K.pal.stone, g.kit.K.pal.bone, 0.8));
  for (const [x, y, r] of [[-3, 1, 11], [4, -3, 9], [2, 5, 9]]) glow(c, x, y, r, col, 0.75, 'source-over');
});
/** A pigeon with somewhere else to be. frame: 0 wings up, 1 level, 2 down. dir: which way it is leaving. */
const birdSprite = (g, frame, dir) => g.sprite(`bird|${frame}|${dir}`, -11, -10, 11, 9, (c) => {
  const { K } = g.kit;
  const col = mix(K.pal.stone, K.pal.slate, 0.35);
  c.scale(dir, 1);
  const wing = (dx, tone) => paint(c, K, spline([[1 + dx, -1, 0.2], [2 + dx, [-6, -2.4, 3][frame]], [-1 + dx, [-9, -3, 7][frame], 0.2], [-4 + dx, [-4, -0.6, 3][frame]]]), { col: tone, box: [-6, -9, 5, 7], kind: 'soft', tex: MAT.feather, rim: false });
  wing(1.4, mix(col, K.pal.slate, 0.4));
  paint(c, K, spline([[6.6, -1.6, 0.2], [5, -3.2], [2.6, -2.2], [-3, -1.6], [-8, -0.4, 0.2], [-7.4, 1, 0.2], [-2, 1.8], [3, 1.4]]), { col, box: [-8, -3.4, 7, 2], kind: 'cyl', axis: 'x' });
  wing(0, mix(col, K.pal.stone, 0.3));
  c.fillStyle = '#1b161c'; c.beginPath(); c.arc(5, -2, 0.5, 0, 7); c.fill();
});

// ---- where things stand ---------------------------------------------------------------------------------------------

const MAX_WIDTH = 200000; // far wider than any mission: keeps decor placement bounded whatever `width` says

function buildLayout(mission) {
  const width = Math.min(MAX_WIDTH, num(mission.width, VIEW_W));
  const seed = num(mission.decor && mission.decor.seed, 1);
  const avoid = [];
  for (const z of list(mission.zones)) {
    for (const s of list(z && z.spawners)) if (s) avoid.push([num(s.x) - 125, num(s.x) + 110]);
    if (z) avoid.push([num(z.x1) - 75, num(z.x1) + 75]);
  }
  if (mission.end) avoid.push([num(mission.end.x) - 90, num(mission.end.x) + 80]);
  if (mission.start) avoid.push([num(mission.start.x) - 50, num(mission.start.x) + 50]); // nothing behind the hero at the start
  const hidden = list(mission.platforms).filter((p) => p && p.oneWay === false).map((p) => [num(p.x) - 36, num(p.x) + num(p.w) + 8]); // behind masonry
  const free = (x) => { for (const a of avoid) if (x > a[0] && x < a[1]) return false; return true; };

  const back = [];
  const count = {}; // how many of each kind so far: its variants take turns
  let tree = -TREE_EVERY / 2;
  let lamp = -LAMP_EVERY / 2;
  let rng = createRng(hash32(seed, 'decor-back'));
  for (let x = rng.range(30, 130); x < width; x += rng.range(65, 175)) {
    let kind = rng.weighted(BACK_WEIGHTS);
    if (!free(x) || hidden.some(([a, b]) => x > a && x < b)) continue;
    if (x - lamp > LAMP_EVERY) { kind = 'lantern'; lamp = x; } else if (x - tree > TREE_EVERY) { kind = 'tree'; tree = x; }
    const n = count[kind] = (count[kind] || 0) + 1;
    const item = { x, kind, v: (n + (seed & 255)) % SCENERY[kind].variants, words: null };
    if (kind === 'headstone' && n % WORDS_EVERY === 2) { item.v = (Math.floor(n / WORDS_EVERY) + (seed & 255)) % LAST_WORDS.length; item.words = LAST_WORDS[item.v]; }
    back.push(item);
  }
  const front = [];
  rng = createRng(hash32(seed, 'decor-front'));
  for (let x = rng.range(10, 80); x < width; x += rng.range(40, 150)) {
    const item = { x, kind: rng.weighted(FRONT_WEIGHTS), v: rng.int(0, 2), dy: rng.int(0, 11) };
    if (free(x)) front.push(item);
  }
  return { back, front, seed: seed | 0 };
}

export function createWorld() {
  let lastMission = null;
  let layout = { back: [], front: [], seed: 1 };
  const gates = new Map(); // gate id -> { open: 0..1 }, how far each gate has swung
  let bellT = 99; // seconds since the bell last rang
  let air = null; // a scratch copy of the picture behind a ward

  function layoutFor(mission) {
    if (mission !== lastMission) { lastMission = mission; layout = buildLayout(mission || {}); gates.clear(); bellT = 99; }
    return layout;
  }

  /** One leaf, swung `turn` radians toward us about its hinge at (x, y): it narrows, and its free end comes down. */
  function drawLeaf(g, s, x, y, turn, dir) {
    if (turn <= 0) { g.blit(s, x, y); return; }
    g.ctx.setTransform(Math.max(0.06, Math.cos(turn)), 0.12 * Math.sin(turn) * dir, 0, 1, Math.round(x * g.S) + g.ox, Math.round(y * g.S) + g.oy);
    g.ctx.drawImage(s.img, -s.ox, -s.oy);
    g.dirty();
  }

  /** One gate at (x, groundY); `open` runs from 0 (shut) to 1 (open). Exported through the world for the gallery. */
  function drawGate(g, x, groundY, open) {
    const sp = gateParts(g);
    const y = groundY + 2;
    const turn = 1.42 * Math.min(1.08, open);
    drawLeaf(g, sp.leafL, x - GATE.half, y, turn, 1);
    drawLeaf(g, sp.leafR, x + GATE.half, y, turn, -1);
    g.blit(sp.pillars, x, y);
    if (open <= 0) g.blit(sp.locked, x, groundY + LOCK_Y);
    else { const k = Math.min(1, open * open); g.blitRot(sp.lock, x - 7 * k, groundY + LOCK_Y + (-5 - LOCK_Y) * k, 1.9 * k); } // the padlock drops off, and lies where it fell
  }

  /** One ledge with the left end of its walking surface at (x, y). */
  function drawLedge(g, x, y, w) {
    g.blit(deckSprite(g, w, 0), x, y);
  }

  /**
   * The ward over a closed gate. In the simulation a closed gate is a wall with no top, so the air above the pillars
   * will not lie still all the way up to `top` (a world y): nobody who jumps that high should meet a wall they cannot
   * see. What is behind it wavers as if over a fire, and two veils of bright threads climb past one another through it.
   * `k` is how much of the ward is left: 1 while the gate is shut, falling to 0 as it opens.
   */
  function drawWard(g, x, groundY, top, k) {
    const y0 = groundY - GATE.top + 22;
    if (k <= 0.02 || !(top < y0)) return;
    const { ctx, t, S } = g;
    g.dev();
    // from here on in device pixels, so that the slices meet exactly
    const cx = Math.round(x * S) + g.ox;
    const from = Math.max(0, Math.round(top * S) + g.oy);
    const to = Math.min(ctx.canvas.height, Math.round(y0 * S) + g.oy);
    const half = Math.round(GATE.half * S * (0.5 + 0.5 * k));
    const spare = Math.ceil(9 * S);
    if (to - from < 4 || cx + half + spare < 0 || cx - half - spare > ctx.canvas.width) return;
    const fade = (y) => Math.min(1, (to - y) / (46 * S)); // it comes up out of nothing between the pillars

    // the bent air: what is painted there already, put back a slice at a time, each a little to one side
    const w = (half + spare) * 2;
    const h = to - from;
    if (!air) air = makeCanvas(1, 1);
    if (air.width < w) air.width = w;
    if (air.height < h) air.height = h;
    const a = air.getContext('2d');
    a.globalCompositeOperation = 'copy';
    a.drawImage(ctx.canvas, cx - half - spare, from, w, h, 0, 0, w, h);
    const thin = Math.max(1, Math.round(3 * S));
    for (let y = 0; y < h; y += thin) {
      const u = (y + from - g.oy) / S;
      const bend = (4.2 * Math.sin(u * 0.052 + t * 3.1) + 2.6 * Math.sin(u * 0.137 - t * 4.7)) * S * k * fade(y + from);
      const hh = Math.min(thin, h - y);
      ctx.drawImage(air, spare + bend, y, half * 2, hh, cx - half, from + y, half * 2, hh);
    }

    // the veils
    const slice = SLICE * S;
    const rows = VEIL.h / SLICE;
    for (let v = 0; v < 2; v++) {
      const s = veilSprite(g, v);
      const climb = (t * (v ? 34 : 13)) / SLICE;
      const whole = Math.floor(climb);
      const part = climb - whole;
      const wide = s.w * (0.5 + 0.5 * k);
      for (let i = 0; ; i++) {
        const y1 = to - Math.round((i + part - 1) * slice);
        const y2 = to - Math.round((i + part) * slice);
        if (y1 <= from) break;
        const u = (y2 - g.oy) / S;
        const sway = 3 * Math.sin(u * 0.034 + t * 2.3 + v * 2) + 1.5 * Math.sin(u * 0.083 - t * 3.4);
        ctx.globalAlpha = Math.max(0, fade(y2)) * k * (0.8 + 0.2 * Math.sin(t * 1.7 + u * 0.013 + v * 2.6));
        ctx.drawImage(s.img, 0, s.oy + ((((rows - 1 - i + whole) % rows) + rows) % rows) * slice, s.w, slice, cx + sway * S - wide / 2, y2, wide, y1 - y2);
      }
    }
    ctx.globalAlpha = 1;
    // motes climbing it
    const span = y0 - top;
    const count = Math.min(12, Math.max(3, Math.round(span / 62)));
    const mote = moteSprite(g);
    for (let i = 0; i < count; i++) {
      const u = (t * 0.12 + i / count + 0.37 * (i % 3)) % 1;
      const r = (0.4 + 0.35 * Math.abs(Math.sin(t * 3.1 + i * 1.7))) * Math.min(1, k * 1.6, u * 8, (1 - u) * 8);
      if (r > 0.05) g.blitK(mote, x + Math.sin(i * 2.4 + t * 0.9) * GATE.half * 0.72, y0 - u * span, r);
    }
  }

  /** The tower at the end of the mission, its bell, and what the bell shakes loose: dust, and the pigeons who live there. */
  function drawTower(g, x, gy) {
    const { ctx } = g;
    const y = gy + TOWER_SINK;
    g.blit(towerSprite(g), x, y);
    const ring = Math.exp(-bellT * 1.1);
    const swing = 0.42 * ring * Math.sin(bellT * 9) + 0.05 * Math.sin(g.t * 1.4);
    const cos = Math.cos(TOWER_TILT);
    const sin = Math.sin(TOWER_TILT);
    const inTower = (tx, ty) => [x + tx * cos - ty * sin, y + tx * sin + ty * cos];
    ctx.save();
    g.world();
    ctx.translate(x, y); ctx.rotate(TOWER_TILT);
    ctx.clip(belfryOpening());
    const [bx, by] = inTower(...BELL_AT);
    g.blitRot(bellSprite(g), bx, by, TOWER_TILT + swing);
    ctx.restore();
    g.dirty();
    if (bellT > 5) return;
    const dust = dustSprite(g);
    for (let i = 0; i < 14; i++) { // out of the belfry, and off the eaves
      const u = (bellT - i * 0.07) / (1.5 + rand2(i, 3) * 0.9);
      if (u <= 0 || u >= 1) continue;
      const eaves = i % 3 === 0;
      const [dx, dy] = inTower(eaves ? -52 + rand2(i, 1) * 100 : -26 + rand2(i, 1) * 44, eaves ? -352 : -279);
      ctx.globalAlpha = (1 - u) * Math.min(1, u * 6);
      g.blitK(dust, dx + (rand2(i, 2) - 0.4) * 40 * u, dy + 18 * u + 50 * u * u, 0.5 + u * 1.2);
    }
    for (let i = 0; i < 4; i++) {
      const u = bellT - 0.08 - i * 0.13;
      if (u <= 0 || u >= 3.2) continue;
      const dir = i === 1 ? 1 : -1;
      const [sx, sy] = inTower(-4 + dir * 14, -292);
      const px = sx + dir * (84 + i * 21) * u + dir * 9 * u * u;
      const py = sy - (88 + i * 17) * u + 8 * u * u + 3 * Math.sin(u * 9 + i);
      ctx.globalAlpha = Math.min(1, u * 8, (3.2 - u) * 1.4);
      const beat = (u * 9 + i * 0.7) % 1;
      g.blitK(birdSprite(g, beat < 0.35 ? 0 : beat < 0.6 ? 1 : 2, dir), px, py, 1.25 - u * 0.2);
    }
    ctx.globalAlpha = 1;
  }

  const platformsOf = (mission) => list(mission && mission.platforms).filter((p) => p && p.w > 0);

  return {
    /** The bell rang. */
    toll() { bellT = 0; },
    bellPosition(mission) {
      const ex = num(mission && mission.end && mission.end.x, 0);
      const gy = num(mission && mission.groundY, 600);
      return { x: ex - 20, y: gy - 303 }; // the middle of the bell, allowing for the tower's lean
    },
    drawGate,
    drawLedge,
    drawWard,

    /** Small jobs that bake everything a mission's scenery is made of, for the renderer's prepare(). */
    warm(g, mission) {
      const lay = layoutFor(mission);
      const jobs = [];
      const gy = num(mission && mission.groundY, 600);
      for (let v = 0; v < TILE.kinds; v++) jobs.push(() => tileSprite(g, v));
      for (let i = 0; i < CURIOS.length; i++) jobs.push(() => curioSprite(g, i));
      for (const kind of Object.keys(FRONT_WEIGHTS)) for (let v = 0; v < 3; v++) jobs.push(() => growthSprite(g, kind, v));
      const met = new Set();
      for (const d of lay.back) { const key = d.words || `${d.kind}${d.v}`; if (!met.has(key)) { met.add(key); jobs.push(() => { const s = scenerySprite(g, d); if (d.kind !== 'tree') shadeOf(g, s, SCENERY[d.kind].tall); }); } }
      for (const p of platformsOf(mission)) {
        const w = size(p.w, 4000);
        if (p.oneWay === false) { jobs.push(() => shadeOf(g, blockSprite(g, w, size(num(p.h, 22), 2000)))); continue; }
        jobs.push(() => deckSprite(g, w, deckVariant(p)));
        const h = Math.round(gy - num(p.y));
        if (h > 40) for (const [, braces] of postsOf(w)) jobs.push(() => shadeOf(g, postSprite(g, size(h, 2000), braces), true));
      }
      jobs.push(() => shadeOf(g, gateParts(g).pillars, true), () => veilSprite(g, 0), () => veilSprite(g, 1), () => { moteSprite(g); lampSprite(g); dustSprite(g); });
      if (mission && mission.end) jobs.push(() => shadeOf(g, towerSprite(g), true), () => bellSprite(g), () => { for (let f = 0; f < 3; f++) for (const dir of [-1, 1]) birdSprite(g, f, dir); });
      return [...jobs, ...warmGraves(g, mission)];
    },

    /** Everything behind the characters, up to and including the ground. */
    draw(g, view, cam, dt) {
      const { ctx } = g;
      const mission = view.mission || {};
      const lay = layoutFor(view.mission);
      const gy = num(mission.groundY, 600);
      const left = cam.x - MARGIN;
      const right = cam.x + VIEW_W + MARGIN;
      bellT += dt;
      const shades = []; // [shadow sprite, x]: what stands here throws them on the turf, once the turf is there

      // the bell tower at the end of the mission
      if (mission.end && typeof mission.end.x === 'number' && mission.end.x > left - 60 && mission.end.x < right + 60) {
        drawTower(g, mission.end.x, gy);
        shades.push([shadeOf(g, towerSprite(g), true), mission.end.x]);
      }

      // headstones and friends
      const lit = g.kit.K.level.air.glow > 0;
      for (const d of lay.back) {
        if (d.x < left || d.x > right) continue;
        const s = scenerySprite(g, d);
        g.blit(s, d.x, gy + 2);
        if (d.kind !== 'tree') shades.push([shadeOf(g, s, SCENERY[d.kind].tall), d.x]); // (twigs would only scribble on the grass)
        if (lit && d.kind === 'lantern') {
          ctx.globalAlpha = 0.88 + 0.08 * Math.sin(g.t * 7.3 + d.x) + 0.04 * Math.sin(g.t * 17.1 + d.x);
          g.blit(lampSprite(g), d.x + LAMP[0], gy + 2 + LAMP[1]);
          ctx.globalAlpha = 1;
        }
      }

      // gates
      for (const gate of list(view.gates)) {
        if (!gate) continue;
        let st = gates.get(gate.id);
        if (!st) { st = { open: gate.open ? 1 : 0 }; gates.set(gate.id, st); } // first seen open: no animation
        if (gate.open && st.open < 1) st.open = Math.min(1, st.open + dt / GATE_OPEN_TIME);
        if (!gate.open) st.open = 0;
        const gx = num(gate.x);
        if (gx < left || gx > right) continue;
        drawGate(g, gx, gy, st.open >= 1 ? 1 : st.open <= 0 ? 0 : easeOutBack(st.open));
        shades.push([shadeOf(g, gateParts(g).pillars, true), gx]);
        if (st.open < 1) drawWard(g, gx, gy, cam.y - 40, 1 - st.open);
      }

      // the posts of the ledges, then the ledges, and the masonry
      const plats = platformsOf(mission).filter((p) => p.x + p.w >= left && p.x <= right);
      for (const p of plats) {
        const h = Math.round(gy - num(p.y));
        if (p.oneWay === false || !(h > 40)) continue;
        for (const [px, braces] of postsOf(size(p.w, 4000))) {
          const s = postSprite(g, size(h, 2000), braces);
          g.blit(s, p.x + px, gy + 2);
          shades.push([shadeOf(g, s, true), p.x + px]);
        }
      }
      for (const p of plats) {
        const w = size(p.w, 4000);
        if (p.oneWay !== false) { g.blit(deckSprite(g, w, deckVariant(p)), p.x, p.y); continue; }
        const h = size(num(p.h, 22), 2000);
        const s = blockSprite(g, w, h);
        g.blit(s, p.x, p.y + h);
        if (Math.abs(p.y + h - gy) < 3) shades.push([shadeOf(g, s), p.x]);
      }

      // the ground: its pieces from left to right, each over the end of the last
      for (let i = Math.floor((cam.x - 60) / TILE.step); i * TILE.step - TILE.seam < cam.x + VIEW_W + 40; i++) {
        const v = (i & 1) * 2 + (hash2(i, lay.seed + 77) & 1); // never the same piece twice running
        g.blit(tileSprite(g, v), i * TILE.step, gy);
      }
      ctx.globalAlpha = lit ? 0.5 : 0.8; // softer than the shadows of whatever moves
      for (const [s, x] of shades) g.blitK(s, x, gy + 2, s.up);
      ctx.globalAlpha = 1;

      // something somebody lost, down in the soil; then what grows in the grass
      for (let i = Math.floor(left / CURIO_CELL); i * CURIO_CELL < right; i++) {
        const r = hash2(i, lay.seed + 401);
        if (r % 4 !== 0) g.blit(curioSprite(g, (((i + lay.seed) % CURIOS.length) + CURIOS.length) % CURIOS.length), i * CURIO_CELL + 60 + ((r >>> 8) % (CURIO_CELL - 120)), gy + 54 + ((r >>> 20) % 26));
      }
      for (const d of lay.front) if (d.x > left && d.x < right) g.blit(growthSprite(g, d.kind, d.v), d.x, gy + d.dy);
    },
  };
}
