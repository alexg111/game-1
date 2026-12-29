// The inside of a bell tower, for missions whose decor.theme is 'belfry': the same job world.js does for a road. Storeys
// of wall one above the other, boards between them, ledges on brackets, the light that hangs under a shut hatch, and at the
// top the great bell, which is a spawner in the simulation and cracks like one. The pictures are in art/belfry.js.
// Deepwarren's is the shaft it was all dug from ('shaft'): lower galleries, cut out of rock, with rock over the last of them (art/cave.js).
// The Foundry's is its clock ('works'): brick and iron, with the works showing and a rail along the top of the last floor (art/works.js).

import { VIEW_H } from '../shared/contracts.js';
import { BAY, BELL_TOP, CANDLE, bay, bellFrame, bellRope, boards, bracket, greatBell, hatchWard } from './art/belfry.js';
import { GALLERY, gallery } from './art/cave.js';
import { WORKS_BAY, gantry, ironBracket, overheadRail, worksBay } from './art/works.js';
import { LAMP, lampGlow, lantern } from './art/yard.js';
import { floorsOf, SEEN_W, ZOOM } from './camera.js';
import { BEAM } from './enemies.js';
import { KEEP_BAY, keepBay } from './art/siege.js';
import { drawHeaps, drawProps, warmProps } from './roof.js';
import { warmGraves } from './spawners.js';
import { list, num } from './util.js';
import { floorUnder, roofOver } from '../shared/view.js';
import { drawRamps, warmRamps } from './ramps.js';
import { drawGround, drawRoof, warmGround, warmRoof } from './world.js';

const WARD_FADE = 0.7; // seconds the light under a hatch takes to go once it is open
const BRACKET_IN = 34; // how far in from its ends a ledge's brackets are
// what the bays of a storey have in them, from the foot of the tower up; the last is the open belfry
const STOREYS = [['times', 'slit', 'plain', 'slit'], ['window', 'plain', 'plain', 'window'], ['slit', 'window', 'window', 'slit'], ['plain', 'window', 'shelf', 'window']];
const BELFRY = ['arch', 'arch', 'arch', 'arch'];
/** The kinds of tower: how large a bay is, who paints one, what the storeys have in them, and what is cast on the bell; and who paints the floors and what holds a ledge up, where it is not timber. */
const TOWERS = {
  belfry: { name: 'tower', size: BAY, bay, storeys: STOREYS, top: BELFRY, words: undefined },
  shaft: {
    name: 'shaft', size: GALLERY, bay: gallery, words: [['BACK', -82, 20], ['TO WORK', -61, 16]],
    storeys: [['shifts', 'burrows', 'rock', 'burrow'], ['burrow', 'canteen', 'rock', 'ladder'], ['burrows', 'ladder', 'burrow', 'rock'], ['rock', 'burrow', 'shifts', 'burrows']], top: ['burrow', 'rock', 'rock', 'burrows'],
  },
  works: {
    name: 'works', size: WORKS_BAY, bay: worksBay, words: [['PLEASE', -84, 17], ['RING FOR', -65, 13.5], ['ATTENTION', -49, 13.5]],
    boards: (c, K, w, v) => gantry(c, K, w, [], v), bracket: ironBracket, rail: overheadRail, frame: (c, K, w) => { c.scale(1, 1.6); overheadRail(c, K, w); },
    storeys: [['weights', 'gears', 'hours', 'pipes'], ['brick', 'train', 'gears', 'weights'], ['pipes', 'gears', 'weights', 'train'], ['dial', 'brick', 'train', 'dial']], top: ['dial', 'gears', 'train', 'dial'],
  },
  keep: {
    name: 'keep', size: KEEP_BAY, bay: keepBay, words: [['THE LAST', -84, 17], ['ONE,', -65, 14], ['HONESTLY', -49, 14]],
    storeys: [['shelf', 'slit', 'banner', 'bread'], ['window', 'tapestry', 'bare', 'window'], ['bread', 'window', 'slit', 'banner'], ['banner', 'bare', 'window', 'shelf']], top: ['window', 'arch', 'arch', 'window'],
  },
};
const kindOf = (mission) => TOWERS[mission && mission.decor && mission.decor.theme] || TOWERS.belfry;

