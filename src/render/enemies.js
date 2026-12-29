// Enemies, per frame: picks a baked pose for each EnemyView (state, movement, id), lays its shadow, blits it, then adds
// what goes over it: the light of a status, health bars, tells and stun stars.
//
// The body pass is one drawImage per enemy with no other canvas state touched, which is what lets 150 of them fit in
// the frame budget; only a figure with something wrong with it costs a second one. Every pose is painted twice, once for
// each way it can face, so that the light (and his tattoo) stays the right way round, and trimmed to what it paints.
//
// Poses live in sets: one set per size and kind of elite. The ordinary one is kept in the sprite cache for good. A
// champion is bigger, a split elite's copies are smaller and an elite is dressed for it, once for each modifier: their sets are dropped once
// nobody has used them for a while.

import { ENEMIES, FACTIONS } from '../data/enemies.js';
import { TUNING } from '../data/tuning.js';
import { ENEMY, SPAWN_TIME } from '../shared/contracts.js';
import { ARTS, ENEMY_ART, PILE } from './enemy-art.js';
import { aura, barCrown, barFill, barFrame, dress, earth, eliteStud, ice, mote, shaft, stripes, tick, veil, wasp } from './art/marks.js';
import { bang, bubble, flame, smallStar, snow, zap } from './bits.js';
import { bake, makeCanvas } from './sprites.js';
import { lump } from './art/roof.js';
import { door } from './art/soldier.js';
import { musterOf } from './traps.js';
import { dart, mineCart } from './weapon-art.js';
import { clamp, clamp01, easeOut, easeOutBack, frac, hash2, idNum, list, num, table } from './util.js';

const FLASH_TIME = 0.09;
const FLASH_REST = 0.3; // from one flash to the next, at least: something hit ten times a second is still to be seen
const FUSE_TIME = ENEMIES[ENEMY.BURSTER].fuse;
const DIVE_TIME = ENEMIES[ENEMY.FLYER].diveTime;
const BOSS = ENEMIES[ENEMY.SEXTON];
/** Which of the pictures of him at a rope it is, `t` seconds into that: he is all the way down when it rings. */
export const tug = (t) => { const d = Math.min(...BOSS.pulls.map((at) => Math.abs(t - at))); return d < 0.13 ? 2 : d < 0.24 ? 1 : 0; };
const PIT_BOSS = ENEMIES[ENEMY.PITBOSS];
const CLOCK = ENEMIES[ENEMY.ESCAPEMENT];
const FOUND = ENEMIES[ENEMY.BELLFOUNDER];
/** How far over its floor the beam is that the Great Escapement goes along (the top of the works in tower.js has one there), and where its hands are over its feet. */
export const BEAM = 448;
const HANDS = 226;
const HANG_TIME = FACTIONS.warren.climbs.tell;
/** Off the ground and staying there, or on the way down again: nothing for a shadow to fall from. */
const ALOFT = new Set(['cling', 'hang', 'leap', 'drop', 'swing']);
/** Whose wind-up has a mark over it. A brute's always has. */
const TELLS = new Set(['shooter', 'support', 'flyer', 'hound', 'ghost', 'coat', 'musicbox', 'balloon', 'ballista']);
const DIG_TIME = ENEMIES[ENEMY.THIEF].dig;
const BOX = ENEMIES[ENEMY.MUSICBOX];
const SIEGE_BOW = ENEMIES[ENEMY.BALLISTA];
/** Not there to be hit, or not there at all: what each kind that hides is doing while it does (the simulation's own list). */
const hidden = (e) => { const def = ENEMIES[e.type]; return !!(def && def.hides && def.hides.includes(e.state)); };

// What a figure is dressed as (3 bits in a set's key): nothing, an elite of some kind, or a shielded one with no shield.
const SKIN = table({ shielded: 1, molten: 2, splitting: 3, hasted: 4, leeching: 5 });
const SKIN_NAME = [null, 'shielded', 'molten', 'splitting', 'hasted', 'leeching', 'shielded'];
const SPENT = 6;
/** One with two modifiers is dressed for one over the other: what is painted on the figure first, what it holds last. By skin. */
const LAYER = [0, 5, 1, 2, 3, 4, 5];
const skinOf = (e, mod) => { const skin = SKIN[mod] || 0; return skin === SKIN.shielded && e.shield !== true ? SPENT : skin; };

// A shooter's bow is baked at nine elevations, 15 degrees apart, from 60 down to 60 up (4 bits in the sprite key).
const AIM_STEP = Math.PI / 12;
const AIM_LEVEL = 4;

// Sizes are baked in steps of 5%. A pose is never baked larger than MAX_SPRITE_PX device pixels; past that (the
// champion on a dense screen) it is baked as large as allowed and stretched the rest of the way.
const SIZE_STEP = 0.05;
const SIZE_ONE = 20;
const PLAIN = SIZE_ONE * 64; // the key of the ordinary set
const SIZE_MIN = 8; // 0.4
const SIZE_MAX = 50; // 2.5
const MAX_SPRITE_PX = 140000;
const SET_KEEP = 20; // seconds a set of poses outlives the last enemy drawn from it

/** Whether an ordinary enemy has a health bar over it: once it is hurt, to show what the blow was worth; and an old hand always, to be known by. */
export const hasBar = (e) => e.old === true || (num(e.hp, 1) < 1 && num(e.hp) > 0);

const stepOf = (sc) => (typeof sc === 'number' && sc > 0 && sc !== 1 ? clamp(Math.round(sc / SIZE_STEP), SIZE_MIN, SIZE_MAX) : SIZE_ONE);

// ---- baking ------------------------------------------------------------------------------------------------------

/**
 * The box a pose really paints in, in its own units, facing left: found once by painting it small, without its textures
 * and its light, on a canvas kept in ordinary memory, where looking at the pixels costs nothing.
 */
const bounds = new Map();
const LOOK = 0.5; // pixels per unit
let sheet = null;
function boundsOf(k, f, a, kit) {
  const key = (k * 32 + f) * 16 + a;
  let b = bounds.get(key);
  if (b) return b;
  const [x0, y0, x1, y1] = ENEMY_ART[k].box;
  const w = Math.ceil((x1 - x0) * LOOK);
  const h = Math.ceil((y1 - y0) * LOOK);
  if (!sheet) {
    const side = Math.max(...ENEMY_ART.map(({ box }) => Math.max(box[2] - box[0], box[3] - box[1])));
    sheet = makeCanvas(side * LOOK, side * LOOK).getContext('2d', { willReadFrequently: true });
    sheet.createPattern = () => ({ setTransform() {} }); // no textures: they never reach past an outline
  }
  const plain = (K) => ({ ...K, light: { ...K.light, rim: null, bounce: null, cast: { ...K.light.cast, alpha: 0 } } });
  sheet.setTransform(1, 0, 0, 1, 0, 0);
  sheet.clearRect(0, 0, w, h);
  sheet.save();
  sheet.setTransform(LOOK, 0, 0, LOOK, -x0 * LOOK, -y0 * LOOK);
  ENEMY_ART[k].draw(sheet, f, (a - AIM_LEVEL) * AIM_STEP, { K: plain(kit.K), KF: plain(kit.KF), KBIG: plain(kit.KBIG) });
  sheet.restore();
  const px = sheet.getImageData(0, 0, w, h).data;
  let l = w; let r = -1; let t = h; let low = -1;
  for (let i = 3, y = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) if (px[i] > 5) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; low = y; }
  }
  b = r < 0 ? [0, 0, 1, 1] : [x0 + l / LOOK - 1, y0 + t / LOOK - 1, x0 + (r + 1) / LOOK + 1, y0 + (low + 1) / LOOK + 1];
  bounds.set(key, b);
  return b;
}

