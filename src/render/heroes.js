// Heroes. There are only ever a few, and their weapon arm follows a free aim angle, so they are drawn as vectors
// every frame instead of being baked. All four classes share one rig: a pose (from HeroView.anim) places the
// feet, leans and squashes the body, and the class supplies the body and the weapon arm.
//
// Drawings face right with the centre of the feet at (0, 0); the Fletcher is the mockup's, point for point.

import { smallStar } from './bits.js';
import { textStyle } from './gfx.js';
import { INK, BONE, RED, GOLD, WHITE, SKIN, CHEEK, TUNIC, BOOT, WOOD, STEEL, MOUND, display } from './palette.js';
import { lookName } from './projectiles.js';
import {
  P, TAU, circ, dab, ell, fillInk, fillInkP, ink2, inkLine, isSilhouette, poly, rr, seg, silhouette, twinkle,
} from './shapes.js';
import { clamp01, easeOut, idNum, num } from './util.js';
import * as W from './weapon-art.js';

const HIP_PIVOT = 14; // the body leans and squashes about a point this far above the feet
const KEY_STYLE = textStyle(display(800, 13), INK);

/** Brow, eye, mouth and cheek around an eye at (ex, ey). mood: 0 calm, 1 wide-eyed, 2 gritted, 3 out cold. */
function face(ctx, ex, ey, mood, mouth = true) {
  circ(ctx, ex - 7, ey + 6, 3); dab(ctx, CHEEK);
  if (mood !== 3) { circ(ctx, ex, ey, mood === 1 ? 2.7 : 2); dab(ctx, INK); }
  ctx.beginPath();
  if (mood === 3) {
    seg(ctx, ex - 2.5, ey - 2.5, ex + 2.5, ey + 2.5);
    seg(ctx, ex - 2.5, ey + 2.5, ex + 2.5, ey - 2.5);
  } else if (mood === 1) seg(ctx, ex - 4, ey - 8, ex + 4, ey - 7.5);
  else if (mood === 2) seg(ctx, ex - 4, ey - 7.5, ex + 4, ey - 3.5);
  else seg(ctx, ex - 4, ey - 6, ex + 4, ey - 4);
  if (mouth) {
    if (mood === 1) { ctx.moveTo(ex + 4.5, ey + 7); ctx.arc(ex + 2.5, ey + 7, 2, 0, TAU); } else seg(ctx, ex, ey + 7, ex + 4, ey + 6);
  }
  inkLine(ctx, 2.2);
}

/** A cloak thrown wide for a glide; `flap` wobbles it. */
function cloak(ctx, color, flap) {
  ctx.beginPath();
  ctx.moveTo(-10, -44); ctx.quadraticCurveTo(-34, -66 + flap, -56, -60 + flap * 2);
  ctx.quadraticCurveTo(-44, -44, -48, -30 - flap); ctx.quadraticCurveTo(-30, -30, -12, -22);
  ctx.closePath();
  fillInk(ctx, color);
}

// ---- Fletcher: the mockup's hooded archer ---------------------------------------------------------------------

