// Heroes: from a HeroView to a figure on the screen. The poses are in art/poses.js, the figures themselves in
// art/fletcher.js and its neighbours, and art/rig.js puts one together from baked parts on a stage of its own size.
// From that stage come the body, its shadow on the ground, the halo, the white flash and the smear of a dash.
//
// Between frames the renderer remembers a little about each hero (how far through his stride he is, the pose he is
// coming from), so that his feet stay where they are put and one pose flows into the next. Without that memory (the
// gallery's cells, portraits) the same view always gives the same picture.

import { CLASSES as CLASS_DATA } from '../data/classes.js';
import { BASE_BY_ID } from '../data/items.js';
import { heightOn } from '../sim/level.js';
import { smallStar } from './bits.js';
import { familyOf, heldAs } from './names.js';
import { clamp, clamp01, easeOut, frac, idNum, list, num, table } from './util.js';
import { rgba } from './art/color.js';
import { pew } from './art/items-household.js';
import * as FLETCHER from './art/fletcher.js';
import * as HEXER from './art/hexer.js';
import { wearOf } from './art/outfit.js';
import { between, deedShows, gaitOf, poseOf, throwBodyInto } from './art/poses.js';
import * as REAVER from './art/reaver.js';
import { livePen, penFor } from './art/rig.js';
import { CREAM, INK } from './art/ui.js';
import * as WARDEN from './art/warden.js';
import { makeCanvas } from './sprites.js';

const TAU = Math.PI * 2;
const SPIN = 15; // radians a second a whirling hero turns
const DEG = 180 / Math.PI;
const NO_INFO = Object.freeze({ sinceShot: 99, sinceLand: 99, sinceHurt: 99, sinceJump: 99, sinceDeed: 99, deed: null, swung: false, shots: 0, out: false });
const SKYWARD = table({ volley: 66, cataclysm: 80 }); // abilities that come down from above are sent up there first: degrees

// ---- what each class does with its hands -----------------------------------------------------------------------

/** Seconds since the last shot. Firing with no shot seen (another player's hero): he goes through the motions, one every `every`. */
const sinceShot = (a, every) => (a.since < 5 || !a.firing ? a.since : frac(a.clock / every) * every);

/** How a weapon goes: WeaponSpec.path, or undefined for something the data does not know. */
const pathOf = (id) => (BASE_BY_ID[id] && BASE_BY_ID[id].weapon ? BASE_BY_ID[id].weapon.path : undefined);
const RAISED = 118; // degrees round the shoulder from the line of the blow: where something about to be swung waits
/**
 * A blow with something that stays in the hand: over the top and down through the aim, then up again for the next one.
 * swing, reach, follow as in art/reaver.js. `beat`: how long it takes, against a hand axe held in one place.
 */
function swingArm(a, beat) {
  if (a.charge > 0) return { swing: RAISED + 46 * a.charge, reach: 0.3 + 0.5 * a.charge, loaded: true, follow: -0.5 * a.charge };
  const still = { swing: RAISED, reach: 0.3, loaded: true, follow: 0 };
  if (!a.firing && a.since > 0.4) return still;
  const s = sinceShot(a, 0.3 * beat) / beat;
  if (s < 0.06) return { ...still, swing: RAISED - 188 * easeOut(s / 0.06), reach: 1, follow: s / 0.06 };
  if (s < 0.13) return { ...still, swing: RAISED - 188, reach: 0.95, follow: 1 - (s - 0.06) * 6 };
  const k = easeOut(clamp01((s - 0.13) / 0.12));
  return { ...still, swing: RAISED - 188 * (1 - k), reach: 0.95 - 0.65 * k, follow: 0.58 * (1 - k) };
}

/** Something long, jabbed: out along the aim at once, there for a moment, and drawn back. -1 drawn back, 1 all the way out. */
function jab(a) {
  if (a.charge > 0) return -a.charge;
  const s = sinceShot(a, 0.4);
  if (s < 0.05) return -0.4 + 1.4 * easeOut(s / 0.05);
  return 1 - (1 + 0.4 * a.raise) * easeOut(clamp01((s - 0.12) / 0.14));
}

/** One of the four that anybody can hold: out along the aim, and then the next one is in hand. The pot stays there, and a ball has to be got back first. */
const anyArm = (a) => ({ push: jab(a), loaded: a.held === 'stockpot' || (a.held === 'pigsbladder' ? !a.out : a.since > 0.16) });

