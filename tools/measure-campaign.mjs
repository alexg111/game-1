// Plays the realms in order, as a player would: a new save, each mission with whatever the ones before it left the
// character (levels, the best gear that fits, talents down the first branch; what is not worn is sold), the same mission again after losing it,
// and an earlier one of the realm again when its Belfry wants more stars. The merchant is never used. Reports each mission's
// first attempts: how many were finished, the length, the downs, the level on arrival and the score; what became of its shrines,
// keys, chests and thieves; and the items found.
// usage: node tools/measure-campaign.mjs [seeds] [mild|strict|weak|plain] [who] [last mission id] [tiers] [rated|chosen|bare] [experience]
//   Both realms with 4 seeds and all classes take about a minute and a half on four cores; one realm (last: barrowfields-5) a third of that.
//   who: a class, several with commas between, or all (the default). hexer:ruin learns that branch of talents first.
//   tiers: 1 (the default), 2 or 3: after the last mission, the same missions again at the next tier, and the next. Three take three times as long.
//   mild (the default) is the stand-in for a person that docs/decisions-sim.md, 2, describes; strict and weak are clumsier ones.
//   rated (the default) wears whatever is rated highest, chosen what does the most, as somebody does who reads the numbers, and bare a primary and nothing else, with no talents.
//   experience: times what the stand-in makes of it, 1.8 for as much as the owner does. How hard the game is meant to be was measured with bare and 1.8 (docs/decisions-tradeoffs.md, 1).
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { DT, ENEMY, FX, PICKUP } from '../src/shared/contracts.js';
import { MISSIONS, MISSION_ORDER } from '../src/data/missions/index.js';
import { CLASS_IDS } from '../src/data/classes.js';
import { TALENT_TREES } from '../src/data/talents.js';
import { TIERS } from '../src/data/tiers.js';
import { createDropRoller, rollMissionChest } from '../src/game/drops.js';
import { itemPower } from '../src/game/items.js';
import { weaponDps } from '../src/game/modifiers.js';
import { activeCharacter, applyMissionResult, equip, newSave, rankUpTalent, sell, switchClass } from '../src/game/save.js';
import { computeHeroStats } from '../src/game/stats.js';
import { atTier, itemLevelAt, recordId } from '../src/game/tiers.js';
import { firstBell, missionBlocker, recordOf } from '../src/game/unlocks.js';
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
const MAX_TRIES = 6 * MISSION_ORDER.length; // missions in one campaign and tier, replays included

/** A full stash keeps out everything that comes after. */
const sellRest = (save) => save.stash.reduce((next, item) => { const sold = sell(next, item.uid); return sold.ok ? sold.save : next; }, save);

/** Wear the strongest thing that fits in every slot, spend the talent points down the branches, `first` before the others, and sell the rest. */
function rated(save, first) {
  let next = save;
  for (const item of [...save.stash].sort((a, b) => itemPower(a) - itemPower(b))) { // weakest first, so the strongest stays on
    const worn = activeCharacter(next).equipped;
    if (Object.values(worn).includes(item.uid)) continue;
    const current = next.stash.find((other) => other.uid === worn[item.slot === 'trinket' ? 'trinket1' : item.slot]);
    if (current && itemPower(current) >= itemPower(item)) continue;
    const put = equip(next, item.uid, item.slot === 'trinket' ? { slot: 'trinket1' } : {});
    if (put.ok) next = put.save;
  }
  return sellRest(learn(next, [...TALENT_TREES[save.activeClass]].sort((a, b) => (b.id === first) - (a.id === first))));
}

/** Spend the talent points down `branches`, one after the other. */
function learn(save, branches) {
  let next = save;
  for (const talent of branches.flatMap((branch) => branch.talents)) {
    for (let r = rankUpTalent(next, talent.id); r.ok; r = rankUpTalent(next, talent.id)) next = r.save;
  }
  return next;
}

/** `save` with the character as it is but for `over`. */
const withHero = (save, over) => ({ ...save, characters: { ...save.characters, [save.activeClass]: { ...activeCharacter(save), ...over } } });

/** What a hero is worth to somebody who reads the numbers: what the weapon does to one enemy a second, something for striking several, and enough health to stay up. */
function worth(save) {
  const { primary: p, critChance, critMult, maxHealth, damageReduction } = computeHeroStats(activeCharacter(save), save);
  const several = p.path === 'ring' || p.path === 'shaft' || p.blastRadius >= 60 ? 3 : 1 + 0.4 * Math.min(4, p.pierce + p.hops);
  return Math.log(weaponDps(p) * (1 + critChance * (critMult - 1))) + 0.7 * Math.log(several) + 0.6 * Math.log(maxHealth / (1 - damageReduction));
}