const fletcher = {
  hipX: 5, hipY: -16, legW: 7, shoe: 7, stride: 1, pivot: [19, -30], tip: 54, top: 93,
  body(ctx, p) {
    if (p.cape) cloak(ctx, RED, p.flap);
    ctx.save();
    ctx.translate(-16, -50); ctx.rotate(p.tail);
    poly(ctx, [-1, -2, -21, -11, -12, 4]); fillInk(ctx, RED);
    ctx.restore();
    rr(ctx, -15, -40, 30, 28, 10); fillInk(ctx, TUNIC);
    ctx.beginPath(); seg(ctx, -14, -23, 14, -23); inkLine(ctx, 2.5);
    fillInkP(ctx, P('M-19 -41Q-26 -72 -1 -76Q22 -76 22 -54Q22 -42 11 -39Z'), RED);
    circ(ctx, 7, -53, 11); fillInk(ctx, SKIN);
    fillInkP(ctx, P('M-2 -75Q6 -93 18 -91Q14 -80 5 -73Z'), GOLD, 2.5);
    face(ctx, 11, -54, p.mood);
  },
  /** since: seconds since this hero last loosed; firing/charge from the view. */
  arm(a) {
    if (a.charge > 0) return { rot: 0, push: 0, pull: a.charge, loaded: true };
    if (!a.firing) return { rot: 0, push: 0, pull: 0.3, loaded: true };
    const s = a.since < 5 ? a.since : (a.t % 0.24); // no shot events seen: run the cycle off the clock
    if (s < 0.05) return { rot: 0, push: 0, pull: 0, loaded: false }; // just loosed
    return { rot: 0, push: 0, pull: easeOut(clamp01((s - 0.05) / 0.13)), loaded: true }; // drawing the next one
  },
  drawArm(ctx, m) {
    if (m.weapon === 'bolt') { // a crossbow: stock, a short prod across the front, the bolt on top
      ctx.beginPath(); seg(ctx, -12, 0, 12, 0); ink2(ctx, SKIN, 4, 8);
      ctx.beginPath(); seg(ctx, 6, 2, 40, 2); ink2(ctx, MOUND, 5, 9);
      ctx.beginPath(); ctx.moveTo(34, -16); ctx.quadraticCurveTo(44 - m.pull * 3, 2, 34, 20); ink2(ctx, WOOD, 3.5, 7.5);
      const sx = 34 - 14 * m.pull;
      ctx.beginPath(); ctx.moveTo(34, -16); ctx.lineTo(sx, 2); ctx.lineTo(34, 20); inkLine(ctx, 1.5);
      if (m.loaded) { ctx.translate(sx + 34, 2); W.bolt(ctx); }
      return;
    }
    const tall = m.weapon === 'longbow' ? 1.22 : 1; // a longbow is the same bow, taller
    ctx.beginPath(); ctx.moveTo(18, -28 * tall); ctx.quadraticCurveTo(44 - m.pull * 4, 0, 18, 28 * tall); ink2(ctx, WOOD, 4, 8);
    const sx = 18 - 16 * m.pull;
    ctx.beginPath(); ctx.moveTo(18, -28 * tall); ctx.lineTo(sx, 0); ctx.lineTo(18, 28 * tall); inkLine(ctx, 1.5);
    ctx.beginPath(); seg(ctx, -12, 0, 20, 0); ink2(ctx, SKIN, 4, 8);
    if (m.loaded) { ctx.translate(sx + 48, 0); W.arrow(ctx); }
  },
};

// ---- Reaver: stocky, bearded, and never short of an axe ---------------------------------------------------------

const REAVER_TUNIC = '#4f6f9f';
const BEARD = '#e8893a';
const reaver = {
  hipX: 8, hipY: -15, legW: 9, shoe: 8.5, stride: 0.9, pivot: [13, -35], tip: 38, top: 90,
  body(ctx, p) {
    if (p.cape) cloak(ctx, '#8c4a3a', p.flap);
    ctx.save(); ctx.translate(-15, -44); ctx.rotate(-0.6); W.axe(ctx); ctx.restore(); // the spare, across the back
    rr(ctx, -21, -46, 42, 35, 13); fillInk(ctx, REAVER_TUNIC);
    ctx.beginPath(); seg(ctx, -20, -22, 20, -22); inkLine(ctx, 2.5);
    rr(ctx, -4.5, -26.5, 9, 9, 2); fillInk(ctx, GOLD, 2);
    rr(ctx, -20, -52, 38, 11, 5.5); fillInk(ctx, BONE, 2.5); // fur collar
    circ(ctx, 5, -60, 13.5); fillInk(ctx, SKIN);
    fillInkP(ctx, P('M-7 -59Q-9 -38 8 -33Q23 -38 19 -59Q13 -51 6 -52Q0 -51 -7 -59Z'), BEARD);
    fillInkP(ctx, P('M-7 -74Q-18 -77 -17 -90Q-9 -84 -3 -78Z'), BONE, 2.5);
    fillInkP(ctx, P('M15 -76Q26 -79 26 -91Q18 -85 11 -79Z'), BONE, 2.5);
    fillInkP(ctx, P('M-9 -63Q-9 -80 5 -80Q19 -80 19 -63Z'), STEEL);
    ctx.beginPath(); seg(ctx, -8, -67, 18, -67); inkLine(ctx, 2);
    face(ctx, 10, -57, p.mood === 0 ? 2 : p.mood, false);
  },
  arm(a) {
    if (!a.firing && !(a.charge > 0)) return { rot: 0.1, push: 0, loaded: true }; // at the ready, axe held out in front
    const s = a.since < 5 ? a.since : (a.t % 0.36);
    if (s < 0.08) return { rot: 0.6, push: 3, loaded: false }; // just let go
    const k = easeOut(clamp01((s - 0.08) / 0.2));
    return { rot: 0.6 - 2.3 * k, push: 0, loaded: s > 0.12 }; // reach back for the next one
  },
  drawArm(ctx, m) {
    ctx.beginPath(); seg(ctx, -6, 0, 18, 0); ink2(ctx, SKIN, 6.5, 10.5);
    if (m.loaded) {
      ctx.save();
      ctx.translate(21, -9); ctx.rotate(0.2);
      if (m.weapon === 'hammer') W.hammer(ctx); else W.axe(ctx, m.weapon === 'greataxe');
      ctx.restore();
    }
    circ(ctx, 20, 0, 5.5); fillInk(ctx, SKIN, 2.5);
  },
};

