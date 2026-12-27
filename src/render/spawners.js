// Spawners: an open grave with the earth that came out of it and a headstone, and three studs above it for its health.
// It looks worse at each stage, and once it is destroyed it is filled in, with a small sign to that effect. Up on a
// ledge there is nothing to dig into, so the grave there is a raised bed: boards, a bed of earth, and a hole in it.
// Each part is a sprite of its own, so graves share the ones that do not change from one to the next.
// The Warren-folk's are tunnel mouths instead (art/tunnel.js): all of a piece, and the same on a ledge as on the ground.

import { rgba, mix } from './art/color.js';
import { ellipse, glow, paint, poly, spline, strand } from './art/paint.js';
import { PIT, clods, headstone, heap, hour, pit, signpost } from './art/props.js';
import { rng } from './art/rand.js';
import { MAT, pattern } from './art/tex.js';
import { gravePips } from './art/ui.js';
import { MOUTH, forge, forgeOut } from './art/forge.js';
import { FLAP, tent, tentStruck } from './art/siege.js';
import { DARK, tunnelClosed, tunnelMouth } from './art/tunnel.js';
import { castShadow, silhouetteHalf } from './sprites.js';
import { clamp01, hash2, idNum, list, num, table } from './util.js';

const EPITAPHS = ['BRB', 'NOT\nNOW', 'OUT', 'BACK\nIN 5', 'TOLD\nYOU', 'SHH'];
const LINTELS = ['OUT', 'STAFF', 'ALSO OUT', 'PULL', 'NO. 2', 'KNOCK'];
const STAFF = ['STAFF', 'MORE STAFF', 'SECONDS', 'HOT', 'STILL HOT', 'BUTLERS'];
const ROLL = ['OCCUPIED', 'MORE MEN', 'MESS', 'ALSO MEN', 'NO. 9', 'KNOCK'];
const FLASH_TIME = 0.08;
const STONE_X = 56; // where the headstone, and the heap with the sign behind it, stand from the middle of the grave
const HEAP_X = -74;
const BED_Y = -20; // how far up the hole in a raised bed is
const CLOSED = 3; // the stage after the last
const STONE = { w: 46, h: 80, px: 18, textY: 0.55 };

// ---- what the parts look like ----------------------------------------------------------------------------------

function drawStone(c, K, stage, text, raised) {
  const o = { ...STONE, seed: 6 + text.length, text };
  if (stage < 2) { headstone(c, K, { ...o, cracked: stage === 1, tilt: stage ? 0.085 : 0.02 }); return; }
  headstone(c, K, { ...o, part: 'stump', tilt: 0.05 }); // snapped, and the rest of it lying in the grass
  const y = raised ? 1 : 11; // (there is not much room on a ledge)
  glow(c, raised ? 20 : 42, y - 3, 30, K.light.ground.col, 0.55, 'source-over', 0.2);
  c.save(); // flat on its back, so we see it foreshortened
  c.translate(raised ? 17 : 39, y);
  c.transform(1, 0.04, -0.5, raised ? 0.25 : 0.36, 0, 0);
  c.translate(0, 24);
  headstone(c, K, { ...o, part: 'top' });
  c.restore();
}

function drawHeap(c, K, stage) {
  const r = rng(40 + stage);
  heap(c, K, { w: [28, 25, 21][stage], h: [14, 11.5, 8][stage], seed: 9 + stage, spade: stage < 2 });
  if (stage) clods(c, K, r, 9 * stage, -32, -2, 30, 4); // knocked about
}