/** Wear whatever makes that the most, slot by slot, learn the branches in the order that does, and sell the rest. */
function chosen(save) {
  const best = (options) => options.map((s) => [worth(s), s]).reduce((a, b) => (b[0] > a[0] + 1e-9 ? b : a))[1];
  let next = save;
  for (const slot of ['primary', 'helm', 'trinket1', 'trinket2', 'heavy', 'armor', 'cloak', 'boots']) {
    const kind = slot.startsWith('trinket') ? 'trinket' : slot;
    next = best([next, ...next.stash.filter((item) => item.slot === kind).map((item) => equip(next, item.uid, kind === 'trinket' ? { slot } : {})).filter((put) => put.ok).map((put) => put.save)]);
  }
  const [a, b, c] = TALENT_TREES[save.activeClass];
  return sellRest(best([[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]].map((order) => learn(withHero(next, { talents: {} }), order))));
}

/** Only a primary, the strongest there is, and nothing learned. */
function bare(save) {
  const { equipped } = activeCharacter(rated(save));
  return sellRest(withHero(save, { talents: {}, equipped: Object.fromEntries(Object.entries(equipped).map(([slot, uid]) => [slot, slot === 'primary' ? uid : null])) }));
}
const WAYS = { rated, chosen, bare };

function play(save, id, tier, seed, bot, branch, way, more) {
  const character = activeCharacter(save);
  const mission = atTier(MISSIONS[id], tier, character.level);
  const itemLevel = itemLevelAt(mission, character.level);
  const stats = computeHeroStats(character, save);
  const session = createSession({ mission, seed, heroes: [{ id: 'h1', stats }], dropRoller: createDropRoller({ missionLevel: mission.level, classId: character.classId, tier, itemLevel }) });
  const side = session.hero('h1');
  const think = BOTS[bot]();
  let view = side.view();
  const zones = [];
  const extras = { shrines: 0, keys: 0, chests: 0, coins: 0, robbed: 0, away: 0, gone: 0, caught: 0, cheers: 0 };
  for (let tick = 0; !side.result() && tick < MAX_MINUTES * 3600; tick++) {
    session.step({ h1: think(view, stats) }, DT);
    view = side.view();
    for (const e of view.events) {
      if (e.type === FX.SHRINE) extras.shrines++;
      else if (e.type === FX.CHEST) extras.chests++;
      else if (e.type === FX.PICKUP && e.kind === PICKUP.KEY) extras.keys++;
      else if (e.type === FX.SNATCH) { extras.coins++; extras.robbed += e.value; }
      else if (e.type === FX.ESCAPE) { extras.away += e.value; extras.gone++; }
      else if (e.type === FX.KILL && e.kind === ENEMY.THIEF) extras.caught++;
      else if (e.type === FX.CHEER) extras.cheers++;
    }
    const open = view.gates.filter((g) => g.open).length;
    while (zones.length < open) zones.push(+(view.t / 60).toFixed(2));
  }
  const result = side.result() || side.abandon();
  const chest = result.state === 'complete' ? rollMissionChest({ stars: result.stars, ilvl: itemLevel, classId: character.classId, seed, firstBoss: firstBell(save, id, MISSIONS, tier), tier }) : [];
  const { hurtBy } = side.debug.totals;
  return { result, row: { id: recordId(id, tier), level: character.level, enemies: mission.level, hp: Math.round(stats.maxHealth), weapon: stats.primary.id, state: result.state, min: result.time / 60, downs: result.downs, kills: result.kills, score: result.score, gold: result.gold, xp: result.xp, stars: result.stars, extras, items: [...result.items, ...chest].map((item) => item.rarity), zones, hurtBy }, save: WAYS[way](applyMissionResult(save, { ...result, xp: Math.round(result.xp * more) }, chest).save, branch) };
}

function campaign(who, seed, bot, last, tiers, way = 'rated', more = 1) {
  const [classId, branch] = who.split(':');
  let save = switchClass(newSave({ seed }), classId).save;
  if (way === 'bare') save = bare(save);
  const rows = [];
  const tried = new Set();
  let tier = 1;
  for (let n = 0; n < MAX_TRIES * tiers; n++) {
    if (recordOf(save, last, tier) && ++tier > tiers) break;
    const starsOf = (m) => recordOf(save, m, tier)?.stars;
    let id = MISSION_ORDER.find((m) => !recordOf(save, m, tier));
    if (missionBlocker(save, id, MISSIONS, MISSION_ORDER, tier)) id = MISSION_ORDER.filter((m) => MISSIONS[m].realm === MISSIONS[id].realm && recordOf(save, m, tier)).sort((a, b) => starsOf(a) - starsOf(b))[0]; // short of stars: the worst one again
    const played = play(save, id, tier, seed * 1000 + n, bot, branch, way, more);
    const first = !tried.has(played.row.id);
    rows.push({ classId: who, seed, first, ...played.row, came: first && MISSIONS[id].type === 'belfry' ? save : null }); // (whoever came to a boss, for measure-bosses.mjs)
    tried.add(played.row.id);
    save = played.save;
  }
  return { rows, level: activeCharacter(save).level };
}