// ---- Hexer and Warden: stand-ins until their milestone, but nobody will mix them up ----------------------------

const ROBE = '#a05aa8';
const HAT = '#7d4390';
const hexer = {
  hipX: 6, hipY: -8, legW: 6, shoe: 6, stride: 0.6, pivot: [12, -34], tip: 40, top: 102,
  body(ctx, p) {
    if (p.cape) cloak(ctx, HAT, p.flap);
    fillInkP(ctx, P('M-13 -44L13 -44L19 -5Q0 1 -19 -5Z'), ROBE);
    ctx.beginPath(); seg(ctx, -15, -26, 15, -26); inkLine(ctx, 2.5);
    twinkle(ctx, 0, -15, 5.5); fillInk(ctx, GOLD, 1.8);
    circ(ctx, 5, -54, 11); fillInk(ctx, SKIN);
    fillInkP(ctx, P('M-2 -50Q3 -30 14 -48Q7 -45 -2 -50Z'), BONE, 2.5);
    fillInkP(ctx, P('M-8 -62Q-2 -90 -16 -102Q8 -100 17 -62Z'), HAT);
    ell(ctx, 4, -62, 20, 5.5); fillInk(ctx, HAT);
    ctx.beginPath(); ctx.moveTo(-8, -69); ctx.quadraticCurveTo(4, -66, 16, -69); inkLine(ctx, 3, GOLD);
    face(ctx, 10, -55, p.mood, false);
  },
  arm(a) {
    const s = a.since < 5 ? a.since : (a.t % 0.3);
    return { rot: 0, push: a.firing ? 5 * (1 - clamp01(s / 0.12)) : 0, glow: a.firing ? 1 : 0.6, loaded: true };
  },
  drawArm(ctx, m) {
    ctx.beginPath(); seg(ctx, 14, 0, 35, 0); ink2(ctx, WOOD, 3, 7);
    ctx.beginPath(); seg(ctx, -6, 0, 11, 0); ink2(ctx, ROBE, 6, 10);
    circ(ctx, 14, 0, 3.8); fillInk(ctx, SKIN, 2.2);
    twinkle(ctx, 39, 0, 8 * m.glow); fillInk(ctx, GOLD, 1.8);
  },
};

const TABARD = '#dba63e';
const SHIELD = '#2f8f9d';
const warden = {
  hipX: 6, hipY: -15, legW: 8, shoe: 7.5, stride: 0.9, pivot: [2, -38], tip: 46, top: 78,
  body(ctx, p) {
    if (p.cape) cloak(ctx, SHIELD, p.flap);
    rr(ctx, -16, -44, 32, 31, 9); fillInk(ctx, TABARD);
    ctx.beginPath(); seg(ctx, -15, -24, 15, -24); inkLine(ctx, 2.5);
    circ(ctx, 5, -56, 11.5); fillInk(ctx, SKIN);
    fillInkP(ctx, P('M-6 -60Q-6 -75 5 -75Q16 -75 16 -60Z'), STEEL);
    rr(ctx, -13, -62.5, 36, 6.5, 3.2); fillInk(ctx, STEEL, 2.5);
    face(ctx, 10, -54.5, p.mood);
    fillInkP(ctx, P('M6 -47L30 -47L30 -27Q30 -13 18 -7Q6 -13 6 -27Z'), SHIELD);
    ctx.beginPath(); seg(ctx, 18, -45, 18, -10); seg(ctx, 8, -33, 28, -33); inkLine(ctx, 2.5, GOLD);
    circ(ctx, 18, -33, 4); fillInk(ctx, GOLD, 2);
  },
  arm(a) {
    const s = a.since < 5 ? a.since : (a.t % 0.4);
    if (!a.firing) return { rot: 0, push: 0, loaded: true };
    return s < 0.1 ? { rot: 0, push: 12, loaded: false } : { rot: 0, push: -8 * clamp01((s - 0.1) / 0.2), loaded: true };
  },
  drawArm(ctx, m) {
    ctx.beginPath(); seg(ctx, -8, 0, 9, 0); ink2(ctx, SKIN, 5, 9);
    if (m.loaded) { ctx.save(); ctx.translate(36, -1); W.javelin(ctx, SHIELD); ctx.restore(); }
    circ(ctx, 10, 0, 4.2); fillInk(ctx, SKIN, 2.2);
  },
};

