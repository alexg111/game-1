// What each legendary's power is worth: the same missions with the same hero, once with the power and once with the item as
// an ordinary epic. The hero wears a rare of everything at the mission's level and has the talents that go with it.
// usage: node tools/measure-legendaries.mjs [seeds] [mission] [ids, with commas between, or all]
// The stand-in for a person is the strict one of docs/decisions-sim.md, 2. It does not go out of its way to use a hover, a
// stomp or a slam, so those say little here.
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { DT } from '../src/shared/contracts.js';
import { createRng } from '../src/shared/rng.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { CLASSES, CLASS_IDS } from '../src/data/classes.js';
import { BASE_BY_ID } from '../src/data/items.js';
import { LEGENDARIES, LEGENDARY_BY_ID } from '../src/data/legendaries.js';
import { TALENT_TREES } from '../src/data/talents.js';
import { createDropRoller } from '../src/game/drops.js';
import { generateItem } from '../src/game/items.js';
import { computeHeroStats } from '../src/game/stats.js';
import { botInput } from '../src/sim/bot.js';
import { createSession } from '../src/sim/session.js';
import { handicapBot } from '../src/sim/testkit.js';

const MAX_MINUTES = 20;

function run([id, on, seed, missionId]) {
  const mission = MISSIONS[missionId];
  const ilvl = mission.level;
  const base = BASE_BY_ID[LEGENDARY_BY_ID[id].base];
  const classId = base.classId || CLASS_IDS[seed % CLASS_IDS.length]; // what anybody can wear, everybody tries on
  const rng = createRng(seed);
  const make = (slot, more) => ({ ...generateItem({ ilvl, classId, rng, slot, rarity: 2, ...more }), uid: slot });
  const stash = ['heavy', 'helm', 'armor', 'boots', 'cloak', 'trinket1', 'trinket2'].map((slot) => make(slot));
  stash.push(make('primary', { base: CLASSES[classId].starterPrimary }));
  const tried = { ...make(base.slot, { base: base.id, rarity: 4 }), uid: 'tried', ...(on ? {} : { rarity: 3, legendary: null }) };
  stash.push(tried);
  const equipped = Object.fromEntries(stash.filter((item) => item !== tried).map((item) => [item.uid, item.uid]));
  equipped[base.slot === 'trinket' ? 'trinket1' : base.slot] = 'tried';
  const talents = {};
  let points = ilvl - 1;
  for (const talent of TALENT_TREES[classId][0].talents) { const n = Math.min(points, talent.maxRank); if (n > 0) talents[talent.id] = n; points -= n; }
  const stats = computeHeroStats({ classId, level: ilvl, xp: 0, talents, equipped }, { stash });
  const session = createSession({ mission, seed, heroes: [{ id: 'h', stats }], dropRoller: createDropRoller({ missionLevel: ilvl, classId }) });
  const side = session.hero('h');
  const think = handicapBot(botInput, { tracks: false });
  let view = side.view();
  for (let tick = 0; !side.result() && tick < MAX_MINUTES * 3600; tick++) { session.step({ h: think(view, stats) }, DT); view = side.view(); }
  const r = side.result() || side.abandon();
  return { id, on, won: r.state === 'complete', min: r.time / 60, downs: r.downs, kills: r.kills, gold: r.gold };
}

if (!isMainThread) {
  parentPort.on('message', (job) => parentPort.postMessage(run(job)));
} else {
  const [seeds = '12', missionId = 'barrowfields-3', who = 'all'] = process.argv.slice(2);
  const ids = who === 'all' ? LEGENDARIES.map((l) => l.id) : who.split(',');
  const jobs = ids.flatMap((id) => [true, false].flatMap((on) => Array.from({ length: Number(seeds) }, (_, s) => [id, on, s + 1, missionId])));
  const rows = [];
  await Promise.all(Array.from({ length: availableParallelism() }, () => new Promise((done, bad) => {
    const worker = new Worker(new URL(import.meta.url));
    const next = () => { const job = jobs.shift(); if (job) worker.postMessage(job); else { worker.terminate(); done(); } };
    worker.on('message', (row) => { rows.push(row); next(); });
    worker.on('error', bad);
    next();
  })));
  const mean = (list, key) => list.reduce((sum, r) => sum + Number(r[key]), 0) / Math.max(1, list.length);
  console.log(`${missionId}, ${seeds} runs each way: with the power / as an epic`);
  for (const id of ids) {
    const [on, off] = [true, false].map((v) => rows.filter((r) => r.id === id && r.on === v));
    const pair = (key, d) => `${mean(on, key).toFixed(d)} / ${mean(off, key).toFixed(d)}`;
    console.log(`  ${LEGENDARY_BY_ID[id].name.padEnd(22)} finished ${on.filter((r) => r.won).length} / ${off.filter((r) => r.won).length}, downs ${pair('downs', 2)}, minutes ${pair('min', 1)}, kills ${pair('kills', 0)}, gold ${pair('gold', 0)}`);
  }
}
