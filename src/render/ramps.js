// Hills and gangplanks, per frame. Earth that touches is painted as one hill: a bank up, a stretch of level ground (a platform with
// `earth`) and a bank down are one picture, however many pieces the simulation has them in.

import { earthwork, gangplank } from './art/earthwork.js';
import { list, num } from './util.js';

const rampsOf = (mission) => list(mission && mission.ramps).filter((r) => r.base === undefined); // (what has come down is roof.js's)
const earthOf = (mission) => list(mission && mission.platforms).filter((p) => p && p.earth);

/** The hills of a mission: where each starts, and its outline from there, [px along, px up]. */
export function hillsOf(mission) {
  const pieces = [
    ...rampsOf(mission).filter((r) => !r.oneWay).map((r) => ({ x: r.x, end: r.x + r.w, y0: r.y0, y1: r.y1 })),
    ...earthOf(mission).map((p) => ({ x: p.x, end: p.x + p.w, y0: p.y, y1: p.y })),
  ].sort((a, b) => a.x - b.x);
  const hills = [];
  for (const p of pieces) {
    const last = hills.at(-1);
    if (last && last.end === p.x && last.y === p.y0) { last.top.push([p.end - last.x, p.y1]); last.end = p.end; last.y = p.y1; } else hills.push({ x: p.x, end: p.end, y: p.y1, top: [[0, p.y0], [p.end - p.x, p.y1]] });
  }
  return hills;
}

const hillSprite = (g, h, base) => {
  const top = h.top.map(([x, y]) => [x, Math.round(y - base)]);
  return g.sprite(`@hill|${top.join('|')}`, -8, Math.min(...top.map((p) => p[1])) - 16, h.end - h.x + 8, 10, (c) => earthwork(c, g.kit.K, top, 1 + (h.x % 11)));
};
const plankSprite = (g, r, base) => {
  const [y0, y1] = [Math.round(r.y0 - base), Math.round(r.y1 - base)];
  return g.sprite(`gangplank|${r.w}|${y0}|${y1}`, -10, Math.min(y0, y1) - 10, r.w + 10, 8, (c) => gangplank(c, g.kit.KF, r.w, y0, y1));
};

let from = null;
let hills = [];
const hillsFor = (mission) => { if (mission !== from) { from = mission; hills = hillsOf(mission); } return hills; };

/** @param {(y: number) => number} baseOf the ground, or the floor of a tower, that something at height `y` stands on */
export function drawRamps(g, mission, left, right, baseOf) {
  for (const h of hillsFor(mission)) if (h.x < right && h.end > left) { const base = baseOf(num(h.top[0][1])); g.blit(hillSprite(g, h, base), h.x, base); }
  for (const r of rampsOf(mission)) if (r.oneWay && r.x < right && r.x + r.w > left) { const base = baseOf(Math.max(r.y0, r.y1)); g.blit(plankSprite(g, r, base), r.x, base); }
}

export const warmRamps = (g, mission, baseOf) => [
  ...hillsOf(mission).map((h) => () => { hillSprite(g, h, baseOf(num(h.top[0][1]))); }),
  ...rampsOf(mission).filter((r) => r.oneWay).map((r) => () => { plankSprite(g, r, baseOf(Math.max(r.y0, r.y1))); }),
];