const CLASSES = { fletcher, reaver, hexer, warden };
const classOf = (id) => CLASSES[id] || fletcher;

// ---- poses ------------------------------------------------------------------------------------------------------

function poseOf(h, cls, t, faceDir, sinceLand) {
  const p = {
    rot: 0, dx: 0, dy: 0, sx: 1, sy: 1, lf: [-7, 0], rf: [7, 0],
    tail: 0, cape: false, flap: 0, mood: 0, streak: 0, lie: 0,
  };
  const aT = num(h.animT, t);
  const anim = h.down ? 'down' : h.anim;
  const vx = num(h.vx);
  const fwd = vx * faceDir >= 0 ? 1 : -1; // -1: moving backwards while aiming the other way
  switch (anim) {
    case 'run': {
      const speed = Math.max(140, Math.abs(vx) || 330);
      const ph = ((aT * speed) / 118) * TAU; // one full cycle every 118 px
      const s = Math.sin(ph);
      const c = Math.cos(ph);
      p.lf = [(-2 + 10 * s * fwd) * cls.stride, -Math.max(0, c) * 7];
      p.rf = [(2 - 10 * s * fwd) * cls.stride, -Math.max(0, -c) * 7];
      p.dy = -Math.abs(s) * 2.5;
      p.rot = fwd > 0 ? 0.1 : -0.07;
      p.tail = -0.3 + 0.14 * Math.sin(ph * 2);
      break;
    }
    case 'jump': p.lf = [-8, -10]; p.rf = [5, -3]; p.sx = 0.95; p.sy = 1.06; p.tail = -1; p.rot = 0.05; break;
    case 'fall': p.lf = [-10, -4]; p.rf = [9, -7]; p.tail = 0.9 + 0.1 * Math.sin(t * 22); p.mood = 1; p.rot = -0.04; break;
    case 'dodge':
      p.rot = 0.5 * fwd; p.dy = 6; p.lf = [-17 * fwd, -5]; p.rf = [-6 * fwd, -1];
      p.sx = 1.08; p.sy = 0.93; p.tail = -0.35; p.mood = 2; p.streak = fwd;
      break;
    case 'slide': p.rot = -0.42; p.dy = 12; p.dx = -4; p.lf = [9, -1]; p.rf = [19, -3]; p.tail = -0.25; p.mood = 2; p.streak = 1; break;
    case 'slam': p.sx = 0.9; p.sy = 1.12; p.lf = [-4, 1]; p.rf = [4, 1]; p.tail = 1.35; p.mood = 2; p.streak = 2; break;
    case 'glide':
      p.rot = 0.22; p.lf = [-13, -6]; p.rf = [-5, -2]; p.cape = true; p.flap = 3 * Math.sin(t * 13);
      p.tail = 0.3 + 0.08 * Math.sin(t * 14);
      break;
    case 'down': p.lie = easeOut(clamp01(aT / 0.22)); p.mood = 3; p.tail = 1; break;
    default: p.dy = Math.sin(t * 2.6 + idNum(h.id)) * 0.9; p.tail = 0.05 * Math.sin(t * 2.6); break;
  }
  if (sinceLand < 0.14 && (anim === 'idle' || anim === 'run')) { // a little squash on touching down
    const k = 1 - sinceLand / 0.14;
    p.sy *= 1 - 0.16 * k; p.sx *= 1 + 0.1 * k; p.dy += 2 * k;
  }
  return p;
}

