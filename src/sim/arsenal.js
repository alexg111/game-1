// The primaries that are neither shot nor swung: rings, beams, shafts of light, lances, and whatever is whirled, held out on a string or planted.
// What becomes of the things that fly is in projectiles.js.

import { FX } from '../shared/contracts.js';
import { clamp, weaponReach } from '../shared/math.js';
import { TUNING } from '../data/tuning.js';
import { DEG, chest, harder, inFront, lobVelocity, muzzle, reaching, roll } from './blows.js';
import { emit } from './fx.js';
import { blastAt, blowOf, dealDamage, eachTargetInShaft } from './hero-damage.js';
import { bankEntry, segmentBoxEntry, solidAt, surfaceBelow } from './level.js';
import { addPool } from './pools.js';
import { addProjectile, pushOf, setOff } from './projectiles.js';

const T = TUNING;
const OVERHEAD = 110; // px over the ground: a rake aimed higher than this goes by where it is aimed, not down to what is under it

/** What this hero has out of the things there may only be so many of. */
export const outThere = (ctx) => ctx.projectiles.filter((p) => p.counts);

/** How many planted things may stand at once: an extra projectile is one more of them. Things that are strewn go several at a time, and with the staysPut power there may be more. */
export const plantRoom = ({ primary: spec, perks }) => (spec.path === 'strew' ? spec.out * Math.max(1, spec.count) + (perks.staysPut ? perks.staysPut.room : 0) : spec.out + Math.max(1, spec.count) - 1);

const sound = (ctx, more) => {
  const { primary: spec } = ctx.stats;
  const at = muzzle(ctx.hero);
  emit(ctx, FX.SHOT, at.x, at.y, { kind: spec.id, element: spec.element, hero: ctx.heroId, ...more });
};

/** ring: everybody around the hero, whichever way they are looking. */
export function ring(ctx, { charge = 0, blast = null, mult = 1, back = false } = {}) {
  const { primary: spec, perks } = ctx.stats;
  const at = chest(ctx.hero);
  const hit = roll(ctx, { charge, blast, mult: mult * harder(spec) });
  const radius = spec.blastRadius * (1 + T.chargeWiden * charge) * (blast ? 1.25 : 1);
  sound(ctx);
  blastAt(ctx, at.x, at.y, radius, hit.damage, {
    element: spec.element, power: hit.power, chill: hit.chill, barbs: spec.barbs, crit: hit.crit, pin: spec.pin, knockback: spec.pull > 0 ? -spec.pull : spec.knockback, kind: spec.id,
  });
  if (perks.returning && !back) ctx.weapon.back = { t: T.swing.backAfter, strike: () => ring(ctx, { charge, mult: T.swing.back, back: true }) };
}

/** beam: a tick of it. It gets as far as the first wall, or the first body it does not go through; perk nthShotBlast goes off there. */
export function beam(ctx, blast) {
  const h = ctx.hero;
  const w = ctx.weapon;
  const { primary: spec, perks } = ctx.stats;
  const from = chest(h);
  const long = weaponReach(spec);
  const count = Math.max(1, spec.count);
  const { solids, ground } = ctx.level;
  for (let i = 0; i < count; i++) {
    const a = h.aim + (count > 1 ? (i / (count - 1) - 0.5) * spec.spread * DEG : 0);
    const x1 = from.x + Math.cos(a) * long;
    const y1 = from.y + Math.sin(a) * long;
    const along = (x0, y0, x2, y2) => segmentBoxEntry(from.x, from.y, x1, y1, x0, y0, x2, y2);
    const bank = bankEntry(ctx.level.ramps, from.x, from.y, x1, y1);
    let end = bank < 0 ? 1 : bank;
    for (const s of [...solids, ground]) { const t = along(s.x0, s.y0, s.x1, s.y1); if (t >= 0) end = Math.min(end, t); }
    const met = [];
    for (const e of [...ctx.seen.enemies, ...ctx.seen.standing.filter((s) => !s.dead)]) {
      const t = along(e.x - e.w / 2 - spec.size, e.y - e.h - spec.size, e.x + e.w / 2 + spec.size, e.y + spec.size);
      if (t >= 0 && t < end) met.push([t, e]);
    }
    met.sort((p, q) => p[0] - q[0]);
    const struck = met.slice(0, 1 + spec.pierce);
    if (struck.length > spec.pierce) [end] = struck[struck.length - 1];
    if (i === 0) { // how long it has been on the same one: the heat goes when it moves to another, but a hand may shake
      const id = struck.length > 0 ? struck[0][1].id : 0;
      const { focus } = w;
      if (id === focus.id && id !== 0) focus.t = Math.min(T.beam.hold, focus.t + spec.interval);
      else if (id === 0) focus.t = Math.max(0, focus.t - 3 * spec.interval);
      else w.focus = { id, t: perks.keepsHeat ? focus.t : 0 };
    }
    const hit = roll(ctx, { mult: 1 + spec.ramp * w.focus.t });
    for (const [n, [t, e]] of struck.entries()) {
      dealDamage(ctx, e, hit.damage * reaching(n, hit.own), {
        element: spec.element, power: hit.power, chill: hit.chill, crit: hit.crit, pin: spec.pin, barbs: spec.barbs, cause: 'hit', fromX: h.x,
        knockX: spec.knockback * Math.sign(Math.cos(a)), x: from.x + (x1 - from.x) * t, y: from.y + (y1 - from.y) * t, angle: a,
      });
    }
    emit(ctx, FX.SHOT, from.x, from.y, { kind: spec.id, element: spec.element, hero: ctx.heroId, r: end * long, arc: 0, value: a });
    if (blast && i === 0) blastAt(ctx, from.x + (x1 - from.x) * end, from.y + (y1 - from.y) * end, blast.radius, hit.damage * blast.mult, { element: spec.element, power: hit.power, barbs: spec.barbs, crit: hit.crit, knockback: spec.knockback, kind: spec.id });
  }
}

