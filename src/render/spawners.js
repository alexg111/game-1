// Spawners: an open grave with its heap of earth and a headstone, three health pips above it, a more battered
// look at each stage, and a filled-in mound with a small sign once it is destroyed.

import { INK, BONE, RED, GOLD, DARK, PLANK, POST, STONE, MOUND, display, themeOf } from './palette.js';
import { P, ell, fillInk, fillInkP, ink2, inkLine, rr, seg } from './shapes.js';
import { tint } from './sprites.js';
import { clamp01, hash2, idNum, num } from './util.js';

const EPITAPHS = ['BRB', 'ZZZ', 'OUT', 'NAP', 'SHH', 'UP'];
const BOX = [-106, -96, 100, 26];
const FLASH_TIME = 0.08;

function headstone(ctx, stage, epitaph) {
  ctx.save();
  ctx.translate(54, 2);
  ctx.rotate([0, 0.07, 0.15][stage] || 0);
  if (stage < 2) {
    fillInkP(ctx, P('M-20 0L-20 -62Q0 -86 20 -62L20 0Z'), STONE);
    ctx.fillStyle = INK;
    ctx.font = display(800, 14);
    ctx.textAlign = 'center';
    ctx.fillText(epitaph, 0, -28);
    if (stage === 1) {
      ctx.beginPath();
      ctx.moveTo(8, -80); ctx.lineTo(3, -66); ctx.lineTo(10, -57); ctx.lineTo(4, -46);
      seg(ctx, -20, -16, -11, -12);
      inkLine(ctx, 2.2);
    }
  } else {
    // snapped in half: a jagged stump, the top lying beside it
    fillInkP(ctx, P('M-20 0L-20 -34L-11 -27L-3 -39L7 -28L20 -37L20 0Z'), STONE);
    ctx.beginPath(); seg(ctx, -9, -12, 9, -12); inkLine(ctx, 2.2);
  }
  ctx.restore();
  if (stage === 2) {
    ctx.save();
    ctx.translate(84, -3);
    ctx.rotate(1.25);
    fillInkP(ctx, P('M-14 6L-14 -8Q0 -24 14 -8L14 6L6 0L-2 8L-8 1Z'), STONE);
    ctx.restore();
  }
}

/** `raised`: the grave is up on a ledge, where there is no ground to dig into, so it is a heap of earth with an opening. */
function drawGrave(ctx, stage, epitaph, col, raised) {
  ctx.lineJoin = 'round';
  if (stage >= 3) {
    // closed: a filled mound, a stump of headstone, a sign that says so
    fillInkP(ctx, P('M54 2L36 2L36 -11L44 -6L52 -15L62 -7L72 -12L72 2Z'), STONE);
    fillInkP(ctx, P('M-58 3Q-44 -24 -2 -26Q40 -24 58 3Z'), MOUND);
    ctx.beginPath();
    ctx.moveTo(-30, -9); ctx.quadraticCurveTo(-22, -15, -13, -10);
    ctx.moveTo(14, -15); ctx.quadraticCurveTo(22, -20, 31, -13);
    ctx.moveTo(-4, -5); ctx.quadraticCurveTo(3, -9, 10, -5);
    inkLine(ctx, 2.2);
    ctx.beginPath(); seg(ctx, -18, -20, -18, -50); ink2(ctx, POST, 3.5, 8);
    ctx.save();
    ctx.translate(-18, -60); ctx.rotate(-0.07);
    rr(ctx, -28, -10, 56, 19, 4); fillInk(ctx, PLANK);
    ctx.fillStyle = INK; ctx.font = display(800, 11); ctx.textAlign = 'center';
    ctx.fillText('CLOSED', 0, 4);
    ctx.restore();
    return;
  }
  if (raised) {
    headstone(ctx, stage, epitaph);
    fillInkP(ctx, P('M-64 3Q-60 -10 -44 -12L40 -12Q52 -10 58 3Z'), MOUND);
    ell(ctx, -4, -9, 38, 7); fillInk(ctx, DARK);
    ctx.beginPath();
    seg(ctx, -50, -3, -42, -1); seg(ctx, 40, -4, 47, -2);
    if (stage > 0) seg(ctx, -20, 0, -10, 1);
    if (stage > 1) seg(ctx, 12, 0, 24, -1);
    inkLine(ctx, 2.2);
    return;
  }
  // the heap of dug-out earth, smaller as the grave is battered
  ell(ctx, -74, 2, 26 - stage * 3, 12 - stage); fillInk(ctx, MOUND);
  if (stage > 0) { ell(ctx, -44, 3, 7, 4); fillInk(ctx, MOUND, 2.5); }
  if (stage > 1) { ell(ctx, -98, 5, 5, 3); fillInk(ctx, MOUND, 2.5); }
  headstone(ctx, stage, epitaph);
  // the hole, then the near lip of grass over its lower half
  ell(ctx, 0, 5, 46, 11); fillInk(ctx, DARK);
  ctx.beginPath();
  ctx.moveTo(-45, 7); ctx.quadraticCurveTo(0, 21, 45, 7); ctx.lineTo(50, 12); ctx.lineTo(50, 22); ctx.lineTo(-50, 22); ctx.lineTo(-50, 12);
  ctx.closePath();
  ctx.fillStyle = col.grass; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-45, 7); ctx.quadraticCurveTo(0, 21, 45, 7); inkLine(ctx, 3);
  if (stage > 0) { // crumbling rim
    ctx.beginPath(); seg(ctx, -30, 15, -24, 19); seg(ctx, 18, 17, 26, 14); if (stage > 1) seg(ctx, -6, 18, 2, 21); inkLine(ctx, 2.2);
  }
}