function streaks(ctx, kind, t) {
  if (isSilhouette()) return;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  if (kind === 2) { // plunging down: lines above
    for (let i = 0; i < 3; i++) {
      const x = -15 + i * 15;
      const y = -100 - (i % 2) * 8;
      seg(ctx, x, y, x, y - 18 - ((i * 7 + Math.floor(t * 30)) % 3) * 6);
    }
  } else { // dashing: lines behind
    const dir = kind < 0 ? 1 : -1;
    for (let i = 0; i < 3; i++) {
      const y = -58 + i * 19;
      const x = 30 + (i % 2) * 8;
      seg(ctx, dir * x, y, dir * (x + 20 + ((i * 5 + Math.floor(t * 30)) % 3) * 7), y);
    }
  }
  inkLine(ctx, 2.5);
  ctx.globalAlpha = 1;
}

/** The figure itself, facing right, feet at the origin. `m` is the weapon arm's state; `angle` its local aim. */
function figure(ctx, cls, p, m, angle, t) {
  if (p.streak) streaks(ctx, p.streak, t);
  if (p.lie > 0) { // flat on its back, face to the sky
    ctx.translate(0, 17 * p.lie); ctx.translate(0, -38); ctx.rotate(-Math.PI / 2 * p.lie); ctx.translate(0, 38);
  }
  const c = Math.cos(p.rot);
  const s = Math.sin(p.rot);
  const bx = (x, y) => p.dx + x * p.sx * c - (y + HIP_PIVOT) * p.sy * s;
  const by = (x, y) => -HIP_PIVOT + p.dy + x * p.sx * s + (y + HIP_PIVOT) * p.sy * c;
  ctx.beginPath();
  seg(ctx, bx(-cls.hipX, cls.hipY), by(-cls.hipX, cls.hipY), p.lf[0], p.lf[1] - 2);
  seg(ctx, bx(cls.hipX, cls.hipY), by(cls.hipX, cls.hipY), p.rf[0], p.rf[1] - 2);
  inkLine(ctx, cls.legW);
  ell(ctx, p.lf[0] - 2, p.lf[1] - 1, cls.shoe, cls.shoe * 0.58); fillInk(ctx, BOOT, 2.5);
  ell(ctx, p.rf[0] + 3, p.rf[1] - 1, cls.shoe, cls.shoe * 0.58); fillInk(ctx, BOOT, 2.5);
  ctx.save();
  ctx.translate(p.dx, -HIP_PIVOT + p.dy); ctx.rotate(p.rot); ctx.scale(p.sx, p.sy); ctx.translate(0, HIP_PIVOT);
  cls.body(ctx, p);
  ctx.restore();
  if (p.lie > 0.5) return; // out cold: no weapon arm
  ctx.save();
  ctx.translate(bx(cls.pivot[0], cls.pivot[1]), by(cls.pivot[0], cls.pivot[1]));
  ctx.rotate(angle + m.rot);
  if (m.push) ctx.translate(m.push, 0);
  cls.drawArm(ctx, m);
  ctx.restore();
}

function chargeRing(g, x, y, charge) {
  const ctx = g.ctx;
  const full = charge >= 0.995;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU);
  ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.stroke();
  ctx.strokeStyle = BONE; ctx.lineWidth = 4; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 11, -Math.PI / 2, -Math.PI / 2 + TAU * clamp01(charge));
  ctx.strokeStyle = full && Math.floor(g.t * 12) % 2 ? WHITE : full ? GOLD : RED; ctx.lineWidth = 4; ctx.stroke();
}

function lifeBar(g, cx, top, hp) {
  const ctx = g.ctx;
  rr(ctx, cx - 21, top, 42, 9, 4.5);
  ctx.fillStyle = BONE; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  if (hp > 0.02) { rr(ctx, cx - 18.5, top + 2.5, Math.max(4, 37 * clamp01(hp)), 4, 2); ctx.fillStyle = RED; ctx.fill(); }
}

const NO_INFO = Object.freeze({ sinceShot: 99, sinceLand: 99, sinceHurt: 99 });

