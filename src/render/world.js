// The level itself, at world depth: the wonky bell tower, headstones and other decor placed from the mission's
// seed, platforms and their posts, gates (and the ward over a closed one), and the grass-and-soil ground. Everything is drawn back to front and
// tucked a couple of pixels into the ground band, as in the mockup.

import { VIEW_W, VIEW_H } from '../shared/contracts.js';
import { createRng, hash32 } from '../shared/rng.js';
import { twinkle } from './bits.js';
import {
  INK, BONE, RED, GOLD, WHITE, DARK, PLANK, POST, STONE, STONE_DARK, STEEL, MOUND, themeOf,
} from './palette.js';
import { P, circ, ell, fillInk, fillInkP, ink2, inkLine, poly, rr, seg } from './shapes.js';
import { mirror } from './sprites.js';
import { clamp01, easeOutBack, hash2, list, num } from './util.js';

const TOWER_TILT = -0.052; // the mockup's 3 degrees
const BELL_PIVOT_Y = -318;
const GATE_HALF = 30; // half the opening between the pillars
const GATE_OPEN_TIME = 0.7;
const GATE_TOP = 232; // how far above the ground the pillars end and the ward begins
const MARGIN = 140; // cull distance beyond the view edges

// ---- decor ----------------------------------------------------------------------------------------------------

const BACK_KINDS = { stoneRound: 4, cross: 3, stoneSlant: 3, stoneWide: 2, tree: 1, fence: 2, lantern: 0.7, bush: 2 };
const FRONT_KINDS = { tuft: 6, flower: 2, mushroom: 1, pebble: 2 };
const BACK_BOX = [-64, -136, 64, 6];
const FRONT_BOX = [-16, -22, 16, 6];

function drawBackDecor(ctx, kind, v, col) {
  ctx.lineJoin = 'round';
  if (kind === 'stoneRound') {
    fillInkP(ctx, P('M-18 2L-18 -44Q0 -66 18 -44L18 2Z'), STONE);
    ctx.beginPath(); seg(ctx, -8, -34, 8, -34); seg(ctx, -6, -25, 6, -25); inkLine(ctx, 2);
  } else if (kind === 'cross') {
    fillInkP(ctx, P('M-6 2L-6 -26L-18 -26L-18 -38L-6 -38L-6 -52L6 -52L6 -38L18 -38L18 -26L6 -26L6 2Z'), STONE);
  } else if (kind === 'stoneSlant') {
    fillInkP(ctx, P('M-18 2L-16 -32Q0 -50 16 -32L18 2Z'), STONE);
    ctx.beginPath(); seg(ctx, -8, -24, 8, -24); inkLine(ctx, 2);
  } else if (kind === 'stoneWide') {
    rr(ctx, -25, -31, 50, 35, 9); fillInk(ctx, STONE);
    ctx.beginPath(); seg(ctx, -14, -20, 14, -20); seg(ctx, -10, -11, 10, -11); inkLine(ctx, 2);
    if (v % 2) { ctx.beginPath(); ctx.moveTo(12, -31); ctx.lineTo(8, -24); ctx.lineTo(13, -19); inkLine(ctx, 2); } // a crack
  } else if (kind === 'tree') {
    // a bare, wonky tree: trunk and three branches
    ctx.beginPath();
    ctx.moveTo(-2, 2); ctx.quadraticCurveTo(6, -40, -4, -78); ctx.quadraticCurveTo(-8, -100, 4, -124);
    ctx.moveTo(-3, -70); ctx.quadraticCurveTo(-24, -86, -34, -108);
    ctx.moveTo(1, -52); ctx.quadraticCurveTo(22, -62, 34, -88);
    ctx.moveTo(-2, -96); ctx.quadraticCurveTo(14, -104, 20, -118);
    ink2(ctx, MOUND, 6, 11);
  } else if (kind === 'fence') {
    ctx.beginPath(); seg(ctx, -34, -18, 34, -15); ink2(ctx, POST, 4, 8);
    for (let i = 0; i < 4; i++) {
      const x = -30 + i * 20 + ((v >> i) & 1);
      const h = 26 + ((v >> (i + 3)) & 3) * 2;
      ctx.beginPath(); ctx.moveTo(x - 4, 2); ctx.lineTo(x - 4, -h); ctx.lineTo(x, -h - 6); ctx.lineTo(x + 4, -h); ctx.lineTo(x + 4, 2);
      ctx.closePath(); fillInk(ctx, PLANK, 2.5);
    }
  } else if (kind === 'lantern') {
    ctx.beginPath(); seg(ctx, 0, 2, 0, -86); seg(ctx, 0, -84, 18, -84); ink2(ctx, POST, 4, 9);
    ctx.beginPath(); seg(ctx, 17, -82, 17, -74); inkLine(ctx, 2);
    rr(ctx, 10, -74, 14, 18, 4); fillInk(ctx, GOLD, 2.5);
    rr(ctx, 8, -77, 18, 5, 2); fillInk(ctx, DARK, 2);
  } else { // bush
    ctx.beginPath();
    ctx.moveTo(-30, 2); ctx.quadraticCurveTo(-36, -18, -18, -20); ctx.quadraticCurveTo(-12, -38, 6, -30);
    ctx.quadraticCurveTo(24, -36, 26, -16); ctx.quadraticCurveTo(38, -10, 30, 2); ctx.closePath();
    fillInk(ctx, col.grassDark);
    ctx.beginPath(); ctx.moveTo(-12, -14); ctx.quadraticCurveTo(-6, -20, 0, -14); ctx.moveTo(8, -18); ctx.quadraticCurveTo(13, -23, 18, -17);
    inkLine(ctx, 2);
  }
}