/** The bow between two shots: loosed, a new arrow on the string, drawn again. `s`: seconds since the last one left. */
function bowArm(a) {
  if (a.family === 'anybody') { const any = anyArm(a); return { ...any, follow: 0.4 * Math.max(0, any.push), pull: 0, hand: 0, kick: 0 }; }
  if (a.family === 'string' || a.family === 'bird') { // thrown from the hand, or kept on a string: the arm stays out for as long as that is
    const push = a.held === 'champconker' && a.out ? 1 : jab(a);
    return { push, follow: 0.4 * Math.max(0, push), pull: 0, hand: 0, loaded: a.family === 'bird' ? a.since > 0.16 : !a.out, kick: 0 };
  }
  if (a.family === 'knife') return { ...swingArm(a, 0.6), push: jab(a), pull: 0, hand: 0, loaded: false, kick: 0 };
  if (a.deedW > 0) return { pull: 0.16 * (1 - a.deedW), hand: 0.16, loaded: a.deedW < 0.5, kick: 0 }; // his hand is wanted elsewhere
  if (a.charge > 0) return { pull: a.charge, hand: a.charge, loaded: true, kick: 0 };
  if (a.family === 'crossbow') return { pull: 0, hand: 1, loaded: !a.firing || a.since > 0.05, kick: clamp01(1 - a.since / 0.09) };
  if (!a.firing && a.since > 0.3) { // at rest: an arrow on the string, hardly drawn
    const k = 0.16 + 0.84 * a.raise * clamp01(1.6 - a.since * 2);
    return { pull: k, hand: k, loaded: true, kick: 0 };
  }
  const s = sinceShot(a, 0.24);
  if (s < 0.045) return { pull: 0, hand: 1 + 0.3 * easeOut(s / 0.045), loaded: false, kick: 1 - s / 0.06 };
  if (s < 0.1) return { pull: 0, hand: 1.3 * (1 - (s - 0.045) / 0.055), loaded: false, kick: clamp01(1 - s / 0.12) };
  const k = easeOut(clamp01((s - 0.1) / 0.1));
  return { pull: k, hand: k, loaded: true, kick: 0 };
}

/** An axe between two throws: over the top, down past his knee, round behind for the next one, and up by his ear. Held, it goes further back. */
function axeArm(a) {
  if (a.whirl) return { whirl: true, loaded: true, swing: 0, reach: 1, follow: 0 };
  if (a.held === 'pigsbladder' && a.out) return { ...axeArm({ ...a, out: false }), loaded: false };
  if (a.held === 'stockpot') { const { push } = anyArm(a); return { swing: 0, reach: 0.6 + 0.4 * push, loaded: true, follow: 0.5 * Math.max(0, push) }; } // not over his head: it is full
  if (a.held === 'bellclapper') return a.charge > 0 ? { swing: 96 + 16 * Math.sin(a.clock * 11), reach: 1, loaded: true, follow: 0 } : { ...swingArm(a, 1.3), loaded: true };
  if (a.held === 'dinnergong') return swingArm(a, 1.1);
  if (a.family === 'spray') return { swing: 0, reach: 0.6, loaded: false, follow: 0.12 * Math.sin(a.clock * 23) * (a.firing ? 1 : 0) };
  if (a.swung) return swingArm(a, a.family === 'greataxe' ? 1.6 : 0.75);
  if (a.charge > 0) return { swing: 122 + 44 * a.charge, reach: 0.3 + 0.5 * a.charge, loaded: true, follow: -0.5 * a.charge };
  const still = { swing: 122, reach: 0.3, loaded: true, follow: 0 };
  if (!a.firing && a.since > 0.4) return still;
  const beat = a.family === 'greataxe' ? 1.7 : a.family === 'hammer' ? 1.4 : 1; // the heavy ones take their time
  const s = sinceShot(a, 0.36) / beat;
  if (s < 0.05) return { swing: 14 - (s / 0.05) * 50, reach: 1, loaded: false, follow: 1 };
  if (s < 0.12) return { swing: -36 - ((s - 0.05) / 0.07) * 120, reach: 0.8, loaded: false, follow: 1 - (s - 0.05) / 0.07 };
  const k = easeOut(clamp01((s - 0.12) / 0.1));
  return { swing: 204 - 82 * k, reach: 0.8 - 0.5 * k, loaded: true, follow: 0 };
}

/** A wand is thrust out, and drawn back for the next one; a staff and a censer are swung, and take longer to come back. */
function wandArm(a) {
  if (a.family === 'anybody') return anyArm(a);
  if (a.family === 'tome') return { push: 0, ...swingArm(a, a.held === 'overduebook' ? 1 : 1.5) };
  if (a.family === 'glass' || a.held === 'bottleddraught') return { push: a.firing ? 0.55 + 0.05 * Math.sin(a.clock * 27) : 0 }; // held out, and held steady
  if (a.family === 'jar') return { push: jab(a) };
  if (a.charge > 0) return { push: -a.charge };
  const s = sinceShot(a, 0.3) / (a.family === 'staff' ? 2 : a.family === 'censer' ? 1.5 : 1);
  return { push: 1 - (1 + 0.5 * a.raise) * easeOut(clamp01((s - 0.05) / 0.12)) };
}

