// The level itself, at world depth: the leaning bell tower, the scenery placed from the mission's seed, gates (and
// the ward over a closed one), ledges on their posts, lumps of old masonry, and the ground. Everything is drawn back
// to front, tucked a couple of pixels into the ground so that its grass covers the feet of things, and painted once
// into sprites (art/props.js, art/yard.js, art/ground.js). In Deepwarren and in the Foundry the same things stand in the same way, but
// other ones: PLACES says what, by the mission's faction (art/cave.js, art/works.js). Deepwarren has rock overhead.

import { VIEW_W } from '../shared/contracts.js';
import { createRng, hash32 } from '../shared/rng.js';
import { mix, rgba } from './art/color.js';
import { hangingRock } from './art/machines.js';
import { ROOF_TILE, WORKS_BELL, doorLeaf, floorTile, gallows, gateProps, glowcaps, lostThing, luggage, props, roofTile, skylight, sockHeap } from './art/cave.js';
import { CURIOS, TILE, curio, groundTile, growth } from './art/ground.js';
import { glow, paint, spline } from './art/paint.js';
import { BELL_AT, POST, belfryOpening, bell, deck, headstone, hour, post, tower } from './art/props.js';
import { ALARM_BELL, alarmFrame, banner, campFloor, cookfire, engine, gabions, pales, palisade, patch, rack, smallTent, stakes, tally } from './art/siege.js';
import { MAT } from './art/tex.js';
import { CRANE_BELL, WINDOW_R, bellStock, cogHeap, column, crane, fixture, gantry, greatWindow, ladle, pipework, spareCrate, standingClock, windowHand, worksFloor, worksGate, worksLeaf } from './art/works.js';
import { GATE, LAMP, VEIL, bareTree, block, bush, fence, gateLeaf, lampGlow, lantern, padlock, pillars, veil } from './art/yard.js';
import { SEEN_W } from './camera.js';
import { drawRamps, hillsOf, warmRamps } from './ramps.js';
import { warmGraves } from './spawners.js';
import { castShadow } from './sprites.js';
import { easeOutBack, hash2, list, num, rand2, table } from './util.js';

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
/** The same for Deepwarren. */
const BURROWS = {
  props: { weight: 0, variants: 4, box: [-70, -176, 70, 6], tall: true, paint: (c, kit, v) => props(c, kit.KF, 150 + (v >> 1) * 14, v) },
  lantern: SCENERY.lantern,
  boxes: { weight: 5, variants: 4, box: [-46, -66, 60, 6], paint: (c, kit, v) => { c.translate(-38, 2); luggage(c, kit.KF, [62, 84, 44, 74][v], [46, 34, 58, 40][v], v + 2); } },
  socks: { weight: 3, variants: 3, box: [-66, -58, 66, 12], paint: (c, kit, v) => sockHeap(c, kit.KF, 26 + v * 7, v + 1) },
  lost: { weight: 4, variants: 3, box: [-48, -122, 48, 6], tall: true, paint: (c, kit, v) => lostThing(c, kit.KF, v) },
  glowcaps: { weight: 3, variants: 3, box: [-86, -116, 86, 10], tall: true, paint: (c, kit, v) => glowcaps(c, kit.K, v) },
};
/** And for the Foundry, which has a good deal of stock. */
const STOCK = {
  ladle: { weight: 0, variants: 2, box: [-70, -224, 70, 8], tall: true, paint: (c, kit, v) => ladle(c, kit.KF, v) },
  lantern: SCENERY.lantern,
  cogs: { weight: 4, variants: 3, box: [-64, -76, 64, 8], paint: (c, kit, v) => cogHeap(c, kit.KF, v) },
  bells: { weight: 4, variants: 3, box: [-68, -76, 74, 14], paint: (c, kit, v) => bellStock(c, kit.KF, v) },
  crate: { weight: 3, variants: 3, box: [-44, -66, 44, 8], paint: (c, kit, v) => spareCrate(c, kit.KF, v) },
  clock: { weight: 3, variants: 3, box: [-30, -162, 30, 8], tall: true, paint: (c, kit, v) => standingClock(c, kit.KF, v) },
  pipes: { weight: 3, variants: 3, box: [-62, -112, 76, 8], tall: true, paint: (c, kit, v) => pipework(c, kit.KF, v) },
};
/** And for the camp, where they have settled in. */
const CAMP = {
  banner: { weight: 0, variants: 3, box: [-28, -180, 62, 8], tall: true, paint: (c, kit, v) => banner(c, kit.KF, v) },
  engine: { weight: 0, variants: 3, box: [-128, -170, 96, 8], tall: true, paint: (c, kit, v) => engine(c, kit.KF, v) },
  tent: { weight: 6, variants: 3, box: [-54, -92, 78, 8], tall: true, paint: (c, kit, v) => smallTent(c, kit.KF, v) },
  stakes: { weight: 3, variants: 3, box: [-64, -60, 64, 8], paint: (c, kit, v) => stakes(c, kit.KF, v) },
  fire: { weight: 3, variants: 3, box: [-40, -78, 70, 8], paint: (c, kit, v) => cookfire(c, kit.KF, v) },
  patch: { weight: 3, variants: 3, box: [-64, -62, 80, 8], paint: (c, kit, v) => patch(c, kit.KF, v) },
  rack: { weight: 3, variants: 3, box: [-44, -112, 44, 8], tall: true, paint: (c, kit, v) => rack(c, kit.KF, v) },
  tally: { weight: 2, variants: 3, box: [-46, -96, 46, 8], tall: true, paint: (c, kit, v) => tally(c, kit.KF, v) },
};
const FRONT_WEIGHTS = { tuft: 6, flower: 2, mushroom: 1, pebble: 2 };
// Here and there, a stone that can still be read. Each turns up once before any turns up twice.
const LAST_WORDS = ['WRONG\nPLOT', 'WORTH\nIT', 'PTO', 'MOST\nOF TOM', 'STILL\nHERE', 'ASK\nMAUD'];
const WORDS_EVERY = 4; // headstones to an inscription
// The landmarks are not left to chance: somebody lit the road, once, and the trees stand well apart.
const LAMP_EVERY = 900;
const TREE_EVERY = 1150;

