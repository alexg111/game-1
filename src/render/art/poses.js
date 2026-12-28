// How a hero holds himself: HeroView.anim turned into the place of his hips, his two feet and the lean of his back.
// The four classes share these; a class's `build` gives its proportions. `u` is forward (the way he faces), `h` is up
// from the ground, both in units; angles are degrees, positive leaning or tipping forward.
//
//   u, h        the middle of the hips           lean      of the back
//   nu, nh, np  the near foot: its ankle, pitch  head      extra nod of the head
//   fu, fh, fp  the far foot                     open      1: the hips are square to us, 0: side on
//   wind        cloth and feather: blown back    lift      blown up (falling) or down (rising)
//   lie         0..1 laid flat on his back       wide      0..1 the cape thrown wide
//   low         0..1 how far the arms hang (a hero who has been knocked flat)
//   arms        1: resting arms thrown up, -1: pressed down

import { clamp01, easeOut, table } from '../util.js';

const mix = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

const REST = { u: 0, h: 0, lean: 0, nu: 0, nh: 0, np: 0, fu: 0, fh: 0, fp: 0, head: 0, open: 1, wind: 0, lift: 0, lie: 0, wide: 0, low: 0, arms: 0 };

/** a at t = 0, b at t = 1. */
export function between(a, b, t) {
  const out = {};
  for (const k in REST) out[k] = mix(a[k], b[k], t);
  return out;
}

/** The ankle of a planted foot whose ball is at `ball`: the heel comes up round the ball, the toes round the heel. */
function planted(ball, pitch, ankle) {
  const a = (pitch * Math.PI) / 180;
  if (pitch < 0) return [ball - 5.5, ankle - Math.sin(a) * 1.4, pitch];
  return [ball - 5.5 * Math.cos(a) + ankle * Math.sin(a), 5.5 * Math.sin(a) + ankle * Math.cos(a), pitch];
}

/** A smooth way through evenly spaced keys: [u, h, pitch] at t in 0..1. */
function through(keys, t) {
  const n = keys.length - 1;
  const i = Math.min(n - 1, Math.floor(t * n));
  const f = t * n - i;
  const at = (j) => keys[Math.max(0, Math.min(n, j))];
  return [0, 1, 2].map((c) => {
    const p0 = at(i - 1)[c]; const p1 = at(i)[c]; const p2 = at(i + 1)[c]; const p3 = at(i + 2)[c];
    return p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)));
  });
}

/**
 * One foot of the run at `ph` (0..1, 0 where it lands in front). While it is down it moves back exactly as fast as the
 * body goes forward, so it stays put on the ground.
 */
function runningFoot(ph, gait, ankle) {
  const { stride, down, front } = gait;
  const off = planted(front - stride * down, gait.push, ankle);
  const land = planted(front, gait.land, ankle);
  if (ph < down) {
    const s = ph / down;
    const pitch = s < 0.2 ? gait.land * (1 - s / 0.2) : s > 0.5 ? gait.push * ((s - 0.5) / 0.5) ** 1.6 : 0;
    return planted(front - stride * ph, pitch, ankle);
  }
  return through([off, ...gait.swing, land], (ph - down) / (1 - down));
}

/** How a build runs at a speed: longer strides the faster he goes, shorter and flatter ones going backwards. */
export function gaitOf(b, speed, back) {
  const v = clamp01(speed / 330);
  const L = b.leg;
  if (back) {
    return {
      stride: L * mix(1.9, 2.5, v), down: mix(0.6, 0.46, v), front: L * mix(0.42, 0.5, v), push: 22, land: -12,
      swing: [[-L * 0.34, L * 0.24, 34], [-L * 0.04, L * 0.3, 14], [L * 0.24, L * 0.22, -2]], bob: 1.1,
    };
  }
  return {
    stride: L * mix(2.1, 3.9, v), down: mix(0.56, 0.31, v), front: L * mix(0.52, 0.62, v), push: 52, land: -12,
    swing: [[-L * 0.68, L * mix(0.3, 0.52, v), 78], [-L * 0.04, L * mix(0.32, 0.55, v), 44], [L * 0.5, L * mix(0.22, 0.36, v), 4]], bob: 1.9,
  };
}

/**
 * The pose of a build in an anim.
 * @param {object} b    build: leg (hip to ankle), ankle (height of the ankle), hip (height standing), stance [near, far] (where the feet stand)
 * @param {string} anim HeroView.anim
 * @param {object} s    t: seconds in the anim; clock; phase: how far through the run cycle (0..1); speed; back: moving away
 *                      from where he faces; ready 0..1: weapon up; id: a number of his own
 */