function drawFrontDecor(ctx, kind, v, col) {
  if (kind === 'tuft') {
    // flat blades, no outline: set dressing should not compete with the things you can hit
    ctx.fillStyle = col.grass;
    ctx.beginPath();
    ctx.moveTo(-8, 1); ctx.lineTo(-9, -8); ctx.lineTo(-4, -2); ctx.lineTo(-1, -12); ctx.lineTo(2, -2); ctx.lineTo(8, -8); ctx.lineTo(7, 1);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'flower') {
    ctx.strokeStyle = col.grass; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); seg(ctx, 0, 1, 1, -8); ctx.stroke();
    circ(ctx, 1, -10, 4); fillInk(ctx, [GOLD, BONE, '#f4b7a0'][v % 3], 2);
    ctx.fillStyle = INK; circ(ctx, 1, -10, 1.1); ctx.fill();
  } else if (kind === 'mushroom') {
    rr(ctx, -2.5, -7, 5, 9, 2); fillInk(ctx, BONE, 2);
    ctx.beginPath(); ctx.moveTo(-8, -6); ctx.quadraticCurveTo(0, -18, 8, -6); ctx.closePath(); fillInk(ctx, RED, 2);
    ctx.fillStyle = BONE; circ(ctx, -2, -9, 1.3); ctx.fill(); circ(ctx, 3, -8, 1.1); ctx.fill();
  } else { // pebble
    ell(ctx, 0, -1, 7, 4.5); fillInk(ctx, STONE_DARK, 2.5);
  }
}

function drawSoilDetail(ctx, kind, col) {
  ctx.lineCap = 'round';
  if (kind === 0) { // a buried bone
    ctx.strokeStyle = col.soilLight; ctx.lineWidth = 5;
    ctx.beginPath(); seg(ctx, -10, 3, 10, -3); ctx.stroke();
    ctx.fillStyle = col.soilLight;
    circ(ctx, -11, 1, 3.5); ctx.fill(); circ(ctx, -9, 5, 3.5); ctx.fill();
    circ(ctx, 9, -5, 3.5); ctx.fill(); circ(ctx, 11, -1, 3.5); ctx.fill();
  } else if (kind === 1) { // pebbles
    ctx.fillStyle = col.soilDark;
    ell(ctx, -8, 0, 7, 4.5); ctx.fill(); ell(ctx, 7, 3, 4.5, 3); ctx.fill(); ell(ctx, 3, -5, 3, 2); ctx.fill();
  } else if (kind === 2) { // a root
    ctx.strokeStyle = col.soilDark; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-14, -6); ctx.quadraticCurveTo(-4, 6, 4, -1); ctx.quadraticCurveTo(10, -6, 15, 4); ctx.stroke();
  } else { // layered streaks
    ctx.strokeStyle = col.soilDark; ctx.lineWidth = 3;
    ctx.beginPath(); seg(ctx, -16, -3, 2, -3); seg(ctx, -4, 4, 16, 4); ctx.stroke();
  }
}

