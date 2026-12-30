// Enemy behaviours, their level-1 numbers, and each faction's skin and elemental profile.
// Gold and XP are the single source for what a kill pays: the simulation's default drop roller (sim/drops.js)
// and the game's roller (game/drops.js) both read `gold` and `xp` from ENEMIES and SPAWNER.
// Hits to kill are of an ordinary one (HeroStats.blow): a rapid weapon takes more of them and a slow one fewer.
// Health is multiplied by enemyHealthScale(level), or bigHealthScale(level) for whatever is tough (and for champions and graves), and damage
// by enemyDamageScale(level) (shared/scaling.js).
// Sizes are the body: w wide, h tall, anchored at the centre of the feet. It is what walks into platforms and
// what has to touch a hero to hurt them. Where the art stands taller or wider than the body, hitW and hitH
// give the larger box a hero's projectiles are tested against, so shots that visibly land do land.

import { ELEMENT, ENEMY } from '../shared/contracts.js';

/** A flyer that comes as a swarm. */
const LIGHT = Object.freeze({ swarm: true, health: 46, damage: 6 });

/** A weakness adds 50% damage and a resistance removes 50% (TUNING.elements.weak / resist). */
export const FACTIONS = Object.freeze({
  risen: Object.freeze({
    name: 'The Risen',
    weak: Object.freeze([ELEMENT.FIRE, ELEMENT.RADIANT]),
    resist: Object.freeze([ELEMENT.BLIGHT]),
    spawners: 'graves', // what they come out of, as the camp and the HUD have it
    shot: 'bonearrow', // what its shooters loose: a kind of hostile shot
    piles: 0.2, // their twist: this share of rushers leave a bone pile
    toll: Object.freeze({ way: 'plots', share: 0.6, near: 620 }), // how a Toll of theirs arrives: this share of it out of the fresh earth (MissionDef.plots) this near to a hero, the rest from both sides
    skins: Object.freeze({
      rusher: 'Bone rabble', shooter: 'Grave archer', flyer: 'Carrion crow',
      burster: 'Bog lantern', brute: 'Barrow knight', support: 'Parish clerk', thief: 'Grave robber', pile: 'Bone pile', sexton: 'The Sexton',
      hound: 'Good boy', ghost: 'Great-aunt',
    }),
  }),
  // They live under everybody's floors and have everything anybody ever lost.
  warren: Object.freeze({
    name: 'The Warren-folk',
    weak: Object.freeze([ELEMENT.FROST, ELEMENT.BLIGHT]),
    resist: Object.freeze([ELEMENT.RADIANT]),
    spawners: 'tunnels',
    shot: 'doorknob',
    // Their twist. Everybody goes up a wall that is in the way, at `speed`. Where there is a roof (MissionDef.roof), this share of
    // the rushers who come in from the sides come along it, hang by their hands over a hero for `tell` seconds, and drop
    climbs: Object.freeze({ speed: 260, overhead: 0.4, tell: 0.5, above: 26, lands: 0.4 }), // above: how near to over somebody they stop, px; lands: how long after letting go before they may swing
    toll: Object.freeze({ way: 'roof', share: 0.7 }), // and of a Toll this many of them do
    own: Object.freeze({ rusher: Object.freeze({ w: 24, h: 40, health: 185, speedMin: 185, speedMax: 225, damage: 14, reach: 42, cooldown: 0.7, small: Object.freeze({ health: 44, scale: 0.8 }) }) }), // small and quick; `small`: their swarm, the ones who fit in a coat or come when somebody whistles
    skins: Object.freeze({
      rusher: 'Gob mob', shooter: 'Sock slinger', flyer: 'Bat rider',
      burster: 'Boiler gob', brute: 'Furniture mover', support: 'Tea gob', thief: 'Tallyman', pitboss: 'The Pit Boss',
      mole: 'Short cut', coat: 'Ordinary gentleman',
    }),
  }),
  // The bellfounder built himself a household and sent out the invitations. Nobody came. They have kept dinner warm.
  clockwork: Object.freeze({
    name: 'The Clockwork Host',
    weak: Object.freeze([ELEMENT.STORM, ELEMENT.FROST]),
    resist: Object.freeze([ELEMENT.FIRE]),
    spawners: 'forges',
    shot: 'hexbolt',
    // Their twist. Each one starts at `from` of its pace, and from `after` seconds on winds itself up to `to` of it, which takes
    // `over` more. Champions go at their own pace, and a hasted elite was wound as far as it goes before it left the bench
    winds: Object.freeze({ from: 0.85, to: 1.35, after: 3, over: 15 }),
    repairs: 2, // what a support's visit puts right, against what anybody else's does
    toll: Object.freeze({ way: 'column', every: 0.4 }), // a procession: all of them from the same side, one every so many seconds
    own: Object.freeze({ rusher: Object.freeze({ speedMin: 165, speedMax: 165, damage: 15, reach: 54, windup: 0.4, cooldown: 1.1 }), flyer: LIGHT }), // all alike, and in no hurry about it
    skins: Object.freeze({
      rusher: 'Wind-up footman', shooter: 'Bolt thrower', flyer: 'Whirligig',
      burster: 'Wake-up call', brute: 'Dumb waiter', support: 'Tinker', thief: 'Cloakroom attendant', escapement: 'The Great Escapement',
      trolley: 'Sweet trolley', musicbox: 'Musical box',
    }),
  }),
  // The war has been over for eleven years. A pigeon was sent, and nobody will sign for the letter.
  army: Object.freeze({
    name: 'The Standing Army',
    weak: Object.freeze([ELEMENT.STORM, ELEMENT.BLIGHT]),
    resist: Object.freeze([ELEMENT.FROST]),
    spawners: 'tents',
    shot: 'loaf',
    // Their twist, in three parts. This share of the pikemen who turn up carry a door: it stops what comes from in front, until a
    // blast, a hit from behind, or as much as this share of the health of whoever is behind it
    shields: 0.2,
    shieldHolds: 1,
    // Their shooters throw high, over whatever is in the way: `time` seconds in the air, onto a spot within `spread` px of the hero, marked
    // from the moment it leaves the hand; `radius` is how near is too near when it lands
    lobs: Object.freeze({ time: 1.3, gravity: 1250, radius: 54, spread: 36 }),
    toll: Object.freeze({ way: 'ranks', ranks: 3, pause: 1.9, doors: 0.5 }), // in so many ranks, one from this side and the next from that, so many seconds apart; this share of each goes in front, behind doors
    own: Object.freeze({ rusher: Object.freeze({ speedMin: 135, speedMax: 155, damage: 15, reach: 84, front: true, windup: 0.45, cooldown: 1.3 }), flyer: LIGHT }), // a pike reaches a long way, and only forwards
    rides: 0.9, // and their brute is on wheels: this much of a slope's steepness is added to its charge going down it, and taken off going up
    skins: Object.freeze({
      rusher: 'Pikeman', shooter: 'Mess orderly', flyer: 'Dispatch pigeon',
      burster: 'Sapper', brute: 'The cavalry', support: 'Drummer', thief: 'Quartermaster', bellfounder: 'The Bellfounder',
      balloon: 'Observation balloon', ballista: 'Ballista crew',
    }),
  }),
});