/** A javelin drawn back, thrown, and the next one brought up. */
function javelinArm(a) {
  if (a.family === 'anybody') return anyArm(a);
  if (a.held === 'boathook') { const s = sinceShot(a, 0.5); return { push: jab(a), loaded: true, sweep: a.firing || a.since < 0.3 ? 30 - 60 * easeOut(clamp01(s / 0.12)) * (1 - clamp01((s - 0.16) / 0.2)) : 0 }; }
  if (a.held === 'barndoor') { // she is behind it; then it is on top of them
    const s = a.since < 0.4 && a.charge === 0 ? a.since : 9;
    return { push: s < 0.4 ? 0.9 * (1 - s / 0.4) : -0.3 * a.charge, loaded: false, guard: Math.max(a.guard, a.charge > 0 || s < 0.3 ? 1 : 0), slam: s < 0.05 ? easeOut(s / 0.05) : 1 - easeOut(clamp01((s - 0.12) / 0.2)) };
  }
  if (a.family === 'charge') return { push: a.firing ? 0.25 : 0, loaded: true, roll: a.x };
  if (a.charge > 0) return { push: -a.charge, loaded: true };
  const s = sinceShot(a, 0.4);
  if (a.held === 'dustbinlid') return { push: jab(a), loaded: !a.out };
  return { push: clamp01(1 - (s - 0.1) / 0.1) - 0.4 * a.raise * clamp01((s - 0.12) / 0.16), loaded: s > 0.16 && !(a.deedW > 0.5 && a.deed !== 'shove') };
}

// own: the heavies and abilities that go the way of the primary weapon; for the others the free hand does the work
const CLASSES = table({
  fletcher: { id: 'fletcher', build: FLETCHER.BUILD, draw: FLETCHER.fletcher, arm: bowArm, own: ['bolt', 'volley'] },
  reaver: { id: 'reaver', build: REAVER.BUILD, draw: REAVER.reaver, arm: axeArm, own: ['lob', 'bolt'] },
  hexer: { id: 'hexer', build: HEXER.BUILD, draw: HEXER.hexer, arm: wandArm, own: ['bolt'] },
  warden: { id: 'warden', build: WARDEN.BUILD, draw: WARDEN.warden, arm: javelinArm, own: ['lob', 'bolt'] },
});
const classOf = (id) => CLASSES[id] || CLASSES.fletcher; // an unknown class is drawn as the Fletcher

// ---- memory ----------------------------------------------------------------------------------------------------

const memories = new WeakMap(); // Gfx -> Map(hero id -> what is remembered of that hero)

function recall(g, h) {
  let all = memories.get(g);
  if (!all) { all = new Map(); memories.set(g, all); }
  let m = all.get(h.id);
  const x = num(h.x);
  if (!m || Math.abs(x - m.x) > 300 || g.t < m.t) { // a new hero, or one who has been put somewhere else
    if (all.size > 16) all.clear(); // a party is four; this is only a guard
    m = { t: g.t, x, phase: null, anim: null, from: null, last: null, at: 0, raise: 0, calm: 9, guard: 0, hand: null, vx: 0, vy: 0, soft: {}, rest: 0, jumped: 99 };
    all.set(h.id, m);
  }
  m.x = x;
  m.vx = num(h.vx);
  m.vy = num(h.vy);
  m.dt = Math.min(0.1, g.t - m.t);
  m.t = g.t;
  return m;
}

/** Where a hero's shots leave his hand, in world pixels, or null if he has not been seen lately. */
export function handOf(g, id) {
  const all = memories.get(g);
  const m = all && all.get(id);
  const late = m ? g.t - m.t : 1; // seen a frame ago: he has moved on since
  return m && m.hand && late < 0.2 ? { x: m.hand.x + m.vx * late, y: m.hand.y + m.vy * late } : null;
}

// ---- posing ----------------------------------------------------------------------------------------------------

