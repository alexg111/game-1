// The fight with each realm's boss: plays the campaign as measure-campaign.mjs does, keeps each class as it was when it first came to
// each bell tower, and sends it up to the boss `times` times. Reports how many fights were won, the seconds a won one took (the middle one,
// and all but the tenth at either end), what it cost (healths lost, and times down), how much of that the boss was dazed and how much of its health it lost meanwhile;
// of a boss with parts, which went first and which was left; of the Sexton, how often his own earth had him and his bells came down; of the
// Pit Boss, how many props he got through, what came down on him, and whether anybody was ever stuck in what had fallen; and of the Bellfounder,
// how many of his small bells came down on him, how high the bronze got, how long he was up on the hoist and how often anybody was in it.
// usage: node tools/measure-bosses.mjs [seeds] [times] [bot] [who] [tiers] [missions] [floor|tower] [characters.json]
//   2 campaigns a class, 4 fights each, one tier: about a minute and a half on four cores, most of it the campaign. With a file the characters
//   are kept there, and used again when it is there: then only the fights are played, and by the same characters before a change as after it.
//   bot: mild (the default), strict, weak or plain, as in measure-campaign.mjs. What it has in mind for the boss can follow: mild+dazed+lead saves its
//   heavy weapon and its ability for when he is dazed, and leads him under a press; now uses both as soon as it can; pendulum, weights or key is the
//   part it leaves for last; earth waits for the Sexton on earth he has left, and bells hits the rope he is ringing at;
//   himself goes for the Pit Boss's prop from wherever it is, prop never does, passes sends no cart of his back,
//   and roof waits for the one he sends from the next prop; under leads the Bellfounder under one of his small bells and only then hits it,
//   and ladle or belfry is the chain it leaves him (his row of bells, that is: bells is the Sexton's).
//   tiers: 1 (the default), 2 or 3: that many of them. missions: ids with commas, or all.
//   floor (the default) is the boss's floor and the way up to it; tower the whole mission, for how many finish that.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { DT, ENEMY, FX } from '../src/shared/contracts.js';
import { MISSIONS, MISSION_ORDER } from '../src/data/missions/index.js';
import { CLASS_IDS } from '../src/data/classes.js';
import { kindsOf } from '../src/data/enemies.js';
import { activeCharacter } from '../src/game/save.js';
import { computeHeroStats } from '../src/game/stats.js';
import { atTier, recordId } from '../src/game/tiers.js';
import { botInput } from '../src/sim/bot.js';
import { heightOn } from '../src/sim/level.js';
import { createSession } from '../src/sim/session.js';
import { handicapBot } from '../src/sim/testkit.js';

const BOTS = {
  plain: (bot) => bot,
  mild: (bot) => handicapBot(bot),
  strict: (bot) => handicapBot(bot, { tracks: false }),
  weak: (bot) => handicapBot(bot, { tracks: false, lateTicks: 21, fireShare: 0.45 }),
};
/** 'mild+dazed+lead': how clumsy it is, and what it has in mind for the boss (see botInput). */
function standIn(name) {
  const [hands, ...ideas] = name.split('+');
  const plan = {};
  for (const idea of ideas) Object.assign(plan, idea === 'now' || idea === 'dazed' ? { spend: idea } : ['lead', 'earth', 'bells', 'passes', 'roof', 'under'].includes(idea) ? { [idea]: true } : { leave: idea === 'belfry' ? 'bells' : idea });
  return BOTS[hands]((view, stats) => botInput(view, stats, plan));
}
const MAX_MINUTES = 20;
const TOWERS = MISSION_ORDER.filter((id) => MISSIONS[id].type === 'belfry');
const bossZone = (mission) => mission.zones.findLastIndex((z) => z.lock.type === 'slay');

/** The boss's floor of a tower, with the one below it to come up from, which has nobody on it. */
function topOf(mission) {
  const n = bossZone(mission);
  const below = mission.zones[n - 1];
  return {
    ...mission,
    groundY: below.floor,
    platforms: mission.platforms.filter((p) => p.y < below.floor),
    zones: [{ ...below, spawners: [], lock: { type: 'holdout', seconds: 1 }, phases: undefined }, ...mission.zones.slice(n)],
  };
}

const PATIENCE = 10; // seconds that somebody with somewhere to go can be in one place at a heap before they are stuck there
/** How many, hero or enemy, have been inside a heap for as long as it takes to notice, or at one for longer than that without getting any nearer to anybody.
 * Whoever guards a grave stands where it is, and whoever flies goes through anything. */