/** shaft: light on the spot they aim at, or as near to it as it reaches, whatever is in between: on everybody from the ground there up. It stays for as long as its trail says. */
export function shaft(ctx, { charge = 0, blast = null } = {}) {
  const { primary: spec, perks } = ctx.stats;
  const { level } = ctx;
  const from = chest(ctx.hero);
  const [dx, dy] = [ctx.aimX - from.x, ctx.aimY - from.y];
  const near = Math.min(1, weaponReach(spec) / (Math.hypot(dx, dy) || 1));
  const count = Math.max(1, spec.count);
  const r = spec.blastRadius * (1 + T.chargeWiden * charge) * (blast ? 1.25 : 1);
  sound(ctx);
  for (let i = 0; i < count; i++) {
    const x = clamp(from.x + dx * near + (i - (count - 1) / 2) * r, 0, level.width); // near enough for whoever is in the middle to have all of them
    let y = from.y + dy * near;
    for (let solid = solidAt(level, x, y); solid && solid.y0 <= y; solid = solidAt(level, x, y)) y = solid.y0 - 1; // on top of what they aimed into
    const ground = surfaceBelow(level, x, y);
    const high = Math.max(T.shaft.high, ground - y + T.shaft.over);
    const hit = roll(ctx, { charge, blast });
    const how = { element: spec.element, power: hit.power, chill: hit.chill, barbs: spec.barbs, crit: hit.crit, pin: spec.pin };
    const lit = [];
    eachTargetInShaft(ctx, x, ground, r, high, (e) => lit.push(e));
    for (const e of lit) dealDamage(ctx, e, hit.damage, { ...how, cause: 'through', fromX: x, y: clamp(y, e.y - e.h, e.y), knockX: spec.knockback * Math.sign(e.x - x) }); // nobody holds a shield over their head
    emit(ctx, FX.EXPLODE, x, ground, { r, element: spec.element, kind: spec.id, hero: ctx.heroId });
    if (lit.length > 0) setOff(ctx, { ...how, damage: hit.damage, knockback: spec.knockback, calls: null, critBlast: hit.crit ? perks.critBlast : null }, x, clamp(y, lit[0].y - lit[0].h, lit[0].y), lit[0]);
    if (spec.trail) addPool(ctx, x, ground, { duration: spec.trail.duration, radius: spec.trail.radius, dps: hit.damage * spec.trail.share, high }, spec.element, hit.power, spec.id);
  }
}

