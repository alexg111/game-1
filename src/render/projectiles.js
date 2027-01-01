// Things in flight: the heroes' projectiles and the horde's shots. Each is one small sprite, turned to face its
// velocity (arrows, bolts, javelins, magic) or spun (axes, hammers, firepots), with a faint streak behind the fast
// ones. A hostile shot has a dark point and burns red round the edges, so it stands out among friendly arrows by day
// and by night; a deflected one turns gold and twinkles.
//
// A projectile's `kind` is the base id of the weapon that threw it. The weapon's family (src/data/items.js)
// decides the look; the names are never matched here.

import { elementColor } from './palette.js';
import { twinkle } from './bits.js';
import { handOf } from './heroes.js';
import { familyOf } from './names.js';
import { bake, finish, makeCanvas } from './sprites.js';
import { clamp, idNum, list, num } from './util.js';
import { rgba } from './art/color.js';
import { bolt } from './art/bows.js';
import { arrow } from './art/fletcher.js';
import { glow } from './art/paint.js';
import { chamberpot, trap } from './art/items-household.js';
import { slate } from './art/items-outdoors.js';
import { coin } from './art/props.js';
import { bolt as quarrel, sandbag } from './art/engines.js';
import { note } from './art/musicbox.js';
import { loaf } from './art/soldier.js';
import * as A from './art/arsenal.js';
import * as W from './weapon-art.js';

const TAU = Math.PI * 2;
const HOT = '#ff4a1c';
const GILT = '#ffc23a';

