// How each primary weapon does on its own: every base, plain, in the hands of a hero of the mission's level and of its class, or of
// each class in turn if anybody can hold it, played by the stand-in for a person. Reports how many runs were finished, how long they took, the downs and the hits taken.
// usage: node tools/measure-weapons.mjs [seeds] [missions, with commas: 1,3,5] [who, with commas] [strict|mild|plain|weak] [tier]
//   missions: a number is one of the Barrowfields; any other goes by its id (siege-5); or all of them.
//   who: all of them; a class, which is its own weapons and what anybody can hold; a family; a base; or a base in the hands of one
//   class (stockpot:hexer), which is how to try another class's as well.
//   tier: 1, 2 or 3. The hero is then a finished one: level 30, an epic of everything, and two whole branches of talents, which two by turns. All the
//   missions are reported together, and with them the weapon's pace: how long it takes over graves and champions, where what the
//   class's own weapons usually take in the same encounter is 1, and twice as long is 2. (With none of its own in the run, it is held against
//   what there is.) One seed of all the missions is about three minutes on four cores.
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { DT } from '../src/shared/contracts.js';
import { createRng, hash32 } from '../src/shared/rng.js';
import { MAX_LEVEL } from '../src/shared/scaling.js';
import { MISSIONS, MISSION_ORDER } from '../src/data/missions/index.js';
import { CLASSES, CLASS_IDS } from '../src/data/classes.js';
import { BASES } from '../src/data/items.js';
import { TALENT_TREES } from '../src/data/talents.js';
import { createDropRoller } from '../src/game/drops.js';
import { generateItem } from '../src/game/items.js';
import { computeHeroStats } from '../src/game/stats.js';
import { atTier, itemLevelAt } from '../src/game/tiers.js';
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
const EPIC = 3; // its rarity
const BRANCHES = [[0, 1, 2], [0, 2, 1], [1, 2, 0]]; // the order a finished hero learns them in: two whole ones, and what is left goes to the third

/** A hero of `level` in these items, with the talents of these branches, one after the other. */
function heroIn(classId, level, stash, branches) {
  const talents = {};
  let points = level - 1;
  for (const talent of branches.flatMap((b) => TALENT_TREES[classId][b].talents)) {
    talents[talent.id] = Math.min(points, talent.maxRank);
    points -= talents[talent.id];
  }
  return computeHeroStats({ classId, level, xp: 0, talents, equipped: Object.fromEntries(stash.map((i) => [i.uid, i.uid])) }, { stash });
}

/** A hero of this class and `level` with this weapon, the class's own heavy and plain clothes, and the talents of the first branch. */
function plainWith(base, classId, level) {
  const worn = { primary: base.id, heavy: CLASSES[classId].starterGear[1], helm: 'kettlehelm', armor: 'ringmail' };
  return heroIn(classId, level, Object.entries(worn).map(([slot, id]) => ({ uid: slot, base: id, slot, ilvl: level, affixes: [] })), [0]);
}

/** A finished hero with this weapon: in other gear for every mission, the same for all of a class. */
function finishedWith(base, classId, missionId, seed, turn) {
  const rng = createRng(hash32(seed, MISSION_ORDER.indexOf(missionId)));
  const make = (uid, more) => ({ ...generateItem({ ilvl: MAX_LEVEL, classId, rng, slot: uid, rarity: EPIC, ...more }), uid });
  const stash = ['heavy', 'helm', 'armor', 'boots', 'cloak', 'trinket1', 'trinket2'].map((slot) => make(slot));
  return heroIn(classId, MAX_LEVEL, [...stash, make('primary', { base: base.id })], BRANCHES[turn]);
}

function play(baseId, classId, missionId, seed, bot, tier, turn) {
  const base = BASES.find((b) => b.id === baseId);
  const mission = tier ? atTier(MISSIONS[missionId], tier, MAX_LEVEL) : MISSIONS[missionId];
  const stats = tier ? finishedWith(base, classId, missionId, seed, turn) : plainWith(base, classId, mission.level);
  const drops = { missionLevel: mission.level, classId, ...(tier && { tier, itemLevel: itemLevelAt(mission, MAX_LEVEL) }) };
  const session = createSession({ mission, seed, heroes: [{ id: 'h1', stats }], dropRoller: createDropRoller(drops) });
  const side = session.hero('h1');
  const think = BOTS[bot]();
  let view = side.view();
  const gates = []; // when each opened
  for (let tick = 0; !side.result() && tick < MAX_MINUTES * 3600; tick++) {
    session.step({ h1: think(view, stats) }, DT);
    view = side.view();
    while (gates.length < view.gates.filter((g) => g.open).length) gates.push(view.t / 60);
  }
  const result = side.result() || side.abandon();
  const hits = Object.values(side.debug.totals.hurtBy).reduce((a, b) => a + b, 0);
  return { baseId, classId, own: base.classId === classId, missionId, won: result.state === 'complete', min: result.time / 60, downs: result.downs, score: result.score, hits, gates };
}