// ---- tower ----------------------------------------------------------------------------------------------------

function drawTower(ctx) {
  ctx.rotate(TOWER_TILT);
  ctx.beginPath(); ctx.rect(-45, -360, 90, 360); fillInk(ctx, STONE_DARK, 3.5);
  fillInkP(ctx, P('M-57 -356L0 -462L57 -356Z'), RED, 3.5);
  fillInkP(ctx, P('M-24 -276L-24 -318Q0 -344 24 -318L24 -276Z'), DARK, 3);
  rr(ctx, -8, -210, 16, 30, 8); fillInk(ctx, DARK);
  rr(ctx, -8, -134, 16, 30, 8); fillInk(ctx, DARK);
  ctx.beginPath();
  seg(ctx, -34, -238, -20, -238); seg(ctx, 22, -164, 36, -164); seg(ctx, -32, -74, -18, -74);
  seg(ctx, 14, -300, 30, -300); seg(ctx, -30, -30, -12, -30); seg(ctx, 10, -96, 28, -96);
  inkLine(ctx, 2.5);
}

function drawBell(ctx, swing) {
  // hangs from the top of the belfry opening; (0, 0) is the pivot
  ctx.rotate(swing);
  fillInkP(ctx, P('M-14 32Q-14 4 0 2Q14 4 14 32Z'), GOLD, 3);
  ctx.fillStyle = INK;
  circ(ctx, Math.sin(-swing * 1.8) * 9, 33, 3.6);
  ctx.fill();
}

// ---- platforms and gates ----------------------------------------------------------------------------------------

function drawPlank(ctx, w, col) {
  rr(ctx, 0, 6, w, 22, 9); fillInk(ctx, PLANK);
  ctx.beginPath();
  for (let x = 46; x < w - 30; x += 88) seg(ctx, x, 14 + ((x * 7) % 9), x + 16, 14 + ((x * 7) % 9));
  inkLine(ctx, 2, '#b98d58');
  rr(ctx, 6, -1, w - 12, 10, 5); fillInk(ctx, col.platGrass);
}

function drawBlock(ctx, w, h, col) {
  rr(ctx, 0, 5, w, Math.max(22, h - 5), 7); fillInk(ctx, STONE_DARK);
  ctx.beginPath();
  for (let y = 20, r = 0; y < h - 8; y += 18, r++) for (let x = 16 + (r % 2) * 22; x < w - 20; x += 54) seg(ctx, x, y, x + 13, y);
  inkLine(ctx, 2.5);
  rr(ctx, 4, -1, w - 8, 10, 5); fillInk(ctx, col.platGrass);
}

function drawPillars(ctx) {
  for (const sx of [-1, 1]) {
    const x = sx * (GATE_HALF + 11);
    ctx.beginPath(); ctx.rect(x - 11, -204, 22, 208); fillInk(ctx, STONE_DARK);
    ctx.beginPath(); seg(ctx, x - 6, -160, x + 2, -160); seg(ctx, x - 1, -104, x + 7, -104); seg(ctx, x - 7, -48, x + 1, -48); inkLine(ctx, 2.5);
    rr(ctx, x - 16, -214, 32, 12, 4); fillInk(ctx, STONE);
    circ(ctx, x, -224, 10); fillInk(ctx, STONE);
  }
}

const IRON = '#5c4b66';
function drawLeaf(ctx) {
  // the left leaf; (0, 0) is the foot of its hinge, bars run to x = 30 (the middle of the gate)
  const tops = [-150, -166, -182];
  ctx.beginPath();
  seg(ctx, 1, -30, 29, -30); seg(ctx, 1, -128, 29, -128);
  for (let i = 0; i < 3; i++) seg(ctx, 5 + i * 10, -3, 5 + i * 10, tops[i]);
  ink2(ctx, IRON, 4.5, 9);
  for (let i = 0; i < 3; i++) {
    const x = 5 + i * 10;
    poly(ctx, [x, tops[i] - 13, x + 5, tops[i] - 2, x, tops[i] + 4, x - 5, tops[i] - 2]);
    fillInk(ctx, IRON, 2.5);
  }
}