/** Everything the art needs to draw a hero: his class, pose and hands, and which way he faces. */
export function stand(h, info, m, clock) {
  const cls = classOf(h.classId);
  const down = !!h.down || h.anim === 'down';
  const anim = down ? 'down' : h.anim;
  const simFacing = num(h.facing, 1) < 0 ? -1 : 1;
  const aim = num(h.aim, simFacing < 0 ? Math.PI : 0);
  // the body faces where the weapon points, so the arm never crosses behind the back
  let face = simFacing;
  if (!down && Math.abs(Math.cos(aim)) > 0.12) face = Math.cos(aim) < 0 ? -1 : 1;
  const whirl = h.ability === 'whirl' && !down;
  if (whirl) face = Math.cos(clock * SPIN) < 0 ? -1 : 1; // now one side of him, now the other
  const vx = num(h.vx);
  const back = vx * face < 0;
  const speed = Math.max(90, Math.abs(vx) || 330);
  const build = cls.build;

  // how far through the stride: by the ground covered, so that a foot that is down stays put
  const stride = gaitOf(build, speed, back).stride;
  let phase = frac(((back ? -1 : 1) * num(h.animT) * speed) / stride);
  if (m) {
    if (m.phase !== null && anim === 'run') phase = frac(m.phase + (vx * face * m.dt) / stride);
    m.phase = anim === 'run' ? phase : null;
  }

  // a heavy, a shove or an ability: the body sees it through, the hands only until the next shot
  const shot = num(info.sinceShot, 99);
  const deedT = num(info.sinceDeed, 99);
  const deedW = down || whirl ? 0 : deedShows(info.deed, deedT);
  const handsW = deedT < shot ? deedW : 0;
  const own = handsW > 0 && cls.own.includes(info.deed);
  const sky = handsW > 0 ? SKYWARD[info.deed] : undefined;

  const firing = !!h.firing || num(h.charge) > 0;
  const now = shot < 0.05 || own || sky !== undefined;
  let raise = firing || now ? 1 : 0;
  if (m) { // the weapon comes up at once, with a shot in the same moment, and sinks again a while after the last one
    m.calm = firing || now ? 0 : m.calm + m.dt;
    if (now) m.raise = 1;
    const want = m.calm < 0.5 ? 1 : 0;
    m.raise += (want - m.raise) * (1 - Math.exp(-m.dt * (want ? 30 : 7)));
    raise = m.raise;
  }

  let guard = h.shield ? 1 : 0;
  if (m) { m.guard += (guard - m.guard) * (1 - Math.exp(-m.dt * 22)); guard = m.guard; }

  const jumped = num(info.sinceJump, 99);
  let pose = poseOf(build, anim, { t: anim === 'jump' ? Math.min(num(h.animT, clock), jumped) : num(h.animT, clock), clock, phase, speed, back, ready: raise, id: idNum(h.id) % 7 });
  const land = num(info.sinceLand, 99);
  if (land < 0.24 && (anim === 'idle' || anim === 'run')) { // the knees give on touching down
    const k = Math.sin(clamp01(1 - land / 0.24) * Math.PI * 0.5) ** 2;
    pose.h -= build.leg * (anim === 'idle' ? 0.3 : 0.2) * k; pose.lean += 9 * k; pose.lift += 0.7 * k; pose.arms -= 0.6 * k;
  }
  if (m) {
    if (m.anim !== anim || jumped < m.jumped) { m.from = m.last; m.at = clock; m.anim = anim; }
    m.jumped = jumped;
    const over = anim === 'dodge' || anim === 'barge' || anim === 'slam' || anim === 'jump' ? 0.04 : 0.09;
    if (m.from) {
      const k = clamp01((clock - m.at) / over);
      if (k < 1) pose = between(m.from, pose, k * k * (3 - 2 * k)); else m.from = null;
    }
    m.last = { ...pose };
  }
  if (deedW > 0) throwBodyInto(pose, build, info.deed, deedW);

  const level = whirl ? 0 : Math.atan2(-Math.sin(aim), Math.cos(aim) * face) * DEG; // degrees above level
  const act = {
    aim: sky === undefined ? level : level + (sky - level) * handsW, raise, guard, clock, family: familyOf(h.look && h.look.primary), held: heldAs(h.look && h.look.primary), swung: !!info.swung || pathOf(h.look && h.look.primary) === 'swing', shots: num(info.shots), out: !!info.out, wear: wearOf(h.look),
    deed: info.deed, deedT, deedW: own ? 0 : handsW,
  };
  Object.assign(act, cls.arm({ ...act, x: num(h.x) * face, firing, charge: handsW > 0 ? 0 : clamp01(num(h.charge)), since: own ? deedT : shot, whirl }));
  return { cls, pose, act, face, down, anim, aim, vx, whirl };
}

/** Paint a hero straight onto `ctx`, feet at the origin, afresh: for portraits. */
export function paintHero(ctx, kit, h, act) {
  const s = stand(h, NO_INFO, null, 0);
  s.cls.draw(livePen(ctx, kit.KF, s.face > 0 ? -1 : 1), s.pose, { ...s.act, ...act });
}

/**
 * Small jobs that bake the parts of the hero about to be played, each a sprite or a few: him standing and aiming all round
 * with his weapon in every state, then every way he moves and everything else he does, facing both ways.
 * @param {{classId?: string, look?: object}} hero  as in a HeroView
 */
