// What a blow is worth: every primary against a crowd that keeps coming, in the hands of a hero of some level, with everything else the same.
// Reports how fast each weapon takes health off them, what share of foot soldiers and the like were down within a tenth of a second of the first blow, how many blows and how many
// seconds each took from that, and how much faster it would be with 30% more damage, or 30% more attack speed.
// usage: node tools/measure-blows.mjs [levels, with commas] [goes] [who]
//   who: all, a class, or bases with commas between. What anybody can hold goes to the Fletcher.
// All 48 at three levels, two goes each, take about 40 seconds on four cores.
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { ENEMY } from '../src/shared/contracts.js';
import { createRng } from '../src/shared/rng.js';
import { BASES } from '../src/data/items.js';
import { ENEMIES } from '../src/data/enemies.js';
import { TUNING } from '../src/data/tuning.js';
import { TALENT_TREES } from '../src/data/talents.js';
import { generateItem } from '../src/game/items.js';
import { computeHeroStats } from '../src/game/stats.js';
import { botInput } from '../src/sim/bot.js';
import { crowdNow } from '../src/sim/director.js';
import { arenaMission, createRig, handicapBot } from '../src/sim/testkit.js';

const SECONDS = 40;
const CROWD = 8; // kept up to this many, or of a swarm so many more
const MIX = { rusher: 62, hound: 8, shooter: 12, flyer: 12, brute: 3, support: 3 };
const PLAIN = new Set([ENEMY.RUSHER, ENEMY.SHOOTER, ENEMY.FLYER, ENEMY.SUPPORT]); // (hounds come as a swarm, and are meant to fall)
const WORN = ['helm', 'armor', 'boots', 'cloak', 'trinket1', 'trinket2'];

/** A hero of `level` in what somebody of that level has on (nothing but the weapon below 4), a level behind, with their talents spent. */
function heroWith(base, level, seed, more) {
  const classId = base.classId || 'fletcher';
  const rng = createRng(seed * 101 + level);
  const rarity = level < 4 ? 0 : level < 10 ? 1 : level < 25 ? 2 : 3;
  const ilvl = Math.max(1, level - 1);
  const make = (uid, given) => ({ ...generateItem({ ilvl, classId, rng, slot: uid, rarity, ...given }), uid });
  const stash = [...(level < 4 ? [] : WORN.map((slot) => make(slot))), { ...make(base.slot, { base: base.id }), affixes: [] }]; // the weapon itself is plain, or its bonuses would be measured
  const talents = {};
  let points = level - 1;
  for (const talent of TALENT_TREES[classId].flatMap((b) => b.talents)) { talents[talent.id] = Math.min(points, talent.maxRank); points -= talents[talent.id]; }
  const stats = computeHeroStats({ classId, level, xp: 0, talents, equipped: Object.fromEntries(stash.map((i) => [i.uid, i.uid])) }, { stash });
  const p = stats.primary;
  if (more.damage) p.damage *= more.damage;
  if (more.speed) {
    for (const key of ['interval', 'burstGap', 'chargeTime', 'again']) p[key] /= more.speed;
    if (p.sentry) p.sentry.every /= more.speed;
    if (p.homeward || p.boot) { p.speed *= more.speed; p.life /= more.speed; p.gravity *= more.speed ** 2; } else if (p.seek > 0) { p.speed *= more.speed; p.seek *= more.speed; }
  }
  stats.maxHealth = 1e6; // nobody goes down: it is what they do that counts
  stats.healOnKill = 0;
  return stats;
}

