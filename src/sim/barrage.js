// The siege is still going on, and nobody has told the engines who is standing where. Every so often in an encounter with a `barrage` a few
// stones come over: one at each hero, the others round about, every one of them marked before it lands (marks.js). They do not care
// whose side anybody is on, and they do not come through a ledge.

import { clamp } from '../shared/math.js';
import { TUNING } from '../data/tuning.js';
import { surfaceBelow } from './level.js';
import { mark } from './marks.js';

const T = TUNING.barrage;
const NOBODY = Object.freeze({ id: 0, type: 'boulder', dead: false });
const SKY = 480; // px over the ground from where it comes down
const OFF = 10; // px off whatever it lands on

export function stepBarrage(H) {
  const zone = H.mission.zones[H.zone];
  if (!zone || !zone.barrage || H.living.length === 0) return;
  const { first = T.first, every, count } = zone.barrage;
  if (H.shelled.zone !== H.zone) H.shelled = { zone: H.zone, at: H.t + first };
  if (H.t < H.shelled.at) return;
  H.shelled.at += every;
  for (let i = 0; i < count; i++) {
    const s = H.living[i % H.living.length];
    const off = i < H.living.length ? H.rng.range(-T.aim, T.aim) : (i % 2 ? 1 : -1) * H.rng.range(T.near, T.far);
    const x = clamp(s.x + off, zone.x0 + 40, zone.x1 - 40);
    mark(H, NOBODY, { x, y: surfaceBelow(H.level, x, H.level.groundY - SKY) - OFF, r: T.r, after: T.after + i * T.gap, what: 'boulder', blast: T });
  }
}
