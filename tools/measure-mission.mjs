// Horde-thinning measurements for the first mission: the game's starting kit and drop roller, bot playing.
// Built on the lead's mix.mjs (same roller wrapper, so its numbers compare), plus how punishing a run is,
// how crowded it is, and what a Toll delivers.
// usage: node thin.mjs <classId> <seeds> [handicap] [label]
const ROOT = process.env.ROOT || new URL('../src', import.meta.url).pathname;
const { DT, VIEW_W } = await import(`${ROOT}/shared/contracts.js`);
const { MISSIONS } = await import(`${ROOT}/data/missions/index.js`);
const { createSession } = await import(`${ROOT}/sim/session.js`);
const { botInput } = await import(`${ROOT}/sim/bot.js`);
const { handicapBot } = await import(`${ROOT}/sim/testkit.js`);
const { defaultHeroStats } = await import(`${ROOT}/game/stats.js`);
const { createDropRoller } = await import(`${ROOT}/game/drops.js`);
const classId = process.argv[2] || 'fletcher';
const seeds = Number(process.argv[3] || 16);
const handicap = process.argv[4] !== undefined && process.argv[4] !== 'plain';
const HANDICAP = process.argv[4] === 'strict' ? { tracks: false } : {}; // 'handicap' is the default handicap; 'strict' the stale-picture one
const label = process.argv[5] || '';
const median = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n === 0 ? NaN : n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const mission = MISSIONS['barrowfields-1'];
const runs = [];
for (let seed = 1; seed <= seeds; seed++) {
  const stats = defaultHeroStats(classId, 1);
  const real = createDropRoller({ missionLevel: mission.level, classId });
  const c = { deaths: {}, elite: 0, champion: 0, fervorSum: 0, n: 0, gear: 0, charges: 0, food: 0, xpRolled: 0, goldRolled: 0 };
  const roller = (death, ctx) => {
    const d = real(death, ctx);
    c.deaths[death.type] = (c.deaths[death.type] || 0) + 1;
    if (death.elite) c.elite++;
    if (death.champion) c.champion++;
    c.fervorSum += ctx.fervorStep; c.n++;
    c.gear += d.items.length; c.charges += d.charge ? 1 : 0; c.food += d.food ? 1 : 0; c.xpRolled += d.xp; c.goldRolled += d.gold;
    return d;
  };
  const session = createSession({ mission, heroes: [{ id: 'h1', stats }], dropRoller: roller, seed });
  const side = session.hero('h1');
  const H = session.horde.debug;
  const hero = side.debug.hero;
  const bot = handicap ? handicapBot(botInput, HANDICAP) : botInput;
  const from = {};
  const spawnWas = H.spawn;
  H.spawn = (type, x, y, opts) => { const k = (opts && opts.from) || 'other'; from[k] = (from[k] || 0) + 1; return spawnWas(type, x, y, opts); };
  let onScreenSum = 0; let onScreen8 = 0;
  let view = side.view(); let ticks = 0;
  let prevHp = hero.hp; let dmg = 0; let minHp = hero.hp; let hurts = 0;
  let peak = 0; let sumAlive = 0; let locked = 0; let over15 = 0; let over25 = 0; let idle = 0; let longestIdle = 0;
  let fervorTicks = 0;
  const tolls = []; let toll = null; let prevBeat = null;
  const zoneDone = [];
  while (!side.result() && ticks < 16 * 3600) {
    session.step({ h1: bot(view, stats) }, DT); view = side.view(); ticks++;
    const hp = hero.hp;
    if (hp < prevHp - 1e-9) { dmg += prevHp - hp; hurts++; }
    if (hp < minHp) minHp = hp;
    prevHp = hp;
    fervorTicks += view.hud.fervorStep;
    const alive = H.enemies.length;
    const gatesOpen = view.gates.filter((g) => g.open).length;
    while (zoneDone.length < gatesOpen) zoneDone.push(view.t);
    if (gatesOpen < view.gates.length) {
      locked++; sumAlive += alive;
      if (alive > peak) peak = alive;
      if (alive >= 15) over15++;
      if (alive >= 25) over25++;
      const me = view.heroes[0];
      let on = 0; for (const e of view.enemies) if (Math.abs(e.x - me.x) < VIEW_W / 2) on++;
      onScreenSum += on; if (on >= 8) onScreen8++;
      const target = view.enemies.some((e) => Math.abs(e.x - me.x) < VIEW_W / 2) || view.spawners.some((s) => !s.dead && Math.abs(s.x - me.x) < VIEW_W / 2);
      idle = target || me.down ? 0 : idle + 1;
      if (idle > longestIdle) longestIdle = idle;
    }
    const d = H.director;
    if (d.beat === 'toll' && prevBeat !== 'toll') { toll = { size: d.waveSize, aliveAtStart: alive, peak: alive, t0: ticks, in3: null, onScreenPeak: 0 }; tolls.push(toll); }
    if (toll) {
      if (d.beat === 'toll') {
        if (alive > toll.peak) toll.peak = alive;
        const me = view.heroes[0];
        let on = 0; for (const e of view.enemies) if (Math.abs(e.x - me.x) < VIEW_W / 2) on++;
        if (on > toll.onScreenPeak) toll.onScreenPeak = on;
        toll.arrived = d.waveSize - d.waveLeft;
        if (toll.in3 === null && ticks - toll.t0 >= 180) toll.in3 = toll.arrived;
      } else {
        if (toll.in3 === null) toll.in3 = toll.arrived || 0; // the Toll ended inside 3 s: what had come by then
        toll.len = (ticks - toll.t0) / 60; toll = null;
      }
    }
    prevBeat = d.beat;
  }
  const r = side.result();
  const min = r ? r.time / 60 : 16;
  const hurtBy = side.debug.totals.hurtBy;
  runs.push({
    seed, state: r ? r.state : 'timeout', min, kills: r ? r.kills : 0, gold: r ? r.gold : 0, xp: r ? r.xp : 0, items: r ? r.items.length : 0,
    downs: r ? r.downs : 0, stars: r ? r.stars : 0, score: r ? r.score : 0, fervorPeak: r ? r.fervorPeak : 0, ...c, fervor: c.fervorSum / Math.max(1, c.n), fervorTime: fervorTicks / Math.max(1, ticks),
    rewarded: c.n, hordeDeaths: H.counters.deaths, spawned: H.counters.spawned, elitesSpawned: H.counters.elites,
    dmg, dmgPerMin: dmg / min, minHpPct: 100 * Math.max(0, minHp) / hero.maxHp, hurts, hitsTotal: Object.values(hurtBy).reduce((a, b) => a + b, 0), hurtBy,
    from, onScreen: onScreenSum / Math.max(1, locked), onScreen8: 100 * onScreen8 / Math.max(1, locked),
    peak, meanAlive: sumAlive / Math.max(1, locked), over15: 100 * over15 / Math.max(1, locked), over25: 100 * over25 / Math.max(1, locked), longestIdle: longestIdle / 60,
    tolls: tolls.length, tollSize: mean(tolls.map((t) => t.size)), tollIn3: mean(tolls.map((t) => Math.min(1, (t.in3 === null ? (t.arrived || 0) : t.in3) / Math.max(1, t.size)))) * 100,
    tollArrived: mean(tolls.map((t) => (t.in3 === null ? (t.arrived || 0) : t.in3))), tollLen: mean(tolls.filter((t) => t.len).map((t) => t.len)),
    tollStart: mean(tolls.map((t) => t.aliveAtStart)), tollPeak: mean(tolls.map((t) => t.peak)), tollOnScreen: mean(tolls.map((t) => t.onScreenPeak)),
    z1: zoneDone[0] || NaN, z2: zoneDone[1] - zoneDone[0] || NaN, z3: zoneDone[2] - zoneDone[1] || NaN,
  });
}
const done = runs.filter((r) => r.state === 'complete');
const out = { label, classId, handicap, seeds, complete: done.length, failedSeeds: runs.filter((r) => r.state !== 'complete').map((r) => r.seed) };
console.log(`== ${label} ${classId}${handicap ? ' HANDICAPPED' : ''}: ${done.length}/${runs.length} complete; failed seeds: ${out.failedSeeds.join(',') || 'none'}`);
const keys = ['min', 'kills', 'rewarded', 'hordeDeaths', 'gold', 'goldRolled', 'xp', 'items', 'gear', 'charges', 'food', 'elite', 'elitesSpawned', 'champion', 'fervor', 'fervorTime', 'fervorPeak', 'downs', 'stars', 'score',
  'dmg', 'dmgPerMin', 'minHpPct', 'hitsTotal', 'peak', 'meanAlive', 'onScreen', 'onScreen8', 'over15', 'over25', 'longestIdle', 'tolls', 'tollSize', 'tollArrived', 'tollIn3', 'tollLen', 'tollStart', 'tollPeak', 'tollOnScreen', 'z1', 'z2', 'z3'];