// What stands about in each kind of place: `scenery`, `front` (what grows at our feet), and `spaced`, what is not left to chance.
// And what each of these is like there: a piece of the ground, a block of `w` by `h` standing on y = 0, the deck of a ledge and what holds it up, the two
// halves of a gate and what they hang in, and, unless there is a bell tower at the end of the road, what the bell there hangs from. `curios`: things have been
// lost in the ground.
const PLACES = {
  yard: { name: 'yard', tile: groundTile, block: (c, K, w, h) => { c.translate(0, -h); block(c, K, w, h, 1 + (w % 7)); }, deck, post, frame: pillars, leaf: gateLeaf, curios: true, scenery: SCENERY, front: FRONT_WEIGHTS, spaced: [['lantern', LAMP_EVERY], ['tree', TREE_EVERY]] },
  warren: { name: 'warren', tile: floorTile, block: (c, K, w, h) => luggage(c, K, w, h, 1 + ((w + h) % 7)), deck, post, frame: (c, K) => gateProps(c, K, GATE.half), leaf: (c, K, dir) => doorLeaf(c, K, dir, GATE.half), hangs: { draw: gallows, bell: WORKS_BELL }, curios: true, scenery: BURROWS, front: { mushroom: 2, pebble: 5 }, spaced: [['lantern', 760], ['props', 560]] },
  works: { name: 'works', tile: worksFloor, block: (c, K, w, h) => fixture(c, K, w, h, 1 + ((w + h) % 11)), deck: gantry, post: column, frame: (c, K) => worksGate(c, K, GATE.half), leaf: (c, K, dir) => worksLeaf(c, K, dir, GATE.half), hangs: { draw: crane, bell: CRANE_BELL }, scenery: STOCK, front: { pebble: 1 }, spaced: [['ladle', 980], ['lantern', 700]] },
  camp: { name: 'camp', tile: campFloor, block: (c, K, w, h) => { c.translate(0, -h); gabions(c, K, w, h, 1 + (w % 7)); }, deck, post, frame: (c, K) => palisade(c, K, GATE.half), leaf: (c, K, dir) => pales(c, K, dir, GATE.half), hangs: { draw: alarmFrame, bell: ALARM_BELL }, curios: true, scenery: CAMP, front: { tuft: 6, flower: 3, pebble: 2 }, spaced: [['engine', 1300], ['banner', 620]] },
};
const HOME = table({ warren: PLACES.warren, clockwork: PLACES.works, army: PLACES.camp }); // by faction; everybody else has a churchyard
const placeOf = (mission) => (mission && HOME[mission.faction]) || PLACES.yard;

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
  const { box, paint: draw, tall } = d.what;
  const key = d.words ? `@dec|${d.words}` : `@dec|${d.kind}|${d.v}`;
  return g.sprite(key, box[0], box[1], box[2], box[3], (c) => {
    if (d.words) headstone(c, g.kit.K, { kind: d.v % 2 ? 'shoulder' : 'round', w: 48, h: 62, tilt: d.v % 3 ? -0.04 : 0.05, seed: 30 + d.v, text: d.words, px: 17 });
    else draw(c, g.kit, d.v);
    setBack(c, g.kit.K, tall ? 0.16 : 0.27);
  });
}