/** Every behaviour's level-1 numbers, by ENEMY value. Each has `gold` and `xp`: what one kill pays before Fervor and level scaling. */
export const ENEMIES = Object.freeze({
  // Runs and jumps at the nearest hero and swings up close. The measure of every weapon (data/items.js): about eleven hits, and five or so for the middle one of them.
  [ENEMY.RUSHER]: Object.freeze({
    w: 26, h: 46, health: 185, speedMin: 150, speedMax: 190, accel: 1400, jumpSpeed: 840,
    damage: 12, reach: 46, reachUp: 64, reachDown: 30, windup: 0.25, attackTime: 0.2, cooldown: 0.9, swingWindow: 0.12, heroKnock: 240,
    gold: 3.4, xp: 4.4, killPoints: 2, flies: false,
  }),
  // Keeps its distance and fires slow, visible shots. About fifteen hits.
  // Archers take turns: however many there are, one hero is shot at no more than once every `shotGap` seconds.
  [ENEMY.SHOOTER]: Object.freeze({
    w: 26, h: 50, health: 260, speedMin: 100, speedMax: 120, accel: 1000, jumpSpeed: 820,
    hitH: 60,
    holdMin: 260, holdMax: 500, sightY: 420, inView: 50, // it walks in until it is this far inside the hero's screen, and shoots from nowhere else
    shotEvery: 3.2, shotGap: 1.2, tell: 0.4, shotSpeed: 380, shotDamage: 14, shotLife: 3.2, shotSize: 7, attackTime: 0.25,
    gold: 6.5, xp: 6.5, killPoints: 4, flies: false,
  }),
  // Swoops in arcs and ignores platforms. About half of a rusher.
  [ENEMY.FLYER]: Object.freeze({
    w: 30, h: 24, health: 102, speedMin: 170, speedMax: 210, accel: 700,
    damage: 8, hoverMin: 170, hoverMax: 250, diveRange: 280, tell: 0.35, diveTime: 0.9, diveEveryMin: 2.2, diveEveryMax: 3.6,
    swingWindow: 0.9, heroKnock: 200, pad: 8,
    gold: 4.4, xp: 4.4, killPoints: 2, flies: true,
  }),
  // Sprints in and explodes, hurting heroes and other enemies: more than half of a rusher, but nobody whole falls to it, or it would do the
  // hero's work for them. As tough as an archer, and killing it only lights a shorter fuse: it still goes off where it stands, to the credit of whoever killed it.
  [ENEMY.BURSTER]: Object.freeze({
    w: 30, h: 40, health: 235, speedMin: 210, speedMax: 230, accel: 1600, jumpSpeed: 840,
    hitH: 58,
    triggerRange: 62, fuse: 0.5, deathFuse: 0.35, blastRadius: 120, blastHero: 20, blastEnemy: 110,
    gold: 6.5, xp: 6.5, killPoints: 4, flies: false,
  }),
  // Slow and tough, with a telegraphed charge. Forty hits: toughness takes a fifth off every hit.
  [ENEMY.BRUTE]: Object.freeze({
    w: 54, h: 78, hitW: 90, hitH: 140, health: 540, toughness: 0.2, speedMin: 66, speedMax: 74, accel: 600, jumpSpeed: 810,
    chargeRange: 380, chargeLevel: 80, windup: 0.8, chargeSpeed: 520, chargeTime: 0.9, recover: 0.8, cooldown: 2.2,
    damage: 30, swingWindow: 0.95, heroKnock: 620, pad: 10,
    gold: 43.8, xp: 43.8, killPoints: 20, flies: false,
  }),
  // Keeps well back and hurts nobody. Every so often, if anybody around it could do with it, it says so (a tell), and then
  // heals them, hurries them along and has the fallen up at once. Champions do not listen. Eighteen hits, and worth aiming for.
  [ENEMY.SUPPORT]: Object.freeze({
    w: 26, h: 50, health: 310, speedMin: 100, speedMax: 120, accel: 1000, jumpSpeed: 820,
    hitH: 66,
    holdMin: 300, holdMax: 460, inView: 50, // like an archer, it does what it does only where the hero can see it
    every: 7, tell: 0.9, attackTime: 0.5, hears: 260, heal: 62, haste: 1.25, cheer: 4,
    gold: 13.1, xp: 13.1, killPoints: 8, flies: false,
  }),
  // Goes for gold that is lying about, fills its bag and runs. Out of everybody's sight it is gone; if it cannot get there
  // it digs. It hurts nobody. Fifteen hits, and whoever it robbed gets twice as much back.
  [ENEMY.THIEF]: Object.freeze({
    w: 26, h: 44, health: 260, speedMin: 235, speedMax: 250, accel: 1500, jumpSpeed: 840,
    hitH: 58,
    grab: 30, grasp: 0.15, bag: 5, greed: 2.5, // how near, and how long each piece takes it; it leaves with this many, or this long after the first
    nose: 900, lurkMin: 260, lurkMax: 420, patience: 12, // how far off it smells gold; where it waits for some, and for how long
    laden: 180, run: 5, dig: 1.6, // its speed with something in the bag (a hero does 330); how long it runs before it digs
    gold: 25.8, xp: 21.4, killPoints: 12, flies: false,
  }),
  // ---- each faction's own two. `hides`: the states in which nothing can touch it
  // The Risen's. They are the swarm of theirs: eight at a time (TUNING.swarm), three hits each, low and fast, crouch, and jump: over whatever is in the way, and past whoever is not there any more.
  [ENEMY.HOUND]: Object.freeze({
    w: 40, h: 28, hitH: 40, health: 40, speedMin: 250, speedMax: 280, accel: 1800, jumpSpeed: 840, swarm: true,
    springNear: 90, springFar: 230, springLevel: 130, windup: 0.4, springX: 480, springY: 620, recover: 0.7, cooldown: 1.3,
    damage: 8, swingWindow: 0.8, heroKnock: 260, pad: 4,
    gold: 2, xp: 2, killPoints: 2, flies: false,
  }),
  // She comes through walls, floors and hillsides, and as long as she can be seen through there is no hitting her. To say what
  // she thinks of anybody she has to be there; and afterwards she is upset, and stays so for a while.
  [ENEMY.GHOST]: Object.freeze({
    w: 34, h: 62, hitW: 48, hitH: 78, health: 270, speedMin: 105, speedMax: 125, accel: 500, hides: Object.freeze(['fade']),
    near: 110, least: 1.1, windup: 0.75, attackTime: 0.45, sulk: 2, sulkSpeed: 45,
    damage: 20, reach: 124, reachUp: 120, reachDown: 96, swingWindow: 0.2, heroKnock: 420, hoverMin: 40, hoverMax: 70,
    gold: 10.9, xp: 10.9, killPoints: 6, flies: true,
  }),
  // The Warren-folk's. He goes underneath: only the earth he throws up shows. He comes up wherever the hero is standing, a moment after the
  // ground says so, and is about for a while with his pick before he goes down again. Sixteen hits, once he can be got at.
  [ENEMY.MOLE]: Object.freeze({
    w: 28, h: 42, lowH: 14, hitH: 54, health: 270, speedMin: 130, speedMax: 150, accel: 1200, jumpSpeed: 840, hides: Object.freeze(['under', 'fuse']),
    digSpeed: 270, near: 26, least: 0.8, most: 5, fuse: 0.75, blastRadius: 66, blastHero: 19, dazed: 0.9, about: 3.6, dig: 0.5, // most: he comes up for air after this long, wherever he is
    damage: 12, reach: 46, reachUp: 60, reachDown: 30, windup: 0.3, attackTime: 0.2, cooldown: 1, swingWindow: 0.12, heroKnock: 260,
    gold: 10.9, xp: 10.9, killPoints: 6, flies: false,
  }),
  // One tall gentleman with an umbrella, going about his business. Eighteen hits, and then it is eight small gobs in a coat, which are the swarm of the Deepwarren.
  [ENEMY.COAT]: Object.freeze({
    w: 30, h: 92, hitW: 42, hitH: 104, health: 310, speedMin: 92, speedMax: 104, accel: 900, jumpSpeed: 810, parts: 8,
    damage: 22, reach: 112, front: true, reachUp: 84, reachDown: 34, windup: 0.6, attackTime: 0.3, cooldown: 1.5, swingWindow: 0.14, heroKnock: 440,
    gold: 10.9, xp: 10.9, killPoints: 6, flies: false,
  }),
  // The Clockwork Host's. It goes from one end of the room to the other, and then back. It is not after anybody.
  [ENEMY.TROLLEY]: Object.freeze({
    w: 64, h: 56, hitW: 76, hitH: 84, health: 450, speedMin: 230, speedMax: 245, accel: 700, past: 620, turn: 0.6, // past: how far beyond a hero it goes before it turns
    damage: 19, swingWindow: 30, heroKnock: 460, pad: -10,
    gold: 13.1, xp: 13.1, killPoints: 8, flies: false,
  }),
  // It finds a good place, opens, and plays: slow notes, a row at a time, that go on until they meet something. Nineteen hits.
  [ENEMY.MUSICBOX]: Object.freeze({
    w: 46, h: 48, hitW: 56, hitH: 76, health: 320, speedMin: 84, speedMax: 96, accel: 900, jumpSpeed: 810,
    holdMin: 190, holdMax: 400, sightY: 300, inView: 60,
    tell: 0.8, bars: 4, bar: 0.62, notes: 5, fan: 1.7, noteSpeed: 185, noteDamage: 11, noteLife: 4, noteSize: 9, rest: 4.6,
    gold: 13.1, xp: 13.1, killPoints: 8, flies: false,
  }),
  // The Standing Army's. It keeps over a hero and lets things fall, straight down. Whatever holds it up, one good shot does not agree
  // with; and then the basket comes down as well, on whoever is underneath.
  [ENEMY.BALLOON]: Object.freeze({
    w: 44, h: 40, hitW: 78, hitH: 136, health: 290, speedMin: 95, speedMax: 115, accel: 240, hoverMin: 165, hoverMax: 205, inView: 10,
    above: 60, tell: 0.4, attackTime: 0.3, dropEvery: 2.6, dropG: 900, dropRadius: 58, dropDamage: 18, dropSize: 10,
    gold: 10.9, xp: 10.9, killPoints: 6, flies: true,
  }),
  // Two of them and a very large crossbow. They take their time, and everybody can see where it points; for the last of it, it no longer moves.
  [ENEMY.BALLISTA]: Object.freeze({
    w: 60, h: 46, hitW: 84, hitH: 72, health: 490, speedMin: 58, speedMax: 66, accel: 600, jumpSpeed: 810,
    holdMin: 330, holdMax: 480, sightY: 330, inView: 40, muzzle: 34,
    tell: 1.4, sets: 0.5, attackTime: 0.6, shotEvery: 4.4, shotGap: 1.6, boltSpeed: 1250, boltDamage: 33, boltLife: 1.3, boltSize: 9,
    gold: 17.2, xp: 17.2, killPoints: 10, flies: false,
  }),
  // The boss of the Barrowfields: what he does with these numbers is in sim/sexton.js. A tower's lock says how much
  // of this health he has.
  [ENEMY.SEXTON]: Object.freeze({
    w: 46, h: 120, hitW: 74, hitH: 172, lowH: 44, health: 1150, toughness: 0.2, noFreeze: true, speedMin: 95, speedMax: 140, accel: 900,
    rest: Object.freeze([1.5, 1.25, 1]), // seconds between one thing and the next, by phase
    damage: 18, opens: 1.2, reach: 128, reachUp: 46, reachDown: 30, front: true, inView: 50, windup: 0.7, attackTime: 0.4, swingWindow: 0.16, heroKnock: 560,
    clods: 5, clodFan: 0.62, clodSpeed: 400, clodDamage: 7, clodLife: 2.6, clodSize: 9, throwAt: 0.55, throwTime: 0.95,
    sink: 0.6, digSpeed: 420, digTime: 2.4, fuse: 0.85, blastRadius: 115, blastHero: 18, recover: 1.3,
    earth: Object.freeze({ w: 120, most: 6, daze: 2.5 }), // what he leaves at both ends of a dig, how much of it there is at once, and for how long it has him
    ringAt: 0.75, ringTime: 1.2, hurry: 250, pulls: Object.freeze([0.75, 1.5]), pullTime: 1.9, rippleSpeed: 400, rippleDamage: 10, rippleLife: 3.6, rippleSize: 18,
    gold: 60, xp: 60, killPoints: 30, flies: false,
  }),
  // The boss of Deepwarren: what he does with these numbers is in sim/pitboss.js.
  [ENEMY.PITBOSS]: Object.freeze({
    w: 60, h: 124, hitW: 96, hitH: 168, health: 1150, toughness: 0.2, noFreeze: true, speedMin: 85, speedMax: 125, accel: 900,
    rest: Object.freeze([1.6, 1.35, 1.1]), // seconds between one thing and the next, by phase
    damage: 22, opens: 1.1, reach: 132, reachUp: 150, reachDown: 30, front: true, inView: 50, windup: 0.8, attackTime: 0.45, swingWindow: 0.16, heroKnock: 560,
    cartAt: 0.65, cartTime: 1.1, cartSpeed: 430, cartDamage: 14, cartLife: 7, cartSize: 22,
    crouch: 0.4, leapTime: 0.35, roofSpeed: 360, roofTime: 3, hang: 0.85, dropTime: 0.28, blastRadius: 120, blastHero: 22, recover: 1.4, // up to the roof, along it, a mark on the floor, and down
    whistleAt: 0.65, whistleTime: 1.1, whistled: 3, whistleSpread: 330,
    // what he fights with is a pit prop. It breaks as the Escapement's parts do (below), for whoever hits as high as that; what `stays` is the rest of him. Without one his rests are
    // `sooner` times as long, and he is off at `hurry` to the nearest that stands, for `wrenchTime`; out from under what that held up he goes at `clear`, whatever slows him
    breakable: Object.freeze([{ id: 'prop', bit: 1, high: 125 }, { id: 'himself', bit: 2, high: 60, stays: true }].map(Object.freeze)),
    partHealth: 0.1, partDaze: 0, sooner: 0.8, hurry: 220, wrenchTime: 1, clear: 95,
    carted: 1, slipped: 1.8, // seconds that he is dazed for by a cart of his own that comes back, and by coming off the roof where it stops
    gold: 90, xp: 90, killPoints: 30, flies: false,
  }),
  // The boss of the Foundry: what it does with these numbers is in sim/escapement.js.
  [ENEMY.ESCAPEMENT]: Object.freeze({
    w: 52, h: 130, hitW: 84, hitH: 184, health: 1000, toughness: 0.2, noFreeze: true, speedMin: 80, speedMax: 120, accel: 900,
    rest: Object.freeze([1.6, 1.35, 1.1]), // seconds between one thing and the next, by phase
    damage: 22, opens: 1.65, reach: 150, reachUp: 56, reachDown: 30, inView: 50, windup: 0.9, attackTime: 0.5, swingWindow: 0.2, heroKnock: 560, pad: 8, // both sides of it: there is no getting behind a pendulum
    strikes: Object.freeze([3, 4, 5]), strikeAt: 0.55, beat: 0.55, fuse: 0.95, weightRadius: 89, weightHero: 3, // weights, by phase: the first after `strikeAt`, one every `beat`, each on a spot it has marked for `fuse`
    grip: 0.95, swingTime: 1.2, swingNear: 200, swingFar: 280, swingHigh: 190, swingLow: 12, swingH: 76, swingMark: 150, settle: 0.8, // on the beam overhead: how far it goes to either side of where it is lowest, how high it ends up, how much of it there is to run into, and how much of the floor it had better have to itself
    chimeAt: 0.7, tock: 1.35, chimeTime: 2.4, stripe: 178, runDown: 1.9, // tick, and `tock` later the other half of the floor; then somebody has to wind it
    // what can be broken off it, how high over its feet each of them is, and its `bit` in EnemyView.broken. Each has this share of its health; losing one dazes it for
    // `partDaze` seconds, and it rests `sooner` times as long from then on. The last one cannot be broken: with that it does
    // more. Left with its pendulum it rests `swingRest` times as long again; with its weights it drops `strikesLeft` pairs of them, `besides` px apart; with its key it has run down for `runDownLeft`
    breakable: Object.freeze([{ id: 'pendulum', bit: 1, high: 65 }, { id: 'weights', bit: 2, high: 112 }, { id: 'key', bit: 4, high: 158 }].map(Object.freeze)),
    partHealth: 0.15, partDaze: 1.5, sooner: 0.8, swingRest: 0.3, strikesLeft: 3, besides: 340, runDownLeft: 1.6,
    pressed: Object.freeze({ daze: 1.5, again: 8 }), // a press that comes down on it, and how long it is before another counts
    gold: 120, xp: 120, killPoints: 30, flies: false,
  }),
  // The last of them, at the top of the siege: what he does with these numbers is in sim/bellfounder.js.
  [ENEMY.BELLFOUNDER]: Object.freeze({
    w: 54, h: 124, hitW: 88, hitH: 178, health: 1000, toughness: 0.2, noFreeze: true, speedMin: 80, speedMax: 120, accel: 900,
    rest: Object.freeze([2.8, 2.2, 1.6]), // seconds between one thing and the next, by phase
    damage: 22, opens: 1.2, reach: 138, reachUp: 60, reachDown: 30, front: true, inView: 50, windup: 0.8, attackTime: 0.45, swingWindow: 0.16, heroKnock: 560,
    pourAt: 0.9, pourLong: 560, pourStep: 56, pourEvery: 0.06, pourTime: 1.7, moltenRadius: 32, moltenTime: 0.6, moltenDamage: 4, empty: 1.4, // the ladle, how far it runs, how long that burns, and how long he takes to see to it
    pealAt: 0.6, peal: 0.2, pealWide: 172, fuse: 0.95, bellRadius: 74, bellHero: 7, // a row of bells: the first after pealAt, another every `peal`, each on a spot marked for `fuse`
    musterAt: 0.6, musterTime: 1.2, musters: Object.freeze([0, 3, 3]), musterHigh: 300, musterApart: 440, // small bells, by phase, how high they hang, and how far from one to the next
    tipAt: 0.7, tipTime: 1.3, hoistSpeed: 260, hoistHigh: 105, // the furnace; how fast the hoist goes, and how far over the bronze it keeps
    // the chains it hangs between, and what is on them: as the Escapement's parts are (above), but for not being there before he is up on it
    breakable: Object.freeze([{ id: 'ladle', bit: 1, high: 72 }, { id: 'bells', bit: 2, high: 122 }].map(Object.freeze)), notYet: 3,
    partHealth: 0.1, partDaze: 3, sooner: 0.7,
    gold: 150, xp: 150, killPoints: 30, flies: false,
  }),
  // What a fallen rusher sometimes leaves. Gets back up after `reassemble` seconds unless it is hit first.
  [ENEMY.PILE]: Object.freeze({
    w: 30, h: 16, health: 1, reassemble: 2.5,
    gold: 0, xp: 0, killPoints: 0, flies: false,
  }),
});

