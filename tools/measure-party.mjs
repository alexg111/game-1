// How a party does in each mission: stand-ins for people, each on a device of their own, on a line with a delay between them, in
// plain gear of the mission's level. Reports how many runs were finished, how long they took, how often somebody went down and was
// got up again, and whether all of them counted the same dead.
// usage: node tools/measure-party.mjs [players, 2 to 4] [seeds] [strict|mild|plain|weak] [missions: ids or realms, with commas]
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { FX } from '../src/shared/contracts.js';
import { MISSIONS, MISSION_ORDER } from '../src/data/missions/index.js';
import { createDropRoller } from '../src/game/drops.js';
import { defaultHeroStats } from '../src/game/stats.js';
import { partyBot } from '../src/sim/party-bot.js';
import { createCrew } from '../src/sim/partykit.js';
import { handicapBot } from '../src/sim/testkit.js';

const BOTS = {
  plain: () => partyBot,
  mild: () => handicapBot(partyBot),
  strict: () => handicapBot(partyBot, { tracks: false }),
  weak: () => handicapBot(partyBot, { tracks: false, lateTicks: 21, fireShare: 0.45 }),
};
const CLASSES = ['fletcher', 'reaver', 'hexer', 'warden'];
const MAX_MINUTES = 20;

function play(id, players, seed, bot) {
  const mission = MISSIONS[id];
  const heroes = Array.from({ length: players }, (_, i) => ({ id: `h${i + 1}`, stats: defaultHeroStats(CLASSES[(i + seed) % 4], mission.level) }));
  const crew = createCrew({ mission, heroes, seed, wire: { delayMs: 60, jitterMs: 40 }, dropRoller: createDropRoller({ missionLevel: mission.level, classId: heroes[0].stats.classId }) });
  const minds = new Map(heroes.map((h) => [h.id, BOTS[bot]()]));
  const think = (c) => minds.get(c.id)(c.view, c.stats);
  while (crew.clients.some((c) => !c.side.result()) && crew.ticks < MAX_MINUTES * 3600) crew.step(think);
  crew.run(1, think); // for the last states to arrive
  const results = crew.clients.map((c) => c.side.result() || c.side.abandon());
  return {
    id, won: results[0].state === 'complete', min: results[0].time / 60,
    downs: results.reduce((n, r) => n + r.downs, 0),
    raised: crew.clients.reduce((n, c) => n + c.events.filter((e) => e.type === FX.REVIVE && e.hero === c.id).length, 0),
    agree: new Set(crew.clients.map((c) => c.ctx.totals.deathsSeen)).size === 1,
  };
}

if (!isMainThread) {
  parentPort.on('message', (job) => parentPort.postMessage(play(...job)));
} else {
  const [players = '4', seeds = '2', bot = 'strict', which = 'all'] = process.argv.slice(2);
  const wanted = which.split(',');
  const missions = MISSION_ORDER.filter((id) => which === 'all' || wanted.includes(id) || wanted.includes(MISSIONS[id].realm));
  const jobs = [];
  for (let s = 1; s <= Number(seeds); s++) for (const id of missions) jobs.push([id, Number(players), s, bot]);
  const rows = [];
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, () => new Promise((done, bad) => {
    const worker = new Worker(new URL(import.meta.url));
    const next = () => { const job = jobs.shift(); if (job) worker.postMessage(job); else { worker.terminate(); done(); } };
    worker.on('message', (row) => { rows.push(row); next(); });
    worker.on('error', bad);
    next();
  })));
  const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : NaN);
  console.log(`${players} players, ${bot}\n${'mission'.padEnd(17)} won   min  downs raised  same dead`);
  for (const id of missions) {
    const mine = rows.filter((r) => r.id === id);
    console.log(`${id.padEnd(17)} ${mine.filter((r) => r.won).length}/${mine.length}  ${mean(mine.map((r) => r.min)).toFixed(1).padStart(4)}  ${mean(mine.map((r) => r.downs)).toFixed(1).padStart(5)}  ${mean(mine.map((r) => r.raised)).toFixed(1).padStart(5)}  ${mine.every((r) => r.agree) ? 'yes' : 'NO'}`);
  }
}