// look: how a thing in flight is drawn. Everything is painted facing left. turn: faces its velocity, `tip` units ahead of
// its nock; rope: tied to the hand that threw it; spin: radians per second; flip: faces left or right only; grow: scales with `size` (the size it is drawn for).
// flaps: wings, in four beats, facing left or right; stands: upright and still once it has come to rest; tether: what it is tied to the hand with.
// `least`: the smallest it is drawn, against that size. thins: it fades as it swells. box: what it covers, the way it is
// painted. streak: how far behind it the air is drawn out, and how wide.
const LOOKS = {
  arrow: { box: [-36, -3, 1, 3], turn: true, tip: 34.6, streak: [60, 1.5], draw: (c, K, col) => arrow(c, K, 30, { fletch: col && col[0] }) },
  rain: { box: [-36, -3, 1, 3], turn: true, tip: 34.6, streak: [96, 1.7], draw: (c, K, col) => arrow(c, K, 30, { fletch: col && col[0] }) },
  bolt: { box: [-24, -4, 1, 2], turn: true, tip: 22.4, streak: [54, 1.9], draw: (c, K, col) => bolt(c, K, { fletch: col && col[0] }) },
  javelin: { box: [-57, -4, 1, 6], turn: true, tip: 56, streak: [44, 1.8], draw: (c, K, col) => W.javelin(c, K, col && col[0]) },
  dart: { box: [-30, -5, 3, 5], turn: true, tip: 28, streak: [34, 1.6], draw: (c, K, col) => W.dart(c, K, col && col[0]) },
  harpoon: { box: [-63, -8, 1, 8], turn: true, tip: 60, rope: true, draw: (c, K, col) => W.harpoon(c, K, col && col[0]) },
  spear: { box: [-67, -7, 1, 7], turn: true, tip: 64, streak: [90, 4], draw: (c, K) => W.spear(c, K) },
  bone: { box: [-36, -5, 4, 5], turn: true, tip: 34.5, streak: [40, 2.4], draw: (c, K) => W.boneArrow(c, K) },
  axe: { box: [-12, -17, 4, 15], spin: 15, grow: 9, sweep: 15, draw: (c, K) => W.axe(c, K) },
  greataxe: { box: [-16, -28, 16, 23], spin: 11, grow: 16, sweep: 24, draw: (c, K) => W.greatAxe(c, K) },
  hammer: { box: [-13, -21, 12, 16], spin: 9, grow: 10, sweep: 16, draw: (c, K) => W.hammer(c, K) },
  pot: { box: [-19, -32, 19, 12], spin: 5, grow: 9, draw: (c, K, col) => W.firepot(c, K, col) },
  jar: { box: [-18, -18, 18, 18], spin: 5, grow: 9, draw: (c, K) => W.jar(c, K) },
  keg: { box: [-13, -28, 19, 14], draw: (c, K) => W.keg(c, K) },
  hive: { box: [-19, -16, 19, 14], draw: (c, K) => W.hive(c, K) },
  potty: { box: [-14, -16, 15, 13], spin: 5, grow: 9, draw: (c, K) => { c.scale(0.42, 0.42); chamberpot(c, K); } },
  trap: { box: [-25, -14, 25, 2], draw: (c, K) => trap(c, K, 46) },
  slate: { box: [-10, -7, 11, 7], turn: true, tip: 4, streak: [58, 8], draw: (c, K) => { c.rotate(Math.PI / 2); slate(c, K, 0, -9, 13, 18, '#5f6674', 4); } },
  orb: { box: [-15, -15, 28, 15], turn: true, tip: 0, grow: 8, draw: (c, K, col, element) => W.orb(c, K, col, element) },
  smoke: { box: [-36, -36, 36, 36], spin: 1.2, grow: 34, least: 0.3, thins: true, draw: (c, K, col) => W.smoke(c, K, col) },
  conker: { box: [-9, -9, 9, 9], tether: 'string', draw: (c, K) => A.conker(c, K) },
  hanger: { box: [-21, -18, 21, 9], spin: 13, sweep: 17, draw: (c, K) => A.hanger(c, K) },
  pigeon: { box: [-16, -16, 18, 11], flaps: 16, draw: (c, K, col, element, beat) => A.pigeon(beat)(c, K) },
  goose: { box: [-42, -24, 25, 14], flaps: 11, draw: (c, K, col, element, beat) => A.goose(beat)(c, K) },
  clapper: { box: [-12, -22, 12, 12], tether: 'chain', draw: (c, K) => A.clapper(c, K) },
  flame: { box: [-36, -36, 36, 36], spin: 3, grow: 30, least: 0.34, thins: true, draw: (c, K, col, element) => W.breathe(c, element || 'fire') },
  gravy: { box: [-10, -6, 21, 7], turn: true, tip: 4, streak: [40, 3], draw: (c, K) => A.gravy(c, K) },
  gust: { box: [-36, -36, 36, 36], spin: 6, grow: 44, least: 0.3, thins: true, draw: (c, K, col) => W.noisy(c, `gust${col && col[0]}`, 40, (n) => A.gust(n, K, col)) },
  worms: { box: [-28, -30, 28, 20], spin: 7, stands: true, draw: (c, K) => { c.translate(0, 9); A.wormJar(c, K); } },
  lid: { box: [-16, -15, 16, 15], spin: 17, sweep: 15, draw: (c, K) => A.lid(c, K) },
  cheese: { box: [-21, -21, 21, 21], spin: 16, grow: 20, draw: (c, K) => A.cheese(c, K) },
  rake: { box: [-32, -14, 28, 16], spin: 8, stands: true, draw: (c, K) => { c.translate(24, 7); A.rake(c, K); } },
  helping: { box: [-13, -9, 18, 11], spin: 4, draw: (c, K) => A.helping(c, K) },
  bladder: { box: [-15, -15, 16, 16], spin: 11, grow: 14, draw: (c, K) => A.bladder(c, K) },
  strike: { box: [-26, -26, 152, 26], turn: true, tip: 0, draw: (c, K, col, element) => W.strike(c, K, col, element) },
  coin: { box: [-9, -9, 10, 11], spin: 3, draw: (c, K) => coin(c, K, 1) },
  clod: { box: [-12, -11, 12, 11], spin: 7, draw: (c, K) => W.clod(c, K) },
  ripple: { box: [-24, -30, 40, 22], flip: true, draw: (c, K) => W.ripple(c, K) },
  knob: { box: [-10, -9, 20, 9], turn: true, tip: 4, streak: [46, 7], draw: (c, K) => W.doorknob(c, K) },
  cart: { box: [-36, -40, 36, 24], flip: true, draw: (c, K) => W.mineCart(c, K) },
  hexbolt: { box: [-9, -7, 22, 7], turn: true, tip: 4, streak: [44, 5], draw: (c, K) => W.hexBolt(c, K) },
  loaf: { box: [-17, -11, 17, 11], spin: 7, draw: (c, K) => loaf(c, K, 1.7) },
  note: { box: [-13, -16, 13, 13], flaps: 5, draw: (c, K, col, element, beat) => { c.rotate([-0.2, 0, 0.2, 0][beat]); note(c, K); } },
  sandbag: { box: [-11, -14, 11, 9], spin: 2.4, draw: (c, K) => { c.scale(1.35, 1.35); sandbag(c, K); } },
  quarrel: { box: [-66, -8, 28, 8], turn: true, tip: 58, streak: [120, 6], draw: (c, K) => { c.scale(1.3, 1.3); quarrel(c, K); } },
  wave: { box: [-30, -30, 40, 28], flip: true, grow: 22, draw: (c, K) => W.crest(c, K) },
};

