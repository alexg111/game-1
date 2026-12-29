// A hero's own pickups: gold, food, items, heavy charges, keys and healing motes. Every hero side rolls and collects its own.
// All that crosses the link is where gold lies while there is a thief about, and that one has taken a coin.

import { ENEMY, FX, PICKUP, RARITY } from '../shared/contracts.js';
import { hash32 } from '../shared/rng.js';
import { TUNING } from '../data/tuning.js';
import { SPAWNER } from '../data/enemies.js';
import { moveBody } from './level.js';
import { inBronze } from './bronze.js';
import { emit } from './fx.js';
import { healHero, mostHealth } from './hero-body.js';
import { plainReport } from './hero-damage.js';
import { othersHurt } from './allies.js';
import { orbitCoin } from './projectiles.js';

const T = TUNING;
const P = TUNING.pickup;
const LEGENDARY = RARITY.indexOf('legendary');

/**
 * Drop a pickup into this hero's world.
 * @param {Object} ctx
 * @param {string} kind    PICKUP value
 * @param {number} x
 * @param {number} y
 * @param {number} amount  gold amount; unused for the other kinds
 * @param {Object} [more]  { item, vx, vy }
 */
export function spawnPickup(ctx, kind, x, y, amount, more = {}) {
  const item = more.item || null;
  if (kind === PICKUP.GOLD) {
    // keep the litter bounded: past the cap, the oldest gold on the ground is folded into the new drop
    const list = ctx.pickups;
    let gold = 0;
    let oldest = -1;
    for (let i = 0; i < list.length; i++) {
      if (list[i].kind !== PICKUP.GOLD) continue;
      gold++;
      if (oldest < 0 && !list[i].pulled) oldest = i;
    }
    if (gold >= P.maxGold && oldest >= 0) {
      amount += list[oldest].amount;
      list.splice(oldest, 1);
    }
  }
  const pickup = {
    id: ctx.nextId++, kind, x, y, w: 12, h: 12,
    vx: more.vx === undefined ? 0 : more.vx, vy: more.vy === undefined ? 0 : more.vy,
    onGround: false, onOneWay: false, hitWall: 0, dropT: 0,
    amount, rarity: item ? item.rarity : 0, item, ttl: P.ttl[kind], age: 0, pulled: false, landed: false,
  };
  ctx.pickups.push(pickup);
  return pickup;
}

function wanted(ctx, p) {
  const h = ctx.hero;
  if (h.down || ctx.over) return false; // nothing more is collected once the mission is over for this hero
  if (p.kind === PICKUP.FOOD && ctx.stats.perks.sharedFood && othersHurt(ctx)) return true;
  if (p.kind === PICKUP.FOOD || p.kind === PICKUP.MOTE) return h.hp < mostHealth(ctx.stats);
  if (p.kind === PICKUP.CHARGE) return ctx.stats.heavy !== null && ctx.heavy.charges < ctx.stats.heavy.charges;
  return true;
}

function collect(ctx, p) {
  const h = ctx.hero;
  const { orbitGold, sharedFood, coinHaste } = ctx.stats.perks;
  if (p.kind === PICKUP.GOLD) {
    ctx.totals.gold += p.amount;
    if (orbitGold) orbitCoin(ctx, orbitGold);
    if (coinHaste) ctx.coins = { n: ctx.t < ctx.coins.till ? Math.min(coinHaste.max, ctx.coins.n + 1) : 1, till: ctx.t + coinHaste.time };
  } else if (p.kind === PICKUP.FOOD) {
    healHero(ctx, h.maxHp * T.food.healPct * (sharedFood ? 1 + sharedFood.more : 1));
    if (sharedFood) ctx.gifts.push({ share: T.food.healPct }, ctx.t);
  } else if (p.kind === PICKUP.MOTE) {
    healHero(ctx, h.maxHp * T.mote.healPct);
  } else if (p.kind === PICKUP.CHARGE) {
    ctx.heavy.charges += 1;
  } else if (p.kind === PICKUP.KEY) {
    ctx.keys += 1;
  } else if (p.kind === PICKUP.ITEM) {
    ctx.totals.items.push(p.item);
  }
  emit(ctx, FX.PICKUP, p.x, p.y, { kind: p.kind, value: p.kind === PICKUP.ITEM ? p.rarity : p.amount, hero: ctx.heroId });
}