function stuckIn(view, still, horde) {
  const heaps = view.mission.ramps.filter((r) => r.base !== undefined);
  const near = (e, by) => heaps.filter((r) => e.x > r.x - by && e.x < r.x + r.w + by && Math.abs(r.base - e.y) < 70);
  let n = 0;
  for (const e of [...view.heroes, ...view.enemies]) {
    const hero = 'classId' in e;
    const was = still.get(e.id);
    const inside = (hero || !horde.kinds[e.type].flies) && near(e, 0).some((r) => e.y > heightOn(r, e.x) + 12) ? (was ? was.inside : 0) + DT : 0;
    if (inside > 0.25 && inside - DT <= 0.25) n += 1;
    const waits = hero || e.type === ENEMY.PILE || horde.byId.get(e.id)?.guard || e.state !== 'move' || Math.min(...view.heroes.map((h) => Math.abs(h.x - e.x))) < 160;
    if (!was || waits || Math.abs(was.x - e.x) > 30 || near(e, 40).length === 0) still.set(e.id, { x: e.x, t: view.t, inside });
    else if (view.t - was.t > PATIENCE) { n += 1; still.set(e.id, { x: e.x, t: view.t, inside }); } else was.inside = inside;
  }
  return n;
}

function fight(save, id, tier, seed, bot, whole) {
  const character = activeCharacter(save);
  const tower = atTier(MISSIONS[id], tier, character.level);
  const mission = whole ? tower : topOf(tower);
  const kind = mission.zones[bossZone(mission)].lock.enemy;
  const stats = computeHeroStats(character, save);
  const session = createSession({ mission, seed, heroes: [{ id: 'h1', stats }] });
  const side = session.hero('h1');
  const think = standIn(bot);
  let view = side.view();
  let hp = 1;
  const parts = kindsOf(mission.faction)[kind].breakable || [];
  const row = { gone: [], left: null, id: recordId(id, tier), who: character.classId, weapon: stats.primary.id, met: false, beaten: false, sec: 0, dazed: 0, paid: 0, longest: 0, dug: 0, earth: 0, bell: 0, ropes: 0, rang: 0, props: 0, fell: 0, roof: 0, cart: 0, hole: 0, muster: 0, small: 0, bronze: 0, high: 0, third: 0, stuck: 0, hurt: 0, downs: 0 };
  let daze = 0;
  let doing = null;
  let health = 0;
  let fallen = false;
  const still = new Map();
  for (let tick = 0; !side.result() && tick < MAX_MINUTES * 3600; tick++) {
    session.step({ h1: think(view, stats) }, DT);
    view = side.view();
    if (view.events.some((e) => e.type === FX.KILL && e.kind === kind)) row.beaten = true;
    if (row.beaten) { if (whole) continue; break; }
    for (const e of view.events) if (e.type === FX.CAUGHT) row[e.kind] += 1; else if (e.type === FX.EXPLODE && e.kind === 'bell') row.ropes += 1; else if (e.type === FX.EXPLODE && e.kind === 'muster') row.small += 1; else if (e.type === FX.HERO_HURT && e.kind === 'bronze') row.bronze += 1; else if (e.type === FX.EXPLODE && e.kind === ENEMY.SEXTON) row.dug += 1; else if (e.type === FX.EXPLODE && e.kind === 'roof') row.fell += 1; else if (e.type === FX.PART && e.kind === 'prop') row.props += 1;
    if (row.fell) row.stuck += stuckIn(view, still, session.horde.debug);
    const boss = view.enemies.find((e) => e.type === kind);
    const me = view.heroes[0];
    if (row.met) { row.hurt += Math.max(0, health - me.hp) / me.maxHp; if (me.down && !fallen) row.downs += 1; }
    [health, fallen] = [me.hp, me.down];
    if (!boss) continue;
    row.met = true;
    row.sec += DT;
    const lost = Math.max(0, hp - boss.hp);
    hp = boss.hp;
    if (boss.state === 'pull' && doing !== 'pull') row.rang += 1;
    doing = boss.state;
    daze = boss.state === 'stun' ? daze + DT : 0;
    row.longest = Math.max(row.longest, daze);
    if (view.bronze) { row.third += DT; row.high = Math.max(row.high, view.bronze.floor - view.bronze.y); }
    if (view.bronze || !kindsOf(mission.faction)[kind].notYet) for (const p of parts) if (boss.broken & p.bit && !row.gone.includes(p.id)) row.gone.push(p.id);
    if (daze) { row.dazed += DT; row.paid += lost; }
  }
  if (row.gone.length === parts.length - 1) row.left = parts.find((p) => !row.gone.includes(p.id)).id;
  row.finished = side.result()?.state === 'complete';
  return row;
}

