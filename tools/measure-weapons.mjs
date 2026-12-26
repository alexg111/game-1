// How each primary weapon does on its own: every base, plain, in the hands of a hero of the mission's level, played by the
// stand-in for a person. Reports how many runs were finished, how long they took, the downs and the hits taken.
// usage: node tools/measure-weapons.mjs [seeds] [missions, with commas: 1,3,5] [who: a class, a family or a base, with commas] [strict|mild|plain|weak]
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { DT } from '../src/shared/contracts.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { CLASSES } from '../src/data/classes.js';
import { BASES } from '../src/data/items.js';
import { TALENT_TREES } from '../src/data/talents.js';
import { createDropRoller } from '../src/game/drops.js';
import { computeHeroStats } from '../src/game/stats.js';
import { botInput } from '../src/sim/bot.js';
import { createSession } from '../src/sim/session.js';
import { handicapBot } from '../src/sim/testkit.js';

const BOTS = {
  plain: () => botInput,
  mild: () => handicapBot(botInput),
  strict: () => handicapBot(botInput, { tracks: false }),
  weak: () => handicapBot(botInput, { tracks: false, lateTicks: 21, fireShare: 0.45 }),
};
const MAX_MINUTES = 20;

/** A hero of `level` with this weapon, the class's own heavy and plain clothes, and the talents of the first branch. */
function heroWith(base, level) {
  const worn = { primary: base.id, heavy: CLASSES[base.classId].starterGear[1], helm: 'kettlehelm', armor: 'ringmail' };
  const stash = Object.entries(worn).map(([slot, id]) => ({ uid: slot, base: id, slot, ilvl: level, affixes: [] }));
  const talents = {};
  let points = level - 1;
  for (const talent of TALENT_TREES[base.classId][0].talents) {
    talents[talent.id] = Math.min(points, talent.maxRank);
    points -= talents[talent.id];
  }
  return computeHeroStats({ classId: base.classId, level, xp: 0, talents, equipped: Object.fromEntries(stash.map((i) => [i.uid, i.uid])) }, { stash });
}

function play(baseId, missionId, seed, bot) {
  const base = BASES.find((b) => b.id === baseId);
  const mission = MISSIONS[missionId];
  const stats = heroWith(base, mission.level);
  const session = createSession({ mission, seed, heroes: [{ id: 'h1', stats }], dropRoller: createDropRoller({ missionLevel: mission.level, classId: base.classId }) });
  const side = session.hero('h1');
  const think = BOTS[bot]();
  let view = side.view();
  for (let tick = 0; !side.result() && tick < MAX_MINUTES * 3600; tick++) {
    session.step({ h1: think(view, stats) }, DT);
    view = side.view();
  }
  const result = side.result() || side.abandon();
  const hits = Object.values(side.debug.totals.hurtBy).reduce((a, b) => a + b, 0);
  return { baseId, missionId, won: result.state === 'complete', min: result.time / 60, downs: result.downs, score: result.score, hits };
}

if (!isMainThread) {
  parentPort.on('message', (job) => parentPort.postMessage(play(...job)));
} else {
  const [seeds = '6', which = '1,3,5', who = 'all', bot = 'strict'] = process.argv.slice(2);
  const wanted = who.split(',');
  const bases = BASES.filter((b) => b.slot === 'primary' && (who === 'all' || wanted.some((w) => [b.id, b.family, b.classId].includes(w))));
  const missions = which.split(',').map((n) => `barrowfields-${n}`);
  const jobs = [];
  for (let s = 1; s <= Number(seeds); s++) for (const m of missions) for (const b of bases) jobs.push([b.id, m, s, bot]);
  const rows = [];
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, () => new Promise((done, bad) => {
    const worker = new Worker(new URL(import.meta.url));
    const next = () => { const job = jobs.shift(); if (job) worker.postMessage(job); else { worker.terminate(); done(); } };
    worker.on('message', (row) => { rows.push(row); next(); });
    worker.on('error', bad);
    next();
  })));
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
  console.log(`${'weapon'.padEnd(27)}${missions.map((m) => `| ${m.slice(-1)}: won  min downs hits score `).join('')}`);
  for (const b of bases) {
    const cells = missions.map((m) => {
      const mine = rows.filter((r) => r.baseId === b.id && r.missionId === m);
      const won = mine.filter((r) => r.won);
      return `| ${String(won.length).padStart(4)}/${mine.length} ${mean(won.map((r) => r.min)).toFixed(1).padStart(4)} ${mean(mine.map((r) => r.downs)).toFixed(2)} ${mean(mine.map((r) => r.hits)).toFixed(0).padStart(4)} ${mean(mine.map((r) => r.score)).toFixed(0).padStart(5)} `;
    });
    console.log(`${b.family.padEnd(10)}${b.id.padEnd(17)}${cells.join('')}`);
  }
}