/** Advance this hero's pickups: they fall, lie, get pulled in from the magnet radius, and time out. */
export function stepPickups(ctx) {
  const list = ctx.pickups;
  const h = ctx.hero;
  const dt = ctx.dt;
  const cx = h.x;
  const cy = h.y - h.h / 2;
  const radius = ctx.stats.pickupRadius;
  let kept = 0;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    p.ttl -= dt;
    p.age += dt;
    if (p.ttl <= 0) continue;
    const dx = cx - p.x;
    const dy = cy - (p.y - 6);
    const d = Math.hypot(dx, dy);
    const armed = p.age >= P.armTime && (p.rarity < LEGENDARY || p.landed); // a legendary is seen to land first
    if (armed && wanted(ctx, p) && (p.pulled || d <= radius)) {
      if (d <= P.collect) {
        collect(ctx, p);
        continue;
      }
      p.pulled = true;
      const speed = Math.min(P.magnetSpeed, d / dt);
      p.x += (dx / d) * speed * dt;
      p.y += (dy / d) * speed * dt;
      p.vx = 0;
      p.vy = 0;
    } else {
      p.pulled = false;
      if (!p.onGround || p.vx !== 0 || ctx.level.belts.length > 0 || ctx.level.flood) {
        p.vy = Math.min(p.vy + T.gravity * dt, T.hero.maxFall);
        moveBody(ctx.level, p, dt);
        if (inBronze(ctx.level, p)) Object.assign(p, { y: ctx.level.flood.y0, vy: 0, onGround: true });
        if (p.onGround) p.vx = 0;
        if (p.onGround && !p.landed) {
          p.landed = true;
          if (p.rarity >= LEGENDARY) emit(ctx, FX.TREASURE, p.x, p.y, { value: p.rarity, hero: ctx.heroId });
        }
      }
    }
    list[kept++] = p;
  }
  list.length = kept;
}

const lying = (p) => p.kind === PICKUP.GOLD && p.onGround && !p.pulled && p.age >= P.armTime;

/** Where this hero's gold lies, as [x, y, x, y, ...], for a thief to find; nothing while there is no thief to be seen. */
export function litterOf(ctx) {
  if (!ctx.seen.enemies.some((e) => e.type === ENEMY.THIEF)) return [];
  return ctx.pickups.filter(lying).slice(0, T.thief.spots).flatMap((p) => [Math.round(p.x), Math.round(p.y)]);
}

/** A thief standing over this hero's gold, with room in its bag, has it. ctx.stolen remembers how much each of them took. */
export function stepThieves(ctx) {
  for (const e of ctx.seen.enemies) {
    if (e.type !== ENEMY.THIEF || e.state !== 'move' || e.bag >= 1 || ctx.t < e.graspT) continue;
    const i = ctx.pickups.findIndex((p) => lying(p) && Math.abs(p.x - e.x) <= e.def.grab && Math.abs(p.y - e.y) <= e.def.grab);
    if (i < 0) continue;
    const [coin] = ctx.pickups.splice(i, 1);
    e.graspT = ctx.t + e.def.grasp; // by this side's own clock: that the bag is full is heard of late
    ctx.stolen.set(e.id, (ctx.stolen.get(e.id) || 0) + coin.amount);
    ctx.reports.push({ ...plainReport(ctx, e.id), cause: 'robbed' }, ctx.t);
    emit(ctx, FX.SNATCH, coin.x, coin.y, { value: coin.amount, hero: ctx.heroId });
  }
}

/** A thief has been caught, whoever caught it: this hero's gold comes back, and as much again. */
export function payBack(ctx, death) {
  const took = ctx.stolen.get(death.enemyId);
  if (!took) return;
  ctx.stolen.delete(death.enemyId);
  for (let i = 0; i < T.thief.paysBack; i++) spawnPickup(ctx, PICKUP.GOLD, death.x, death.y, took, { vx: ctx.rng.range(-130, 130), vy: -ctx.rng.range(240, 380) });
}

/**
 * Turn one seen death into this hero's own drops: XP at once, the rest as pickups.
 * @param {Object} ctx
 * @param {import('../shared/contracts.js').DeathInfo} death
 */
export function rollDrops(ctx, death) {
  const stats = ctx.stats;
  const drops = ctx.dropRoller(death, {
    heroId: ctx.heroId,
    classId: stats.classId,
    fervorStep: ctx.fervor.step,
    goldFind: stats.goldFind,
    xpGain: stats.xpGain,
    foodFind: stats.foodFind,
    seed: hash32(ctx.seed, 'drop', death.seq, death.enemyId, ctx.heroId),
  });
  if (!drops) return;
  ctx.totals.xp += drops.xp || 0;
  const rng = ctx.rng;
  const pop = () => ({ vx: rng.range(-110, 110), vy: -rng.range(200, 360) });
  if (drops.gold > 0) {
    const pieces = death.type === 'spawner' ? Math.min(SPAWNER.goldPieces, drops.gold) : 1;
    const each = Math.floor(drops.gold / pieces);
    for (let i = 0; i < pieces; i++) {
      spawnPickup(ctx, PICKUP.GOLD, death.x, death.y, i === 0 ? drops.gold - each * (pieces - 1) : each, pop());
    }
  }
  if (drops.food) spawnPickup(ctx, PICKUP.FOOD, death.x, death.y, 0, pop());
  if (drops.charge) spawnPickup(ctx, PICKUP.CHARGE, death.x, death.y, 0, pop());
  if (drops.key) spawnPickup(ctx, PICKUP.KEY, death.x, death.y, 0, pop());
  if (drops.items) for (const item of drops.items) spawnPickup(ctx, PICKUP.ITEM, death.x, death.y, 0, { item, ...pop() });
}