// What each weapon family throws. The first rows are the families in src/data/items.js (a heavy's family is its kind),
// class by class; then what the simulation sends that is not a weapon; then the bases that look like nothing else in
// their family. An id the data does not know is read as a family, then as a look, then drawn plainly.
const FAMILY_LOOK = new Map(Object.entries({
  shortbow: 'arrow', longbow: 'arrow', crossbow: 'bolt', handaxe: 'axe', greataxe: 'greataxe', hammer: 'hammer',
  knife: 'arrow', tome: 'orb', wand: 'orb', staff: 'orb', censer: 'smoke', javelin: 'javelin', dart: 'dart', harpoon: 'harpoon',
  lob: 'pot', bolt: 'spear', placed: 'keg',
  volley: 'rain', wave: 'wave', cataclysm: 'strike', bonearrow: 'bone', doorknob: 'knob', hexbolt: 'hexbolt', loaf: 'loaf', note: 'note', sandbag: 'sandbag',
  jarofjanuary: 'jar', beehive: 'hive', chamberpot: 'potty', largemousetrap: 'trap', slate: 'slate', orbitgold: 'coin',
  champconker: 'conker', coathanger: 'hanger', homingpigeons: 'pigeon', loosegoose: 'goose', bellclapper: 'clapper', fireeatersflask: 'flame', gravypump: 'gravy',
  glowwormjar: 'worms', glowworm: 'orb', bottleddraught: 'gust', dustbinlid: 'lid',
  wheelofcheese: 'cheese', rakeinthegrass: 'rake', stockpot: 'helping', pigsbladder: 'bladder',
}));
const THEIRS = new Map([['bolt', 'quarrel']]); // a kind that is one of ours as well, and looks nothing like it
const lookByKind = new Map();
function lookOf(kind, hostile) {
  const key = typeof kind === 'string' ? kind : '';
  const memo = hostile ? `!${key}` : key;
  let look = lookByKind.get(memo);
  if (look) return look;
  const family = familyOf(key);
  look = LOOKS[(hostile && THEIRS.get(key)) || FAMILY_LOOK.get(key) || FAMILY_LOOK.get(family)] || (Object.prototype.hasOwnProperty.call(LOOKS, family) ? LOOKS[family] : null)
    || (hostile ? LOOKS.bone : LOOKS.arrow);
  if (lookByKind.size > 256) lookByKind.clear(); // only ever a handful; a guard against a flood of made-up kinds
  lookByKind.set(memo, look);
  return look;
}
for (const name in LOOKS) LOOKS[name].name = name;
const NO_HALO = new Set(['pot', 'jar', 'smoke', 'flame', 'gust', 'worms']); // they are made of their element already

// Each look is baked once per heading it is seen at, under the light, so drawing a projectile is a plain blit.
const TURN_STEPS = 64; // headings for things that fly point first
const SPIN_STEPS = 24; // headings for things that tumble

/** The air drawn out behind a thing pointing left with its nock at (0, 0). */
function streakBehind(c, [len, w], col, alpha) {
  const g = c.createLinearGradient(-8, 0, len, 0);
  g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.12, rgba(col, alpha)); g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g;
  c.beginPath(); c.moveTo(-8, -w / 2); c.lineTo(len, 0); c.lineTo(-8, w / 2); c.closePath(); c.fill();
}

/** The sprite burning round its edges: a soft light in `color`, hottest right at the edge. */
function burning(s, color, S) {
  const p = Math.ceil(6 * S);
  const img = makeCanvas(s.w + p * 2, s.h + p * 2);
  const c = img.getContext('2d');
  c.shadowColor = color;
  for (const [blur, n] of [[7 * S, 2], [2 * S, 3]]) { c.shadowBlur = blur; for (let i = 0; i < n; i++) c.drawImage(s.img, p, p); }
  c.shadowColor = 'transparent';
  c.drawImage(s.img, p, p);
  return { img, ox: s.ox + p, oy: s.oy + p, w: img.width, h: img.height };
}