export function warmHero(g, hero) {
  const jobs = [];
  const base = BASE_BY_ID[hero.look && hero.look.primary];
  const boots = BASE_BY_ID[hero.look && hero.look.boots];
  const swung = !!base && !!base.weapon && (base.weapon.path === 'swing' || base.weapon.chop > 0);
  const add = (more, sinceShot = 0.3, info = {}) => jobs.push(() => {
    const s = stand({ ...hero, id: 0, vx: 0, animT: 1, firing: true, ...more }, { ...NO_INFO, swung, sinceShot, ...info }, null, more.clock || 0);
    const pen = penFor(g);
    pen.begin(s.cls.id, s.face > 0 ? -1 : 1);
    s.cls.draw(pen, s.pose, s.act);
  });
  for (const facing of [1, -1]) {
    const at = (deg) => (facing > 0 ? 0 : Math.PI) - (facing * deg * Math.PI) / 180;
    for (let deg = -90; deg <= 90; deg += 15) {
      if (base && base.weapon.chop > 0) add({ anim: 'idle', facing, aim: at(deg) }, 0, { swung: false }); // it is thrown as well
      for (const since of swung ? [0, 0.02, 0.05, 0.1, 0.16, 0.2, 0.3] : [0, 0.11, 0.125, 0.145, 0.3]) add({ anim: 'idle', facing, aim: at(deg) }, since);
      add({ anim: 'idle', facing, aim: at(deg), firing: false }, 99);
    }
    for (const way of [1, -1]) {
      for (let i = 0; i < 12; i++) add({ anim: 'run', facing, aim: at(0), vx: way * facing * 330, animT: i * 0.036 });
      for (const anim of ['dodge', 'slide', ...(boots && boots.groundMove === 'barge' ? ['barge'] : [])]) for (const t of [0.03, 1]) add({ anim, facing, aim: at(0), vx: way * facing * 800, animT: t });
    }
    for (const anim of ['jump', 'fall']) for (const t of [0, 0.1, 0.15, 1]) for (const firing of [true, false]) add({ anim, facing, aim: at(0), animT: t, firing }, firing ? 0.3 : 99);
    for (const charge of [0.35, 0.7, 1]) add({ anim: 'idle', facing, aim: at(0), charge });
    const data = CLASS_DATA[hero.classId];
    for (const deed of [familyOf(hero.look && hero.look.heavy), 'shove', data && data.ability.id]) for (const t of [0.02, 0.05, 0.12, 0.25, 0.4]) add({ anim: 'idle', facing, aim: at(0), firing: false }, 99, { deed, sinceDeed: t });
    for (const t of [0.06, 0.12, 0.18, 1]) add({ anim: 'down', down: true, facing, aim: at(0), animT: t });
    if (hero.classId === 'warden') for (const deg of [-30, 0, 30]) add({ anim: 'idle', facing, aim: at(deg), firing: false, shield: true }, 99);
    if (hero.classId === 'reaver') for (let i = 0; i < 4; i++) add({ anim: 'idle', facing, aim: at(0), ability: 'whirl', clock: i * 0.05 });
  }
  return jobs;
}

// ---- light and shade --------------------------------------------------------------------------------------------

// The stage shrunk and stretched again is soft without any blurring: how many times smaller, across and down. A shadow lies
// squashed nearly flat, so it is shrunk further down than across.
const SHADOW = [4, 14];
const LIGHT = [9, 9];

/**
 * The figure on the stage as a soft shape in one colour, shrunk by `by`. With `m`, a hero's memory, it is kept there and
 * made again only every m.rest seconds: nobody can tell with a shadow.
 */
function soften(g, fig, color, by, m = null) {
  const slot = by === SHADOW ? 'hero|shadow' : 'hero|light';
  const [kx, ky] = by;
  let s = m ? m.soft[slot] : g.cache.get(slot);
  if (!s || (m && s.of !== g.cache)) {
    const img = makeCanvas(fig.w / kx, fig.h / ky);
    s = { img, ctx: img.getContext('2d'), ox: fig.ox / kx, oy: fig.oy / ky, of: g.cache, at: -1 };
    s.ctx.imageSmoothingQuality = 'medium';
    if (m) m.soft[slot] = s; else g.cache.set(slot, s);
  } else if (m && g.t - s.at < m.rest) return s;
  s.at = g.t;
  s.ctx.globalCompositeOperation = 'copy';
  s.ctx.drawImage(fig.img, 0, 0, fig.w / kx, fig.h / ky);
  s.ctx.globalCompositeOperation = 'source-in';
  s.ctx.fillStyle = color;
  s.ctx.fillRect(0, 0, s.img.width, s.img.height);
  return s;
}
/** Is it time to make a hero's shadow again? */
const shadowDue = (g, m) => { const s = m.soft['hero|shadow']; return !s || s.of !== g.cache || g.t - s.at >= m.rest; };