export function poseOf(b, anim, s) {
  const p = { ...REST };
  const L = b.leg;
  const feet = (nu, nh, np, fu, fh, fp) => { p.nu = nu * L; p.nh = b.ankle + nh * L; p.np = np; p.fu = fu * L; p.fh = b.ankle + fh * L; p.fp = fp; };
  switch (anim) {
    case 'rush':
    case 'run': {
      const gait = gaitOf(b, s.speed, s.back);
      const near = runningFoot(s.phase, gait, b.ankle);
      const far = runningFoot((s.phase + 0.5) % 1, gait, b.ankle);
      [p.nu, p.nh, p.np] = near;
      [p.fu, p.fh, p.fp] = far;
      const beat = s.phase * 2 * TAU;
      p.h = b.hip * (s.back ? 0.94 : 0.965) + gait.bob * Math.cos(beat - (0.5 + gait.down) * TAU);
      p.lean = s.back ? -3 : 4 + 9 * clamp01(s.speed / 330);
      p.lean += 1.4 * Math.sin(beat);
      p.u = s.back ? -0.5 : 1.5;
      p.open = 0.3;
      p.wind = s.back ? -0.25 : 0.75 + 0.2 * Math.sin(beat + 1);
      p.lift = 0.16 * Math.sin(beat);
      if (anim === 'rush') { p.h -= 0.1 * L; p.lean += 13; p.head = -14; p.wind = 1; } // all his weight behind what he is carrying
      break;
    }
    case 'jump': { // pushed off: both legs straight out behind him, the arms thrown up; then the knees follow
      const k = easeOut(clamp01((s.t - 0.05) / 0.2));
      p.h = b.hip + mix(3, 1.5, k); p.lean = mix(15, 6, k); p.arms = mix(1, 0.4, k); p.open = 0.35; p.wind = 0.45; p.lift = -0.75;
      feet(mix(-0.04, 0.36, k), mix(0, 0.5, k), mix(50, 24, k), mix(-0.42, -0.36, k), mix(0.02, 0.16, k), 58);
      break;
    }
    case 'fall': {
      const k = easeOut(clamp01(s.t / 0.25));
      p.h = b.hip + 1; p.lean = 1 - 3 * k; p.open = 0.5; p.wind = 0.1; p.lift = 0.95 + 0.08 * Math.sin(s.clock * 23); p.head = 8; p.arms = 0.7 * k;
      feet(0.3, 0.18, 6, -0.36, 0.3, 44);
      break;
    }
    case 'dodge': { // a flat lunge, all of him behind the front foot
      const k = easeOut(clamp01(s.t / 0.07));
      const d = s.back ? -1 : 1;
      p.h = b.hip * mix(0.9, 0.7, k); p.u = d * 4 * k; p.lean = d * (s.back ? 24 : 40) * k; p.open = 0.3; p.wind = d; p.head = s.back ? 6 : -22 * k;
      if (s.back) feet(0.74, 0.12, -24, -0.42, 0.02, 20);
      else feet(0.62, 0.1, -6, -0.92, 0.16, 62);
      break;
    }
    case 'barge': { // the shoulder first, and the rest of him pushing
      const k = easeOut(clamp01(s.t / 0.06));
      const d = s.back ? -1 : 1;
      p.h = b.hip * mix(0.94, 0.8, k); p.u = d * 6 * k; p.lean = d * 34 * k; p.head = d * 14 * k; p.open = 0.1; p.wind = d; p.arms = -0.7 * k;
      if (s.back) feet(0.7, 0.04, -14, -0.4, 0.02, 16);
      else feet(0.5, 0.3, 18, -0.95, 0.05, 48);
      break;
    }
    case 'dig': { // both heels in: wide, low, and not going anywhere
      const k = easeOut(clamp01(s.t / 0.08));
      p.h = b.hip * mix(0.9, 0.7, k); p.u = -2 * k; p.lean = 16 * k; p.head = -8 * k; p.open = 0.5; p.arms = -0.4 * k; p.wind = -0.1;
      feet(mix(0.3, 0.62, k), -0.03, -4, mix(-0.3, -0.66, k), -0.03, 5);
      break;
    }
    case 'slide': {
      const k = easeOut(clamp01(s.t / 0.09));
      p.open = 0.3; p.wind = s.back ? -0.7 : 0.8;
      if (s.back) { // skidding away from where he aims: one knee nearly down, the front leg stretched out
        p.h = b.hip * mix(0.85, 0.55, k); p.lean = 20 * k; p.u = -3; p.head = -8;
        feet(0.86, 0.02, -8, -0.4, 0.05, 40);
      } else { // feet first, sitting on his heel
        p.h = b.hip * mix(0.8, 0.36, k); p.lean = -34 * k; p.u = -6 * k; p.head = 20 * k;
        feet(mix(0.6, 0.9, k), 0.04, -20, 0.22, 0.02, 4);
      }
      break;
    }
    case 'slam': {
      const k = easeOut(clamp01(s.t / 0.08));
      p.h = b.hip + 2; p.lean = 7; p.open = 0.4; p.lift = 1.25; p.head = 12;
      feet(mix(0.3, 0.12, k), mix(0.3, -0.02, k), 30, mix(-0.2, -0.1, k), mix(0.4, 0.34, k), 40);
      break;
    }
    case 'glide': { // hanging from his cape, the legs trailing
      const w = Math.sin(s.clock * 3.1);
      p.h = b.hip + 1; p.lean = 13 + 2 * w; p.open = 0.4; p.wide = easeOut(clamp01(s.t / 0.12)); p.wind = 0.5; p.lift = 0.5 + 0.1 * Math.sin(s.clock * 14);
      feet(-0.02 + 0.05 * w, 0.14, 34, -0.42 + 0.05 * w, 0.26, 58);
      break;
    }
    case 'down': { // flat on his back, one knee up
      const k = easeOut(clamp01(s.t / 0.24));
      p.h = b.hip; p.lie = k; p.low = k; p.open = mix(1, 0.4, k); p.head = -10 * k; p.lift = 0.5 * (1 - k);
      feet(mix(0.3, 0.1, k), mix(0, 0.42, k), mix(0, -8, k), mix(-0.3, -0.12, k), 0.02, mix(0, -34, k));
      break;
    }
    default: { // standing: a slow breath, and the weight going from one foot to the other
      const w = Math.sin(s.clock * 0.9 + s.id);
      const c = s.ready || 0;
      p.u = b.settle + 0.7 * w - 0.8 * c; p.h = b.hip + 0.35 * Math.sin(s.clock * 2.1 + s.id) - 1.6 * c; p.lean = 0.5 * w;
      p.nu = b.stance[0]; p.nh = b.ankle; p.fu = b.stance[1]; p.fh = b.ankle;
      p.wind = 0.08 * Math.sin(s.clock * 1.7 + s.id); p.lift = 0.05 * Math.sin(s.clock * 2.1 + s.id);
    }
  }
  return p;
}