/**
 * @param {number} step which heading, of `steps`
 * @param {boolean} left a tumbling thing thrown to the left turns the other way round and shows its other side
 * @param {boolean} trail with its streak
 */
function sprite(g, look, element, danger, step, steps, left, trail) {
  const col = elementColor(element);
  const key = `pj|${look.name}|${col ? element : ''}|${danger || ''}|${step}${left ? 'l' : ''}${trail ? 't' : ''}`;
  let s = g.cache.get(key);
  if (s) return s;
  const K = g.kit.K;
  const beat = look.flaps ? step >> 1 : 0;
  const a = look.flip || look.flaps ? 0 : (step / steps) * TAU;
  // the picture points left: mirror it, so that heading 0 is to the right, then turn it
  const mir = look.flaps ? (step & 1 ? 1 : -1) : look.turn || look.flip ? (look.flip && step === 1 ? 1 : -1) : left ? 1 : -1;
  const m = new DOMMatrix().rotate((a * 180) / Math.PI).scale(mir, 1).translate(look.tip || 0, 0);
  const b = [look.box[0], look.box[1], look.box[2], look.box[3]];
  if (trail && look.streak) b[2] = Math.max(b[2], look.streak[0]);
  if (look.sweep) { b[0] = Math.min(b[0], -look.sweep - 2); b[1] = Math.min(b[1], -look.sweep - 2); b[2] = Math.max(b[2], look.sweep + 2); b[3] = Math.max(b[3], look.sweep + 2); }
  if (col) { b[0] -= 8; b[1] -= 8; b[2] += 4; b[3] += 8; }
  const at = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
  const xs = at.map((p) => p[0]);
  const ys = at.map((p) => p[1]);
  const paintIt = (withStreak) => (c) => {
    c.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    if (withStreak) streakBehind(c, look.streak, col ? col[1] : danger || '#fff6dc', danger ? 0.7 : K.light.amb ? 0.34 : 0.46);
    if (look.sweep) { // the path of the head through the air
      c.lineCap = 'butt';
      for (let j = 1; j <= 4; j++) for (let i = 0; i < 9; i++) { c.strokeStyle = rgba(col ? col[1] : '#fff6dc', 0.075 * (1 - i / 9)); c.lineWidth = look.sweep * 0.14 * j; c.beginPath(); c.arc(0, 0, look.sweep * 0.84, -1.75 + i * 0.16, -1.75 + (i + 1) * 0.16); c.stroke(); }
    }
    if (col && look.turn && look.tip) { // its element, gathered at the point
      glow(c, -look.tip + 2, 0, 9, col[0], 0.8, 'source-over'); glow(c, -look.tip + 10, 0, 20, col[0], 0.5, 'source-over', 0.2);
    } else if (col && look.spin && !NO_HALO.has(look.name)) glow(c, 0, -look.box[3] * 0.4, 16, col[0], 0.6, 'source-over');
    c.save(); look.draw(c, K, col, element, beat); c.restore();
  };
  const box = [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1];
  s = bake(g.S, ...box, paintIt(trail && !danger));
  if (danger) {
    s = burning(s, danger, g.S);
    if (trail && look.streak) { // the streak under it, outside the glow
      const under = bake(g.S, ...box, (c) => { c.transform(m.a, m.b, m.c, m.d, m.e, m.f); streakBehind(c, look.streak, danger, 0.6); });
      const c = s.img.getContext('2d');
      c.globalCompositeOperation = 'destination-over';
      c.drawImage(under.img, s.ox - under.ox, s.oy - under.oy);
    }
    s.img = finish(s.img);
  }
  g.cache.set(key, s);
  return s;
}

// ---- leaving the hand ----------------------------------------------------------------------------------------------

// The simulation starts a shot in the middle of the hero's chest, so that something right on top of him is still hit. It
// ought to be seen to leave the bow. So a shot first seen near its owner is drawn beside its true path at first, on the
// line from his hand, and slides onto it over the first stretch of its flight.
const JOIN = 230; // how far it has flown, in world pixels, by the time it is where it says it is
const flights = new WeakMap(); // Gfx -> Map(projectile id -> { x, y: where it was first seen, near: in its owner's hand, ox, oy: how far off its path, t })