/** A pool of dark where something touches the ground. */
const pool = (g) => g.sprite('hero|pool', -16, -5, 16, 5, (c) => {
  const G = g.kit.K.light.ground;
  c.scale(1, 0.26);
  const r = c.createRadialGradient(0, 0, 0, 0, 0, 16);
  r.addColorStop(0, rgba(G.col, 0.85)); r.addColorStop(0.45, rgba(G.col, 0.45)); r.addColorStop(1, rgba(G.col, 0));
  c.fillStyle = r; c.fillRect(-16, -16, 32, 32);
});

/** What is under (x, y): the height of the nearest ledge or the ground, and how far it reaches. Null if nobody knows. */
function floorUnder(mission, x, y) {
  const gy = num(mission && mission.groundY, NaN);
  let floor = gy >= y - 4 ? { y: gy, x0: -Infinity, x1: Infinity, ledge: false } : null;
  for (const p of list(mission && mission.platforms)) {
    if (p && p.y >= y - 4 && x > p.x - 8 && x < p.x + p.w + 8 && !(floor && floor.y <= p.y)) floor = { y: p.y, x0: p.x, x1: p.x + p.w, ledge: true };
  }
  for (const r of list(mission && mission.ramps)) {
    const at = x >= r.x && x <= r.x + r.w ? heightOn(r, x) : Infinity;
    if (at >= y - 4 && !(floor && floor.y <= at)) floor = { y: at, x0: x - 26, x1: x + 26, ledge: true };
  }
  return floor;
}

/** His shadow: his own shape laid along the ground away from the light, and the dark under each foot. */
function shade(g, fig, x, y, s, floor, m) {
  const { ctx } = g;
  const G = g.kit.K.light.ground;
  const up = Math.max(0, floor.y - y);
  const fade = clamp01(1 - up / 260); // softer and further off the higher he is
  if (fade <= 0) return;
  const side = g.kit.K.light.dir[0] < 0 ? 1 : -1;
  const flat = floor.ledge ? 0.05 : G.flat; // a ledge has little ground in front of it for a shadow to fall on
  const spot = pool(g);
  ctx.save();
  if (floor.ledge) { g.world(); ctx.beginPath(); ctx.rect(floor.x0, floor.y - 20, floor.x1 - floor.x0, 40); ctx.clip(); }
  const sm = soften(g, fig, G.col, SHADOW, m);
  const [kx, ky] = SHADOW;
  ctx.globalAlpha = (G.passes > 1 ? 0.72 : 0.44) * fade * fade;
  ctx.setTransform(kx, 0, -side * G.shear * ky, -flat * ky, (x + side * G.shear * up) * g.S + g.ox, (floor.y + flat * up) * g.S + g.oy);
  ctx.drawImage(sm.img, -sm.ox, -sm.oy);
  g.dirty();
  if (up > 6 || s.down) {
    ctx.globalAlpha = 0.55 * fade;
    g.blitXY(spot, x, floor.y, s.down ? 2.6 : 1.7 - fade * 0.5, 1.2);
  } else {
    const p = s.pose;
    for (const [u, h] of [[p.nu, p.nh], [p.fu, p.fh]]) {
      const k = clamp01(1.25 - (h + up) / 13);
      if (k > 0) { ctx.globalAlpha = 0.85 * k; g.blitK(spot, x + s.face * (u + 1.5), floor.y, 0.5 + 0.18 * k); }
    }
  }
  ctx.restore();
  g.dirty();
}

