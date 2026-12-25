// Helpers for simulation tests and smoke tools: small missions, neutral inputs, and a rig that drives a
// session tick by tick. Nothing here is used by the game itself.

import { TICK_HZ, DT } from '../shared/contracts.js';
import { createSession, testHeroStats } from './session.js';

/**
 * A HeroInput with nothing pressed, plus overrides.
 * @param {Partial<import('../shared/contracts.js').HeroInput>} [over]
 * @returns {import('../shared/contracts.js').HeroInput}
 */
export function makeInput(over = {}) {
  return {
    moveX: 0, down: false, jump: false, aimX: 0, aimY: 0,
    fire: false, heavy: false, dodge: false, shove: false, ability: false, interact: false,
    ...over,
  };
}

/**
 * A flat test field. With no spawners its one gate opens at once, so nothing spawns unless a test asks.
 * @param {Partial<import('../shared/contracts.js').MissionDef>} [over]
 * @returns {import('../shared/contracts.js').MissionDef}
 */
export function flatMission(over = {}) {
  return {
    id: 'test-flat',
    name: 'Test field',
    intro: 'A field. Nothing happens in it unless a test says so.',
    type: 'march',
    realm: 'barrowfields',
    faction: 'risen',
    level: 1,
    width: 6000,
    groundY: 600,
    platforms: [],
    zones: [{ x0: 0, x1: 5600, spawners: [], mix: { rusher: 1 }, tollSize: 0 }],
    start: { x: 400 },
    end: { x: 5800 },
    stars: [100, 200, 300],
    decor: { theme: 'barrowfields', seed: 1 },
    ...over,
  };
}

/**
 * A flat field with one zone that has spawners, for director, gate and spawner tests.
 * @param {Object} [options]
 * @param {{x:number,y:number}[]} [options.spawners]
 * @param {Object<string, number>} [options.mix]
 * @param {number} [options.tollSize]
 * @param {number} [options.gateX]
 */
export function arenaMission({ spawners = [{ x: 2400, y: 600 }], mix = { rusher: 1 }, tollSize = 12, gateX = 3000, ...over } = {}) {
  return flatMission({
    id: 'test-arena',
    zones: [{ x0: 0, x1: gateX, spawners, mix, tollSize }],
    start: { x: 1500 },
    end: { x: gateX + 400 },
    ...over,
  });
}

/**
 * A session plus conveniences for tests. The first hero is the one the shortcuts refer to.
 * @param {Object} [options]
 * @param {import('../shared/contracts.js').MissionDef} [options.mission]
 * @param {import('../shared/contracts.js').HeroStats} [options.stats]  for the default single hero 'h1'
 * @param {{id:string, stats:Object}[]} [options.heroes]
 * @param {Object} [options.link]
 * @param {number} [options.seed]
 * @param {Function} [options.dropRoller]
 * @param {boolean} [options.quiet]  true (default) stops spawners and the director, so only test-made enemies exist
 */
export function createRig({ mission = flatMission(), stats = testHeroStats('fletcher'), heroes, link, seed = 7, dropRoller, quiet = true } = {}) {
  const list = heroes || [{ id: 'h1', stats }];
  const session = createSession({ mission, heroes: list, link, seed, dropRoller });
  if (quiet) session.horde.setSpawning(false);
  const side = session.hero(list[0].id);
  const rig = {
    session,
    mission,
    horde: session.horde,
    /** horde-side internals */
    H: session.horde.debug,
    side,
    /** first hero side's internals */
    ctx: side.debug,
    /** first hero's body */
    h: side.debug.hero,
    ticks: 0,
    /** every FX event the first hero's view has produced */
    events: [],
    /** the first hero's latest view */
    view: null,
    /**
     * Step `n` ticks. `input` is a HeroInput for the first hero, a map of inputs by hero id,
     * or a function (tick, rig) returning either. Missing aim defaults to straight ahead of the hero.
     */
    step(input, n = 1) {
      for (let i = 0; i < n; i++) {
        let now = typeof input === 'function' ? input(rig.ticks, rig) : input;
        if (!now) now = makeInput({ aimX: rig.h.x + 100 * rig.h.facing, aimY: rig.h.y - 34 });
        const byId = 'moveX' in now ? { [list[0].id]: now } : now;
        session.step(byId, DT);
        rig.ticks++;
        rig.view = side.view();
        for (const e of rig.view.events) rig.events.push(e);
      }
      return rig;
    },
    run(seconds, input) {
      return rig.step(input, Math.round(seconds * TICK_HZ));
    },
    /** Put the first hero somewhere, at rest. In the air it simply starts to fall. */
    place(x, y = mission.groundY) {
      const h = rig.h;
      h.x = x;
      h.y = y;
      h.vx = 0;
      h.vy = 0;
      h.onGround = false;
      h.coyoteT = 0;
      h.jumpBufT = 0;
      h.airT = 0;
      return rig;
    },
    /** An input aiming relative to the first hero's muzzle: `dx`, `dy` in px (default: 300 px to the right). */
    aim(over = {}, dx = 300, dy = 0) {
      return makeInput({ aimX: rig.h.x + dx, aimY: rig.h.y - 34 + dy, ...over });
    },
    /** FX events of one type seen so far. */
    fx(type) {
      return rig.events.filter((e) => e.type === type);
    },
    /** Spawn an enemy and let both sides see it. */
    spawn(type, x, y = mission.groundY, opts) {
      const id = session.horde.spawnEnemy(type, x, y, opts);
      return id;
    },
    enemy(id) {
      return session.horde.debug.byId.get(id) || null;
    },
  };
  return rig;
}

/**
 * A clumsier bot, as a rough stand-in for a person when measuring how hard a mission is. It notices anything
 * new about the horde `lateTicks` late: enemies and hostile shots are shown as they were then, moved along the
 * way they were going (a person follows what they are already watching), and danger areas as they were then.
 * It also holds fire for the last part of every second. Its own body, the HUD, pickups and the level it sees
 * on time; every other button is passed through.
 * @param {(view: import('../shared/contracts.js').ViewState, stats?: Object) => import('../shared/contracts.js').HeroInput} bot
 *   the bot to slow down, for example `botInput`
 * @param {Object} [options]
 * @param {number} [options.lateTicks]  how late news of the horde reaches it; default 15, a quarter of a second
 * @param {number} [options.fireShare]  the share of every second it will fire in; default 0.6
 * @param {boolean} [options.tracks]  false for the harsher handicap: the horde exactly as it was, not moved along
 * @returns {(view: import('../shared/contracts.js').ViewState, stats?: Object) => import('../shared/contracts.js').HeroInput}
 *   a bot with a memory: make one for each hero of each run, and call it once a tick
 */
export function handicapBot(bot, { lateTicks = 15, fireShare = 0.6, tracks = true } = {}) {
  const past = []; // the last lateTicks + 1 views, oldest first
  return (view, stats) => {
    past.push(view);
    if (past.length > lateTicks + 1) past.shift();
    const old = past[0];
    let shown = view;
    if (old !== view) {
      const age = view.t - old.t;
      shown = {
        ...view,
        enemies: tracks ? old.enemies.map((e) => ({ ...e, x: e.x + e.vx * age })) : old.enemies,
        shots: tracks ? old.shots.map((s) => ({ ...s, x: s.x + s.vx * age, y: s.y + s.vy * age })) : old.shots,
        areas: old.areas,
      };
    }
    const input = bot(shown, stats);
    const tick = Math.round(view.t * TICK_HZ);
    if (tick % TICK_HZ >= fireShare * TICK_HZ) input.fire = false;
    return input;
  };
}