/** What each weapon takes over graves and champions, against what is usual for the class in the same encounter: its own weapons, if there are any. */
function pacesOf(rows) {
  const times = [];
  for (const { baseId, classId, own, missionId, min, gates } of rows) {
    MISSIONS[missionId].zones.forEach(({ lock }, i) => {
      if (lock.type !== 'graves' && lock.type !== 'slay') return;
      const end = gates[i] ?? (min >= MAX_MINUTES && i === gates.length ? min : NaN); // whoever went down in it says nothing of how long it takes
      if (end > 0) times.push({ baseId, classId, own, where: `${classId} ${missionId} ${i}`, log: Math.log(Math.max(0.05, end - (gates[i - 1] || 0))) });
    });
  }
  const mean = (list) => list.reduce((sum, { log }) => sum + log, 0) / list.length;
  const usual = Object.fromEntries([...new Set(times.map((t) => t.where))].map((where) => {
    const here = times.filter((t) => t.where === where);
    const own = here.filter((t) => t.own);
    return [where, mean(own.length > 0 ? own : here)];
  }));
  return (baseId, classId) => Math.exp(mean(times.filter((t) => t.baseId === baseId && t.classId === classId).map((t) => ({ log: t.log - usual[t.where] }))));
}

if (!isMainThread) {
  parentPort.on('message', (job) => parentPort.postMessage(play(...job)));
} else {
  const [seeds = '6', which = '1,3,5', who = 'all', bot = 'strict', tier = '0'] = process.argv.slice(2);
  const wanted = who.split(',');
  const asked = ({ id, family, classId: own }, c) => wanted.some((w) => w === `${id}:${c}` || (own ? own === c && [id, family, own].includes(w) : [id, family, c].includes(w)));
  const hands = BASES.filter((b) => b.slot === 'primary').flatMap((b) => CLASS_IDS.filter((c) => (who === 'all' ? !b.classId || b.classId === c : asked(b, c))).map((c) => [b, c]));
  const missions = which === 'all' ? MISSION_ORDER : which.split(',').map((m) => (MISSIONS[m] ? m : `barrowfields-${m}`));
  const jobs = [];
  for (let s = 1; s <= Number(seeds); s++) missions.forEach((m, i) => hands.forEach(([b, c], j) => jobs.push([b.id, c, m, s, bot, Number(tier), (s + i + j) % BRANCHES.length])));
  const rows = [];
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, () => new Promise((done, bad) => {
    const worker = new Worker(new URL(import.meta.url));
    const next = () => { const job = jobs.shift(); if (job) worker.postMessage(job); else { worker.terminate(); done(); } };
    worker.on('message', (row) => { rows.push(row); next(); });
    worker.on('error', bad);
    next();
  })));
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
  const columns = Number(tier) ? [['all', missions]] : missions.map((m) => [m.startsWith('barrowfields') ? m.slice(-1) : m, [m]]);
  const pace = Number(tier) ? pacesOf(rows) : null;
  console.log(`${'weapon'.padEnd(27)}${columns.map(([name]) => `| ${name}: won  min downs hits score `).join('')}${pace ? '| pace' : ''}`);
  for (const [b, c] of hands) {
    const cells = columns.map(([, of]) => {
      const mine = rows.filter((r) => r.baseId === b.id && r.classId === c && of.includes(r.missionId));
      const won = mine.filter((r) => r.won);
      return `| ${String(won.length).padStart(4)}/${mine.length} ${mean(won.map((r) => r.min)).toFixed(1).padStart(4)} ${mean(mine.map((r) => r.downs)).toFixed(2)} ${mean(mine.map((r) => r.hits)).toFixed(0).padStart(4)} ${mean(mine.map((r) => r.score)).toFixed(0).padStart(5)} `;
    });
    console.log(`${(b.classId === c ? b.family : c).padEnd(10)}${b.id.padEnd(17)}${cells.join('')}${pace ? `| ${pace(b.id, c).toFixed(2)}` : ''}`);
  }
}