/** Soft light all round him: a glow in the air, and (given a `fig`) his own shape a little larger than himself. */
function halo(g, fig, x, y, color, amount, m) {
  const { ctx } = g;
  const air = g.sprite(`hero|glow${color}`, -62, -70, 62, 70, (c) => {
    c.scale(1, 1.12);
    const r = c.createRadialGradient(0, 0, 8, 0, 0, 62);
    r.addColorStop(0, rgba(color, 0.5)); r.addColorStop(0.5, rgba(color, 0.2)); r.addColorStop(1, rgba(color, 0));
    c.fillStyle = r; c.fillRect(-62, -62, 124, 124);
  });
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = Math.min(1, amount * 0.85);
  g.blit(air, x, y - 38);
  if (fig) {
    const sm = soften(g, fig, color, LIGHT, m);
    ctx.globalAlpha = amount * 0.26;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      ctx.setTransform(LIGHT[0], 0, 0, LIGHT[1], x * g.S + g.ox + Math.cos(a) * 3 * g.S, y * g.S + g.oy + Math.sin(a) * 3 * g.S);
      ctx.drawImage(sm.img, -sm.ox, -sm.oy);
    }
    g.dirty();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

/** What the eye keeps of something fast: his own colours drawn out behind him along (dx, dy), and a few fine streaks. */
function smear(g, fig, x, y, dx, dy) {
  const { ctx } = g;
  const across = dy !== 0;
  const slot = across ? 'hero|smearDown' : 'hero|smear';
  let s = g.cache.get(slot);
  if (!s) { // squeezed to a few pixels along the way he goes: stretched out again, that is a blur
    const img = across ? makeCanvas(fig.w / 3, 14) : makeCanvas(14, fig.h / 3);
    s = { img, ctx: img.getContext('2d') };
    s.ctx.imageSmoothingQuality = 'high';
    g.cache.set(slot, s);
  }
  const { width: w, height: h } = s.img;
  s.ctx.globalCompositeOperation = 'copy';
  const near = 60 * g.S; // only the body itself, not the whole stage
  if (across) s.ctx.drawImage(fig.img, 0, fig.oy - 90 * g.S, fig.w, 90 * g.S, 0, 0, w, h);
  else s.ctx.drawImage(fig.img, fig.ox - near / 2, 0, near, fig.h, 0, 0, w, h);
  s.ctx.globalCompositeOperation = 'destination-in';
  const l = across ? s.ctx.createLinearGradient(0, h, 0, 0) : s.ctx.createLinearGradient(dx > 0 ? w : 0, 0, dx > 0 ? 0 : w, 0);
  l.addColorStop(0.08, 'rgba(0,0,0,0)'); l.addColorStop(0.28, 'rgba(0,0,0,0.75)'); l.addColorStop(0.45, 'rgba(0,0,0,0.42)'); l.addColorStop(1, 'rgba(0,0,0,0)');
  s.ctx.fillStyle = l; s.ctx.fillRect(0, 0, w, h);
  g.dev();
  const long = 120 * g.S;
  const px = x * g.S + g.ox;
  const py = y * g.S + g.oy;
  const lead = 22 * g.S; // it starts inside him
  if (across) ctx.drawImage(s.img, px - fig.ox, py - lead * 1.5 - long, fig.w, long);
  else ctx.drawImage(s.img, dx > 0 ? px + lead - long : px - lead, py - fig.oy, long, fig.h);

  g.world();
  const pale = g.kit.K.light.rim.col;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const n = (i * 7 + Math.floor(g.t * 30)) % 5;
    const off = (i - 2) * 11 + (n - 2) * 1.6;
    const [sx, sy] = dx ? [x - dx * (18 + n * 5), y - 30 + off] : [x + off * 0.8, y - dy * (30 + n * 6)];
    const len = 34 + n * 13;
    const f = ctx.createLinearGradient(sx, sy, sx - dx * len, sy - dy * len);
    f.addColorStop(0, rgba(pale, 0)); f.addColorStop(0.2, rgba(pale, 0.45)); f.addColorStop(1, rgba(pale, 0));
    ctx.strokeStyle = f; ctx.lineWidth = 0.9 + (i % 2) * 0.5;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - dx * len, sy - dy * len); ctx.stroke();
  }
}

/** The blur of two blades going round him: the half behind him, or the half in front. */
function blades(g, x, y, front) {
  const N = 12; // a half turn, after which one blade is where the other was
  const i = ((Math.floor(((g.t * SPIN) / Math.PI) * N) % N) + N) % N;
  g.blit(g.sprite(`hero|blades${i}${front ? 'f' : 'b'}`, -52, -22, 52, 22, (c) => {
    const { K } = g.kit;
    const steel = K.light.amb ? '#c4cfe8' : '#fbf3dc';
    c.lineCap = 'butt';
    for (const half of [0, Math.PI]) {
      const head = (i / N) * Math.PI + half;
      for (let j = 0; j < 26; j++) { // from the blade back along the way it came
        const a = head - j * 0.075;
        if ((Math.sin(a) > 0) !== front) continue;
        const near = 1 + 0.3 * Math.sin(a);
        for (const [w, k] of [[11, 0.18], [6, 0.28], [2, 0.46]]) {
          c.strokeStyle = rgba(steel, k * Math.min(1, (j + 1) / 5) * (1 - j / 26) ** 1.6); c.lineWidth = w * near;
          c.beginPath(); c.ellipse(0, 0, 44, 13, 0, a - 0.08, a); c.stroke();
        }
      }
    }
  }), x, y - 49);
}

// ---- the interface over their heads -------------------------------------------------------------------------------

function chargeRing(g, x, y, charge) {
  const { ctx } = g;
  const full = charge >= 0.995;
  g.world();
  ctx.lineCap = 'round';
  const ring = (w, col, a = 1) => { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(x, y, 9, -Math.PI / 2, -Math.PI / 2 + TAU * a); ctx.stroke(); };
  ring(6.4, rgba(INK, 0.9)); ring(4.6, CREAM); ring(3.2, '#2c2230');
  ring(3.2, full ? (Math.floor(g.t * 12) % 2 ? '#fffbe8' : '#f6cc52') : '#e0a93a', clamp01(charge));
}