function drawLock(ctx) {
  ctx.beginPath(); ctx.arc(0, -8, 6.5, Math.PI, 0); inkLine(ctx, 7); inkLine(ctx, 3, STEEL);
  rr(ctx, -10, -8, 20, 17, 4); fillInk(ctx, GOLD);
  ctx.fillStyle = INK; circ(ctx, 0, -1, 2.4); ctx.fill(); ctx.fillRect(-1, 0, 2, 5);
}

/** How far the ward's edge wanders from straight at height y. */
const waver = (y, t) => 4 * Math.sin(y * 0.034 + t * 2.3) + 2 * Math.sin(y * 0.083 - t * 3.4);

/**
 * The ward over a closed gate. In the simulation a closed gate is a wall with no top, so the air above the pillars
 * shimmers all the way up to `top` (a world y): nobody who jumps that high should meet a wall they cannot see.
 * `k` is how much of the ward is left: 1 while the gate is shut, falling to 0 as it opens.
 */
function drawWard(g, x, groundY, top, k) {
  const y0 = groundY - GATE_TOP;
  if (k <= 0.02 || !(top < y0)) return;
  const ctx = g.ctx;
  const t = g.t;
  const half = (GATE_HALF - 2) * k;
  const step = Math.max(24, (y0 - top) / 40);
  g.world();
  ctx.beginPath();
  ctx.moveTo(x - half, y0);
  for (let y = y0 - step; y > top; y -= step) ctx.lineTo(x - half + waver(y, t), y);
  ctx.lineTo(x - half, top); ctx.lineTo(x + half, top);
  for (let y = top + step; y < y0; y += step) ctx.lineTo(x + half + waver(y + 190, t), y);
  ctx.lineTo(x + half, y0);
  ctx.closePath();
  ctx.fillStyle = WHITE; ctx.strokeStyle = WHITE; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
  ctx.globalAlpha = 0.2 * k; ctx.fill();
  ctx.globalAlpha = 0.6 * k; ctx.stroke();
  ctx.globalAlpha = 1;
  // motes of light climbing the ward
  const span = y0 - top;
  const n = Math.min(12, Math.max(3, Math.round(span / 62)));
  const s = twinkle(g);
  for (let i = 0; i < n; i++) {
    const u = (t * 0.12 + i / n + 0.37 * (i % 3)) % 1;
    const size = (0.34 + 0.3 * Math.abs(Math.sin(t * 3.1 + i * 1.7))) * Math.min(1, k * 1.6) * Math.min(1, u * 8, (1 - u) * 8);
    if (size > 0.05) g.blitK(s, x + Math.sin(i * 2.4 + t * 0.9) * half * 0.72, y0 - u * span, size);
  }
}

// ---- the world ------------------------------------------------------------------------------------------------

const MAX_WIDTH = 200000; // far wider than any mission: keeps decor placement bounded whatever `width` says

function buildLayout(mission) {
  const width = Math.min(MAX_WIDTH, num(mission.width, VIEW_W));
  const seed = num(mission.decor && mission.decor.seed, 1);
  const avoid = [];
  for (const z of list(mission.zones)) {
    for (const s of list(z && z.spawners)) if (s) avoid.push([num(s.x) - 120, num(s.x) + 105]);
    if (z) avoid.push([num(z.x1) - 75, num(z.x1) + 75]);
  }
  if (mission.end) avoid.push([num(mission.end.x) - 80, num(mission.end.x) + 80]);
  if (mission.start) avoid.push([num(mission.start.x) - 50, num(mission.start.x) + 50]); // nothing behind the hero at the start
  const free = (x) => { for (const a of avoid) if (x > a[0] && x < a[1]) return false; return true; };

  const back = [];
  let rng = createRng(hash32(seed, 'decor-back'));
  for (let x = rng.range(30, 130); x < width; x += rng.range(85, 230)) {
    const kind = rng.weighted(BACK_KINDS);
    const item = { x, kind, v: rng.int(0, 255), tilt: rng.int(-1, 1), flip: rng.chance(0.5) };
    if (free(x)) back.push(item);
  }
  const front = [];
  rng = createRng(hash32(seed, 'decor-front'));
  for (let x = rng.range(10, 80); x < width; x += rng.range(40, 150)) {
    front.push({ x, kind: rng.weighted(FRONT_KINDS), v: rng.int(0, 255) });
  }
  return { back, front, seed: seed | 0 };
}