// ---- sprites of the rest ------------------------------------------------------------------------------------------

const tileSprite = (g, v, place) => g.sprite(`${place.name}|${v}`, -TILE.seam, -TILE.up, TILE.step, TILE.down, (c) => place.tile(c, g.kit.K, v));
/** The ground under the view: its pieces from left to right, each over the end of the last. */
export function drawGround(g, camX, gy, seed, mission) {
  const place = placeOf(mission);
  for (let i = Math.floor((camX - 60) / TILE.step); i * TILE.step - TILE.seam < camX + SEEN_W + 40; i++) {
    const v = (i & 1) * 2 + (hash2(i, seed + 77) & 1); // never the same piece twice running
    g.blit(tileSprite(g, v, place), i * TILE.step, gy);
  }
}
export const warmGround = (g, mission) => Array.from({ length: TILE.kinds }, (_, v) => () => { tileSprite(g, v, placeOf(mission)); });
const roofSprite = (g, v) => g.sprite(`roof|${v}`, -ROOF_TILE.seam, -ROOF_TILE.up, ROOF_TILE.step, ROOF_TILE.down, (c) => roofTile(c, g.kit.K, v));
const roofPiece = (i, seed) => (i & 1) * 2 + (hash2(i, seed + 177) & 1);
/** The rock over the view, its underside at y: laid the way the ground is. */
export function drawRoof(g, camX, y, seed) {
  for (let i = Math.floor((camX - 60) / ROOF_TILE.step); i * ROOF_TILE.step - ROOF_TILE.seam < camX + SEEN_W + 40; i++) g.blit(roofSprite(g, roofPiece(i, seed)), i * ROOF_TILE.step, y);
}
export const warmRoof = (g) => Array.from({ length: ROOF_TILE.kinds }, (_, v) => () => { roofSprite(g, v); });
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
const deckSprite = (g, place, w, v) => g.sprite(`deck|${place.name}|${w}|${v}`, -4, -11, w + 6, 36, (c) => place.deck(c, g.kit.K, w, postsOf(w).map((p) => p[0]), v));
const postSprite = (g, place, h, braces) => g.sprite(`post|${place.name}|${h}|${braces}`, braces.includes(-1) ? -52 : -10, 20 - h, braces.includes(1) ? 52 : 10, 5, (c) => place.post(c, g.kit.KF, h, braces, 1 + braces.length + (braces[0] || 0)));
/** (its anchor is its left foot, not its top: that is where its shadow starts) */
const blockSprite = (g, place, w, h) => g.sprite(`@block|${place.name}|${w}|${h}`, -6, -16 - h, w + 6, 27, (c) => place.block(c, g.kit.KF, w, h));
const rockSprite = (g, w, h) => g.sprite(`hanging|${w}|${h}`, -50, -h - 20, w + 50, 46, (c) => hangingRock(c, g.kit.K, w, h));
const deckVariant = (p) => hash2(num(p.x), 5) % 2;