/**
 * One pose as a sprite, from the set `z`: art `k`, frame `f`, aim step `a`, facing right or left. Painted art is painted
 * again for the other facing. Each sprite carries `dens`, the device pixels per unit it was baked at, `up`, how far it
 * must be stretched to reach its drawn size (1 for almost everything), and `plain`, the figure undressed, which keeps
 * its shadow and its veils.
 */
function sprite(z, k, f, a, right) {
  const key = ((k * 32 + f) * 16 + a) * 2 + right;
  let s = z.map.get(key);
  if (s) return s;
  const art = ENEMY_ART[k];
  const lent = z.lent.get(k);
  if (z.base) s = dress(sprite(z.base, k, f, a, right), SKIN_NAME[z.skin], z.skin === SPENT, art, z.kit.KF, right === 1);
  else if (lent) { // the mission's champion is one of these, only larger: the same picture, drawn smaller
    const b = sprite(lent, k, f, a, right);
    s = { img: b.img, ox: b.ox, oy: b.oy, w: b.w, h: b.h, dens: b.dens, up: z.S / b.dens, plain: b };
  } else {
    const [x0, y0, x1, y1] = boundsOf(k, f, a, z.kit);
    const dens = Math.min(z.S, Math.sqrt(MAX_SPRITE_PX / ((x1 - x0) * (y1 - y0))));
    s = bake(dens, right ? -x1 : x0, y0, right ? -x0 : x1, y1, (c) => {
      c.lineJoin = 'round';
      if (right) c.scale(-1, 1);
      art.draw(c, f, (a - AIM_LEVEL) * AIM_STEP, z.kit);
    });
    s.dens = dens;
    s.up = z.S / dens;
    s.plain = s;
  }
  z.map.set(key, s);
  return s;
}

/** Which baked elevation fits a shooter's line of fire (world radians), given the way it faces. */
function aimStep(aim, right) {
  if (!(aim > -1e6 && aim < 1e6)) return AIM_LEVEL; // not a usable number: bow level
  let rot = right ? -aim : aim - Math.PI; // how far the bow is raised above straight ahead
  rot = Math.atan2(Math.sin(rot), Math.cos(rot));
  if (rot > Math.PI / 2) rot = Math.PI - rot; // a line of fire behind its back: keep the elevation
  else if (rot < -Math.PI / 2) rot = -Math.PI - rot;
  return clamp(Math.round(rot / AIM_STEP), -AIM_LEVEL, AIM_LEVEL) + AIM_LEVEL;
}

/** A key going round too fast to be read: what is seen of one that is wound as far as it goes. */
const spinner = (g) => g.sprite('ov|spinner', -9, -9, 9, 9, (c) => { const { K } = g.kit; for (let i = 0; i < 4; i++) { c.save(); c.rotate((i / 4) * Math.PI); c.globalAlpha = 0.35 + 0.18 * i; c.fillStyle = K.pal.brass; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(0, d * 4, 2.4, 3.6, 0, 0, Math.PI * 2); c.fill(); } c.restore(); } });

/** What has come down round the Pit Boss, and is in no hurry to let go. */
const rubbleOf = (g) => g.sprite('ov|rubble', -80, -62, 80, 14, (c) => { for (let i = 0; i < 11; i++) { const p = i / 10 - 0.5; c.save(); c.translate(p * 118, -14 + Math.abs(p) * 16 - (i % 2) * 12); lump(c, g.kit.K, 40 - Math.abs(p) * 26, 60 + i, (i % 3) / 2); c.restore(); } });
/** One of his own carts, which has stopped because he was there. */
const cartOver = (g, right) => g.sprite(`ov|cartover|${right}`, -64, -76, 64, 12, (c) => { if (right) c.scale(-1, 1); c.translate(-16, -28); c.rotate(0.62); c.scale(1.3, 1.3); mineCart(c, g.kit.KF); });
/** What one in five of the Standing Army carries in front of him, either way round (it has a number on it). */
const doorOf = (g, right, down) => g.sprite(`ov|door|${right}|${down}`, -30, -66, 30, 6, (c) => { c.scale(0.88, 0.88); c.rotate(down ? 0.2 : right ? 0.03 : -0.03); if (right) c.translate(3, 0); door(c, g.kit.KF); });

// ---- which picture -------------------------------------------------------------------------------------------------

/** Which of the four looks a rusher has (and the pile it leaves, and what gets up out of that): two in five are the plain one. */
const lookOf = (id) => ((id % 5) + 5) % 5 % 4;

/** Which picture somebody of this faction gets: `arts` is its row of ARTS. Exported for its test. */
export function artOf(arts, e, id) {
  const its = arts[e.type];
  if (!its) return arts.rusher[lookOf(id)]; // anything not drawn yet
  switch (e.type) {
    case ENEMY.RUSHER: return its[lookOf(id)];
    case ENEMY.FLYER: return its.length > 1 && (id & 3) === 1 ? its[1] : its[0]; // one crow in four came prepared
    case ENEMY.THIEF: return its[num(e.bag) > 0 ? 1 : 0];
    case ENEMY.ESCAPEMENT: return its[num(e.broken)]; // one for each lot of parts it may have lost
    case ENEMY.PITBOSS: return its[num(e.broken) & 1]; // with a prop, or having broken it
    case ENEMY.BELLFOUNDER: return its[num(e.broken) === 1 ? 1 : 0]; // (until he is up on his hoist nothing of his can be broken, and all of it counts as gone)
    default: return its[0];
  }
}
const artsOf = (mission) => ARTS[mission && mission.faction] || ARTS.risen;
/** The arts a kind needs, for baking ahead: a rusher may leave a pile, and a boss who has lost parts will not get them back. */
const needs = (arts, type, broken = 0) => [...(type === ENEMY.ESCAPEMENT ? arts[type].slice(broken, broken + 1) : arts[type] || []), ...(type === ENEMY.RUSHER && arts.pile ? arts.pile : [])];

/** Walk cycle driven by distance, so feet do not slide; `id` de-synchronises the crowd. A bigger body takes longer strides. */
const stride = (e, id, len, n) => Math.floor(frac((num(e.facing, -1) * num(e.x)) / len + id * 0.37) * n) % n;
/** Standing about: mostly still, and now and then the other thing it does. */
const idle = (g, st, id, F) => F.IDLE + (st !== 'frozen' && frac(g.t * 0.31 + id * 0.37) < 0.3 ? 1 : 0);