/**
 * Draw one hero from a HeroView.
 * @param {object} [info] what the renderer remembers about this hero: seconds since its last shot, landing and hurt
 * @param {boolean} [isMe] the view's own hero: no health bar over its head (the HUD has it)
 */
export function drawHero(g, h, info = NO_INFO, isMe = true) {
  const ctx = g.ctx;
  const t = g.t;
  const cls = classOf(h.classId);
  const x = num(h.x);
  const y = num(h.y);
  const down = !!h.down || h.anim === 'down';
  const simFacing = num(h.facing, 1) < 0 ? -1 : 1;
  const aim = num(h.aim, simFacing < 0 ? Math.PI : 0);
  const whirl = h.ability === 'whirl' && !down;

  // the body faces where the weapon points, so the arm never crosses behind the back
  let faceDir = simFacing;
  const ca = Math.cos(aim);
  if (!down && h.anim !== 'slide' && Math.abs(ca) > 0.12) faceDir = ca < 0 ? -1 : 1;
  if (whirl) faceDir = Math.floor(t * 12) % 2 ? 1 : -1; // spinning

  const p = poseOf(h, cls, t, faceDir, num(info.sinceLand, 99));
  const m = cls.arm({ firing: !!h.firing, charge: num(h.charge), since: num(info.sinceShot, 99), t });
  const primary = h.look && typeof h.look.primary === 'string' ? h.look.primary : '';
  m.weapon = primary.includes('long') ? 'longbow' : lookName(primary); // what is in the hand follows what is equipped
  let angle = faceDir > 0 ? aim : Math.PI - aim;
  if (whirl) { angle = 0; m.rot = 0; m.loaded = true; }

  g.world();
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(faceDir, 1);
  ctx.lineJoin = 'round';
  const hurt = num(info.sinceHurt, 99) < 0.09;
  try {
    if (hurt) {
      silhouette(WHITE, 0); // a hit: one white frame or two
      ctx.save(); figure(ctx, cls, p, m, angle, t); ctx.restore();
    } else {
      if (h.invuln && !down) { // immune: a bright halo that flickers between white and gold
        silhouette(Math.floor(t * 10) % 2 ? GOLD : WHITE, 8);
        ctx.save(); figure(ctx, cls, p, m, angle, t); ctx.restore();
      } else if (h.ability && !down) { // the class ability is running: a steady gold halo
        silhouette(GOLD, 6);
        ctx.save(); figure(ctx, cls, p, m, angle, t); ctx.restore();
      }
      silhouette(null);
      figure(ctx, cls, p, m, angle, t);
    }
  } finally {
    silhouette(null);
    ctx.restore();
  }

  // the rest is not mirrored
  const charge = num(h.charge);
  if (charge > 0.02 && !down) {
    const c = Math.cos(p.rot);
    const s = Math.sin(p.rot);
    const px = p.dx + cls.pivot[0] * p.sx * c - (cls.pivot[1] + HIP_PIVOT) * p.sy * s;
    const py = -HIP_PIVOT + p.dy + cls.pivot[0] * p.sx * s + (cls.pivot[1] + HIP_PIVOT) * p.sy * c;
    chargeRing(g, x + faceDir * px + Math.cos(aim) * (cls.tip + 20), y + py + Math.sin(aim) * (cls.tip + 20), charge);
  }
  if (!isMe && !down) lifeBar(g, x, y - cls.top - 16, num(h.hp, 1) / Math.max(1, num(h.maxHp, 1)));
  if (down) {
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + (i * TAU) / 3;
      g.blit(smallStar(g), x - faceDir * 34 + Math.cos(a) * 15, y - 42 + Math.sin(a) * 4);
    }
    if (!isMe) { // an ally can be raised: show the key
      const ky = y - 78 + Math.sin(t * 4) * 2;
      g.world();
      rr(ctx, x - 11, ky - 11, 22, 22, 6); ctx.fillStyle = BONE; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      g.text(KEY_STYLE, 'F', x, ky + 5, 0.5);
    }
  }
}

/** Display name of a class id, for the HUD. */
export const CLASS_NAMES = { fletcher: 'Fletcher', reaver: 'Reaver', hexer: 'Hexer', warden: 'Warden' };
export const ABILITY_NAMES = { fletcher: 'Volley', reaver: 'Whirl', hexer: 'Cataclysm', warden: 'Bulwark' };