for (const k of keys) {
  const v = runs.map((r) => r[k]).filter((x) => Number.isFinite(x));
  out[k] = { median: +median(v).toFixed(2), mean: +mean(v).toFixed(2), min: +Math.min(...v).toFixed(2), max: +Math.max(...v).toFixed(2) };
  console.log(`${k.padEnd(13)} median ${median(v).toFixed(2).padStart(9)}  mean ${mean(v).toFixed(2).padStart(9)}  range ${Math.min(...v).toFixed(2)} .. ${Math.max(...v).toFixed(2)}`);
}
out.minutesCompleted = { median: +median(done.map((r) => r.min)).toFixed(2), min: +Math.min(...done.map((r) => r.min)).toFixed(2), max: +Math.max(...done.map((r) => r.min)).toFixed(2) };
console.log(`minutes (completed runs) median ${out.minutesCompleted.median} range ${out.minutesCompleted.min} .. ${out.minutesCompleted.max}`);
out.downsTotal = runs.reduce((a, r) => a + r.downs, 0);
out.runsWithDown = runs.filter((r) => r.downs > 0).length;
console.log(`downs: total ${out.downsTotal}, runs with at least one ${out.runsWithDown}/${runs.length}; stars: ${[0, 1, 2, 3].map((s) => `${s}*x${runs.filter((r) => r.stars === s).length}`).join(' ')}`);
const kinds = [...new Set(runs.flatMap((r) => Object.keys(r.deaths)))].sort();
out.deaths = {};
for (const k of kinds) { out.deaths[k] = median(runs.map((r) => r.deaths[k] || 0)); }
console.log(`deaths by kind (median, rewarded, seen by the hero): ${kinds.map((k) => `${k} ${out.deaths[k]}`).join(', ')}`);
const hk = [...new Set(runs.flatMap((r) => Object.keys(r.hurtBy)))].sort();
console.log(`hits taken by source (mean per run): ${hk.map((k) => `${k} ${mean(runs.map((r) => r.hurtBy[k] || 0)).toFixed(1)}`).join(', ')}`);
const fk = [...new Set(runs.flatMap((r) => Object.keys(r.from)))].sort();
out.from = {}; for (const k of fk) out.from[k] = +mean(runs.map((r) => r.from[k] || 0)).toFixed(1);
console.log(`spawned by source (mean per run): ${fk.map((k) => `${k} ${out.from[k]}`).join(', ')}`);
out.scores = runs.map((r) => r.score); out.golds = runs.map((r) => r.gold);
console.log(`gold collected per seed: ${runs.map((r) => r.gold).join(' ')}`);
console.log(`JSON ${JSON.stringify(out)}`);