/** Every kind as it is in one faction: FACTIONS.own says what is different about theirs. */
const KINDS = Object.fromEntries(Object.entries(FACTIONS).map(([id, { own = {} }]) => [id, Object.freeze({
  ...ENEMIES, ...Object.fromEntries(Object.entries(own).map(([type, theirs]) => [type, Object.freeze({ ...ENEMIES[type], ...theirs })])),
})]));
export const kindsOf = (faction) => KINDS[faction] || ENEMIES;

/** One of the four that keep the bells: `opens` is how many seconds a new phase of theirs takes to say what it is (sim/boss.js). */
export const isBoss = (e) => Boolean(e.def && e.def.opens);

/** What is left of an enemy's parts, given what is `broken` of them; nothing for one that has none. */
export const partsLeft = (def, broken) => (def.breakable || []).filter((p) => !(broken & p.bit));

/** Of the parts of an enemy at `y` that can still be broken (all but the last), the one nearest to the height of `feetY`; null when there is none. */
export function partAt(def, broken, y, feetY, but = null) {
  const left = partsLeft(def, broken);
  if (left.length < 2) return null;
  const off = (p) => Math.abs(y - p.high - feetY);
  return left.filter((p) => p.id !== but).reduce((a, b) => (off(b) < off(a) ? b : a));
}

