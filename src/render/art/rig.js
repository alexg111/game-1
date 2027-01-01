// The heroes' rig. A hero aims anywhere and his feet follow the ground, so he cannot be baked pose by pose. Instead
// every part of him (a forearm, a boot, the bow at half draw) is painted once per heading, every 15 degrees, and hung on
// his joints each frame, turned by the few degrees that are left: too few for the light on it to look wrong. A part
// also carries the soft shadow it throws on the parts already under it, as the painter gives a figure drawn in one go.
//
// Figures are drawn FACING LEFT with the feet on (0, 0); `flip` paints and places the same parts for the other side.
// A class's art only ever says pen.part(name, at, turn, box, paint): the pen is either createPen's, which bakes and
// blits onto a stage the size of one figure, or livePen's, which paints everything afresh (portraits).

import { bake, finish, makeCanvas } from '../sprites.js';
import { rgba } from './color.js';
import { RAD, ik } from './parts.js';

const TURN = 15; // degrees between two paintings of one part
const TURNS = 360 / TURN;
/** How far a figure may reach from its feet, in units: the size of the stage. */
const REACH = { x: 92, up: 122, down: 30 };
const OFF = 30000; // far enough off the canvas that only a shape's shadow lands on it

/** The corners of a box, turned and (for flip -1) mirrored: the box they need. */
function turned(box, a, flip) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
  for (const x of [box[0], box[2]]) {
    for (const y of [box[1], box[3]]) {
      const px = (x * c - y * s) * flip;
      const py = x * s + y * c;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
  }
  return [x0, y0, x1, y1];
}

/** The soft shadow of a baked part, at half its resolution, without the offset. */
function shadowOf(s, K, dens) {
  const q = 0.5;
  const c = K.light.cast;
  const blur = c.blur * dens * q;
  const pad = Math.ceil(blur * 1.5) + 1;
  const img = makeCanvas(s.w * q + pad * 2, s.h * q + pad * 2);
  const x = img.getContext('2d');
  x.shadowColor = rgba(c.col, c.alpha);
  x.shadowBlur = blur;
  x.shadowOffsetX = OFF;
  x.drawImage(s.img, pad - OFF, pad, s.w * q, s.h * q);
  return { img: finish(img), ox: s.ox * q + pad, oy: s.oy * q + pad };
}

/** The pen of the current scale and light: one a canvas, kept with the sprites it draws. */
export function penFor(g) {
  let pen = g.cache.get('hero|pen');
  if (!pen) { pen = createPen(g); g.cache.set('hero|pen', pen); }
  return pen;
}

function createPen(g) {
  const { S } = g;
  // small parts are painted finer than they are shown, so that turning them costs no sharpness
  const fine = S < 1.4 ? 1.5 : 1;
  const dens = S * fine;
  const { KF } = g.kit;
  const { rim, cast: soft, dir } = KF.light;
  const K = { ...KF, light: { ...KF.light, rim: { ...rim, px: rim.px * fine * 0.8 } } }; // the lit edge stays a pixel wide
  const ox = Math.ceil(REACH.x * S);
  const oy = Math.ceil(REACH.up * S);
  const img = makeCanvas(ox * 2, oy + REACH.down * S);
  const ctx = img.getContext('2d');
  const q = 1 / fine;
  let flip = 1;
  let who = '';
  let out = ctx; // what the parts are drawn on, and where the feet are on it
  let fx = ox;
  let fy = oy;
  let lie = 0; // the whole figure turned (degrees) about its feet, then moved
  let lx = 0;
  let ly = 0;

  const place = (p) => {
    if (!lie) return [p[0] + lx, p[1] + ly];
    const c = Math.cos(lie * RAD);
    const s = Math.sin(lie * RAD);
    return [p[0] * c - p[1] * s + lx, p[0] * s + p[1] * c + ly];
  };

  return {
    K,
    /** Large enough to show hairlines. */
    fine: S > 1.4,
    /** What has been drawn, as a sprite standing on the feet. */
    figure: { img, ox, oy, w: img.width, h: img.height },
    ctx,
    /**
     * Start a figure on the stage. `id` names whose parts these are; facing 1 is left, -1 right. With `at` [x, y], in world
     * units, it goes straight onto the picture instead: a good deal cheaper, but its parts throw no shadows on each other,
     * and there is no figure to make anything else from.
     */
    begin(id, facing, at = null) {
      out = at ? g.ctx : ctx;
      fx = at ? Math.round(at[0] * S) + g.ox : ox;
      fy = at ? Math.round(at[1] * S) + g.oy : oy;
      if (at) g.dirty();
      else {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, img.width, img.height);
      }
      flip = facing;
      who = `hero|${id}${facing > 0 ? '<' : '>'}|`;
      lie = 0; lx = 0; ly = 0;
    },
    /** Lay everything drawn from here on over by `deg`, then move it: a hero falling flat. */
    lay(deg, x, y) { lie = deg; lx = x; ly = y; },
    /**
     * Draw a part with its own (0, 0) at `at`, turned by `deg`. `box` is what it covers in its own frame.
     * `cast`: it throws a soft shadow on what is under it (ask for that only where it shows: it doubles the cost of the
     * part). `k` stretches it along its y axis.
     */
    part(name, at, deg, box, paint, cast = false, k = 1) {
      const th = deg + lie;
      const step = ((Math.round(th / TURN) % TURNS) + TURNS) % TURNS;
      const key = `${who}${name}|${step}`;
      let s = g.cache.get(key);
      if (!s) {
        const a = step * TURN * RAD;
        const b = turned(box, a, flip);
        s = bake(dens, b[0] - 0.6, b[1] - 0.6, b[2] + 0.6, b[3] + 0.6, (c) => { c.scale(flip, 1); c.rotate(a); paint(c, K); });
        g.cache.set(key, s);
      }
      // turn the painting back to upright, stretch, turn it to where it belongs, and mirror the way it was painted
      const c1 = Math.cos(th * RAD);
      const s1 = Math.sin(th * RAD);
      const c0 = Math.cos(step * TURN * RAD);
      const s0 = Math.sin(step * TURN * RAD);
      const a = (c1 * c0 + k * s1 * s0) * q;
      const b = (s1 * c0 - k * c1 * s0) * q * flip;
      const c = (c1 * s0 - k * s1 * c0) * q * flip;
      const d = (s1 * s0 + k * c1 * c0) * q;
      const p = place(at);
      const x = fx + p[0] * flip * S;
      const y = fy + p[1] * S;
      if (cast && out === ctx) {
        const sh = s.soft || (s.soft = shadowOf(s, K, dens));
        ctx.globalCompositeOperation = 'source-atop';
        ctx.setTransform(a * 2, b * 2, c * 2, d * 2, x - dir[0] * soft.dist * S, y - dir[1] * soft.dist * S);
        ctx.drawImage(sh.img, -sh.ox, -sh.oy);
        ctx.globalCompositeOperation = 'source-over';
      }
      out.setTransform(a, b, c, d, x, y);
      out.drawImage(s.img, -s.ox, -s.oy);
    },
    /** A thin line through points: a bow string. */
    line(pts, w, col) {
      out.setTransform(S * flip, 0, 0, S, fx, fy);
      stroke(out, pts.map(place), w, col);
    },
  };
}

