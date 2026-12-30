// Every number the simulation is tuned by, except per-enemy stats (data/enemies.js) and level layouts
// (data/missions). Starting values come from docs/ARCHITECTURE.md; the rest were tuned against the plan's
// feel targets. Distances are px, times are seconds, speeds are px/s.

import { SPAWN_TIME } from '../shared/contracts.js';

export const TUNING = Object.freeze({
  gravity: 2400,

  hero: Object.freeze({
    w: 28,
    h: 56,
    lowH: 26, // hit box height while sliding: hostile shots pass over it
    muzzleY: 34, // shots leave from this far above the feet
    accelGround: 4200,
    accelAir: 2800,
    maxFall: 1500,
    coyote: 0.1, // a jump still counts this long after walking off a ledge
    jumpBuffer: 0.1, // a jump pressed this long before landing still happens
    jumpCut: 0.45, // releasing jump while rising keeps this share of the upward speed
    airJumpMult: 0.92,
    dropThrough: 0.22, // one-way platforms are ignored this long after down + jump
    hurtImmune: 0.8,
    hurtMost: 0.45, // of a full bar, by one blow: nobody goes down in one, and whoever has just got up again stands one as well
    hurtKnockX: 240,
    hurtKnockY: 220,
  }),

  dodge: Object.freeze({ distance: 220, time: 0.18, immune: 0.25 }),
  slide: Object.freeze({ distance: 340, time: 0.4 }),
  slam: Object.freeze({ speed: 1700, minHeight: 30, radius: 120, damageMult: 3, knockback: 520 }),
  sprint: Object.freeze({ time: 1.5, speed: 1.6 }),
  barge: Object.freeze({ distance: 260, time: 0.26, damageMult: 0.8, knockback: 520 }),
  dig: Object.freeze({ time: 1.2, guard: 0.7 }), // guard: the share of a blow that comes to nothing
  blink: Object.freeze({ distance: 240, step: 12 }),
  stomp: Object.freeze({ damageMult: 2.5, bounce: 0.85, pin: 0.5, immune: 0.2 }), // bounce: a share of a jump
  glide: Object.freeze({ fallSpeed: 110 }),
  hover: Object.freeze({ time: 1.6 }), // in all, until the ground is touched again
  bed: Object.freeze({ speedMult: 1.45, half: 46 }), // a jump from this near the middle of one starts this much faster, which is about twice as high
  sling: Object.freeze({ speedMult: 1.25, throw: 880, half: 50, steer: 0.12 }), // a jump from this near the middle of one: how much faster up, how fast along (px/s), and how much of the usual say the hero has in it until they are down
  // the ground of a realm: the fresh earth of the Barrowfields, which after `takes` seconds has hold of whoever is on it: they go nowhere for `root` seconds, and have this
  // share of their speed for as long as they stay on it and `lasts` more. It does not hold the same one again for `again` seconds;
  grip: Object.freeze({ takes: 0.3, root: 0.6, pace: 0.4, lasts: 1.5, again: 4 }),
  // the carts of Deepwarren (what they do to a hero, and to an enemy, at level 1) and the presses of the Foundry (to an enemy: a hero goes down in one), with how high off it they still have somebody;
  cart: Object.freeze({ w: 78, h: 46, speed: 560, warn: 1.3, hero: 16, enemy: 420, knock: 460, toss: 380 }),
  press: Object.freeze({ w: 116, flat: 70, warn: 0.9, fall: 0.12, rest: 0.45, rise: 0.8, enemy: 530 }),
  // and what comes over the wall in the siege: the first after `first` seconds of an encounter, one within `aim` px of each hero and the others `near` to `far` off, `gap` seconds apart
  barrage: Object.freeze({ first: 6, after: 1.35, gap: 0.16, aim: 30, near: 120, far: 460, r: 64, blastRadius: 64, blastHero: 16, blastEnemy: 310, blastGrave: 50 }),
  updraft: Object.freeze({ speedMult: 1.25, rest: 4, radius: 150, damageMult: 0.4, knockback: 420 }),
  slates: Object.freeze({ damageMult: 1.5, speed: 700, size: 10, radius: 60, knockback: 160 }),
  dive: Object.freeze({ speedX: 620, speedY: 900, time: 0.8, radius: 95, damageMult: 1.5, knockback: 320 }),

  // Barrels and hanging loads (sim/traps.js). Health and what a blast does are level-1 numbers, scaled like an enemy's health
  traps: Object.freeze({
    barrel: Object.freeze({
      w: 38, h: 48, health: 30, fuse: 0.4, blastRadius: 150, blastHero: 0, blastEnemy: 310, blastGrave: 125,
      push: 320, friction: 90, downhill: 1100, // px/s the hit that lights it gives it; px/s^2 it loses on the level, and gains on a slope as steep as it is long
    }),
    muster: Object.freeze({ w: 36, h: 44, health: 8, every: 7.5, blastRadius: 90, blastHero: 0, blastEnemy: 400, blastGrave: 0, daze: 1.5 }), // the Bellfounder's: it rings for another of them every so often, and has him dazed for that long if it comes down on him
    basket: Object.freeze({ w: 44, h: 36, health: 1, blastRadius: 100, blastHero: 0, blastEnemy: 400, blastGrave: 50 }), // what is left of a balloon
    // the Sexton's: anything that hits the rope while he is ringing at it brings the bell down. `h` is the rope with the bell at the top. It dazes him for `daze` seconds
    rope: Object.freeze({ w: 34, h: 150, health: 1 }),
    bell: Object.freeze({ w: 60, h: 56, health: 1, blastRadius: 70, blastHero: 0, blastEnemy: 750, blastGrave: 0, daze: 2.5 }),
    load: Object.freeze({ w: 92, h: 66, health: 8, blastRadius: 130, blastHero: 0, blastEnemy: 620, blastGrave: 200 }),
  }),

  deflect: Object.freeze({ speed: 1.4, damage: 235 }), // a shot sent back: this much faster than it came, and what it does at level 1 (scaled like enemy health): an archer's worth
  ward: Object.freeze({ knockback: 460 }),
  shockwave: Object.freeze({ speed: 700, life: 0.5, damageMult: 1.5, height: 44, knockback: 260, rest: 1.2 }), // rest: from one landing that sends a pair to the next; a slam does not wait

  fervor: Object.freeze({
    steps: Object.freeze([0, 3, 7, 13, 20, 30]), // chained kills needed for steps 0 to 5
    drainDelay: 5,
    drainPerSecond: 1.2,
    goldXpPerStep: 0.25,
    abilityPerStep: 0.2,
    highStep: 4, // dmgHighFervor applies from here
  }),

  volley: Object.freeze({ reach: 600, arrowsPerSecond: 18, fallSpeed: 1500, height: 660, slant: 0.12, size: 5 }),
  whirl: Object.freeze({ radius: 95, tick: 0.25, knockback: 160 }),
  cataclysm: Object.freeze({ reach: 300, strikesPerSecond: 5, fallSpeed: 1300, height: 620, slant: 0.16, size: 9, splash: 75 }), // reach: to either side, so that it has as much ground as a volley
  shield: Object.freeze({ raise: 0.15 }), // the shield is up again this long after the last attack
  aura: Object.freeze({ radius: 260 }),
  // radius: heroes this near the banner take `cover` of any damage. draw: enemies this near it go for it. plant: how far the thump of planting it reaches
  bulwark: Object.freeze({ radius: 200, cover: 0.5, draw: 620, plant: 220, knockback: 420 }),
  pull: Object.freeze({ stop: 140, perPx: 2.6 }), // a harpoon leaves its target about this far away, clear of a burster's trigger
  mud: Object.freeze({ lies: 4, every: 100, radius: 60, slow: 0.5 }), // what a slide in the wrong boots leaves: for how long, a patch every so many px, how far each reaches, and what is left of the speed of whoever walks into it
  decoy: Object.freeze({ draw: 320 }), // enemies this near the leavesCard power's card go for it
  pin: Object.freeze({ rest: 2 }), // an enemy cannot be pinned again for this long
  boss: Object.freeze({ dazed: 2, again: 5 }), // what a dazed boss takes is multiplied by this; and a hero can daze one for one part in so many of the time
  chargeWiden: 0.6, // how much wider a full charge makes a blast or a cloud
  // near: whoever is this close is struck wherever the swing is aimed. extra: each projectile more than one makes a blow this much
  // harder, and a shot too (game/stats.js), which shares it out among them. back: what a swing that comes back is worth, `backAfter` seconds later. chopArc: how wide a thrown weapon chops, degrees
  swing: Object.freeze({ near: 24, extra: 0.4, back: 0.5, backAfter: 0.16, chopArc: 110 }),
  beyond: 0.4, // the share of a blow for whoever is struck past as many as the weapon goes through by itself (WeaponSpec.beyond)
  splinter: 0.5, // and what each of those is worth that a shot splits into
  round: 130, // how far the blow goes that a dodge burst becomes with a weapon there is no throwing eight of
  lance: Object.freeze({ full: 330, least: 0.15, most: 2.6 }), // the speed it does its own damage at, px/s; and the least and most of it
  brace: Object.freeze({ pace: 0.5, wind: 0.25, knock: 0.3 }), // behind something held back: how fast the hero goes, what a blow winds it up by, how much of the knock is felt
  shaft: Object.freeze({ high: 280, over: 60 }), // how far up from the ground light comes down on them, px, or this far over the spot aimed at if that is higher
  beam: Object.freeze({ hold: 2 }), // seconds on the same one until it is at its hottest
  seek: Object.freeze({ range: 460 }),
  hops: Object.freeze({ reach: 300 }),
  flail: Object.freeze({ turn: 11, flat: 0.4 }), // radians a second round the hero, seen a little from above
  ball: Object.freeze({ reach: 90 }), // from the hero's chest: near enough to be booted on
  barbs: Object.freeze({ time: 3, max: 6 }), // how long they stay in, counted from the last, and how many count
  chillWeight: Object.freeze([0.4, 2]), // a hit chills by how heavy it is against the hero's blow, between these

  heavy: Object.freeze({
    lobSpeed: 900,
    lobGravity: 1800,
    lobLife: 3,
    boltRange: 1400,
    boltHalfWidth: 14,
    coneHalfAngle: 35, // degrees
    poolTick: 0.5,
    trapLies: 60, // something that waits to be trodden on is gone after this long
    trapReach: 16, // px: how near its middle a foot has to come
    trapElite: 0.4, // the share of the time that it holds an elite
  }),
  rush: Object.freeze({ distance: 500, time: 0.5 }),

  closeRange: 120, // closeRangeBonus applies inside this distance
  farRange: 400, // and dmgFar beyond this one
  lowHealth: 0.4, // dmgLowHealth applies below this share of health
  ricochet: 420, // a shot that bounces makes for the nearest enemy within this distance
  food: Object.freeze({ healPct: 0.25, dropChance: 0.095 }),
  mote: Object.freeze({ healPct: 0.03 }),
  use: Object.freeze({ x: 62, y: 70 }), // a chest or a shrine this near to the hero's feet can be used
  // what the blessings do, for `time` seconds: more projectiles, and over at least how many degrees; times the attack speed; times the
  // speed and the jump; times the gold. Stoneskin needs no number
  shrine: Object.freeze({ time: 20, split: 2, fan: 14, frenzy: 2, speed: 1.35, jump: 1.15, gold: 2 }),
  thief: Object.freeze({ paysBack: 2, spots: 8 }), // what comes back of what it took; how many of a hero's coins the horde is told about
  secondWind: Object.freeze({ count: 2, delay: 2, healthPct: 0.5, immune: 1.5 }),
  raise: Object.freeze({ time: 3 }), // in a party: how long another hero takes to get one who is down up again, as a second wind would
  score: Object.freeze({ downPenalty: 150 }),

  pickup: Object.freeze({
    magnetSpeed: 760,
    collect: 22,
    armTime: 0.3, // a fresh pickup cannot be collected for this long, so it is seen to drop
    maxGold: 120, // more gold pickups than this and the oldest is folded into the newest: nothing is lost
    ttl: Object.freeze({ gold: 30, food: 45, item: 180, charge: 45, mote: 10, key: 600 }),
  }),

  link: Object.freeze({
    rollWindow: 1, // rolling-list entries are repeated in every state for this long
    deedWindow: 0.35, // and what a hero does, for the others' screens: no harm if one is missed
    maxEvents: 256, // FX events kept between two view() calls
    maxSharedProjectiles: 40,
  }),

  // Enemies alive at once. It has been 60 and 30, 36 and 18, and 20 and 10: see docs/decisions-difficulty.md, 1. `share`: of that, of every
  // Toll, guard and escort and of how often the rest come, this much really does: few of them, each of whom takes a while (docs/decisions-swarms.md)
  crowd: Object.freeze({ base: 28, perExtraHero: 14, share: 0.4 }),
  // A swarm (`swarm` in data/enemies.js, one kind in each faction; and the small gobs out of a coat). Each of them has about a quarter of a foot soldier's health, so they come
  // `pack` at a time wherever one would, and each counts for this much of anybody else: in the room there is for a crowd, for Fervor, the ability and healing, and in what is left behind
  swarm: Object.freeze({ pack: 8, counts: 0.25 }),
  // whoever is on foot jumps harder than usual to get up to a hero on a ledge: as far up as `most` px, and `clear` px over the edge of it
  leap: Object.freeze({ most: 260, clear: 20 }),

  director: Object.freeze({
    // Whoever has just arrived has time to look round: the first wave of a mission is `calm` seconds on its way and no guard comes for anybody who has not touched it or its grave,
    // and for the first `lasts` seconds nobody turns up within `clear` px of a hero, or of where they start
    opening: Object.freeze({ calm: 3, lasts: 10, clear: 400 }),
    build: 25,
    buildShrink: 0.85,
    buildFloor: 10,
    breather: 10,
    tollSpawnTime: 2.5, // a Toll wave arrives over this long
    tollMin: 4,
    tollMax: 14,
    tollClearShare: 0.25, // the Toll ends once this share of its wave, or less, is still alive
    tollPerExtraHero: 0.5,
    trickleEvery: 1.8, // during a Build, one enemy from off-screen this often
    viewMargin: 60, // "just outside the view" is this far past the screen edge
    spawnTime: SPAWN_TIME, // climbing out of the ground: the contract's number, shared with the renderer
    foodSpread: 160, // Breather food lands within this distance of the heroes
  }),

  // Zone locks (see ZoneLock in shared/contracts.js). 'graves' needs no numbers.
  holdout: Object.freeze({
    enter: 200, // the timer starts when a living hero is this far inside the zone
    round: 18, // from one wave to the next, if it takes that long to beat (sim/rounds.js)
    whole: 1.8, // times a Toll's worth in a wave: nobody comes to a hold-out by any other way, so the wave has them all
    rest: 1.5, // a wave that is beaten sooner has the next one here in this long
    toll: 6, // the first part of a round counts as its Toll
    crowd: 5, // times as many at once as anywhere else, so that waves that are not beaten in time pile up: about a whole hold-out's worth, and for four heroes what there is time for in a frame
  }),
  // a quarter of the roof with nothing left to hold it up (sim/roof.js). It comes down `falls` seconds after its prop is out, on whoever is within blastRadius
  // of a spot `over` px over the middle of its floor, and dazes a boss for `daze`; the heap it leaves is `high`, and goes down to nothing over `run` px to either side
  roof: Object.freeze({ falls: 1.5, over: 80, blastRadius: 200, blastHero: 24, blastEnemy: 1000, blastGrave: 0, daze: 2.5, high: 60, run: 100 }),
  // the bronze that comes up over the last floor of the siege (sim/bronze.js): how high each step of it goes, one `every` so many seconds, marked for `warn` and `rise` on the way;
  // and how fast it runs off again. Whoever steps in it loses `share` of a full bar, and is thrown `throws` px over it; who is down lands on a ledge at least `dry` over it,
  // `edge` px or more from the end, having gone `over` px higher than that
  bronze: Object.freeze({ steps: Object.freeze([130, 250, 370]), every: 10.5, warn: 4.5, rise: 6, sinks: 95, share: 0.15, throws: 230, dry: 40, edge: 24, over: 40 }),
  tower: Object.freeze({
    hatch: 24, // how thick a closed hatch is
    forget: 40, // an enemy within this many px of a whole storey below the lowest hero is out of the fight: it would only take up room in the crowd
  }),
  slay: Object.freeze({
    fromEnd: 160, // the champion appears this far short of the zone's gate
    escort: 7, // enemies from the zone mix that come with it (crowd cap allowing)
    escortSpread: 140,
    scale: 1.4, // the champion is this much bigger than its kind: body, target box and all
  }),

  elements: Object.freeze({
    weak: 1.5,
    resist: 0.5,
    burnTime: 3,
    burnShare: 0.25, // burn damage per second, as a share of the hit that lit it
    igniteRadius: 80,
    igniteShare: 0.6, // a fire that spreads from a dying enemy burns this much weaker than its source
    chillPerHit: 0.34,
    chillDecay: 0.2, // per second
    chillSlow: 0.5, // speed lost at full chill
    freezeTime: 2,
    shatterBonus: 1.5,
    arcTargets: 3,
    arcRadius: 170,
    arcShare: 0.2,
    shockTime: 0.4,
    blightTime: 4,
    blightShare: 0.12, // damage per second per stack, as a share of the hit
    blightMaxStacks: 5,
    radiantBonus: 1.25,
    moteChance: 0.2, // per radiant kill, times elementPower
  }),

  // Some of the ordinary ones have been at it for longer (scaling.js, oldHandShare, says how many): what they have of the usual health, size and
  // pace, and what one is worth: that many times the gold, the XP and the chance of anything else
  oldHand: Object.freeze({ healthMult: 1.7, scale: 1.15, haste: 1.1, worth: 1.7 }),

  elite: Object.freeze({
    chance: 1 / 48, // of spawns from `fromZone` on: about five a mission, each one a piece of gear, or a chance of a rare one at a harder tier
    fromZone: 1, // zone index (0-based) from which elites appear
    healthMult: 2.5,
    hasteMult: 1.5,
    splitCopies: 2,
    splitHealth: 0.5,
    splitScale: 0.7,
    moltenTrailEvery: 0.6,
    moltenFireTime: 2.5,
    moltenFireRadius: 34,
    moltenFireDamage: 5,
    moltenBurst: Object.freeze({ radius: 130, heroDamage: 20, enemyDamage: 0 }),
    shieldHolds: 0.2, // of its bearer's health: what a shield stops from in front before it breaks
    leechRadius: 160,
    leechHealShare: 0.25, // of each neighbour's max health
  }),
});