function graveSprite(g, stage, variant, col, raised, white) {
  const key = `@grave|${col.name}|${stage}|${variant}|${raised ? 1 : 0}|${white ? 1 : 0}`;
  let s = g.cache.get(key);
  if (s) return s;
  if (white) {
    s = tint(graveSprite(g, stage, variant, col, raised, false), '#ffffff', 0.8);
    g.cache.set(key, s);
    return s;
  }
  return g.sprite(key, BOX[0], BOX[1], BOX[2], BOX[3], (c) => drawGrave(c, stage, EPITAPHS[variant], col, raised));
}

/** Three pips above the grave: each is a third of its health, emptying left to right like the mockup's. */
function pips(g, x, y, hp) {
  const ctx = g.ctx;
  g.world();
  for (let i = 0; i < 3; i++) {
    const px = x - 34 + i * 24;
    const fill = clamp01(hp * 3 - i);
    rr(ctx, px, y, 20, 11, 5.5);
    ctx.fillStyle = BONE; ctx.fill();
    if (fill > 0) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = RED;
      ctx.fillRect(px, y, 20 * fill, 11);
      ctx.restore();
    }
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  }
}

/** Draw one spawner from a SpawnerView. `mission` supplies the theme. */
export function drawSpawner(g, sp, mission) {
  const col = themeOf(mission && mission.decor && mission.decor.theme);
  const x = num(sp.x);
  const y = num(sp.y);
  const id = idNum(sp.id);
  const variant = ((id % EPITAPHS.length) + EPITAPHS.length) % EPITAPHS.length;
  const dead = !!sp.dead;
  const stage = dead ? 3 : Math.max(0, Math.min(2, num(sp.stage) | 0));
  const flash = num(sp.flash, 99);
  const hit = !dead && flash < FLASH_TIME;
  const jolt = !dead && flash < 0.16 ? Math.sin(flash * 80) * 2.5 * (1 - flash / 0.16) : 0;
  const raised = Math.abs(y - num(mission && mission.groundY, y)) > 2;
  g.blit(graveSprite(g, stage, variant, col, raised, hit), x + jolt, y);
  if (dead) return;

  // something is down there: a pair of eyes that opens now and then
  const beat = g.t * 0.45 + (id % 7) * 0.31;
  const phase = beat - Math.floor(beat);
  if (phase < 0.34) {
    const ex = x - 20 + (hash2(Math.floor(beat), id) % 40);
    const ey = raised ? y - 9 : y + 4;
    const open = phase < 0.03 || phase > 0.31 ? 1 : 3;
    g.world();
    g.ctx.fillStyle = GOLD;
    g.ctx.fillRect(ex - 5, ey - open / 2, 3.5, open);
    g.ctx.fillRect(ex + 2, ey - open / 2, 3.5, open);
  }
  pips(g, x + jolt, y - 110, clamp01(num(sp.hp, 1)));
}