function go(baseId, level, seed, more) {
  const stats = heroWith(BASES.find((b) => b.id === baseId), level, seed, more);
  const mission = arenaMission({ level, spawners: [], gateX: 2600, start: { x: 1300 } });
  mission.zones[0].lock = { type: 'holdout', seconds: SECONDS + 60 };
  const rig = createRig({ mission, stats, seed });
  const rng = createRng(seed + 5);
  const think = handicapBot(botInput);
  const seen = new Map(); // of everybody who has been hit: the first time, how often, and their health before
  const out = { taken: 0, plain: 0, single: 0, blows: 0, secs: 0, kills: 0 };
  const { H } = rig;
  let last = 0;
  let view = rig.step(undefined).view;
  for (let tick = 0; tick < SECONDS * 60; tick++) {
    if (crowdNow(H) < CROWD && tick >= last) {
      const type = rng.weighted(MIX);
      const side = rng.next() < 0.5 ? -1 : 1;
      const def = ENEMIES[type];
      const x = Math.min(2550, Math.max(50, rig.h.x + side * (520 + rng.next() * 120)));
      for (let i = 0; i < (def.swarm ? TUNING.swarm.pack : 1); i++) H.spawn(type, x + i * 40 * side, def.flies ? 400 : 600, { state: 'move', from: 'trickle' });
      last = tick + 12;
    }
    const before = new Map(H.enemies.map((e) => [e.id, [e.hp, e.type]]));
    const input = think(view, stats);
    input.heavy = false;
    input.ability = false;
    view = rig.step(input).view;
    const now = new Map(H.enemies.map((e) => [e.id, e]));
    for (const [id, [hp, type]] of before) {
      const e = now.get(id);
      const left = e ? Math.max(0, e.hp) : 0;
      if (left >= hp) continue;
      out.taken += hp - left;
      const met = seen.get(id) || { t: tick, n: 0 };
      if (met.last === undefined || tick - met.last >= 2) met.n += 1; // (what lands in one tick, or the next, is one blow to whoever is watching)
      met.last = tick;
      seen.set(id, met);
      if (e && !e.dying && left > 0) continue;
      out.kills += 1;
      if (!PLAIN.has(type)) continue;
      out.plain += 1;
      out.single += tick - met.t < 6;
      out.blows += met.n;
      out.secs += (tick - met.t) / 60;
    }
  }
  out.taken /= ENEMIES.rusher.health * H.healthScale * SECONDS; // in foot soldiers a second
  return out;
}

const WAYS = { as: {}, damage: { damage: 1.3 }, speed: { speed: 1.3 } };
if (!isMainThread) {
  parentPort.on('message', ({ id, level, seed, way }) => parentPort.postMessage({ id, level, way, ...go(id, level, seed, WAYS[way]) }));
} else {
  const [levels = '1,12,25', goes = '4', who = 'all'] = process.argv.slice(2);
  const wanted = who.split(',');
  const bases = BASES.filter((b) => b.slot === 'primary' && (who === 'all' || wanted.includes(b.id) || wanted.includes(b.classId) || wanted.includes(b.family)));
  const jobs = [];
  for (const level of levels.split(',').map(Number)) for (const b of bases) for (let seed = 1; seed <= Number(goes); seed++) for (const way of Object.keys(WAYS)) jobs.push({ id: b.id, level, seed, way });
  const rows = [];
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, () => new Promise((done, bad) => {
    const worker = new Worker(new URL(import.meta.url));
    const next = () => { const job = jobs.shift(); if (job) worker.postMessage(job); else { worker.terminate(); done(); } };
    worker.on('message', (row) => { rows.push(row); next(); });
    worker.on('error', bad);
    next();
  })));
  const sum = (list, key) => list.reduce((n, r) => n + r[key], 0);
  for (const level of levels.split(',').map(Number)) {
    console.log(`\nlevel ${level}`.padEnd(28), 'pace  one blow  blows  seconds | 30% more damage, or speed');
    const all = { plain: 0, single: 0, blows: 0, secs: 0, damage: [], speed: [], shares: [] };
    const lines = bases.map((b) => {
      const of = (way) => rows.filter((r) => r.id === b.id && r.level === level && r.way === way);
      const as = of('as');
      const pace = sum(as, 'taken') / as.length;
      const gain = (way) => sum(of(way), 'taken') / sum(as, 'taken') - 1;
      for (const key of ['plain', 'single', 'blows', 'secs']) all[key] += sum(as, key);
      const plain = sum(as, 'plain');
      all.shares.push(sum(as, 'single') / plain);
      all.damage.push(gain('damage'));
      all.speed.push(gain('speed'));
      return [pace, `${(b.classId || 'anybody').padEnd(9)}${b.id.padEnd(17)} ${pace.toFixed(2)}  ${`${Math.round((100 * sum(as, 'single')) / plain)}%`.padStart(7)}  ${(sum(as, 'blows') / plain).toFixed(1).padStart(5)}  ${(sum(as, 'secs') / plain).toFixed(2).padStart(7)} | ${`${Math.round(100 * gain('damage'))}%`.padStart(4)} ${`${Math.round(100 * gain('speed'))}%`.padStart(4)}`];
    });
    for (const [, line] of lines) console.log(line);
    const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    console.log(`${'all of them'.padEnd(27)}${mean(lines.map((l) => l[0])).toFixed(2)}  ${`${Math.round(100 * mean(all.shares))}%`.padStart(7)}  ${(all.blows / all.plain).toFixed(1).padStart(5)}  ${(all.secs / all.plain).toFixed(2).padStart(7)} | ${`${Math.round(100 * mean(all.damage))}%`.padStart(4)} ${`${Math.round(100 * mean(all.speed))}%`.padStart(4)}`);
  }
}