const towerSprite = (g) => g.sprite('tower', -92, -506, 72, 6, (c) => { c.rotate(TOWER_TILT); tower(c, g.kit.K); setBack(c, g.kit.K, 0.1); });
const bellSprite = (g) => g.sprite('bell', -20, -4, 20, 44, (c) => bell(c, g.kit.K));

const hangerSprite = (g, place) => g.sprite(`@hangs|${place.name}`, -90, -330, 90, 8, (c) => { place.hangs.draw(c, g.kit.KF); setBack(c, g.kit.K, 0.08); });

const gateParts = (g, place) => ({
  pillars: g.sprite(`@gate|${place.name}|pillars`, -66, -242, 74, 6, (c) => place.frame(c, g.kit.KF)),
  leafL: g.sprite(`@gate|${place.name}|leafL`, -6, -200, 34, 4, (c) => place.leaf(c, g.kit.KF, 1)),
  leafR: g.sprite(`@gate|${place.name}|leafR`, -34, -200, 6, 4, (c) => place.leaf(c, g.kit.KF, -1)), // painted, not mirrored: the light comes from one side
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
  const { scenery, front: frontWeights, spaced } = placeOf(mission);
  const weights = Object.fromEntries(Object.entries(scenery).map(([kind, s]) => [kind, s.weight]));
  const width = Math.min(MAX_WIDTH, num(mission.width, VIEW_W));
  const seed = num(mission.decor && mission.decor.seed, 1);
  const avoid = [];
  for (const z of list(mission.zones)) {
    for (const s of list(z && z.spawners)) if (s) avoid.push([num(s.x) - 125, num(s.x) + 110]);
    if (z) avoid.push([num(z.x1) - 75, num(z.x1) + 75]);
  }
  if (mission.end) avoid.push([num(mission.end.x) - 90, num(mission.end.x) + 80]);
  if (mission.start) avoid.push([num(mission.start.x) - 50, num(mission.start.x) + 50]); // nothing behind the hero at the start
  const hidden = list(mission.platforms).filter((p) => p && p.oneWay === false && !p.hangs).map((p) => [num(p.x) - 36, num(p.x) + num(p.w) + 8]); // behind masonry
  for (const h of hillsOf(mission)) hidden.push([h.x + 30, h.end - 30]);
  const free = (x) => { for (const a of avoid) if (x > a[0] && x < a[1]) return false; return true; };

  const back = [];
  const count = {}; // how many of each kind so far: its variants take turns
  const last = spaced.map(([, every]) => -every / 2);
  let rng = createRng(hash32(seed, 'decor-back'));
  for (let x = rng.range(30, 130); x < width; x += rng.range(65, 175)) {
    let kind = rng.weighted(weights);
    if (!free(x) || hidden.some(([a, b]) => x > a && x < b)) continue;
    const due = spaced.findIndex(([, every], i) => x - last[i] > every);
    if (due >= 0) { [kind] = spaced[due]; last[due] = x; }
    const n = count[kind] = (count[kind] || 0) + 1;
    const item = { x, kind, what: scenery[kind], v: (n + (seed & 255)) % scenery[kind].variants, words: null };
    if (kind === 'headstone' && n % WORDS_EVERY === 2) { item.v = (Math.floor(n / WORDS_EVERY) + (seed & 255)) % LAST_WORDS.length; item.words = LAST_WORDS[item.v]; }
    back.push(item);
  }
  const front = [];
  rng = createRng(hash32(seed, 'decor-front'));
  for (let x = rng.range(10, 80); x < width; x += rng.range(40, 150)) {
    const item = { x, kind: rng.weighted(frontWeights), v: rng.int(0, 2), dy: rng.int(0, 11) };
    if (free(x)) front.push(item);
  }
  return { back, front, seed: seed | 0, place: placeOf(mission), mission };
}

export function createWorld() {
  let lastMission = null;
  let layout = { back: [], front: [], seed: 1, place: PLACES.yard, mission: null };
  const gates = new Map(); // gate id -> { open: 0..1 }, how far each gate has swung
  let bellT = 99; // seconds since the bell last rang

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
    const sp = gateParts(g, layout.place);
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
    g.blit(deckSprite(g, layout.place, w, 0), x, y);
  }

  /**
   * The ward over a closed gate. In the simulation a closed gate is a wall with no top, so the air above the pillars
   * hangs in bright threads all the way up to `top` (a world y): nobody who jumps that high should meet a wall they
   * cannot see. Two veils climb past one another at different speeds, each slice of them blown a little aside. (Bending
   * the picture behind it was tried: reading the canvas back makes the browser finish painting it on the spot.)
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
    if (to - from < 4) return;
    const fade = (y) => Math.min(1, (to - y) / (46 * S)); // it comes up out of nothing between the pillars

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

  /** The bell at the end of a March where there is no tower, swinging when it has rung, and the dust that comes down. */
  function drawHanging(g, x, gy, place) {
    g.blit(hangerSprite(g, place), x, gy);
    const swing = 0.42 * Math.exp(-bellT * 1.1) * Math.sin(bellT * 9) + 0.04 * Math.sin(g.t * 1.4);
    g.blitRot(bellSprite(g), x + place.hangs.bell[0], gy + place.hangs.bell[1] - 34, swing, 1.7);
    if (bellT > 3) return;
    const dust = dustSprite(g);
    for (let i = 0; i < 12; i++) { const u = (bellT - i * 0.06) / (1.4 + rand2(i, 3) * 0.8); if (u <= 0 || u >= 1) continue; g.ctx.globalAlpha = (1 - u) * Math.min(1, u * 6) * 0.8; g.blitK(dust, x - 90 + rand2(i, 1) * 180, gy - 440 + 190 * u * u, 0.5 + u * 1.3); }
    g.ctx.globalAlpha = 1;
  }

  /** The hole in the roof at `x`, and the light that comes down it: hardly any at night, and then the morning. */
  function drawHole(g, x, gy, roof, day) {
    const { ctx } = g;
    const step = Math.round(day * 8);
    g.blit(g.sprite(`skylight|${step}`, -140, -90, 140, 30, (c) => skylight(c, g.kit.K, 230, step / 8)), x, gy - roof);
    const beam = g.sprite('skybeam', -230, 0, 230, roof + 14, (c) => {
      for (const [w0, w1, a] of [[96, 210, 0.16], [74, 160, 0.16], [44, 96, 0.2]]) { const l = c.createLinearGradient(0, 0, 0, roof); l.addColorStop(0, `rgba(255,240,204,${a * 1.5})`); l.addColorStop(1, `rgba(255,226,170,${a * 0.5})`); c.fillStyle = l; c.beginPath(); c.moveTo(-w0, 0); c.lineTo(w0, 0); c.lineTo(w1, roof + 8); c.lineTo(-w1, roof + 8); c.closePath(); c.fill(); }
    });
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.16 + 0.84 * day;
    g.blit(beam, x, gy - roof - 6);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /** The great window at `x`, telling the time from behind: midnight when a holdout begins, and six when it is over. `day`: how light it is. */
  function drawWindow(g, x, gy, day, hud) {
    const { ctx } = g;
    const step = Math.round(day * 8);
    const y = gy - 300;
    g.blit(g.sprite(`window|${step}`, -WINDOW_R - 28, -WINDOW_R - 28, WINDOW_R + 28, WINDOW_R + 28, (c) => greatWindow(c, g.kit.K, step / 8)), x, y);
    const o = hud && hud.objective;
    const zone = list(layout.mission && layout.mission.zones)[0];
    const total = zone && zone.lock && num(zone.lock.seconds);
    const hours = 6 * (total > 0 && o && typeof o.timeLeft === 'number' ? 1 - o.timeLeft / total : 1);
    g.blitRot(g.sprite('window|hour', -16, -104, 16, 22, (c) => windowHand(c, g.kit.K, 98, 9)), x, y, (-hours / 12) * Math.PI * 2);
    g.blitRot(g.sprite('window|minute', -12, -146, 12, 22, (c) => windowHand(c, g.kit.K, 140, 6.4)), x, y, -hours * Math.PI * 2);
    const beam = g.sprite('windowbeam', -420, 0, 420, 480, (c) => {
      for (const [w0, w1, a] of [[176, 400, 0.13], [140, 310, 0.13], [80, 190, 0.16]]) { const l = c.createLinearGradient(0, 0, 0, 470); l.addColorStop(0, `rgba(255,232,190,${a * 1.4})`); l.addColorStop(1, `rgba(255,214,150,${a * 0.4})`); c.fillStyle = l; c.beginPath(); c.moveTo(-w0, 0); c.lineTo(w0, 0); c.lineTo(w1, 470); c.lineTo(-w1, 470); c.closePath(); c.fill(); }
    });
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.06 + 0.8 * day;
    g.blit(beam, x, y + 6);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  const platformsOf = (mission) => list(mission && mission.platforms).filter((p) => p && p.w > 0 && !p.earth); // earth is part of a hill

  return {
    /** The bell rang. */
    toll() { bellT = 0; },
    bellPosition(mission) {
      const ex = num(mission && mission.end && mission.end.x, 0);
      const gy = num(mission && mission.groundY, 600);
      const { hangs } = placeOf(mission);
      if (hangs) return { x: ex + hangs.bell[0], y: gy + hangs.bell[1] };
      return { x: ex - 20, y: gy - 303 }; // the middle of the bell, allowing for the tower's lean
    },
    drawGate,
    drawLedge,
    drawWard,

    /** What gives light here by itself, [x, y, how far], for where it is dark (machines.js): lanterns, whatever glows, and the lamps in the roof. */
    lamps(mission, left, right) {
      const lay = layoutFor(mission);
      const gy = num(mission.groundY, 600);
      const all = lay.back.flatMap((d) => (d.x < left || d.x > right ? [] : d.kind === 'lantern' ? [[d.x + LAMP[0], gy + LAMP[1], 180]] : d.kind === 'glowcaps' ? [[d.x, gy - 40, 140]] : []));
      if (mission.roof) for (let i = Math.floor(left / ROOF_TILE.step); i * ROOF_TILE.step < right; i++) if (roofPiece(i, lay.seed) === 1) all.push([i * ROOF_TILE.step + 300, gy - mission.roof + 32, 200]);
      return all;
    },

    /** Small jobs that bake everything a mission's scenery is made of, for the renderer's prepare(). */
    warm(g, mission) {
      const lay = layoutFor(mission);
      const { place } = lay;
      const jobs = [...warmGround(g, mission), ...(mission && mission.roof ? warmRoof(g) : [])];
      const gy = num(mission && mission.groundY, 600);
      if (place.curios) for (let i = 0; i < CURIOS.length; i++) jobs.push(() => curioSprite(g, i));
      for (const kind of Object.keys(lay.place.front)) for (let v = 0; v < 3; v++) jobs.push(() => growthSprite(g, kind, v));
      const met = new Set();
      for (const d of lay.back) { const key = d.words || `${d.kind}${d.v}`; if (!met.has(key)) { met.add(key); jobs.push(() => { const s = scenerySprite(g, d); if (d.kind !== 'tree') shadeOf(g, s, d.what.tall); }); } }
      for (const p of platformsOf(mission)) {
        const w = size(p.w, 4000);
        if (p.hangs) { jobs.push(() => { rockSprite(g, w, size(num(p.h, 22), 2000)); }); continue; }
        if (p.oneWay === false) { jobs.push(() => shadeOf(g, blockSprite(g, place, w, size(num(p.h, 22), 2000)))); continue; }
        jobs.push(() => deckSprite(g, place, w, deckVariant(p)));
        const h = Math.round(gy - num(p.y));
        if (h > 40) for (const [, braces] of postsOf(w)) jobs.push(() => shadeOf(g, postSprite(g, place, size(h, 2000), braces), true));
      }
      jobs.push(() => shadeOf(g, gateParts(g, lay.place).pillars, true), () => veilSprite(g, 0), () => veilSprite(g, 1), () => { moteSprite(g); lampSprite(g); dustSprite(g); });
      if (place.hangs && mission.end) jobs.push(() => shadeOf(g, hangerSprite(g, place), true), () => bellSprite(g));
      else if (mission && mission.end) jobs.push(() => shadeOf(g, towerSprite(g), true), () => bellSprite(g), () => { for (let f = 0; f < 3; f++) for (const dir of [-1, 1]) birdSprite(g, f, dir); });
      jobs.push(...warmRamps(g, mission, () => gy));
      return [...jobs, ...warmGraves(g, mission)];
    },

    /** Everything behind the characters, up to and including the ground. */
    draw(g, view, cam, dt, day = 1) {
      const { ctx } = g;
      const mission = view.mission || {};
      const lay = layoutFor(view.mission);
      const gy = num(mission.groundY, 600);
      const left = cam.x - MARGIN;
      const right = cam.x + SEEN_W + MARGIN;
      const { place } = lay;
      bellT += dt;
      const shades = []; // [shadow sprite, x]: what stands here throws them on the turf, once the turf is there

      // the bell tower at the end of the mission
      if (mission.end && typeof mission.end.x === 'number' && mission.end.x > left - 60 && mission.end.x < right + 60) {
        if (place.hangs) drawHanging(g, mission.end.x, gy, place); else drawTower(g, mission.end.x, gy);
        shades.push([shadeOf(g, place.hangs ? hangerSprite(g, place) : towerSprite(g), true), mission.end.x]);
      }

      if (mission.roof) drawRoof(g, cam.x, gy - mission.roof, lay.seed);
      if (mission.decor && mission.decor.hole) drawHole(g, mission.decor.hole, gy, mission.roof, day);
      if (mission.decor && mission.decor.window) drawWindow(g, mission.decor.window, gy, day, view.hud);

      // headstones and friends
      const lit = g.kit.K.level.air.glow > 0;
      for (const d of lay.back) {
        if (d.x < left || d.x > right) continue;
        const s = scenerySprite(g, d);
        g.blit(s, d.x, gy + 2);
        if (d.kind !== 'tree') shades.push([shadeOf(g, s, d.what.tall), d.x]); // (twigs would only scribble on the grass)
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
        shades.push([shadeOf(g, gateParts(g, lay.place).pillars, true), gx]);
        if (st.open < 1) drawWard(g, gx, gy, mission.roof ? Math.max(cam.y - 40, gy - mission.roof) : cam.y - 40, 1 - st.open);
      }

      drawRamps(g, mission, left, right, () => gy);

      // the posts of the ledges, then the ledges, and the masonry
      const plats = platformsOf(mission).filter((p) => p.x + p.w >= left && p.x <= right);
      for (const p of plats) {
        const h = Math.round(gy - num(p.y));
        if (p.oneWay === false || !(h > 40)) continue;
        for (const [px, braces] of postsOf(size(p.w, 4000))) {
          const s = postSprite(g, place, size(h, 2000), braces);
          g.blit(s, p.x + px, gy + 2);
          shades.push([shadeOf(g, s, true), p.x + px]);
        }
      }
      for (const p of plats) {
        const w = size(p.w, 4000);
        if (p.oneWay !== false) { g.blit(deckSprite(g, place, w, deckVariant(p)), p.x, p.y); continue; }
        const h = size(num(p.h, 22), 2000);
        if (p.hangs) { g.blit(rockSprite(g, w, h), p.x, p.y + h); continue; }
        const s = blockSprite(g, place, w, h);
        g.blit(s, p.x, p.y + h);
        if (Math.abs(p.y + h - gy) < 3) shades.push([shadeOf(g, s), p.x]);
      }

      drawGround(g, cam.x, gy, lay.seed, mission);
      ctx.globalAlpha = lit ? 0.5 : 0.8; // softer than the shadows of whatever moves
      for (const [s, x] of shades) g.blitK(s, x, gy + 2, s.up);
      ctx.globalAlpha = 1;

      // something somebody lost, down in the soil; then what grows in the grass
      if (place.curios) for (let i = Math.floor(left / CURIO_CELL); i * CURIO_CELL < right; i++) {
        const r = hash2(i, lay.seed + 401);
        if (r % 4 !== 0) g.blit(curioSprite(g, (((i + lay.seed) % CURIOS.length) + CURIOS.length) % CURIOS.length), i * CURIO_CELL + 60 + ((r >>> 8) % (CURIO_CELL - 120)), gy + 54 + ((r >>> 20) % 26));
      }
      for (const d of lay.front) if (d.x > left && d.x < right) g.blit(growthSprite(g, d.kind, d.v), d.x, gy + d.dy);
    },
  };
}