/** lance: lowered this tick. Everybody in front of it who has not had it just now gets it, by how fast the hero is coming. */
export function stepLance(ctx) {
  const h = ctx.hero;
  const { struck } = ctx.weapon;
  const { primary: spec, perks } = ctx.stats;
  const pace = clamp((h.vx * h.facing) / T.lance.full, T.lance.least, T.lance.most);
  let n = 0;
  let more = harder(spec);
  let met = false;
  for (const [, e] of inFront(ctx, weaponReach(spec), spec.spread)) {
    if (struck.get(e.id) > ctx.t) continue;
    if (n > spec.pierce) break;
    struck.set(e.id, ctx.t + spec.again / ctx.weapon.pace);
    const hit = roll(ctx, { mult: pace * more * reaching(n, spec.pierce - (spec.beyond || 0)) });
    n += 1;
    more *= 1 + perks.pierceGrowth;
    ctx.weapon.load += hit.damage;
    dealDamage(ctx, e, hit.damage, {
      element: spec.element, power: hit.power, chill: hit.chill, crit: hit.crit, pin: spec.pin, barbs: spec.barbs, cause: 'hit', fromX: h.x,
      knockX: spec.carry ? h.vx * 1.25 : pushOf(ctx, { vx: e.x - h.x, pull: spec.pull, knockback: spec.knockback * pace }, e),
    });
    met = true;
  }
  if (met) sound(ctx, { r: weaponReach(spec) });
  if (struck.size > 80) for (const [id, t] of struck) if (t < ctx.t) struck.delete(id);
}

/** Power tipsOut: what the lance has dealt goes off in front of the hero once it is let go of, or full. */
export function tip(ctx, lowered) {
  const { hero: h, weapon: w } = ctx;
  const { primary: spec, perks } = ctx.stats;
  const { radius, most } = perks.tipsOut;
  const full = blowOf(ctx.stats) * most;
  if (w.load <= 0 || (lowered && w.load < full)) return;
  const damage = Math.min(full, w.load);
  w.load = 0;
  blastAt(ctx, h.x + (h.facing * weaponReach(spec)) / 2, h.y - h.h / 2, radius, damage, { element: spec.element, power: spec.elementPower, knockback: T.shockwave.knockback, kind: spec.id });
}

/** flail: it goes round overhead for as long as it is wound up. */
export function whirl(ctx) {
  const { primary: spec, perks: { whirlsHard } } = ctx.stats;
  const going = ctx.projectiles.find((p) => p.whirls);
  if (going) {
    going.life = 0.05;
    return;
  }
  const h = ctx.hero;
  const rolled = { mult: harder(spec) * (whirlsHard ? 1 + (spec.chargeMult - 1) * whirlsHard.share : 1) };
  const { crit, damage } = roll(ctx, rolled);
  addProjectile(ctx, {
    kind: spec.id, x: h.x, y: h.y, orbit: 0, reach: spec.orbit, turn: T.flail.turn, flat: T.flail.flat, whirls: true, life: 0.05, size: spec.size,
    damage, crit, rolled, tickT: spec.again, every: spec.again / ctx.weapon.pace, barbs: spec.barbs, element: spec.element, power: spec.elementPower,
  });
}

/** What is let go of rather than shot: a flail off its last turn, something on a string, something to be planted. */
export function letFly(ctx, spawn, how) {
  const h = ctx.hero;
  const { primary: spec } = ctx.stats;
  const from = chest(h);
  if (spec.path === 'flail') {
    for (const p of ctx.projectiles) if (p.whirls) p.life = 0;
    spawn(ctx, from.x, from.y, h.aim, { ...how, mult: harder(spec) }, { again: 0 });
  } else if (spec.path === 'held') {
    const n = Math.max(1, spec.count);
    for (let i = 0; i < n; i++) spawn(ctx, from.x, from.y, h.aim, how, { held: true, slot: i - (n - 1) / 2, life: 99 });
  } else {
    const room = plantRoom(ctx.stats);
    const old = outThere(ctx).sort((a, b) => a.id - b.id);
    const strewn = spec.path === 'strew';
    const n = strewn ? Math.max(1, spec.count) : 1;
    for (let i = 0; i < old.length + n - room; i++) old[i].life = 0;
    for (let i = 0; i < n; i++) {
      const x = ctx.aimX + [0, 28, -28][(old.length + i) % 3]; // not one on top of another
      const ground = surfaceBelow(ctx.level, x, Math.min(ctx.aimY, ctx.level.groundY)); // it is to stand under where they aim, not to go through there
      const y = strewn && ground - ctx.aimY > OVERHEAD ? ctx.aimY : ground; // a rake can be thrown at what hangs in the air
      const v = lobVelocity(from.x, from.y, x, y, spec.speed, spec.gravity);
      spawn(ctx, from.x, from.y, Math.atan2(v.vy, v.vx), i > 0 ? { ...how, calls: null } : how, { sentry: spec.sentry, ...(strewn ? { strewn } : { blastRadius: 0 }) });
    }
  }
  sound(ctx);
}