function stroke(ctx, pts, w, col) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.stroke();
}

/** Paints every part straight onto `ctx`, whose origin is at the feet: slow (some 10 ms a figure) and as good as it gets. */
export function livePen(ctx, K, facing) {
  ctx.scale(facing, 1);
  return {
    K,
    fine: true,
    lay(deg, x, y) { ctx.translate(x, y); ctx.rotate(deg * RAD); },
    part(name, at, deg, box, paint, cast = false, k = 1) {
      ctx.save();
      ctx.translate(at[0], at[1]);
      ctx.rotate(deg * RAD);
      if (k !== 1) ctx.scale(1, k);
      paint(ctx, K);
      ctx.restore();
    },
    line(pts, w, col) { ctx.save(); stroke(ctx, pts, w, col); ctx.restore(); },
  };
}

/** The turn, in degrees, that lays a part's +y axis along p to q, and the distance between them. */
export const toward = (p, q) => [Math.atan2(p[0] - q[0], q[1] - p[1]) / RAD, Math.hypot(q[0] - p[0], q[1] - p[1])];

/** A limb between two joints: a part painted `len` long, stretched to fit. */
export function bone(pen, name, p, q, len, half, paint, cast = false) {
  const [a, d] = toward(p, q);
  pen.part(name, p, a, [-half, -half, half, len + half], paint, cast, d / len);
}

/** Lay a figure over backwards: `p.lie` 1 is flat on his back, which is `back` units behind his middle, lying across where he stood. */
export function layDown(pen, p, back) {
  if (p.lie > 0) pen.lay(90 * p.lie, -32 * p.lie, -back * p.lie);
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const lerp2 = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** The point p, or as near to it as can be had within `r` of o. */
export const within = (o, p, r) => lerp2(o, p, Math.min(1, r / (Math.hypot(p[0] - o[0], p[1] - o[1]) || 1)));
/** The point (x, y) of a frame at `o` turned by `deg`. */
export const turn = (o, deg, x, y) => { const c = Math.cos(deg * RAD); const s = Math.sin(deg * RAD); return [o[0] + x * c - y * s, o[1] + x * s + y * c]; };

/**
 * Draw both legs of pose `p`, the far one first, under a back that leans `lean` degrees forward.
 * @param {object} o  thigh, shin: lengths; wide: how far the hip joints are apart when he stands square to us; half: the
 *                    room a limb needs to each side; paintThigh, paintShin (far) and paintFoot (far, side on) give the painters
 * @returns {number[]} the thighs, in steps of 12 degrees forward of the way his back hangs: the foremost, the hindmost
 */
export function legs(pen, p, lean, o) {
  const hip = [-p.u, -p.h];
  const thighs = [];
  for (const far of [true, false]) {
    const n = far ? 'F' : 'N';
    const from = [hip[0] + (far ? 0.5 : -0.5) * o.wide * p.open, hip[1] + 0.5];
    const ankle = far ? [-p.fu, -p.fh] : [-p.nu, -p.nh];
    const knee = ik(from, ankle, o.thigh, o.shin, 1);
    bone(pen, `thigh${n}`, from, knee, o.thigh, o.half, o.paintThigh(far ? 0.45 : 0), !far);
    bone(pen, `shin${n}`, knee, ankle, o.shin, o.half, o.paintShin(far ? 0.45 : 0));
    const side = !far || p.open < 0.6;
    pen.part(`foot${n}${side ? 1 : 0}`, ankle, far ? -p.fp : -p.np, [-12, -5, 5, 5], o.paintFoot(far ? 0.45 : 0, side));
    thighs.push(clamp(Math.round((Math.atan2(from[0] - knee[0], knee[1] - from[1]) / RAD - lean) / 12), -5, 6) * 12);
  }
  return [Math.max(...thighs), Math.min(...thighs)];
}