/** The raised bed: its boards stand on the ledge at y = 0, the hole is in the middle of it. */
function drawBed(c, K, stage) {
  const C = K.pal;
  const r = rng(80);
  const earth = spline([[-54, -2, 0.2], [-55, -10, 0.3], [-50, -21 + stage], [-34, -27 + stage * 2], [-4, -26 + stage], [24, -27.5 + stage * 2], [40, -21 + stage], [44, -10, 0.3], [43, -2, 0.2]]);
  paint(c, K, earth, { col: mix(C.soil, C.soilDark, 0.2), box: [-56, -28, 46, -2], kind: 'soft', tex: MAT.earth, texUnit: 0.5, ao: 0.5, detail: (x) => clods(x, K, r, 60, -54, -27, 44, -3) });
  const hole = ellipse(-4, BED_Y + stage * 0.8, 34 - stage, 4.8 - stage * 0.3);
  c.fillStyle = '#07060b'; c.fill(hole);
  c.save(); c.clip(hole);
  const g = c.createLinearGradient(0, BED_Y - 5, 0, BED_Y + 4); g.addColorStop(0, hour(K, C.soil)); g.addColorStop(0.6, 'rgba(7,6,11,0.9)');
  c.fillStyle = g; c.fillRect(-46, BED_Y - 6, 84, 12);
  c.restore();
  // the boards, two high, and a stake at each end
  for (let row = 1; row >= 0; row--) {
    if (stage === 2 && row === 1) continue; // the top one has gone
    const y = -7.6 - row * 7.2;
    const split = stage && row === 1;
    c.save();
    if (split) { c.translate(-56, y); c.rotate(0.05); c.translate(56, -y); }
    paint(c, K, poly([[-57, y], [46, y + 0.6], [46.4, y + 7], [-57.4, y + 7]]), {
      col: mix(C.woodOld, C.woodDark, 0.2 + row * 0.2), box: [-57.5, y, 46.5, y + 7], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, tx: row * 40, ao: 0.4,
      detail: (x) => {
        x.globalAlpha = 0.7; x.fillStyle = pattern(x, 'grime', 0.5, 30 + row * 50, 3); x.fillRect(-58, y, 106, 8); x.globalAlpha = 1;
        if (split) { x.strokeStyle = 'rgba(12,8,10,0.85)'; x.lineWidth = 1.3; x.beginPath(); x.moveTo(8, y); x.lineTo(5, y + 3); x.lineTo(11, y + 4.4); x.lineTo(9, y + 7); x.stroke(); }
      },
    });
    c.restore();
  }
  for (const x of [-54, 42]) paint(c, K, poly([[x - 2.6, 1], [x - 2.4, -20], [x + 0.4, -22], [x + 2.4, -19.4], [x + 2.6, 1]]), { col: C.woodOld, box: [x - 2.6, -22, x + 2.6, 1], kind: 'cyl', axis: 'y', tex: MAT.wood, ao: 0.4 });
  if (stage === 2) { // and what it held back has come out
    const spill = spline([[-34, 1.5, 0.2], [-24, -5], [-8, -11], [10, -9], [22, -4], [30, 1.5, 0.2]]);
    paint(c, K, spill, { col: mix(C.soil, C.soilDark, 0.15), box: [-34, -11, 30, 2], kind: 'ball', tex: MAT.earth, texUnit: 0.5, ao: 0.6, detail: (x) => clods(x, K, r, 24, -32, -10, 28, 2) });
  }
}