if (!isMainThread) {
  parentPort.on('message', (job) => parentPort.postMessage(campaign(...job)));
} else {
  const [seeds = '8', bot = 'mild', who = 'all', last = MISSION_ORDER.at(-1), tiers = '1', way = 'rated', more = '1'] = process.argv.slice(2);
  const players = who === 'all' ? [...CLASS_IDS] : who.split(',');
  const jobs = [];
  for (let s = 1; s <= Number(seeds); s++) for (const c of players) jobs.push([c, s, bot, last, Number(tiers), way, Number(more)]);
  const rows = [];
  const levels = [];
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, () => new Promise((done, bad) => {
    const worker = new Worker(new URL(import.meta.url), { workerData });
    const next = () => { const job = jobs.shift(); if (job) worker.postMessage(job); else { worker.terminate(); done(); } };
    worker.on('message', (out) => { rows.push(...out.rows); levels.push(out.level); next(); });
    worker.on('error', bad);
    next();
  })));
  const sorted = (a) => [...a].sort((x, y) => x - y);
  const at = (a, q) => (a.length ? sorted(a)[Math.min(a.length - 1, Math.floor(q * a.length))] : NaN);
  const mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  for (const [id, { tier }] of TIERS.flatMap((t) => MISSION_ORDER.map((m) => [m, t]))) {
    const all = rows.filter((r) => r.id === recordId(id, tier));
    if (!all.length) continue;
    const first = all.filter((r) => r.first);
    const won = first.filter((r) => r.state === 'complete');
    const range = (rs, key, digits = 0) => `${at(rs.map((r) => r[key]), 0.5).toFixed(digits)} (${at(rs.map((r) => r[key]), 0).toFixed(digits)} to ${at(rs.map((r) => r[key]), 1).toFixed(digits)})`;
    console.log(`== ${id}, ${tier > 1 ? `tier ${tier}, ` : ''}level ${tier > 1 ? range(first, 'enemies') : MISSIONS[id].level}, ${MISSIONS[id].name}`);
    console.log(`   first attempts finished ${won.length} of ${first.length}; plays in all ${all.length}`);
    for (const c of players) {
      const theirs = first.filter((r) => r.classId === c);
      const done = theirs.filter((r) => r.state === 'complete');
      console.log(`     ${c.padEnd(18)} ${done.length}/${theirs.length}, downs ${mean(theirs.map((r) => r.downs)).toFixed(2)}, minutes ${range(done, 'min', 1)}, score ${range(done, 'score')}, hits taken ${mean(theirs.map((r) => Object.values(r.hurtBy).reduce((x, y) => x + y, 0))).toFixed(0)}`);
    }
    console.log(`   level on arrival ${range(first, 'level')}, health ${range(first, 'hp')}`);
    console.log(`   minutes ${range(won, 'min', 1)}; downs a run ${mean(first.map((r) => r.downs)).toFixed(2)}; kills ${range(won, 'kills')}`);
    console.log(`   gold ${range(won, 'gold')}; score ${range(won, 'score')}; XP ${range(won, 'xp')}; stars ${[0, 1, 2, 3].map((s) => won.filter((r) => r.stars === s).length).join('/')} (none/1/2/3)`);
    const zones = MISSIONS[id].zones.map((z, i) => { const t = won.map((r) => r.zones[i] - (i ? r.zones[i - 1] : 0)); return `${z.lock.type} ${at(t, 0.5).toFixed(1)}`; });
    const lost = first.filter((r) => r.state !== 'complete').map((r) => r.zones.length + 1);
    console.log(`   minutes in each encounter: ${zones.join(', ')}${lost.length ? `; lost in encounter ${sorted(lost).join(', ')}` : ''}`);
    const slow = all.reduce((a, b) => (b.min > a.min ? b : a));
    console.log(`   slowest: ${slow.min.toFixed(1)} minutes, a level ${slow.level} ${slow.classId} with ${slow.weapon}, seed ${slow.seed}; gates at ${slow.zones.join(', ')}`);
    const hits = {};
    for (const r of first) for (const [k, n] of Object.entries(r.hurtBy)) hits[k] = (hits[k] || 0) + n / first.length;
    console.log(`   hits taken a run: ${Object.entries(hits).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n.toFixed(1)}`).join(', ')}`);
  }
  const of = (key) => mean(rows.map((r) => r.extras[key])).toFixed(1);
  console.log(`a mission, all of them together: shrines used ${of('shrines')}, keys ${of('keys')}, chests opened ${of('chests')} (${(100 * mean(rows.filter((r) => MISSIONS[r.id.split('@')[0]].chests).map((r) => (r.extras.chests > 0 ? 1 : 0)))).toFixed(0)}% of the runs that have one), good words heard ${of('cheers')}`);
  console.log(`thieves: ${of('coins')} coins worth ${of('robbed')} gold taken a mission, ${of('away')} of it never seen again; ${of('caught')} of them caught, ${of('gone')} away with something`);
  const found = rows.flatMap((r) => r.items);
  console.log(`items found a campaign: ${(found.length / levels.length).toFixed(0)}, legendaries among them ${(found.filter((r) => r === 4).length / levels.length).toFixed(2)}`);
  console.log(`level after ${last}: ${at(levels, 0.5)} (${at(levels, 0)} to ${at(levels, 1)})`);
}
