// The roof over the Pit Boss: the props that hold it up, and for each that no longer does a hole, a heap, and for a moment the end of a prop
// with nothing under it. What stands and what does not is in ViewState.props; the pictures are in art/roof.js.

import { propEnd, roofHeap, roofHole, roofProp, roofSlab } from './art/roof.js';
import { TUNING } from '../data/tuning.js';
import { roofOver } from '../shared/view.js';
import { frac, list, num } from './util.js';

const { falls: FALLS, high: HIGH, run: RUN } = TUNING.roof;
const UP = 172; // how far up into the rock a hole goes, to its brim
export const SLABS = 4;

const wholeOf = (g, h) => g.sprite(`@roof|prop|${h}`, -96, -h - 8, 96, 8, (c) => roofProp(c, g.kit.K, h));
const endOf = (g, h) => g.sprite(`roof|end|${h}`, -96, -h - 8, 96, 8, (c) => propEnd(c, g.kit.K, h));
const holeOf = (g, w, i) => g.sprite(`roof|hole|${w}|${i}`, -w / 2 - 34, -UP - 8, w / 2 + 34, 92, (c) => roofHole(c, g.kit.K, w, i + 1));
const heapOf = (g, i) => g.sprite(`roof|heap|${i}`, -RUN - 14, -HIGH - 40, RUN + 14, 10, (c) => { if (i % 2) c.scale(-1, 1); roofHeap(c, g.kit.K, RUN * 2, HIGH, i + 1); });
/** What comes down it now: not daylight, at this depth, but it is lighter up there than one would have thought. */
const beamOf = (g, w, h) => g.sprite(`roof|light|${w}`, -w / 2 - 60, -40, w / 2 + 60, h, (c) => {
  const l = c.createLinearGradient(0, -40, 0, h); l.addColorStop(0, 'rgba(150,196,214,0)'); l.addColorStop(0.18, 'rgba(150,196,214,0.036)'); l.addColorStop(1, 'rgba(150,196,214,0.006)');
  c.fillStyle = l;
  for (let k = 0.02; k < 0.47; k += 0.035) { c.beginPath(); c.moveTo(-w * k, -40); c.lineTo(w * k, -40); c.lineTo(w * k + 50, h); c.lineTo(-w * k - 50, h); c.closePath(); c.fill(); }
});
export const slabOf = (g, v) => g.sprite(`roof|slab|${v}`, -64, -48, 64, 48, (c) => roofSlab(c, g.kit.K, v));

export const warmProps = (g, mission) => list(mission.props).flatMap((p, i) => [
  () => { const h = heightOf(mission); wholeOf(g, h); endOf(g, h); }, () => { const w = p.hole[1] - p.hole[0]; holeOf(g, w, i); beamOf(g, w, heightOf(mission)); }, () => { heapOf(g, i); }, () => { slabOf(g, i % SLABS); },
]);

const floorOf = (mission) => mission.zones.at(-1).floor;
const heightOf = (mission) => floorOf(mission) - roofOver(mission, floorOf(mission));

/** The holes and the props, behind everybody; the heaps come after the ledges. */
export function drawProps(g, view) {
  const { mission } = view;
  const floor = floorOf(mission);
  const h = heightOf(mission);
  list(view.props).forEach(({ left }, i) => {
    const { x, hole: [x0, x1] } = mission.props[i];
    if (left === 0) {
      const w = x1 - x0;
      g.blit(holeOf(g, w, i), x0 + w / 2, floor - h);
      g.ctx.globalCompositeOperation = 'lighter';
      g.ctx.globalAlpha = 0.85 + 0.15 * Math.sin(g.t * 0.9 + i);
      g.blit(beamOf(g, w, h), x0 + w / 2, floor - h);
      g.ctx.globalAlpha = 1;
      g.ctx.globalCompositeOperation = 'source-over';
      return;
    }
    if (left === null) { g.blit(wholeOf(g, h), x, floor); return; }
    const k = 1 - Math.min(1, num(left) / FALLS); // it does what it can
    g.blitRot(endOf(g, h), x + Math.sin(g.t * 47) * 2.4 * k, floor + 5 * k, Math.sin(g.t * 31) * 0.008 * k);
    g.ctx.globalAlpha = 0.8;
    for (let n = 0; n < 7; n++) { // grit, out of the seams
      const p = frac(g.t * 1.3 + n * 0.37);
      g.ctx.fillStyle = '#b9a48c';
      g.world();
      g.ctx.fillRect(x0 + ((x1 - x0) * ((n * 0.31 + 0.1) % 1)), floor - h + 8 + p * p * 300, 3, 3 + p * 8);
      g.dirty();
    }
    g.ctx.globalAlpha = 1;
  });
}
export function drawHeaps(g, view) {
  list(view.props).forEach(({ left }, i) => { if (left === 0) g.blit(heapOf(g, i), view.mission.props[i].heap, floorOf(view.mission) + 2); });
}