/** Closed: filled in, tidied up as far as anybody could be bothered, and signed for. Somebody left flowers. */
function drawClosed(c, K) {
  const C = K.pal;
  const r = rng(77);
  c.save(); c.translate(STONE_X - 2, 2); headstone(c, K, { ...STONE, seed: 9, lines: false, part: 'stump', tilt: 0.05 }); c.restore();
  heapUp(c, K, r);
  c.save(); c.translate(-20, -16); signpost(c, K, ['CLOSED'], { h: 35, bw: 26, px: 11, tilt: -0.08 }); c.restore();
  c.strokeStyle = hour(K, C.grassDark); c.lineWidth = 0.9; c.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const x = 13 + i * 3.4; const y = -17 - (i % 2) * 2.4;
    c.beginPath(); c.moveTo(27, -9 + i * 0.6); c.lineTo(x, y); c.stroke();
    for (let p = 0; p < 6; p++) { const a = p * 1.05; c.fillStyle = hour(K, p % 2 ? '#e9e4d6' : '#d5cdbb'); c.beginPath(); c.ellipse(x + Math.cos(a) * 1.7, y + Math.sin(a) * 1.4, 1.5, 0.9, a, 0, 7); c.fill(); }
    c.fillStyle = hour(K, '#b98a35'); c.beginPath(); c.arc(x, y, 0.9, 0, 7); c.fill();
  }
}
function heapUp(c, K, r) {
  const C = K.pal;
  const P = spline([[-58, 4, 0.3], [-47, -8], [-26, -17], [-2, -20], [24, -16.5], [44, -8], [57, 4, 0.3]]);
  paint(c, K, P, { col: mix(C.soil, C.soilDark, 0.12), box: [-58, -21, 57, 5], kind: 'soft', tex: MAT.earth, texUnit: 0.5, ao: 0.6, detail: (x) => clods(x, K, r, 90, -56, -19, 56, 4) });
  const pat = new Path2D(); // patted down with the back of a spade
  for (const [x, y] of [[-34, -9], [2, -14], [30, -8]]) { pat.moveTo(x - 7, y + 1); pat.quadraticCurveTo(x, y - 2.4, x + 7, y + 1); }
  strand(c, K, pat, rgba(hour(K, C.soilDark), 0.7), 1.1, { lit: false });
  for (let i = 0; i < 9; i++) { const x = -46 + r() * 92; const y = -2 - 14 * (1 - (x / 58) ** 2) * r(); c.strokeStyle = hour(K, C.grass); c.lineWidth = 0.8; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 3, y - 3 - r() * 3); c.stroke(); } // first blades of grass
}

/** Something down there, looking up. */
function drawEyes(c) {
  for (const x of [-4.4, 4.4]) {
    glow(c, x, 0, 7, '#ffb443', 0.5);
    c.fillStyle = '#ffdf8c'; c.beginPath(); c.ellipse(x, 0, 2.1, 1.7, x < 0 ? 0.25 : -0.25, 0, 7); c.fill();
    c.fillStyle = '#3a2008'; c.beginPath(); c.arc(x + 0.2, 0.1, 0.7, 0, 7); c.fill();
  }
}

// ---- sprites ---------------------------------------------------------------------------------------------------

const stoneOf = (g, stage, n, raised) => g.sprite(`@grave|stone|${stage}|${n}|${stage === 2 && raised}`, -34, -92, stage === 2 ? 84 : 48, 20, (c) => drawStone(c, g.kit.K, stage, EPITAPHS[n], raised));
const heapOf = (g, stage) => g.sprite(`grave|heap|${stage}`, -36, -60, 36, 8, (c) => drawHeap(c, g.kit.KF, stage));
const pitOf = (g, stage) => g.sprite(`grave|pit|${stage}`, -64, PIT.y - PIT.ry - 12, 64, PIT.y + PIT.ry + 12, (c) => pit(c, g.kit.K, stage));
const bedOf = (g, stage) => g.sprite(`grave|bed|${stage}`, -62, -32, 52, 4, (c) => drawBed(c, g.kit.KF, stage));
const signOf = (g) => g.sprite('@grave|sign', -46, -98, 46, 5, (c) => { c.scale(1.12, 1.12); signpost(c, g.kit.KF, ['MIND THE', 'GRAVE']); });
const closedOf = (g) => g.sprite('@grave|closed', -64, -70, 92, 8, (c) => drawClosed(c, g.kit.KF));
const mouthOf = (g, stage, n) => g.sprite(`@tunnel|${stage}|${n}`, -66, -82, 66, 12, (c) => tunnelMouth(c, g.kit.KF, stage, LINTELS[n]));
const forgeOf = (g, stage, n) => g.sprite(`@forge|${stage}|${n}`, -66, -112, 66, 14, (c) => forge(c, g.kit.KF, stage, STAFF[n]));
const outOf = (g) => g.sprite('@forge|out', -68, -72, 66, 8, (c) => forgeOut(c, g.kit.KF));
const tentOf = (g, stage, n) => g.sprite(`@tent|${stage}|${n}`, -70, -120, 74, 14, (c) => tent(c, g.kit.KF, stage, ROLL[n]));
const struckOf = (g) => g.sprite('@tent|struck', -66, -72, 66, 8, (c) => tentStruck(c, g.kit.KF));
const fireOf = (g) => g.sprite('forge|fire', -40, -40, 40, 40, (c) => glow(c, 0, 0, 40, '#ff9a4a', 0.6, 'source-over'));
const shutOf = (g) => g.sprite('@tunnel|closed', -66, -72, 66, 8, (c) => tunnelClosed(c, g.kit.KF));
const studOf = (g, lit) => g.sprite(`grave|stud|${lit}`, -11, -11, 11, 12, (c) => gravePips(c, g.kit.K, 0, 0, 1, lit));
const eyesOf = (g) => g.sprite('grave|eyes', -13, -9, 13, 9, drawEyes);
const shadeOf = (g, s) => s.shade || (s.shade = castShadow(s, g.S, g.kit.K));
const flashOf = (s) => s.flash || (s.flash = silhouetteHalf(s, '#ffffff'));