function lifeBar(g, cx, y, hp) {
  const { ctx } = g;
  const w = 40;
  g.world();
  const box = (x, top, bw, bh, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x, top, bw, bh, bh / 2); ctx.fill(); };
  box(cx - w / 2 - 2.4, y - 2.4, w + 4.8, 9.8, rgba(INK, 0.85));
  box(cx - w / 2 - 1.4, y - 1.4, w + 2.8, 7.8, CREAM);
  box(cx - w / 2, y, w, 5, '#241a26');
  if (hp > 0.02) { box(cx - w / 2, y, Math.max(5, w * hp), 5, '#cf4a35'); box(cx - w / 2 + 1.5, y + 0.9, Math.max(2, w * hp - 3), 1.2, 'rgba(255,225,205,0.45)'); }
}

// ---- drawing ----------------------------------------------------------------------------------------------------

/**
 * Draw one hero from a HeroView.
 * @param {object} [info] what the renderer remembers about this hero: seconds since the last shot, landing and hurt.
 *                 The frozen default means nothing is known, and then nothing is remembered between frames either
 * @param {boolean} [isMe] the view's own hero: no health bar over its head (the HUD has it)
 * @param {object} [mission] MissionDef: where the ground and the ledges are, for his shadow. No mission, no shadow
 */
export function drawHero(g, h, info = NO_INFO, isMe = true, mission = null) {
  const { ctx } = g;
  const x = num(h.x);
  const y = num(h.y);
  const m = Object.isFrozen(info) ? null : recall(g, h);
  const s = stand(h, info, m, g.t);
  const { cls, pose, down, anim, aim, face } = s;

  // The view's own hero, and any hero with something special about him, is put together on the stage. Another goes straight
  // onto the picture, and onto the stage only now and then, for his shadow.
  const pen = penFor(g);
  const fig = pen.figure;
  const turned = face > 0 ? -1 : 1;
  const hurt = num(info.sinceHurt, 99) < 0.09;
  const glow = !down && (h.invuln || (h.ability && h.ability !== 'bulwark')); // the banner glows for itself
  const quick = anim === 'dodge' || anim === 'slide' || anim === 'barge' || anim === 'rush';
  const direct = !isMe && m && !hurt && !glow && !(quick || anim === 'slam');
  const floor = floorUnder(mission, x, y);
  let tip = null;
  if (m) m.rest = direct ? 0.15 : 0.045;
  if (!direct || (floor && shadowDue(g, m))) { pen.begin(cls.id, turned); tip = cls.draw(pen, pose, s.act); }

  if (floor) shade(g, fig, x, y, s, floor, m);
  if (quick) smear(g, fig, x, y, s.vx < 0 ? -1 : 1, 0);
  else if (anim === 'slam') smear(g, fig, x, y, 0, 1);
  if (glow) halo(g, s.whirl ? null : fig, x, y, h.invuln ? '#fff6dc' : '#ffc65a', h.invuln ? 0.6 + 0.25 * Math.sin(g.t * 26) : 0.62 + 0.1 * Math.sin(g.t * 9), m);
  if (hurt) { // white for a frame or two
    pen.ctx.setTransform(1, 0, 0, 1, 0, 0);
    pen.ctx.globalCompositeOperation = 'source-atop';
    pen.ctx.fillStyle = 'rgba(255,252,244,0.86)';
    pen.ctx.fillRect(0, 0, fig.w, fig.h);
  }
  if (s.whirl) { // turning on the spot: narrower as he comes side on
    blades(g, x, y, false);
    g.blitXY(fig, x, y, 0.55 + 0.45 * Math.abs(Math.cos(g.t * SPIN)), 1);
    blades(g, x, y, true);
  } else if (direct) {
    pen.begin(cls.id, turned, [x, y]);
    tip = cls.draw(pen, pose, s.act);
    g.dirty();
  } else g.blit(fig, x, y);
  if (anim === 'rush') g.blit(g.sprite('hero|pew', -50, -34, 50, 20, (c) => pew(c, g.kit.K, 78)), x + (s.vx < 0 ? -26 : 26), y - 30);
  const hand = { x: x - tip[0] * face, y: y + tip[1] }; // where his shots leave him
  if (m) m.hand = hand;

  const charge = num(h.charge);
  if (charge > 0.02 && !down) chargeRing(g, hand.x + Math.cos(aim) * 42, hand.y + Math.sin(aim) * 42, clamp(charge, 0, 1));
  if (!isMe && !down) lifeBar(g, x, y - cls.build.tall - 16, clamp01(num(h.hp, 1) / Math.max(1, num(h.maxHp, 1))));
  if (down) {
    for (let i = 0; i < 3; i++) {
      const a = g.t * 5 + (i * TAU) / 3;
      g.blit(smallStar(g), x - face * 34 + Math.cos(a) * 13, y - 26 + Math.sin(a) * 4);
    }
    if (num(h.raise) > 0) chargeRing(g, x, y - 62, clamp01(h.raise)); // somebody has hold of him
  }
}