/** Which of its frames somebody is in. Exported for its test. */
export function frameOf(g, k, e, id, sc) {
  const st = e.state;
  const stT = num(e.stateT);
  const still = Math.abs(num(e.vx)) < 6 || st === 'frozen';
  const { as, F, stride: len } = ENEMY_ART[k];
  const step = (n) => stride(e, id, len * sc, n);
  /** How far into `time` it is, as one of `n` frames. */
  const part = (time, n) => clamp(Math.floor((stT / time) * n), 0, n - 1);
  const rising = stT < SPAWN_TIME * 0.55 ? 0 : 1;
  switch (as) {
    case 'shooter':
      if (st === 'spawn') return F.RISE + rising;
      if (st === 'windup') return stT < 0.14 ? F.DRAW1 : F.DRAW2;
      if (st === 'attack') return F.LOOSE;
      if (st === 'stun') return F.STUN;
      return still ? idle(g, st, id, F) : F.WALK + step(F.WALK_N);
    case 'flyer':
      if (st === 'stun') return F.STUN + (Math.floor(g.t * 9 + id) % F.STUN_N);
      if (st === 'frozen') return F.FLAP + 1;
      if (st === 'windup') return F.REAR;
      if (st === 'attack' || st === 'charge') return F.DIVE + part(DIVE_TIME, F.DIVE_N); // the swoop is an arc: down, through, up
      return F.FLAP + (Math.floor((g.t * 3.4 + id * 0.37) * F.FLAP_N) % F.FLAP_N);
    case 'burster':
      if (st === 'stun') return F.STUN;
      if (st === 'fuse') return F.FUSE + part(FUSE_TIME, F.FUSE_N);
      return still || st === 'spawn' ? F.IDLE : F.RUN + step(F.RUN_N);
    case 'brute':
      if (st === 'windup') return F.WIND + clamp(Math.floor(stT * 9), 0, F.WIND_N - 1);
      if (st === 'charge') return F.CHARGE + stride(e, id, 110 * sc, F.CHARGE_N);
      if (st === 'attack') return F.SLAM + (stT < 0.1 ? 0 : 1);
      if (st === 'stun') return F.STUN;
      return still || st === 'spawn' ? F.IDLE : F.WALK + step(F.WALK_N);
    case 'sexton':
      if (st === 'windup') return F.WIND + part(BOSS.windup / 1.4, F.WIND_N);
      if (st === 'attack') return F.SWEEP + (stT < 0.12 ? 0 : 1);
      if (st === 'throw') return F.THROW + (stT < BOSS.throwAt * 0.45 ? 0 : stT < BOSS.throwAt * 0.92 ? 1 : stT < BOSS.throwAt + 0.14 ? 2 : 3);
      if (st === 'ring') return F.RING + [0, 2, 1, 2][Math.floor(stT * 9) % 4];
      if (st === 'pull') return F.PULL + tug(stT);
      if (st === 'under') return stT < BOSS.sink ? F.THROW + (Math.floor(stT * 9) & 1) : F.UNDER + (Math.floor(g.t * 9) & 1);
      if (st === 'fuse') return F.FUSE + (Math.floor(g.t * 18) & 1);
      if (st === 'stun') return e.caught === 'bell' ? F.RUNG + (Math.floor(g.t * 7) & 1) : F.STUN;
      return still || st === 'spawn' ? idle(g, st, id, F) : F.WALK + step(F.WALK_N);
    case 'pitboss':
      if (st === 'windup') return F.WIND + part(PIT_BOSS.windup / 1.3, F.WIND_N);
      if (st === 'attack') return F.SLAM + (stT < 0.1 ? 0 : 1);
      if (st === 'wrench') return F.WRENCH + (Math.floor(stT * 7) & 1);
      if (st === 'cart') return F.CART + (stT < PIT_BOSS.cartAt - 0.06 || stT > PIT_BOSS.cartAt + 0.25 ? 0 : 1);
      if (st === 'whistle') return F.WHISTLE + (stT > PIT_BOSS.whistleAt * 0.4 ? Math.floor(stT * 14) & 1 : 0);
      if (st === 'leap') return stT < PIT_BOSS.crouch ? F.CROUCH : F.LEAP;
      if (st === 'cling') return F.CLING + stride(e, id, 120, F.CLING_N);
      if (st === 'hang') return F.HANG + (stT < PIT_BOSS.hang * 0.55 ? 0 : 1);
      if (st === 'drop') return F.DROP;
      if (st === 'stun') return F.STUN;
      return still || st === 'spawn' ? idle(g, st, id, F) : F.WALK + step(F.WALK_N);
    case 'escapement':
      if (st === 'windup') return F.WIND + part(CLOCK.windup / 1.3, F.WIND_N);
      if (st === 'attack') return F.SWEEP + (stT < 0.14 ? 0 : 1);
      if (st === 'strike') return F.STRIKE + (stT > CLOCK.strikeAt * 0.8 && frac((stT - CLOCK.strikeAt) / CLOCK.beat + 0.1) < 0.45 ? 1 : 0);
      if (st === 'reach') return F.REACH + (stT < CLOCK.grip * 0.45 ? 0 : 1);
      if (st === 'swing') return F.SWING + clamp(Math.round(2 + 2 * Math.cos(Math.PI * Math.min(1, stT / CLOCK.swingTime))), 0, F.SWING_N - 1);
      if (st === 'chime') return F.CHIME + (stT < CLOCK.chimeAt * 0.8 ? 0 : stT < CLOCK.chimeAt + CLOCK.tock * 0.8 ? 1 : 2);
      if (st === 'stun') return F.STUN;
      return still || st === 'spawn' ? idle(g, st, id, F) : F.WALK + step(F.WALK_N);
    case 'bellfounder':
      if (st === 'windup') return F.WIND + part(FOUND.windup / 1.3, F.WIND_N);
      if (st === 'attack') return F.SWEEP + (stT < 0.12 ? 0 : 1);
      if (st === 'pour') return F.POUR + (stT < FOUND.pourAt * 0.4 ? 0 : stT < FOUND.pourAt * 0.9 ? 1 : stT < FOUND.pourAt + 0.35 ? 2 : 3);
      if (st === 'peal') return F.PEAL + (stT < FOUND.pealAt * 0.8 ? 0 : 1 + (Math.floor(stT / FOUND.peal) & 1));
      if (st === 'muster') return F.MUSTER + (stT < FOUND.musterAt * 0.8 ? 0 : 1);
      if (st === 'tip') return stT < FOUND.tipAt * 0.4 ? F.POUR : stT < FOUND.tipAt ? F.POUR + 1 : F.PEAL;
      if (st === 'stun') return F.STUN + (Math.floor(g.t * 7) & 1);
      return still || st === 'spawn' ? idle(g, st, id, F) : F.WALK + step(F.WALK_N);
    case 'support':
      if (st === 'spawn') return F.RISE + rising;
      if (st === 'windup') return F.READ + (stT < 0.3 ? 0 : 1);
      if (st === 'attack') return F.CALL;
      if (st === 'stun') return F.STUN;
      return still ? idle(g, st, id, F) : F.WALK + step(F.WALK_N);
    case 'thief':
      if (st === 'spawn') return F.RISE + rising;
      if (st === 'dig') return F.DIG + (Math.floor(stT * 9) & 1);
      if (st === 'stun') return F.STUN;
      return still ? idle(g, st, id, F) : F.RUN + step(F.RUN_N);
    case 'hound':
      if (st === 'spawn') return F.RISE + rising;
      if (st === 'windup') return F.CROUCH;
      if (st === 'attack') return F.SPRING + (stT < 0.3 ? 0 : 1);
      if (st === 'stun') return F.STUN;
      return still ? idle(g, st, id, F) : F.RUN + step(F.RUN_N);
    case 'ghost':
      if (st === 'windup') return F.DRAW + (stT < 0.35 ? 0 : 1);
      if (st === 'attack') return F.SAY + (Math.floor(stT * 14) & 1);
      if (st === 'stun') return F.STUN;
      if (st === 'move') return F.SULK + (Math.floor(g.t * 2.6 + id) & 1);
      return F.FLOAT + (Math.floor(g.t * 3 + id) % F.FLOAT_N);
    case 'coat':
      if (st === 'spawn') return F.RISE + rising;
      if (st === 'windup') return F.WIND + (stT < 0.25 ? 0 : 1);
      if (st === 'attack') return F.SWING + (stT < 0.1 ? 0 : 1);
      if (st === 'stun') return F.STUN;
      return still ? idle(g, st, id, F) : F.WALK + step(F.WALK_N);
    case 'trolley':
      if (st === 'turn') return F.TURN + (stT < 0.3 ? 0 : 1);
      if (st === 'stun') return F.STUN;
      return F.ROLL + step(F.ROLL_N);
    case 'musicbox':
      if (st === 'windup') return F.OPEN + part(BOX.tell, F.OPEN_N);
      if (st === 'play') return F.PLAY + (Math.floor((stT / BOX.bar) * 2) % F.PLAY_N);
      if (st === 'stun') return F.STUN;
      return still || st === 'spawn' ? F.IDLE : F.WALK + step(F.WALK_N);
    case 'balloon':
      if (st === 'windup') return F.HOLD;
      if (st === 'attack') return F.DROP;
      if (st === 'stun') return F.STUN;
      return F.DRIFT + (st === 'frozen' ? 0 : Math.floor(g.t * 1.7 + id) % F.DRIFT_N);
    case 'ballista':
      if (st === 'windup') return F.WIND + (stT >= SIEGE_BOW.tell - SIEGE_BOW.sets ? 2 : Math.floor(stT * 5) & 1);
      if (st === 'attack') return F.LOOSE;
      if (st === 'stun') return F.STUN;
      return still || st === 'spawn' ? F.IDLE : F.WALK + step(F.WALK_N);
    case 'pile': // breathes; rattles before it gets back up
      return lookOf(id) * PILE.FRAMES + (stT > 1.4 ? PILE.RATTLE + (Math.floor(g.t * 11 + id) & 1) : frac(g.t * 0.6 + id * 0.37) < 0.45 ? 1 : 0);
    default:
      if (st === 'spawn') return F.RISE + rising;
      if (st === 'windup') return F.WINDUP;
      if (st === 'attack') return stT < 0.08 ? F.SWING : F.HIT;
      if (st === 'stun') return F.STUN;
      if (F.CLIMB !== undefined) {
        if (st === 'climb') return F.CLIMB + (Math.floor(g.t * 9 + id) & 3);
        if (st === 'cling') return F.CLING + stride(e, id, 44 * sc, F.CLING_N);
        if (st === 'hang') return F.HANG + (stT < HANG_TIME * 0.6 ? 0 : 1);
      }
      return still ? idle(g, st, id, F) : F.RUN + step(F.RUN_N);
  }
}