/** The graves of a mission in order: which one a grave is decides its epitaph, and whether it gets a sign. */
const gravesIn = (mission) => list(mission && mission.zones).flatMap((z) => list(z && z.spawners)).filter((s) => s && !s.bell);
let known = null; // the mission `places` was read from
let places = [];
function graveNo(mission, x, id) {
  if (mission !== known) { known = mission; places = gravesIn(mission).map((s) => num(s.x)); }
  const i = places.indexOf(x);
  return i >= 0 ? i : Math.abs(idNum(id));
}
const isRaised = (y, mission) => Math.abs(y - num(mission && mission.groundY, y)) > 2;
const wordsOn = (n) => n % EPITAPHS.length;
const hasSign = (n) => n % 3 === 0;
/** Where they come out of something that is neither a grave nor on the ground: how one is painted, by how far gone it is and which it is, closed, and where the dark is in it. */
const HOLES = table({
  warren: { open: (g, stage, n) => mouthOf(g, stage, n % LINTELS.length), shut: (g) => shutOf(g), words: LINTELS.length, dark: DARK },
  clockwork: { open: (g, stage, n) => forgeOf(g, stage, n % STAFF.length), shut: (g) => outOf(g), words: STAFF.length, dark: MOUTH, fire: true },
  army: { open: (g, stage, n) => tentOf(g, stage, n % ROLL.length), shut: (g) => struckOf(g), words: ROLL.length, dark: FLAP },
});
const holeOf = (mission) => (mission && HOLES[mission.faction]) || null;

/** Small jobs that bake the graves of a mission, for the renderer's prepare(). */
export function warmGraves(g, mission) {
  const hole = holeOf(mission);
  if (hole) {
    const words = new Set(gravesIn(mission).map((s, i) => i % hole.words));
    return [() => { studOf(g, 0); studOf(g, 1); eyesOf(g); if (hole.fire) fireOf(g); }, () => shadeOf(g, hole.shut(g)), ...[...words].flatMap((n) => [0, 1, 2].map((stage) => () => { const s = hole.open(g, stage, n); shadeOf(g, s); flashOf(s); }))];
  }
  const jobs = [() => { studOf(g, 0); studOf(g, 1); eyesOf(g); }, () => shadeOf(g, signOf(g)), () => shadeOf(g, closedOf(g))];
  const stones = new Map(gravesIn(mission).map((s, i) => { const at = [wordsOn(i), isRaised(num(s.y), mission)]; return [String(at), at]; }));
  for (let stage = 0; stage < CLOSED; stage++) {
    jobs.push(() => pitOf(g, stage), () => flashOf(bedOf(g, stage)), () => { const s = heapOf(g, stage); shadeOf(g, s); flashOf(s); });
    for (const [n, raised] of stones.values()) jobs.push(() => { const s = stoneOf(g, stage, n, raised); if (!raised) shadeOf(g, s); flashOf(s); });
  }
  return jobs;
}

// ---- drawing one -----------------------------------------------------------------------------------------------