/** Send `jobs` to as many workers as there are cores, and `take` what comes back. */
async function share(url, jobs, take) {
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, () => new Promise((done, bad) => {
    const worker = new Worker(url);
    const next = () => { const job = jobs.shift(); if (job) worker.postMessage(job); else { worker.terminate(); done(); } };
    worker.on('message', (out) => { take(out); next(); });
    worker.on('error', bad);
    next();
  })));
}

if (!isMainThread) {
  parentPort.on('message', (job) => parentPort.postMessage(fight(...job)));
} else {
  const [seeds = '2', times = '4', bot = 'mild', who = 'all', tiers = '1', which = 'all', how = 'floor', file] = process.argv.slice(2);
  const players = who === 'all' ? [...CLASS_IDS] : who.split(',');
  let came = file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  if (!came) {
    came = [];
    const jobs = [];
    for (let s = 1; s <= Number(seeds); s++) for (const c of players) jobs.push([c, s, 'mild', MISSION_ORDER.at(-1), Number(tiers)]);
    await share(new URL('./measure-campaign.mjs', import.meta.url), jobs, ({ rows }) => {
      for (const r of rows) if (r.came) came.push({ id: r.id, who: r.classId, seed: r.seed, save: r.came });
    });
    if (file) writeFileSync(file, JSON.stringify(came));
  }
  const ids = [1, 2, 3].slice(0, Number(tiers)).flatMap((tier) => TOWERS.filter((id) => which === 'all' || which.split(',').includes(id)).map((id) => ({ id, tier })));
  const jobs = [];
  for (let n = 1; n <= Number(times); n++) {
    for (const { id, tier } of ids) {
      for (const c of came) if (c.id === recordId(id, tier) && players.includes(c.who) && c.seed <= Number(seeds)) jobs.push([c.save, id, tier, c.seed * 1000 + n, bot, how === 'tower']);
    }
  }
  const rows = [];
  await share(new URL(import.meta.url), jobs, (row) => rows.push(row));
  const at = (list, q) => (list.length ? [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(q * list.length))] : NaN);
  const mean = (list) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
  const line = (name, all) => {
    const met = all.filter((r) => r.met);
    const won = met.filter((r) => r.beaten);
    const sec = won.map((r) => r.sec);
    const share = (of) => `${Math.round(100 * mean(won.map(of)))}%`;
    console.log(`${name.padEnd(16)} ${how === 'tower' ? `finished ${all.filter((r) => r.finished).length}/${all.length}, ` : ''}won ${won.length}/${met.length} (${Math.round((100 * won.length) / Math.max(1, met.length))}%), seconds ${at(sec, 0.5).toFixed(0)} (${at(sec, 0.1).toFixed(0)} to ${at(sec, 0.9).toFixed(0)}), under 20: ${sec.filter((s) => s < 20).length}, at the cost of ${mean(won.map((r) => r.hurt)).toFixed(1)} and ${mean(won.map((r) => r.downs)).toFixed(1)}; dazed ${share((r) => r.dazed / r.sec)}, at most ${at(met.map((r) => r.longest), 1).toFixed(1)} s at once, for ${share((r) => r.paid)} of its health`);
  };
  const count = (list) => Object.entries(list.reduce((n, id) => ({ ...n, [id]: (n[id] || 0) + 1 }), {})).map(([id, n]) => `${id} ${n}`).join(', ') || 'none';
  for (const { id, tier } of ids) {
    const all = rows.filter((r) => r.id === recordId(id, tier));
    line(recordId(id, tier), all);
    const each = (key) => mean(all.filter((r) => r.beaten).map((r) => r[key])).toFixed(1);
    if (all.some((r) => r.dug)) console.log(`  a won fight: he comes up ${each('dug')} times, ${each('earth')} of them where his earth has him; he rings at a rope ${each('rang')} times, and ${each('bell')} bells come down on him, ${(each('ropes') - each('bell')).toFixed(1)} beside him`);
    if (all.some((r) => r.props)) console.log(`  a won fight: ${each('props')} props broken and ${each('fell')} quarters down, ${each('roof')} of them on him; ${each('cart')} carts sent back to him, ${each('hole')} times he runs out of roof; stuck in ${all.filter((r) => r.stuck).length} fights`);
    if (all.some((r) => r.third)) console.log(`  a won fight: ${each('small')} small bells brought down, ${each('muster')} of them on him; ${each('third')} s up on the hoist, the bronze at ${each('high')} px, and somebody in it ${each('bronze')} times`);
    if (!all.some((r) => r.props) && all.some((r) => r.gone.length)) console.log(`  broken first: ${count(all.filter((r) => r.gone.length).map((r) => r.gone[0]))}; left at the end: ${count(all.filter((r) => r.left).map((r) => r.left))}`);
    for (const c of players) line(`  ${c}`, all.filter((r) => r.who === c));
  }
}