// ---- the layer -----------------------------------------------------------------------------------------------------

const TRICKLE_MS = 1.2; // what baking ahead may cost a frame of play, on average
const clock = () => (typeof performance !== 'undefined' ? performance.now() : 0);
const NEVER = -1e7; // far off any canvas
const WOUND_FROM = 0.4; // how far one of the Clockwork Host is wound before it shows
const GRASS = 23; // how far the ground comes toward us before it is cut away

/** @param {{prewarm?: boolean}} [options] prewarm: when a kind turns up that has not been baked, bake the rest of its poses a few a frame (the game does; the gallery's close-ups do not) */
export function createEnemies(options = {}) {
  const rows = [[], [], [], [], []]; // back to front: brutes and engines, three depth rows of walkers, flyers
  const picks = []; // one record per enemy drawn this frame, used again every frame
  let used = 0;
  const champions = [];
  let arts = ARTS.risen; // whose pictures: the faction of the mission that is being drawn
  const sets = new Map(); // (size step * 8 + the skin under it) * 8 + skin -> { q, skin, base, S, sc, kit, map, lent, seen }: `lent`, the set that some arts borrow their poses from
  const shields = new Map(); // id -> true for every shielded elite seen with its shield up: a break shows once
  const lit = new Map(); // id -> when it last began to flash
  const feet = new Map(); // id -> { y, at, still }: where a walker last stood, since a view does not say who is in the air
  let owner = null; // the sprite cache `sets` belongs to: a new pixel scale or light starts over
  const known = new Set(); // the kinds (and sizes) that are baked, or are being
  const todo = []; // jobs left for the trickle
  let owed = 0; // ms the trickle is ahead of its allowance
  let lastT = 0;

  function claim(g) {
    if (owner === g.cache) return;
    owner = g.cache;
    sets.clear();
    known.clear();
    todo.length = 0;
  }

  function setFor(g, q, skin, under = 0) {
    const key = (q * 8 + under) * 8 + skin;
    let z = sets.get(key);
    if (!z) {
      z = { q, skin, base: skin ? setFor(g, q, under) : null, S: g.S * q * SIZE_STEP, sc: q * SIZE_STEP, kit: g.kit, map: key === PLAIN ? g.cache : new Map(), lent: new Map(), seen: Infinity };
      sets.set(key, z);
    }
    return z;
  }

  /** One small job for every pose (and its shadow) that a kind of enemy can strike at a size, both ways round. None, if they have been handed out. */
  function jobs(g, type, scale, broken) {
    const q = stepOf(scale);
    const out = [];
    const what = `${needs(arts, type, broken)}|${q}`;
    if (known.has(what)) return out;
    known.add(what);
    for (const k of needs(arts, type, broken)) {
      const art = ENEMY_ART[k];
      for (let f = 0; f < art.frames; f++) {
        if (art.spare && art.spare.includes(f)) continue;
        const aimed = art.aimed && f >= art.aimed[0] && f <= art.aimed[1];
        for (let a = aimed ? 0 : AIM_LEVEL; a <= (aimed ? AIM_LEVEL * 2 : AIM_LEVEL); a++) {
          for (let right = 0; right < 2; right++) out.push(() => { const s = sprite(setFor(g, q, 0), k, f, a, right); if (!art.flies && !s.plain.shade) g.shadow(s.plain, NEVER, 0, art.foot); });
        }
      }
    }
    return out;
  }

  /**
   * What warm() did not foresee, or a change of the window's size threw away, is baked from when its kind is first seen:
   * one pose, and then none for as many frames as it takes to have cost each of them TRICKLE_MS.
   */
  function trickle() {
    owed = Math.max(0, owed - TRICKLE_MS);
    if (owed > 0 || !todo.length) return;
    const t0 = clock();
    todo.pop()();
    owed = clock() - t0;
  }

  /** The ground a walker's shadow falls on: where it stands, or last stood. */
  function standing(id, y, dt) {
    let w = feet.get(id);
    if (!w) feet.set(id, (w = { y, at: y, still: 0 }));
    else if (dt > 0) {
      w.still = Math.abs(y - w.y) / dt < 12 ? w.still + dt : 0;
      if (w.still > 0.03) w.at = y;
      w.y = y;
    }
    return w.at;
  }

  // ---- before the bodies ----

  /** Everything the passes need to know about one enemy, worked out once. */
  function pick(g, e, dy, dt) {
    const o = picks[used] || (picks[used] = {});
    used++;
    const id = idNum(e.id);
    const k = artOf(arts, e, id);
    const art = ENEMY_ART[k];
    const st = e.state;
    let skin = skinOf(e, e.elite);
    let under = skinOf(e, e.elite2);
    if (LAYER[under] > LAYER[skin]) [skin, under] = [under, skin];
    const z = setFor(g, stepOf(e.scale), skin, under);
    if (z.q !== SIZE_ONE && (e.old === true || (e.scale < 1 && skin === 0 && under === 0))) z.lent.set(k, setFor(g, SIZE_ONE, 0)); // the same picture as the rest of them, drawn a little larger, or smaller
    for (let b = z; b; b = b.base) b.seen = g.t;
    if (options.prewarm && (z.q === SIZE_ONE || e.champion === true)) for (const job of jobs(g, e.type, e.scale, e.broken)) todo.push(job);
    const right = num(e.facing, num(e.vx) > 0 ? 1 : -1) > 0 ? 1 : 0;
    const a = art.aimed && (st === 'windup' || st === 'attack') ? aimStep(e.aim, right) : AIM_LEVEL;
    o.e = e; o.id = id; o.k = k; o.art = art; o.skin = skin; o.under = under; o.sc = z.sc; o.right = right; o.dy = dy;
    o.s = sprite(z, k, frameOf(g, k, e, id, z.sc), a, right);
    o.door = art.door === true && e.shield === true && !e.elite;
    // on whole device pixels, so that what is laid over a figure sits exactly on it
    o.x = Math.round(num(e.x) * g.S) / g.S;
    o.y = Math.round((num(e.y) + dy) * g.S) / g.S;
    o.rise = st === 'spawn' && num(e.stateT) < SPAWN_TIME ? clamp01(num(e.stateT) / SPAWN_TIME) : 1;
    o.at = art.flies || (ALOFT.has(st) && st !== 'swing') ? 0 : st === 'swing' || st === 'reach' ? (feet.get(e.id) || { at: num(e.y) }).at : standing(e.id, num(e.y), dt);
    return o;
  }

  function shadow(g, o, groundY) {
    const ctx = g.ctx;
    const s = o.s.plain;
    if (hidden(o.e)) return;
    if (o.art.flies) { // a faint smudge on the ground says how high it is
      const h = groundY - num(o.e.y);
      if (h < 0 || h > 260 || o.rise < 1) return;
      const spot = g.sprite('ov|crowshade', -20, -5, 20, 5, (c) => { const { col } = g.kit.K.light.ground; const f = c.createRadialGradient(0, 0, 0, 0, 0, 20); f.addColorStop(0, col); f.addColorStop(1, `${col}00`); c.scale(1, 0.24); c.fillStyle = f; c.fillRect(-20, -20, 40, 40); });
      ctx.globalAlpha = 0.42 * (1 - h / 300);
      g.blitK(spot, o.x, groundY + 2, o.sc * (1 - h / 520));
      ctx.globalAlpha = 1;
      return;
    }
    if (ALOFT.has(o.e.state)) return;
    const ledge = Math.abs(o.at - groundY) > 2;
    const lift = o.at - num(o.e.y);
    if (o.rise === 1 && (lift < -6 || lift > 84)) return; // off a ledge, or well up in the air
    const slot = ledge ? 'shadeLedge' : 'shade';
    if (!s[slot]) g.shadow(s, NEVER, 0, o.art.foot, ledge);
    const sh = s[slot];
    const G = g.kit.K.light.ground;
    const k = sh.up * o.s.up;
    const y = o.at + o.dy;
    // of a body still climbing out only what is above the ground throws a shadow: the rest of it is cut away, and what is
    // left moved up to the feet. And a long one ends where the grass does: past that is the face of a cut in the ground
    const under = o.rise < 1 ? s.oy * (1 - easeOut(o.rise)) : 0;
    const top = under > 0 ? Math.round(sh.oy + (under * (ledge ? 0.05 : G.flat)) / sh.up) : 0;
    const end = ledge ? sh.h : Math.min(sh.h, Math.round(sh.oy + ((groundY + GRASS - y) * g.S) / k));
    if (end <= top) return;
    const back = under * G.shear * (g.kit.K.light.dir[0] < 0 ? 1 : -1) * o.s.up;
    g.dev();
    if (o.rise === 1 && lift > 1) ctx.globalAlpha = 1 - lift / 84;
    ctx.drawImage(sh.img, 0, top, sh.w, end - top, o.x * g.S + g.ox - sh.ox * k - back, y * g.S + g.oy + (under > 0 ? 0 : -sh.oy * k), sh.w * k, (end - top) * k);
    ctx.globalAlpha = 1;
  }

  /** A champion is the encounter's goal: the sun (or the moon) has found it, and goes where it goes. */
  function spotlight(g, e) {
    const ctx = g.ctx;
    const art = ENEMY_ART[artOf(arts, e, idNum(e.id))];
    const sc = stepOf(e.scale) * SIZE_STEP;
    const up = e.state === 'spawn' ? clamp01(num(e.stateT) / SPAWN_TIME) : 1;
    const w = Math.round(Math.max(art.w * 1.9, 46) * sc);
    const h = Math.round(Math.max(art.h * 2.1, 230) * sc);
    const key = `ov|shaft${w}x${h}`;
    let s = g.cache.get(key);
    if (!s) g.cache.set(key, (s = shaft(g, w, h)));
    const x = num(e.x);
    const y = num(e.y) + 2;
    const was = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = up * (0.7 + 0.08 * Math.sin(g.t * 0.9) + 0.04 * Math.sin(g.t * 2.3));
    g.blitK(s, x, y, s.up);
    const night = g.kit.K.level.air.glow && !g.kit.K.level.indoors;
    const dust = mote(g, night ? '#b9ccff' : '#ffdf9c', 'dust');
    const lean = (night ? 0.42 : -0.46) * h;
    for (let i = 0; i < 14; i++) { // dust, turning over in it
      const p = frac(i * 0.618 + g.t * (0.018 + (i % 5) * 0.006));
      const across = Math.sin(i * 2.4 + g.t * 0.35) * w * 0.8 * (1 - p * 0.45);
      ctx.globalAlpha = up * Math.sin(p * Math.PI) * (0.35 + 0.3 * Math.sin(g.t * 1.7 + i));
      if (ctx.globalAlpha > 0.02) g.blitK(dust, x + across + lean * (1 - p) * 0.8, y - h * (1 - p) * 0.8, 0.5 + (i % 3) * 0.2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = was;
  }

  // ---- the bodies ----

  /** Lay one status over a body, as light. */
  function lay(g, o, kind, alpha, k, add) {
    if (alpha <= 0.02) return;
    const v = veil(o.s.plain, kind);
    const ctx = g.ctx;
    ctx.globalAlpha = Math.min(1, alpha);
    if (add) ctx.globalCompositeOperation = 'lighter';
    g.blitK(v, o.x, o.y, v.up * k);
    if (add) ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  /** What it hangs from: a length of chain, let out from a hook on the beam overhead. */
  function chainUp(g, x, y, floor) {
    const top = floor - BEAM;
    const link = g.sprite('ov|chain', -4, -13, 4, 1, (c) => { const { K } = g.kit; for (const [cy, w] of [[-3, 2.6], [-9, 1.3]]) { const P = new Path2D(); P.ellipse(0, cy, w, 3.7, 0, 0, Math.PI * 2); c.strokeStyle = K.pal.ironDark; c.lineWidth = 1.9; c.stroke(P); c.strokeStyle = K.pal.tin; c.lineWidth = 0.9; c.stroke(P); } });
    for (let cy = y - HANDS + 6; cy > top; cy -= 12) g.blit(link, x, cy);
    g.blit(g.sprite('ov|trolley', -20, -12, 20, 12, (c) => { const { K } = g.kit; c.fillStyle = K.pal.ironDark; c.fillRect(-15, -4, 30, 9); for (const wx of [-10, 10]) { c.fillStyle = K.pal.iron; c.beginPath(); c.arc(wx, -4, 5.4, 0, Math.PI * 2); c.fill(); c.fillStyle = K.pal.brass; c.beginPath(); c.arc(wx, -4, 2, 0, Math.PI * 2); c.fill(); } }), x, top);
  }

  /** Somebody going along underneath: the earth lifts over him and settles again behind; and where it has stopped going along, it shakes. */
  function mound(g, o) {
    const { e, id } = o;
    const heap = g.sprite('ov|earth1.0', -30, -12, 30, 8, (c) => earth(c, g.kit.K));
    const y = o.y + 1;
    if (e.state === 'fuse') {
      const p = clamp01(num(e.stateT) / ENEMIES[ENEMY.MOLE].fuse);
      const jog = Math.sin(g.t * 70 + id) * (1 + 2.4 * p);
      for (const d of [-1, 1]) g.blitK(heap, o.x + d * (12 + 12 * p) - jog * 0.6, y, 0.5 + 0.35 * p);
      g.blitK(heap, o.x + jog, y - 2 * p, 0.85 + 0.75 * p);
      const crumb = mote(g, g.kit.K.pal.soil, 'soil');
      for (let i = 0; i < 5; i++) { const q = frac(g.t * 2.6 + i / 5); g.blitK(crumb, o.x + (i - 2) * (7 + 9 * q), y - 6 - Math.sin(q * Math.PI) * (12 + 18 * p), 0.9); }
      return;
    }
    const back = o.right ? -1 : 1;
    const gait = num(e.x) * 0.09;
    for (const [d, k] of [[34, 0.4], [18, 0.62]]) g.blitK(heap, o.x + back * d, y, k * (1 + 0.1 * Math.sin(gait + d)));
    g.blitK(heap, o.x, y, 0.86 + 0.12 * Math.sin(gait * 2));
  }

  /** Where the ballista is pointing, for as long as it is. For the last of it, it has stopped moving, and so might anybody on it. */
  function firingLine(g, o) {
    const { e } = o;
    if (!Number.isFinite(e.aim)) return;
    const { ctx } = g;
    const set = num(e.stateT) >= SIEGE_BOW.tell - SIEGE_BOW.sets;
    const from = [o.x + Math.cos(e.aim) * 46, o.y - SIEGE_BOW.muzzle + Math.sin(e.aim) * 46];
    const to = [o.x + Math.cos(e.aim) * 1150, o.y - SIEGE_BOW.muzzle + Math.sin(e.aim) * 1150];
    const f = ctx.createLinearGradient(from[0], from[1], to[0], to[1]);
    const a = set ? 0.7 + 0.25 * Math.sin(g.t * 38) : 0.2 + 0.35 * clamp01(num(e.stateT) / (SIEGE_BOW.tell - SIEGE_BOW.sets));
    f.addColorStop(0, `rgba(255, 92, 60, ${a})`); f.addColorStop(0.6, `rgba(255, 92, 60, ${a * 0.8})`); f.addColorStop(1, 'rgba(255, 92, 60, 0)');
    g.world();
    ctx.strokeStyle = f;
    ctx.lineWidth = set ? 3.4 : 2.2;
    if (!set) { ctx.setLineDash([14, 10]); ctx.lineDashOffset = -g.t * 60; }
    ctx.beginPath(); ctx.moveTo(from[0], from[1]); ctx.lineTo(to[0], to[1]); ctx.stroke();
    ctx.setLineDash([]);
  }

  function body(g, o, fx) {
    const { e, art, s, x, y } = o;
    const st = e.state;
    const stT = num(e.stateT);
    let up = s.up; // 1 unless this pose was baked smaller than it is drawn
    if (art.as === 'mole' && hidden(e)) { mound(g, o); return; }
    if (art.as === 'ghost' && hidden(e)) { // as much of her as she cares to show: enough to see her coming
      g.ctx.globalAlpha = 0.27 + 0.07 * Math.sin(g.t * 2.3 + o.id);
      g.blitK(s, x, y, up);
      g.ctx.globalAlpha = 1;
      return;
    }
    if (o.rise < 1) {
      const p = o.rise;
      if (art.flies) g.blitK(s, x, y, Math.max(0.05, easeOutBack(p)) * up);
      else {
        g.blitRise(s, x + (p < 0.8 ? Math.sin(stT * 46) * 1.2 : 0), y, easeOut(p), up);
        const wide = Math.max(1, (art.foot / 13) * o.sc);
        g.blitK(g.sprite(`ov|earth${wide.toFixed(1)}`, -30 * wide, -12 * wide, 30 * wide, 8 * wide, (c) => { c.scale(wide, wide); earth(c, g.kit.K); }), x, y + 1, 0.62 + 0.4 * Math.sin(p * Math.PI));
      }
      return;
    }
    if (art.as === 'sexton' && st === 'under' && stT < BOSS.sink) { // he goes down into the hole he is digging
      const p = stT / BOSS.sink;
      g.blitRise(s, x, y, 1 - p * p, up);
      g.blitK(g.sprite('ov|earth2.0', -60, -24, 60, 16, (c) => { c.scale(2, 2); earth(c, g.kit.K); }), x, y + 1, 0.5 + 0.5 * p);
      return;
    }
    if (st === 'stun' && e.caught === 'earth') { // it has him by the knees
      g.blitRise(s, x + Math.sin(g.t * 21) * 1.5, y, 0.74, up);
      g.blitK(g.sprite('ov|earth2.0', -60, -24, 60, 16, (c) => { c.scale(2, 2); earth(c, g.kit.K); }), x, y + 1, 1);
      return;
    }
    if (st === 'stun' && e.caught === 'roof') { // up to the waistcoat in it
      g.blitRise(s, x + Math.sin(g.t * 17) * 1.2, y, 0.66, up);
      g.blitK(rubbleOf(g), x, y + 1, 1);
      return;
    }
    if (st === 'dig') { // earth going up behind him, and then he goes down after it
      const time = num(ENEMIES[e.type] && ENEMIES[e.type].dig, DIG_TIME);
      const p = clamp01((stT / time - 0.5) * 2);
      g.blitRise(s, x, y, 1 - p * p * 0.9, up);
      g.blitK(g.sprite('ov|earth1.0', -30, -12, 30, 8, (c) => earth(c, g.kit.K)), x, y + 1, 0.7 + 0.6 * Math.min(1, stT / time) + 0.05 * Math.sin(stT * 40));
      return;
    }
    if (art.as === 'escapement' && (st === 'reach' || st === 'swing')) chainUp(g, x, y, o.at);
    let beat = 0;
    if (art.as === 'burster') {
      const ctx = g.ctx;
      if (st === 'fuse') { // it swells, and the light in it comes faster and harder
        const p = clamp01(stT / FUSE_TIME);
        beat = 1 - frac(6 * stT + 18 * stT * stT);
        up *= 1 + 0.15 * p + 0.05 * beat * p;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.35 + 0.5 * beat;
        g.blitK(aura(g, '#ff7a22', 'hot'), x, y - 31 * o.sc, (0.9 + 0.5 * p + 0.35 * beat) * o.sc);
      } else {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.07 + 0.33 * g.kit.K.level.air.glow;
        g.blitK(aura(g, art.glow, 'marsh'), x, y - 31 * o.sc, (0.86 + 0.05 * Math.sin(g.t * 3 + o.id)) * o.sc);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    if (up === 1) g.blit(s, x, y);
    else g.blitK(s, x, y, up);
    if (o.door) { // held out in front of him, and set down a little ahead whenever he means it
      const out = st === 'windup' || st === 'attack' ? 20 : 15;
      const joggle = st === 'move' || st === undefined ? Math.abs(Math.sin(num(e.x) * 0.125 + o.id)) * 2.6 : 0;
      const d = doorOf(g, o.right, st === 'stun');
      const at = x + (o.right ? out : -out) * o.sc;
      if (o.sc === 1) g.blit(d, at, y - joggle); else g.blitK(d, at, y - joggle, o.sc);
    }

    if (st === 'stun' && e.caught === 'cart') g.blit(cartOver(g, o.right), x + (o.right ? 34 : -34), y);
    if (st === 'stun' && e.caught === 'muster') g.blitRot(musterOf(g), x + (o.right ? 41 : -41), y - 183, (o.right ? 0.5 : -0.5) + 0.12 * Math.sin(g.t * 19)); // on top of the one he had on

    const struck = g.t - num(e.flash, 99);
    let from = lit.get(o.id);
    if (e.flash < FLASH_TIME && !(struck - from < FLASH_REST && g.t >= from)) {
      if (lit.size > 400) lit.clear();
      lit.set(o.id, from = struck);
    }
    const hit = from === undefined || g.t < from ? 1 : (g.t - from) / FLASH_TIME;
    if (hit < 1) lay(g, o, 'flash', (art.as === 'brute' ? 0.72 : 1) * (1 - 0.45 * hit * hit), up); // (a large one is hit twenty times: it should not turn to paper each time)
    else {
      const frost = num(e.frost);
      const burn = num(e.burn);
      if (beat > 0.5) { // each beat, the light comes through all of him
        const ctx = g.ctx;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (beat - 0.5) * 0.8;
        g.blitK(aura(g, '#ff9a3c', 'core'), x, y - 31 * o.sc, 0.56 * o.sc * up);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }
      if (st === 'frozen') lay(g, o, 'frost', 1, up);
      else if (frost > 0.05) lay(g, o, 'frost', 0.45 + 0.5 * frost, up);
      if (num(e.blight) > 0.05) lay(g, o, 'blight', 0.62 + 0.38 * num(e.blight) + 0.08 * Math.sin(g.t * 4 + o.id), up);
      if (burn > 0.05) lay(g, o, 'burn', (0.7 + 0.3 * burn) * (0.84 + 0.16 * Math.sin(g.t * 23 + o.id) * Math.sin(g.t * 9.1 + o.id * 2)), up);
      if (num(e.shock) > 0.05) lay(g, o, 'shock', hash2(o.id, Math.floor(g.t * 18)) % 5 < 3 ? 0.9 : 0.15, up, true);
      if (art.as === 'brute') {
        if (st === 'windup') lay(g, o, 'tell', 0.35 + 0.65 * (0.5 - 0.5 * Math.cos(stT * stT * 34 + stT * 14)), up);
        else if (st === 'charge') lay(g, o, 'tell', 0.62 + 0.2 * Math.sin(g.t * 40), up);
      }
    }
    if (o.skin === SKIN.shielded || o.door) shields.set(e.id, true);
    else if ((o.skin === SPENT || art.door) && shields.delete(e.id) && fx && art.gear) fx.shieldBreak(x + (o.right ? -1 : 1) * art.gear[0] * o.sc, y + art.gear[1] * o.sc); // the moment a shield goes, it goes in pieces
  }

  // ---- over the bodies ----

  /** Whether anything is drawn over this one at all: most have nothing. */
  const marked = (o) => o.skin || hasBar(o.e) || num(o.e.wound) > WOUND_FROM || o.art.as === 'brute' || o.e.champion === true || o.e.state === 'stun' || o.e.state === 'frozen' || o.e.state === 'hang' || o.e.cheered === true ||
    (o.e.state === 'windup' && TELLS.has(o.art.as)) ||
    num(o.e.burn) > 0.05 || num(o.e.frost) > 0.05 || num(o.e.shock) > 0.05 || num(o.e.blight) > 0.05 || num(o.e.barbs) > 0;

  function healthBar(g, x, top, w, h, hp) {
    const inner = h - 5;
    g.blit(barFrame(g, w, h), x, top);
    const fill = barFill(g, w - 5, inner);
    const n = Math.round((fill.w - 4) * clamp01(hp)); // (2 px of the sprite each side are margin)
    if (n > 0) g.ctx.drawImage(fill.img, 0, 0, n + 2, fill.h, Math.round((x - w / 2 + 2.5) * g.S) + g.ox - fill.ox, Math.round((top + 2.5) * g.S) + g.oy - fill.oy, n + 2, fill.h);
  }

  function overlay(g, o) {
    const { e, id, art, sc, x, y, skin, under } = o;
    const champion = e.champion === true;
    const st = e.state;
    const { as } = art;
    const h = (as === 'sexton' && (st === 'under' || st === 'fuse') ? 56 : art.h) * sc;
    const w = art.w * sc;
    const t = g.t;
    if (st === 'spawn' && num(e.stateT) < SPAWN_TIME * 0.7) return;
    if (hidden(e)) return;
    if (as === 'ballista' && st === 'windup') firingLine(g, o);
    const ahead = o.right ? 1 : -1;

    if (st === 'frozen') {
      const iw = Math.round(w + 9 * Math.min(sc, 1.4));
      const ih = Math.round(h + 7 * sc);
      g.blit(g.sprite(`ov|ice${iw}x${ih}`, -iw * 1.2 - 2, -ih * 1.08 - 3, iw * 1.2 + 2, 7, (c) => ice(c, g.kit, iw, ih)), x, y);
    }
    const burn = num(e.burn);
    if (burn > 0.05) {
      const f = Math.floor(t * 11) + id;
      g.blit(flame(g, f % 3), x, y - h + 5);
      if (burn > 0.5) g.blit(flame(g, (f + 1) % 3), x + (f % 2 ? w : -w) * 0.75, y - h * 0.46);
      if (as === 'brute') g.blit(flame(g, (f + 2) % 3), x + (f % 2 ? -w : w) * 0.6, y - h * 0.7);
    }
    if (num(e.frost) > 0.05 && st !== 'frozen') {
      for (let i = 0; i < 2; i++) {
        const p = frac(t * 0.7 + id * 0.19 + i * 0.5);
        g.blit(snow(g), x + Math.sin(t * 2.2 + id + i * 3) * w, y - h * (1.05 - p));
      }
    }
    if (num(e.shock) > 0.05) {
      const tick = Math.floor(t * 15);
      for (let i = 0; i < 2; i++) {
        const r = hash2(id * 3 + i, tick);
        if (r % 3 === 0) continue;
        g.blit(zap(g, (r >>> 4) % 3), x + (((r >>> 8) % 100) / 50 - 1) * w, y - (((r >>> 16) % 100) / 100) * h);
      }
    }
    if (num(e.barbs) > 0) { // darts, still in it: always in the same places, and more of them the fuller it is
      const n = Math.ceil(num(e.barbs) * 6 - 0.01);
      for (let i = 0; i < n; i++) {
        const left = (i + id) % 3 !== 0;
        const s = g.sprite(`ov|barb${left ? 'l' : 'r'}`, -20, -14, 20, 14, (c) => { c.scale(left ? -0.72 : 0.72, 0.72); c.rotate(-0.42); c.translate(14, 0); dart(c, g.kit.K); });
        g.blit(s, x + (left ? 1 : -1) * w * 0.35, y - h * (0.3 + 0.55 * frac(id * 0.37 + i * 0.381)));
      }
    }
    if (num(e.blight) > 0.05) {
      for (let i = 0; i < 2; i++) {
        const p = frac(t * 0.9 + id * 0.13 + i * 0.5);
        g.blitK(bubble(g), x + (i ? w * 0.6 : -w * 0.6) + Math.sin(t * 3 + i) * 2, y - h * (0.35 + 0.8 * p), 1.15 - p * 0.6);
      }
    }
    if (st === 'stun') {
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + id + (i * Math.PI * 2) / 3;
        g.blit(smallStar(g), x + Math.cos(a) * (w * 0.7 + 4), y - h - 6 + Math.sin(a) * 3.5);
      }
    }
    if (skin === SKIN.molten || under === SKIN.molten) { // embers, going up
      const ember = mote(g, '#ff7a22', 'ember');
      for (let i = 0; i < 4; i++) {
        const p = frac(t * (0.55 + i * 0.09) + id * 0.21 + i * 0.27);
        g.blitK(ember, x + Math.sin(i * 2.1 + id + t * 1.6) * w * 0.8, y - h * (0.25 + 0.95 * p), (1.1 - p) * 0.95);
      }
    }
    if (skin === SKIN.hasted || under === SKIN.hasted) { // it is being chased, by a wasp
      const a = t * 5.2 + id;
      g.blit(wasp(g, Math.floor(t * 24) & 1), x + Math.cos(a) * (w + 9) - ahead * 3, y - h * 0.86 + Math.sin(a * 2.3) * 8);
    }
    if ((skin === SKIN.leeching || under === SKIN.leeching) && art.gear) { // whatever is going, it goes in the flask
      const red = mote(g, '#ff4a62', 'red');
      const gx = x - ahead * art.gear[0] * sc;
      const gy = y + art.gear[1] * sc;
      for (let i = 0; i < 4; i++) {
        const p = frac(t * 0.8 + i * 0.25 + id * 0.17);
        const a = i * 1.9 + id + p * 2.2;
        const far = (1 - p * p) * (w + 22 * sc);
        g.blitK(red, gx + Math.cos(a) * far, gy + Math.sin(a) * far * 0.8, 0.45 + 0.65 * p);
      }
    }

    if (num(e.wound) > WOUND_FROM && st !== 'frozen' && st !== 'stun') { // wound up: it steams a little, and a little more, and the works can be heard
      const k = (num(e.wound) - WOUND_FROM) / (1 - WOUND_FROM);
      const puff = mote(g, '#e8efe9', 'puff');
      for (let i = 0; i < 3; i++) {
        const p = frac(t * (0.7 + 0.8 * k) + i / 3 + id * 0.23);
        g.ctx.globalAlpha = k * Math.sin(p * Math.PI) * 0.75;
        g.blitK(puff, x - ahead * (w * 0.55 + p * 12) + Math.sin(i * 2 + t * 3) * 2, y - h * 0.62 - p * 22 * sc, (0.7 + 1.5 * p) * sc);
      }
      g.ctx.globalAlpha = 1;
      if (k > 0.9) g.blitRot(spinner(g), x - ahead * (w * 0.95), y - h * 0.55, t * 13 + id, sc);
    }

    if (st === 'hang') { // about to let go, and there is no room over its head to say so
      const big = as === 'pitboss' ? 1.5 : 1;
      g.blitK(bang(g), x, y + (as === 'pitboss' ? 74 : 26 * sc), big * (1 + 0.14 * Math.sin(t * 26)));
    }
    let top = ALOFT.has(st) && st !== 'swing' ? y + 30 * sc : y - h - 9; // where the next thing above the head goes (or under the feet, of whoever has the roof there)
    if (as === 'pitboss' && ALOFT.has(st)) top = y + 116;
    const special = as === 'brute' || skin || champion;
    if (special || (hasBar(e) && !hidden(e))) {
      const big = as === 'brute';
      const bw = Math.round((big ? 76 : special ? 46 : 34) * (champion ? 1.38 : clamp(sc, 0.75, 1.25))); // a champion's bar is wider, whatever its size
      const bh = champion ? 11 : big ? 10 : special ? 9 : 8;
      top -= bh + 3;
      healthBar(g, x, top, bw, bh, num(e.hp, 1));
      if (champion) g.blit(barCrown(g), x - bw / 2 - 12, top + bh / 2);
      if (skin) g.blit(eliteStud(g, SKIN_NAME[skin], skin === SPENT), champion ? x + bw / 2 + 11 : x - bw / 2 - 7, top + bh / 2);
      if (under) g.blit(eliteStud(g, SKIN_NAME[under], false), champion ? x + bw / 2 + 30 : x + bw / 2 + 7, top + bh / 2);
      if (e.old === true) g.blit(stripes(g), x - bw / 2 - 5, top + bh / 2);
    }
    if (!special && e.cheered === true) g.blitK(tick(g), x + w * 0.5, top - 5, 0.95 + 0.12 * Math.sin(t * 9 + id)); // present, and correct
    if ((st === 'windup' && as !== 'rusher' && as !== 'mole') || st === 'reach' || (as === 'escapement' && st === 'chime' && num(e.stateT) < CLOCK.chimeAt) || (st === 'pour' && num(e.stateT) < FOUND.pourAt) || (st === 'peal' && num(e.stateT) < FOUND.pealAt)) {
      const big = as === 'brute' || as === 'sexton' || as === 'pitboss' || as === 'escapement' || as === 'bellfounder' ? 1.5 : 1;
      g.blitK(bang(g), x, top - 14 * big, big * (1 + 0.14 * Math.sin(t * 26)));
    }
  }

  return {
    /** What to bake before a mission starts: every pose its enemies can strike, and its champion's at the champion's size. */
    warm(g, mission) {
      claim(g);
      arts = artsOf(mission);
      const out = [];
      const zones = list(mission && mission.zones).filter(Boolean);
      for (const { lock } of zones) {
        if (!lock || lock.type !== 'slay') continue;
        const scale = lock.scale || TUNING.slay.scale;
        if (scale !== 1 && scale <= TUNING.slay.scale) for (const k of arts[lock.enemy] || []) setFor(g, SIZE_ONE, 0).lent.set(k, setFor(g, stepOf(scale), 0)); // (a much larger one is no saving: a crowd would be shrunk from it every frame)
        out.push(...jobs(g, lock.enemy, scale));
      }
      for (const { mix } of zones) for (const type in mix) if (mix[type] > 0) out.push(...jobs(g, type, 1));
      return out;
    },

    /**
     * Draw every enemy between world x `left` and `right`.
     * @param {object[]} enemies EnemyView list
     * @param {number} groundY mission ground line: walkers on it are spread over three shallow depth rows
     * @param [fx] the effects layer, told when an elite's shield breaks
     * @param [mission] whose faction says which pictures
     */
    draw(g, enemies, groundY, left, right, fx, mission) {
      claim(g);
      arts = artsOf(mission);
      trickle();
      const dt = g.t - lastT;
      lastT = g.t;
      for (const r of rows) r.length = 0;
      used = 0;
      champions.length = 0;
      for (const e of list(enemies)) {
        if (!e || typeof e !== 'object') continue;
        const x = num(e.x, NaN);
        if (!(x > left && x < right)) continue;
        if (e.champion === true) champions.push(e);
        if (e.type === ENEMY.FLYER || e.type === ENEMY.GHOST || e.type === ENEMY.BALLOON) rows[4].push(e);
        else if (e.type === ENEMY.BRUTE || e.type === ENEMY.SEXTON || e.type === ENEMY.PITBOSS || e.type === ENEMY.ESCAPEMENT || e.type === ENEMY.TROLLEY || e.type === ENEMY.BALLISTA) rows[0].push(e);
        else rows[1 + (e.type === ENEMY.BURSTER ? 2 : (((idNum(e.id) * 7) % 3) + 3) % 3)].push(e);
      }
      for (const e of champions) spotlight(g, e);
      // walkers get a little depth, so a crowd reads as rows instead of one flat line; each row's shadows lie under its bodies
      for (let r = 0; r < rows.length; r++) {
        const from = used;
        for (const e of rows[r]) pick(g, e, r === 4 ? 0 : r === 0 ? 2 : Math.abs(num(e.y) - groundY) < 2 ? (r - 1) * 3 : r - 1, dt);
        for (let i = from; i < used; i++) shadow(g, picks[i], groundY);
        for (let i = from; i < used; i++) body(g, picks[i], fx);
      }
      for (let i = 0; i < used; i++) if (marked(picks[i])) overlay(g, picks[i]);
      if (sets.size > 1) { // forget the sets nobody has been drawn from for a while (a champion that fell, split copies long gone)
        for (const [key, z] of sets) if (key !== PLAIN && g.t - z.seen > SET_KEEP) sets.delete(key);
      }
      if (shields.size > 64) shields.clear();
      if (feet.size > 400) feet.clear();
    },
  };
}