// What the body does while the hands are at something other than the primary weapon: a heavy (by its kind), the shove, an
// ability. time: seconds; lean: degrees, forward or thrown back; u: hips forward; sink: hips down, as a share of the leg;
// hand: where a free hand goes, in degrees above level (null: to the mouth, with a horn or a flask).
const DEEDS = table({
  lob: { time: 0.36, lean: 17, u: 4, sink: 0.08, hand: 0 },
  bolt: { time: 0.42, lean: -17, u: -5, sink: 0.12, hand: 0 },
  cone: { time: 0.55, lean: 9, u: 2, sink: 0.08, hand: null },
  placed: { time: 0.42, lean: 28, u: 2, sink: 0.3, hand: -66 },
  drink: { time: 0.6, lean: -17, u: -3, sink: 0, hand: null },
  rush: { time: 0.5, lean: 4, u: 2, sink: 0, hand: -14 },
  shove: { time: 0.28, lean: 18, u: 7, sink: 0.12, hand: 2 },
  volley: { time: 0.55, lean: -7, u: -2, sink: 0.05, hand: 0 },
  cataclysm: { time: 0.9, lean: -7, u: 0, sink: 0, hand: 76 },
  bulwark: { time: 0.5, lean: 26, u: 3, sink: 0.28, hand: -60 },
});

/** How much of a deed still shows `t` seconds after it was done, 0..1: there almost at once, and ebbing away. */
export function deedShows(deed, t) {
  const d = DEEDS[deed];
  if (!d || t >= d.time) return 0;
  const k = clamp01((t / d.time - 0.4) / 0.6);
  return clamp01(t / 0.04) * (1 - k * k * (3 - 2 * k));
}

/** Put `w` of a deed into the pose `p` of build `b`. */
export function throwBodyInto(p, b, deed, w) {
  const d = DEEDS[deed];
  p.lean += d.lean * w; p.head -= d.lean * 0.35 * w; p.u += d.u * w;
  p.h -= Math.min(d.sink * b.leg, Math.max(0, p.h - 0.5 * b.leg)) * w; // he may be low already, in a slide
}

/** Where a free hand goes that is at `rest` otherwise: `act.deedW` of the way to its deed. `r`: how far it reaches from the shoulder `sh`. */
export function freeHand(act, rest, sh, mouth, r) {
  if (!act.deedW) return rest;
  const { hand } = DEEDS[act.deed];
  let to = mouth;
  if (hand !== null) { // a pot goes over the top, along the aim
    const a = ((act.deed === 'lob' ? act.aim + mix(80, -60, easeOut(clamp01(act.deedT / 0.2))) : hand) * Math.PI) / 180;
    to = [sh[0] - Math.cos(a) * r, sh[1] - Math.sin(a) * r];
  }
  return [mix(rest[0], to[0], act.deedW), mix(rest[1], to[1], act.deedW)];
}