export function createTower() {
  const wards = new Map(); // zone -> how much of the light under its hatch is left, 1 to 0
  let lastMission = null;
  let bellT = 99; // seconds since it last rang
  let down = -1; // seconds since it was broken off

  const bayOf = (g, T, kind) => g.sprite(`@${T.name}|bay|${kind}`, 0, -T.size.h, T.size.w, 0, (c) => T.bay(c, g.kit.K, kind));
  const boardsOf = (g, T, w, v) => g.sprite(`${T.name}|boards|${w}|${v}`, -5, -10, w + 5, 30, (c) => (T.boards || boards)(c, g.kit.K, w, v));
  const bracketOf = (g, T, dir) => g.sprite(`${T.name}|bracket|${dir}`, dir < 0 ? -48 : -10, -2, dir > 0 ? 48 : 10, 56, (c) => (T.bracket || bracket)(c, g.kit.KF, dir));
  const railOf = (g, T, w) => g.sprite(`${T.name}|rail|${w}`, -8, -11, w + 8, 11, (c) => T.rail(c, g.kit.K, w));
  const bellOf = (g, T, stage) => g.sprite(`@${T.name}|bell|${stage}`, -84, -BELL_TOP - 14, 84, 24, (c) => greatBell(c, g.kit.KBIG, stage, T.words));
  const frameOf = (g, T, w) => g.sprite(`${T.name}|frame|${w}`, -8, -18, w + 8, 18, (c) => (T.frame || bellFrame)(c, g.kit.K, w));
  const ropeOf = (g, len) => g.sprite(`tower|rope|${len}`, -8, -2, 8, len + 2, (c) => bellRope(c, g.kit.K, len));
  const wardOf = (g, w) => g.sprite(`tower|ward|${w}`, 0, 0, w, 90, (c) => hatchWard(c, g.kit.K, w));
  const lampOf = (g, v) => g.sprite(`tower|lamp|${v}`, -8, -104, 32, 6, (c) => lantern(c, g.kit.KF, v + 1));
  const glowOf = (g) => g.sprite('lampglow', -92, -92, 92, 92, lampGlow);

  const bellOfMission = (mission) => { for (const z of list(mission && mission.zones)) for (const s of list(z.spawners)) if (s.bell) return { x: s.x, y: s.y, floor: z.floor }; return null; };
  const ledgesOf = (mission) => list(mission.platforms).filter((p) => p.w < mission.width);
  const baysAt = (T, n, floors) => (n === floors.length - 1 ? T.top : T.storeys[n % T.storeys.length]);

  /** The bell on its beam: swinging when it has rung, jolting when it is hit, and once it is broken off, on its way down. */
  function drawBell(g, view, mission, dt) {
    const at = bellOfMission(mission);
    const T = kindOf(mission);
    if (!at) return;
    const s = list(view.spawners).find((sp) => sp && sp.bell);
    const beam = at.y - BELL_TOP - 26;
    g.blit(frameOf(g, T, mission.width), 0, beam);
    if (s && s.dead) down = down < 0 ? 0 : down + dt;
    const flash = s ? num(s.flash, 99) : 99;
    const swing = 0.09 * Math.exp(-bellT * 0.9) * Math.sin(bellT * 5) + (flash < 0.3 ? 0.03 * Math.sin(flash * 60) * (1 - flash / 0.3) : 0) + 0.006 * Math.sin(g.t * 1.1);
    const rope = Math.round(at.floor - 78 - beam);
    g.blitRot(ropeOf(g, rope), at.x + 112, beam, swing * 0.4);
    if (down >= 0) {
      const drop = Math.min(at.floor - at.y - 4, 1200 * down * down); // half of gravity's 2,400
      const landed = drop >= at.floor - at.y - 4;
      g.blitRot(bellOf(g, T, 2), at.x, at.y + drop, landed ? 0.13 : 0.13 * Math.min(1, down * 2.4));
      return;
    }
    const a = swing;
    g.blitRot(bellOf(g, T, s ? Math.min(2, num(s.stage) | 0) : 0), at.x - Math.sin(a) * BELL_TOP, at.y - BELL_TOP * (1 - Math.cos(a)), a); // it turns about its headstock, not its rim
    if (flash < 0.09) { g.ctx.globalCompositeOperation = 'lighter'; g.ctx.globalAlpha = 0.5; g.blitRot(bellOf(g, T, 0), at.x, at.y, a); g.ctx.globalAlpha = 1; g.ctx.globalCompositeOperation = 'source-over'; }
  }

  return {
    toll() { bellT = 0; },
    bellPosition(mission) { const at = bellOfMission(mission); return at ? { x: at.x, y: at.y - 70 } : { x: 0, y: 0 }; },

    warm(g, mission) {
      const floors = floorsOf(mission);
      const T = kindOf(mission);
      const jobs = [...warmGround(g, mission), ...(mission.roof ? warmRoof(g) : [])];
      for (const kind of new Set(floors.flatMap((f, n) => baysAt(T, n, floors)))) jobs.push(() => bayOf(g, T, kind));
      jobs.push(() => boardsOf(g, T, mission.width, 0), () => boardsOf(g, T, mission.width, 1));
      if (T.rail) jobs.push(() => railOf(g, T, mission.width));
      for (const w of new Set(ledgesOf(mission).map((p) => p.w))) jobs.push(() => boardsOf(g, T, w, 0));
      jobs.push(() => { bracketOf(g, T, -1); bracketOf(g, T, 1); });
      jobs.push(...warmRamps(g, mission, (y) => floorUnder(mission, y)), ...warmProps(g, mission));
      for (let stage = 0; stage < 3; stage++) jobs.push(() => bellOf(g, T, stage));
      jobs.push(() => { frameOf(g, T, mission.width); wardOf(g, mission.width); glowOf(g); lampOf(g, 0); lampOf(g, 1); });
      return [...jobs, ...warmGraves(g, mission)];
    },

    /** What gives light, [x, y, how far] (see world.js): a lantern at each end of every floor. */
    lamps: (mission) => floorsOf(mission).flatMap((floor) => [40, mission.width - 70].map((x) => [x + LAMP[0], floor + LAMP[1], 230])),

    /** Everything behind the characters. */
    draw(g, view, cam, dt) {
      const { ctx } = g;
      const mission = view.mission;
      if (mission !== lastMission) { lastMission = mission; wards.clear(); bellT = 99; down = -1; }
      bellT += dt;
      const floors = floorsOf(mission);
      const seen = (top, bottom) => bottom > cam.y - 20 && top < cam.y + VIEW_H / ZOOM + 20;
      const T = kindOf(mission);
      const { w: BAY_W, h: BAY_H } = T.size;
      const flicker = (n) => 0.86 + 0.09 * Math.sin(g.t * 7.3 + n) + 0.05 * Math.sin(g.t * 17.1 + n * 2);

      floors.forEach((floor, n) => {
        if (!seen(floor - BAY_H, floor)) return;
        baysAt(T, n, floors).forEach((kind, i) => {
          const x = i * BAY_W;
          if (x > cam.x + SEEN_W + 20 || x + BAY_W < cam.x - 20) return;
          g.blit(bayOf(g, T, kind), x, floor);
          if (kind === 'shelf') { ctx.globalAlpha = flicker(n); g.blitK(glowOf(g), x + CANDLE[0], floor + CANDLE[1], 1.3); ctx.globalAlpha = 1; }
        });
      });
      if (T.rail && seen(floors.at(-1) - BAY_H, floors.at(-1))) g.blit(railOf(g, T, mission.width), 0, floors.at(-1) - BEAM);
      if (mission.roof) drawRoof(g, cam.x, roofOver(mission, floors.at(-1)), num(mission.decor && mission.decor.seed, 1) | 0);
      if (mission.props && seen(floors.at(-1) - BAY_H, floors.at(-1))) drawProps(g, view);
      const bell = bellOfMission(mission);
      if (bell && seen(bell.floor - BAY_H, bell.floor)) drawBell(g, view, mission, dt);

      for (const p of ledgesOf(mission)) {
        if (!seen(p.y, p.y + 70)) continue;
        g.blit(bracketOf(g, T, 1), p.x + BRACKET_IN, p.y + 12);
        g.blit(bracketOf(g, T, -1), p.x + p.w - BRACKET_IN, p.y + 12);
        g.blit(boardsOf(g, T, p.w, 0), p.x, p.y);
      }
      drawRamps(g, mission, cam.x - 20, cam.x + SEEN_W + 20, (y) => floorUnder(mission, y));
      if (mission.props) drawHeaps(g, view);
      floors.forEach((floor, n) => {
        if (!seen(floor - 110, floor + 40)) return;
        for (const [i, x] of [40, mission.width - 70].entries()) { // a lantern at each end
          g.blit(lampOf(g, i), x, floor + 1);
          ctx.globalAlpha = flicker(n * 3 + i); g.blitK(glowOf(g), x + LAMP[0], floor + 1 + LAMP[1], 1.5); ctx.globalAlpha = 1;
        }
        if (n) g.blit(boardsOf(g, T, mission.width, n % 2), 0, floor);
        else drawGround(g, cam.x, floor, num(mission.decor && mission.decor.seed, 1) | 0, mission);
      });

      for (const gate of list(view.gates)) {
        const zone = mission.zones[gate.zone];
        if (!zone || zone.hatch === undefined) continue;
        const left = gate.open ? Math.max(0, (wards.get(gate.zone) ?? 0) - dt / WARD_FADE) : 1;
        wards.set(gate.zone, left);
        if (left <= 0 || !seen(zone.hatch, zone.hatch + 110)) continue;
        ctx.globalAlpha = left * (0.8 + 0.2 * Math.sin(g.t * 1.9));
        g.blit(wardOf(g, mission.width), 0, zone.hatch + 14);
        ctx.globalAlpha = 1;
      }
    },
  };
}