/** A part that stands up: its shadow, then the thing itself, white if it has just been hit. */
function stand(g, s, x, y, hit, flat) {
  if (!flat) { const sh = shadeOf(g, s); g.blitK(sh, x, y, sh.up); }
  g.blit(s, x, y);
  if (!hit) return;
  g.ctx.globalAlpha = 0.55;
  g.blitK(flashOf(s), x, y, 2);
  g.ctx.globalAlpha = 1;
}

/** Three studs, each a third of its health: gold draining away from left to right. */
function studs(g, x, y, hp) {
  const dark = studOf(g, 0);
  const lit = studOf(g, 1);
  for (let i = 0; i < 3; i++) {
    const px = x + (i - 1) * 19;
    const fill = clamp01(hp * 3 - i);
    if (fill < 1) g.blit(dark, px, y);
    const w = fill >= 1 ? lit.w : Math.round(lit.ox + (fill * 2 - 1) * 6.5 * g.S);
    if (fill > 0) { g.dev(); g.ctx.drawImage(lit.img, 0, 0, w, lit.h, Math.round(px * g.S) + g.ox - lit.ox, Math.round(y * g.S) + g.oy - lit.oy, w, lit.h); }
  }
}

/** Draw one spawner from a SpawnerView. `mission` tells where the ground is, and which grave this is. */
export function drawSpawner(g, sp, mission) {
  const x = num(sp.x);
  const y = num(sp.y);
  const id = idNum(sp.id);
  const n = graveNo(mission, x, sp.id);
  const hole = holeOf(mission);
  if (sp.dead) { stand(g, hole ? hole.shut(g) : closedOf(g), x, y, false); return; }
  const stage = Math.max(0, Math.min(CLOSED - 1, num(sp.stage) | 0));
  const flash = num(sp.flash, 99);
  const hit = flash >= 0 && flash < FLASH_TIME;
  const jolt = flash >= 0 && flash < 0.16 ? Math.sin(flash * 80) * 2.5 * (1 - flash / 0.16) : 0;
  const raised = isRaised(y, mission);
  if (hole) {
    stand(g, hole.open(g, stage, n), x + jolt, y + 1, hit);
    if (hole.fire) { // the fire in it, breathing
      g.ctx.globalCompositeOperation = 'lighter';
      g.ctx.globalAlpha = 0.5 + 0.2 * Math.sin(g.t * 3.1 + id) + 0.1 * Math.sin(g.t * 11 + id * 2);
      g.blitK(fireOf(g), x + hole.dark[0], y + hole.dark[1] + 10, 1.5 - stage * 0.3);
      g.ctx.globalAlpha = 1;
      g.ctx.globalCompositeOperation = 'source-over';
    }
  }
  else if (raised) {
    stand(g, stoneOf(g, stage, wordsOn(n), true), x + STONE_X + 15 + jolt, y, hit, true);
    stand(g, bedOf(g, stage), x + jolt, y, hit, true);
  } else {
    if (hasSign(n)) stand(g, signOf(g), x + HEAP_X - 6, y);
    stand(g, heapOf(g, stage), x + HEAP_X + jolt, y + 3, hit);
    stand(g, stoneOf(g, stage, wordsOn(n), false), x + STONE_X + jolt, y + 2, hit);
    g.blit(pitOf(g, stage), x, y);
  }

  // a pair of eyes that opens in the dark now and then
  const beat = g.t * 0.45 + (id % 7) * 0.31;
  const phase = beat - Math.floor(beat);
  if (phase < 0.34) {
    const open = Math.min(1, phase / 0.03, (0.34 - phase) / 0.03);
    const ex = x - 20 + (hash2(Math.floor(beat), id) % 40);
    if (hole) g.blitXY(eyesOf(g), x + hole.dark[0] + (ex - x) * 0.5, y + hole.dark[1] + 8 + stage * 4, 1.3, 1.3 * Math.max(0.12, open));
    else g.blitXY(eyesOf(g), raised ? x - 4 + (ex - x) * 0.7 : ex, raised ? y + BED_Y : y + 7, 1, Math.max(0.12, open));
  }
  studs(g, x + jolt, y - 110, clamp01(num(sp.hp, 1)));
}