export function createWorld() {
  let lastMission = null;
  let layout = { back: [], front: [], seed: 1 };
  const gates = new Map(); // gate id -> { open: 0..1 }, how far each gate has swung
  let bellT = 99; // seconds since the bell last rang

  function layoutFor(mission) {
    if (mission !== lastMission) { lastMission = mission; layout = buildLayout(mission || {}); gates.clear(); bellT = 99; }
    return layout;
  }

  function gateSprites(g) {
    const pillars = g.sprite('gate|pillars', -60, -238, 60, 6, drawPillars);
    const leafL = g.sprite('gate|leafL', -6, -200, 36, 6, drawLeaf);
    let leafR = g.cache.get('gate|leafR');
    if (!leafR) { leafR = mirror(leafL); g.cache.set('gate|leafR', leafR); }
    const lock = g.sprite('gate|lock', -14, -20, 14, 14, drawLock);
    return { pillars, leafL, leafR, lock };
  }

  /** One gate at (x, groundY); `open` runs from 0 (shut) to 1 (open). Exported through the world for the gallery. */
  function drawGate(g, x, groundY, open) {
    const sp = gateSprites(g);
    const k = 1 - 0.84 * clamp01(open);
    g.blitXY(sp.leafL, x - GATE_HALF, groundY + 2, k, 1);
    g.blitXY(sp.leafR, x + GATE_HALF, groundY + 2, k, 1);
    g.blit(sp.pillars, x, groundY + 2);
    if (open <= 0) g.blit(sp.lock, x, groundY - 92);
  }

  /** One plank ledge with the left end of its walking surface at (x, y). */
  function drawLedge(g, x, y, w, col) {
    g.blit(g.sprite(`plank|${col.name}|${w}`, -3, -4, w + 3, 31, (c) => drawPlank(c, w, col)), x, y);
  }

  return {
    /** The bell rang. */
    toll() { bellT = 0; },
    bellPosition(mission) {
      const ex = num(mission && mission.end && mission.end.x, 0);
      const gy = num(mission && mission.groundY, 600);
      return { x: ex - 16, y: gy - 295 }; // the belfry, allowing for the tower's lean
    },
    drawGate,
    drawLedge,
    drawWard,

    /** Everything behind the characters, up to and including the ground. */
    draw(g, view, cam, dt) {
      const ctx = g.ctx;
      const mission = view.mission || {};
      const lay = layoutFor(view.mission);
      const col = themeOf(mission.decor && mission.decor.theme);
      const gy = num(mission.groundY, 600);
      const left = cam.x - MARGIN;
      const right = cam.x + VIEW_W + MARGIN;
      bellT += dt;

      // the bell tower at the end of the mission
      if (mission.end && typeof mission.end.x === 'number' && mission.end.x > left - 60 && mission.end.x < right + 60) {
        const ex = mission.end.x;
        g.blit(g.sprite('tower', -92, -470, 92, 14, drawTower), ex, gy + 10);
        const ring = Math.exp(-bellT * 1.1);
        const swing = 0.42 * ring * Math.sin(bellT * 9) + 0.05 * Math.sin(g.t * 1.4);
        g.world();
        ctx.save();
        ctx.translate(ex, gy + 10);
        ctx.rotate(TOWER_TILT);
        if (ring > 0.12) {
          // sound arcs either side of the belfry, as in the mockup, pulsing while the bell rings
          const k = 1 + 0.1 * Math.sin(bellT * 18);
          ctx.save();
          ctx.translate(0, -305); ctx.scale(k, k); ctx.translate(0, 305);
          ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round';
          ctx.stroke(P('M34 -324Q48 -306 38 -286M50 -334Q70 -306 54 -276M-34 -324Q-48 -306 -38 -286M-50 -334Q-70 -306 -54 -276'));
          ctx.restore();
        }
        ctx.translate(0, BELL_PIVOT_Y);
        drawBell(ctx, swing);
        ctx.restore();
      }

      // headstones and friends
      for (const d of lay.back) {
        if (d.x < left || d.x > right) continue;
        const key = `dec|${col.name}|${d.kind}|${d.v & 7}|${d.tilt}|${d.flip ? 1 : 0}`;
        const s = g.sprite(key, BACK_BOX[0], BACK_BOX[1], BACK_BOX[2], BACK_BOX[3], (c) => {
          if (d.flip) c.scale(-1, 1);
          c.rotate(d.tilt * 0.06);
          drawBackDecor(c, d.kind, d.v & 7, col);
        });
        g.blit(s, d.x, gy);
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
        if (st.open < 1) drawWard(g, gx, gy, cam.y - 40, 1 - st.open);
      }

      // platform posts, then platforms
      const plats = list(mission.platforms);
      g.world();
      ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.fillStyle = POST; ctx.lineJoin = 'round';
      for (const p of plats) {
        if (!p || !(p.w > 0) || p.x + p.w < left || p.x > right) continue;
        const top = p.y + (p.oneWay === false ? num(p.h, 22) - 2 : 26);
        const h = gy + 2 - top;
        if (h < 6) continue;
        if (p.w < 96) { ctx.fillRect(p.x + p.w / 2 - 7, top, 14, h); ctx.strokeRect(p.x + p.w / 2 - 7, top, 14, h); continue; }
        ctx.fillRect(p.x + 26, top, 14, h); ctx.strokeRect(p.x + 26, top, 14, h);
        ctx.fillRect(p.x + p.w - 40, top, 14, h); ctx.strokeRect(p.x + p.w - 40, top, 14, h);
      }
      for (const p of plats) {
        if (!p || !(p.w > 0) || p.x + p.w < left || p.x > right) continue;
        const w = Math.min(4000, Math.round(p.w));
        const h = Math.min(2000, Math.max(1, Math.round(num(p.h, 22))));
        if (p.oneWay !== false) { drawLedge(g, p.x, p.y, w, col); continue; }
        const s = g.sprite(`block|${col.name}|${w}|${h}`, -3, -4, w + 3, Math.max(27, h) + 4, (c) => drawBlock(c, w, h, col));
        g.blit(s, p.x, p.y);
      }

      // ground: grass band, soil, two ink lines
      g.world();
      const gx0 = cam.x - 40; // a little wider than the view, so the shake never shows an edge
      const gw = VIEW_W + 80;
      ctx.fillStyle = col.grass; ctx.fillRect(gx0, gy, gw, 26);
      ctx.fillStyle = col.soil; ctx.fillRect(gx0, gy + 24, gw, VIEW_H - (gy - cam.y) + 40);
      ctx.fillStyle = INK; ctx.fillRect(gx0, gy - 1.5, gw, 3); ctx.fillRect(gx0, gy + 23.5, gw, 3);

      // things buried in the soil, then tufts and flowers in front of the ground line
      for (let i = Math.floor(left / 170); i * 170 < right; i++) {
        const r = hash2(i, lay.seed + 401);
        if (r % 3 === 0) continue;
        const kind = (r >>> 4) % 4;
        const s = g.sprite(`soil|${col.name}|${kind}`, -18, -10, 18, 10, (c) => drawSoilDetail(c, kind, col));
        g.blit(s, i * 170 + ((r >>> 8) % 130), gy + 42 + ((r >>> 16) % 46));
      }
      for (const d of lay.front) {
        if (d.x < left || d.x > right) continue;
        const v = d.v % 3;
        const [bx0, by0, bx1, by1] = FRONT_BOX;
        g.blit(g.sprite(`front|${col.name}|${d.kind}|${v}`, bx0, by0, bx1, by1, (c) => drawFrontDecor(c, d.kind, v, col)), d.x, gy);
      }
    },
  };
}