function flightOf(g, p, x, y, vx, vy) {
  let all = flights.get(g);
  if (!all) { all = new Map(); flights.set(g, all); }
  let f = all.get(p.id);
  if (!f || g.t < f.t || g.t - f.t > 0.5) {
    if (all.size > 600) for (const [id, old] of all) if (g.t - old.t > 0.5) all.delete(id);
    f = { x, y, ox: 0, oy: 0, near: false, t: g.t };
    const hand = handOf(g, p.owner);
    const v = Math.hypot(vx, vy);
    if (hand && v > 0) {
      const dx = hand.x - x;
      const dy = hand.y - y;
      const ux = vx / v;
      const uy = vy / v;
      const ahead = dx * ux + dy * uy;
      const side = dx * -uy + dy * ux; // only the sideways part: along its path it is where the simulation has it
      if (Math.abs(ahead) < 110 && Math.abs(side) < 60) { f.near = true; f.ox = -uy * side; f.oy = ux * side; }
    }
    all.set(p.id, f);
  }
  f.t = g.t;
  return f;
}

// ---- drawing -------------------------------------------------------------------------------------------------------

/** The rope from a harpoon's butt at (x, y) to the hand that threw it: it hangs a little, and less the further it is out. */
function rope(g, owner, x, y) {
  const hand = handOf(g, owner);
  if (!hand) return;
  const { ctx } = g;
  const far = Math.hypot(x - hand.x, y - hand.y);
  if (far < 6 || far > 1200) return;
  g.world();
  ctx.lineCap = 'round';
  const sag = Math.max(6, 46 - far * 0.07);
  for (const [w, col] of [[2.6, 'rgba(38,28,24,0.75)'], [1.4, g.kit.K.light.amb ? '#a99c86' : '#d6c49c']]) {
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.quadraticCurveTo((x + hand.x) / 2, (y + hand.y) / 2 + sag, x, y); ctx.stroke();
  }
}

/** What something on a string, or a chain, is tied to the hand with: taut. */
function tether(g, look, p, x, y) {
  const hand = handOf(g, p.owner);
  if (!hand || Math.hypot(x - hand.x, y - hand.y) > 900) return;
  const { ctx } = g;
  g.world();
  const chain = look.tether === 'chain';
  ctx.lineCap = chain ? 'butt' : 'round';
  const dim = g.kit.K.light.amb;
  for (const [w, col, dash] of chain ? [[4.6, 'rgba(24,20,26,0.8)', [6, 2.4]], [2.4, dim ? '#7d818b' : '#a9adb4', [5, 3.4]], [1.4, 'rgba(24,20,26,0.8)', [2, 6.4]]] : [[2.2, 'rgba(38,28,24,0.6)', []], [1.1, dim ? '#b9ae96' : '#efe6cc', []]]) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.quadraticCurveTo((x + hand.x) / 2, (y + hand.y) / 2 + 5, x, y); ctx.stroke();
  }
  ctx.setLineDash([]);
}

function place(g, look, p, id, k, element, danger, flight) {
  let x = num(p.x);
  let y = num(p.y);
  let vx = num(p.vx);
  let vy = num(p.vy);
  let trail = true;
  if (flight && !(look.stands && !vx && !vy)) {
    const f = flightOf(g, p, x, y, vx, vy);
    const gone = Math.hypot(x - f.x, y - f.y);
    trail = !f.near || gone > 70; // no streak reaching back through the hand that threw it
    if ((f.ox || f.oy) && gone < JOIN) {
      const u = 1 - gone / JOIN;
      const off = u * u * (3 - 2 * u);
      const turn = (-6 * u * (1 - u) * Math.hypot(vx, vy)) / JOIN; // how fast it is sliding over
      x += f.ox * off; y += f.oy * off;
      vx += f.ox * turn; vy += f.oy * turn;
    }
  }
  let step = 0;
  let steps = 1;
  const left = vx < 0;
  if (look.turn) {
    steps = TURN_STEPS;
    step = vx || vy ? ((Math.round((Math.atan2(vy, vx) / TAU) * steps) % steps) + steps) % steps : 0;
  } else if (look.flaps) {
    steps = 8;
    step = ((Math.floor(g.t * look.flaps + id * 1.3) % 4) << 1) | (left ? 1 : 0);
  } else if (look.stands && !vx && !vy) {
    steps = SPIN_STEPS;
    y -= 9; // its middle, over the ground it stands on
  } else if (look.spin) {
    steps = SPIN_STEPS;
    step = ((Math.round((((left ? -1 : 1) * (g.t * look.spin + id * 1.7)) / TAU) * steps) % steps) + steps) % steps;
  } else if (look.flip) {
    steps = 2;
    step = left ? 1 : 0;
  }
  if (look.rope) { const v = Math.hypot(vx, vy) || 1; rope(g, p.owner, x - (vx / v) * look.tip, y - (vy / v) * look.tip); }
  if (look.tether) tether(g, look, p, x, y);
  const s = sprite(g, look, element, danger, step, steps, !!look.spin && left, !!look.streak && trail);
  if (k === 1) g.blit(s, x, y);
  else g.blitK(s, x, y, k);
}