/** Is there nothing there to hit just now? */
export const isHidden = (type, state) => { const { hides } = ENEMIES[type]; return hides !== undefined && hides.includes(state); };

/** How tall an enemy's body is just now: hardly anything shows of one that is digging. */
export const bodyHeight = (type, state) => {
  const def = ENEMIES[type];
  return def.lowH && (state === 'under' || state === 'fuse') ? def.lowH : def.h;
};

/** The bell at the top of a tower: what shots are tested against. Everything else about it is a spawner's. */
export const BELL = Object.freeze({ w: 150, h: 130 });

/** The structure that pours out enemies. About thirty hits, in three stages by thirds of its health. */
export const SPAWNER = Object.freeze({
  w: 84, h: 64, health: 500,
  intervals: Object.freeze([2.1, 3.2, 4.6]), // seconds between enemies at stage 0, 1 and 2
  maxAlive: 17, // of its own enemies at once
  garrison: 7, // its guard: already out when its zone wakes, standing by until a hero comes near or the grave is hit
  garrisonSpread: 200,
  guardWake: 560, // a hero this close to the grave, or to a guard, brings the whole guard down on them
  gold: 60, xp: 60, killPoints: 15,
  goldPieces: 6, // its gold drops as this many pickups
});

/**
 * Damage multiplier of `element` against `faction`: 1.5 for a weakness, 0.5 for a resistance, otherwise 1.
 * @param {string} faction
 * @param {string|null} element
 * @param {{weak:number, resist:number}} mults
 */
export function factionMultiplier(faction, element, mults) {
  const f = FACTIONS[faction];
  if (!f || !element) return 1;
  if (f.weak.includes(element)) return mults.weak;
  if (f.resist.includes(element)) return mults.resist;
  return 1;
}