/** Friendly projectiles: { id, owner, kind, x, y, vx, vy, size, element }. */
export function drawProjectiles(g, projectiles, left, right) {
  for (const p of list(projectiles)) {
    if (!p || !(p.x > left && p.x < right)) continue;
    const look = lookOf(p.kind, false);
    const k = look.grow && p.size > 0 ? clamp(p.size / look.grow, look.least || 0.8, 2.2) : 1;
    if (look.thins) g.ctx.globalAlpha = clamp(1.25 - 0.45 * k, 0.3, 1);
    place(g, look, p, idNum(p.id), Math.abs(k - 1) < 0.06 ? 1 : k, p.element, null, look !== LOOKS.rain && look !== LOOKS.strike && look !== LOOKS.wave && look !== LOOKS.keg && look !== LOOKS.trap && look !== LOOKS.slate && look !== LOOKS.hive && look !== LOOKS.coin);
    if (look.thins) g.ctx.globalAlpha = 1;
  }
}

/** Hostile shots: { id, kind, x, y, vx, vy, deflected }. */
export function drawShots(g, shots, left, right) {
  for (const p of list(shots)) {
    if (!p || !(p.x > left && p.x < right)) continue;
    const look = lookOf(p.kind, true);
    const id = idNum(p.id);
    place(g, look, p, id, 1, null, p.deflected ? GILT : HOT, false);
    if (p.deflected) {
      const f = Math.floor(g.t * 14) + id;
      g.blitK(twinkle(g), num(p.x) + ((f * 7) % 13) - 6, num(p.y) + ((f * 5) % 11) - 5, 0.4 + (f % 3) * 0.2);
    }
  }
}

/**
 * Small jobs that bake what will be in the air: a hero's own shots (`kind`: the base id of the primary, `element`: its
 * element, if any) and the horde's, which go by its faction.
 */
export function warmProjectiles(g, kind, element = null, faction = 'risen') {
  const jobs = [];
  const mine = lookOf(kind, false);
  const headings = (look, el, danger, trails) => {
    const steps = look.turn ? TURN_STEPS : look.spin ? SPIN_STEPS : look.flaps ? 8 : 1;
    for (let i = 0; i < steps; i++) for (const left of look.spin ? [false, true] : [false]) for (const trail of trails) jobs.push(() => sprite(g, look, el, danger, i, steps, left, trail));
  };
  headings(mine, element, null, mine.streak ? [true, false] : [false]);
  if (faction === 'army') { headings(LOOKS.loaf, null, HOT, [false]); headings(LOOKS.sandbag, null, HOT, [false]); return jobs; }
  if (faction === 'clockwork') { headings(LOOKS.hexbolt, null, HOT, [true]); headings(LOOKS.note, null, HOT, [false]); return jobs; }
  if (faction === 'warren') { headings(LOOKS.knob, null, HOT, [true]); jobs.push(() => sprite(g, LOOKS.cart, null, HOT, 0, 2, false, false), () => sprite(g, LOOKS.cart, null, HOT, 1, 2, false, false)); return jobs; }
  headings(LOOKS.bone, null, HOT, [true]);
  headings(LOOKS.clod, null, HOT, [false]); // (the Sexton's; a few small sprites, so every mission has them)
  return jobs;
}

/** One projectile sprite by kind, pointing right: the Reaver's whirl borrows the axe. */
export const projectileSprite = (g, kind, element) => sprite(g, lookOf(kind, false), element, null, 0, 1, false, false);
