// Every sound in the game, as data: what it is made of (synth.js says what a layer is), how loud, and which event plays
// it. To use a recording instead, give the sound its samples in player.js; nothing else needs to know.
//
//   level   the loudest sample, 0..1. What is heard most is quietest.
//   max     how many of it may play at once; more than that are dropped, so a crowd stays readable
//   vary    how far each playing strays in pitch, 0.08 unless given
//   placed  heard from the side it happened on; a third of the horde's arrows start off the screen
//
// A phone's speaker plays nothing much below 300 Hz: anything deep also needs a layer above that.
import { FX } from '../shared/contracts.js';
import { familyOf } from '../render/names.js';

const string = (hz) => [ // a bowstring let go, the arrow leaving it, the bow's wood
  { hz: [hz, hz * 0.8], decay: 0.24, level: 0.6 },
  { hz: [hz * 2.03, hz * 1.7], decay: 0.18, level: 0.7 },
  { hz: [hz * 7, hz * 14], q: 1.2, decay: 0.16, attack: 0.006 },
  { hz: hz * 4.1, decay: 0.05, level: 0.6 },
];
const bone = [ // a blow with some weight behind it, a dry crack, and the splinters. Hiss, not notes: a note rings like a hollow tube
  { hz: [230, 95], decay: 0.13, level: 0.9 },
  { hz: [680, 300], q: 0.8, decay: 0.12, attack: 0.003 },
  { hz: [2700, 1300], q: 0.7, decay: 0.045, level: 0.8 },
  { hz: 1900, q: 2.5, decay: 0.025, strikes: 5, over: 0.09, at: 0.02, stray: 0.45, level: 0.6 },
];
const pan = (at, level) => [ // a saucepan, worn as a helmet
  { hz: 1210, at, decay: 0.45, level },
  { hz: 2230, at, decay: 0.35, level: level * 0.8 },
  { hz: 3470, at, decay: 0.22, level: level * 0.5 },
];

export const SOUNDS = {
  bow: { level: 0.16, max: 2, layers: string(205) },
  archer: { level: 0.16, max: 1, placed: true, layers: string(140) },
  sling: { level: 0.16, max: 1, placed: true, layers: [ // a sock going round, once more than it needed to, and letting go
    { hz: [420, 760], q: 1.4, decay: 0.13, attack: 0.05, strikes: 2, over: 0.15 }, { hz: [900, 1700], q: 1.4, decay: 0.2, attack: 0.02, at: 0.17 },
    { hz: 330, decay: 0.07, at: 0.17, level: 0.5 }, { hz: 1870, decay: 0.12, at: 0.18, level: 0.35 },
  ] },
  spring: { level: 0.16, max: 1, placed: true, layers: [ // a spring let go in a brass tube, and what it was holding on its way out
    { hz: [310, 520], decay: 0.16, level: 0.7 }, { hz: [930, 1420], decay: 0.12, level: 0.5 }, { hz: 2210, decay: 0.16, strikes: 5, over: 0.13, stray: 0.05, level: 0.4 },
    { hz: [1200, 2600], q: 1.2, decay: 0.08, attack: 0.004, level: 0.7 }, { hz: 640, decay: 0.05, at: 0.02, level: 0.5 },
  ] },
  cart: { level: 0.3, max: 1, placed: true, layers: [ // a mine cart, a shove, and rails that have seen better days
    { hz: [260, 340], q: 0.8, decay: 0.95, attack: 0.08, level: 0.9 },
    { hz: 720, decay: 0.07, strikes: 9, over: 0.8, stray: 0.12, level: 0.55 }, { hz: 1510, decay: 0.05, strikes: 9, over: 0.8, at: 0.03, stray: 0.12, level: 0.35 },
    { hz: [2500, 2900], q: 9, decay: 0.5, attack: 0.12, at: 0.25, level: 0.45 },
    { hz: 430, decay: 0.16, level: 0.7 },
  ] },
  axe: { level: 0.12, max: 2, layers: [{ hz: [600, 1000], q: 1.6, decay: 0.24, attack: 0.03, strikes: 2, over: 0.16 }, { hz: [190, 120], decay: 0.1, level: 0.3 }] },
  sweep: { level: 0.15, max: 1, layers: [ // a wide blade coming round, and the effort of it
    { hz: [260, 900], q: 0.9, decay: 0.42, attack: 0.07 },
    { hz: [1300, 2300], q: 1.6, decay: 0.24, attack: 0.08, level: 0.45 },
    { hz: [340, 250], decay: 0.12, level: 0.35 },
  ] },
  knife: { level: 0.1, max: 2, layers: [ // thin steel through the air, close to
    { hz: [2600, 4600], q: 2.2, decay: 0.09, attack: 0.012 },
    { hz: 3900, decay: 0.07, level: 0.22 }, { hz: 640, q: 1.2, decay: 0.05, level: 0.35 },
  ] },
  tome: { level: 0.17, max: 1, layers: [ // several hundred pages arriving together, and the last few settling
    { hz: [420, 760], q: 0.8, decay: 0.24, attack: 0.05, level: 0.7 },
    { hz: [240, 150], decay: 0.16, at: 0.05, level: 0.7 }, { hz: 520, decay: 0.08, at: 0.05, level: 0.6 },
    { hz: 2900, q: 1.4, decay: 0.03, strikes: 7, over: 0.2, at: 0.08, stray: 0.3, level: 0.35 },
  ] },
  hammer: { level: 0.15, max: 1, layers: [ // something heavy goes up, unwillingly, turning over once on the way
    { hz: [430, 820], q: 1, decay: 0.3, attack: 0.06, strikes: 2, over: 0.2 },
    { hz: [1500, 800], q: 1.3, decay: 0.24, attack: 0.05, level: 0.6 },
    { hz: 330, decay: 0.09, level: 0.5 }, { hz: 760, decay: 0.05, level: 0.3 }, // the haft leaving the hand
  ] },
  wand: { level: 0.13, max: 2, layers: [ // a spark struck, a short bright note, and what is left of it fizzing off
    { hz: [1500, 620], decay: 0.16, level: 0.8 },
    { hz: [3010, 1240], decay: 0.1, level: 0.45 },
    { hz: [2600, 5200], q: 1.4, decay: 0.2, attack: 0.01, level: 0.8 },
    { hz: 5200, q: 3, decay: 0.03, strikes: 6, over: 0.18, at: 0.03, stray: 0.4, level: 0.5 },
  ] },
  staff: { level: 0.16, max: 1, layers: [ // a pole brought down, and a good deal of air sent on its way
    { hz: [320, 900], q: 0.8, decay: 0.55, attack: 0.05 },
    { hz: [240, 400], decay: 0.4, attack: 0.02, level: 0.5 },
    { hz: 523, decay: 0.5, level: 0.35 }, { hz: 789, decay: 0.4, level: 0.25 },
    { hz: 1050, q: 1, decay: 0.05, level: 0.7 },
  ] },
  censer: { level: 0.16, max: 1, layers: [ // a chain running out, the lid of it, and a breath of smoke
    { hz: 3300, decay: 0.05, strikes: 6, over: 0.16, stray: 0.25, level: 0.6 },
    { hz: 1660, decay: 0.22, at: 0.12, level: 0.5 }, { hz: 2440, decay: 0.16, at: 0.12, level: 0.35 },
    { hz: [700, 1500], q: 0.7, decay: 0.42, attack: 0.09, at: 0.05 },
  ] },
  grace: { level: 0.13, max: 1, vary: 0.02, layers: [ // the lid of it, and then very far up somebody opens a window: three notes that take a moment to arrive
    { hz: 1660, decay: 0.12, level: 0.35 }, { hz: 3300, decay: 0.04, strikes: 3, over: 0.08, stray: 0.25, level: 0.35 },
    { hz: 784, decay: 0.6, attack: 0.1, at: 0.04, level: 0.6 }, { hz: 1177, decay: 0.55, attack: 0.12, at: 0.05, level: 0.45 }, { hz: 1571, decay: 0.45, attack: 0.14, at: 0.06, level: 0.35 },
    { hz: [3600, 5200], q: 1.2, decay: 0.34, attack: 0.12, at: 0.04, level: 0.3 },
  ] },
  javelin: { level: 0.14, max: 2, layers: [ // a grunt of ash, and a long thing leaving
    { hz: [900, 430], q: 1.4, decay: 0.3, attack: 0.02 },
    { hz: [2100, 1100], q: 2, decay: 0.18, attack: 0.012, level: 0.5 },
    { hz: 350, decay: 0.09, level: 0.5 }, { hz: 870, decay: 0.05, level: 0.4 },
  ] },
  dart: { level: 0.12, max: 2, layers: [ // three short ones, not quite together
    { hz: [1700, 2900], q: 2, decay: 0.08, attack: 0.005, strikes: 3, over: 0.11, stray: 0.2 },
    { hz: 1240, decay: 0.03, strikes: 3, over: 0.11, stray: 0.2, level: 0.45 },
    { hz: 420, decay: 0.05, level: 0.4 },
  ] },
  harpoon: { level: 0.16, max: 1, layers: [ // an iron head, and the rope running out after it
    { hz: [700, 330], q: 1.2, decay: 0.26, attack: 0.012 },
    { hz: 610, decay: 0.12, level: 0.4 }, { hz: 1490, decay: 0.09, level: 0.25 },
    { hz: 1900, q: 4, decay: 0.035, strikes: 12, over: 0.34, at: 0.05, stray: 0.25, level: 0.55 },
  ] },
  flutter: { level: 0.12, max: 2, layers: [ // a pigeon, leaving
    { hz: [1100, 1900], q: 1.1, decay: 0.05, attack: 0.012, strikes: 5, over: 0.26, stray: 0.12 },
    { hz: [430, 560], decay: 0.09, attack: 0.02, strikes: 2, over: 0.16, at: 0.05, level: 0.4 },
  ] },
  honk: { level: 0.2, max: 1, layers: [ // a goose, arriving
    { hz: [430, 330], decay: 0.24, attack: 0.02, level: 0.8 }, { hz: [860, 650], decay: 0.24, attack: 0.02, level: 0.9 },
    { hz: [1290, 980], decay: 0.2, attack: 0.02, level: 0.7 }, { hz: [1720, 1300], decay: 0.15, attack: 0.02, level: 0.4 },
    { hz: [2200, 1500], q: 2.4, decay: 0.16, attack: 0.02, level: 0.5 },
  ] },
  chain: { level: 0.17, max: 1, layers: [ // links running out, with something heavy at the end of them
    { hz: [380, 760], q: 0.9, decay: 0.34, attack: 0.05 },
    { hz: 2350, decay: 0.05, strikes: 9, over: 0.3, stray: 0.25, level: 0.5 }, { hz: 3480, decay: 0.04, strikes: 9, over: 0.3, at: 0.015, stray: 0.25, level: 0.35 },
    { hz: 444, decay: 0.4, level: 0.25 },
  ] },
  gong: { level: 0.17, max: 2, vary: 0.02, layers: [ // supper
    { hz: 196, decay: 1.1, attack: 0.02, level: 0.45 }, { hz: 311, decay: 1.05, attack: 0.03, level: 0.6 }, { hz: 318, decay: 0.95, attack: 0.03, level: 0.5 },
    { hz: 466, decay: 0.8, attack: 0.05, level: 0.45 }, { hz: 702, decay: 0.6, attack: 0.07, level: 0.4 }, { hz: 1130, decay: 0.45, attack: 0.09, level: 0.25 },
    { hz: 900, q: 0.8, decay: 0.05, level: 0.7 },
  ] },
  flame: { level: 0.13, max: 2, layers: [ // a mouthful of it going up
    { hz: [340, 620], q: 0.5, decay: 0.34, attack: 0.07 },
    { hz: [1500, 900], q: 0.7, decay: 0.26, attack: 0.05, level: 0.6 },
    { hz: 2600, q: 3, decay: 0.02, strikes: 5, over: 0.24, stray: 0.6, level: 0.4 },
  ] },
  squirt: { level: 0.12, max: 2, layers: [ // brass, a plunger, and something thick
    { hz: [520, 1250], q: 1.8, decay: 0.16, attack: 0.03 },
    { hz: [330, 210], decay: 0.1, at: 0.05, level: 0.5 },
    { hz: [900, 480], q: 3, decay: 0.05, strikes: 3, over: 0.12, at: 0.06, stray: 0.3, level: 0.5 },
  ] },
  shine: { level: 0.08, max: 2, vary: 0.02, layers: [ // light, if light were a sound: a wet finger round a glass, and something beginning to singe
    { hz: 1046, decay: 0.26, attack: 0.07, level: 0.7 }, { hz: 1052, decay: 0.26, attack: 0.07, level: 0.5 }, { hz: 2093, decay: 0.2, attack: 0.07, level: 0.25 },
    { hz: 4200, q: 2, decay: 0.2, attack: 0.05, level: 0.35 },
  ] },
  jar: { level: 0.14, max: 1, layers: [ // glass, put down with more care than usual
    { hz: 1780, decay: 0.16, level: 0.7 }, { hz: 3120, decay: 0.1, level: 0.4 }, { hz: 620, decay: 0.05, level: 0.5 },
    { hz: [2400, 3400], q: 2, decay: 0.06, strikes: 4, over: 0.2, at: 0.05, stray: 0.4, level: 0.3 },
  ] },
  gale: { level: 0.12, max: 2, layers: [ // a window somebody has left open
    { hz: [620, 1050], q: 2.2, decay: 0.36, attack: 0.09 },
    { hz: [1900, 1300], q: 1.2, decay: 0.3, attack: 0.08, level: 0.45 },
  ] },
  punt: { level: 0.2, max: 1, layers: [ // a boot, and something with a good deal of air in it
    { hz: [230, 115], decay: 0.13 }, { hz: [900, 420], q: 0.8, decay: 0.05, attack: 0.003, level: 0.7 }, { hz: [410, 300], decay: 0.16, at: 0.01, level: 0.3 },
  ] },
  slop: { level: 0.2, max: 1, layers: [ // dinner, going and arriving
    { hz: [700, 260], q: 0.7, decay: 0.12, attack: 0.004, level: 0.9 }, { hz: [190, 130], decay: 0.09, level: 0.6 },
    { hz: [620, 940], decay: 0.05, strikes: 5, over: 0.24, at: 0.06, stray: 0.4, level: 0.45 },
  ] },
  lid: { level: 0.16, max: 1, layers: [ // tin, thrown with a clear conscience
    { hz: 690, decay: 0.32, level: 0.6 }, { hz: 1130, decay: 0.28, level: 0.55 }, { hz: 1840, decay: 0.2, level: 0.4 }, { hz: 2970, decay: 0.12, level: 0.3 },
    { hz: [700, 1300], q: 1.2, decay: 0.26, attack: 0.04, level: 0.7 },
  ] },
  hit: { level: 0.3, max: 2, layers: bone },
  crit: { level: 0.34, max: 1, layers: [...bone, ...pan(0, 0.6)] },
  kill: { level: 0.4, max: 3, layers: [ // bones going down in a heap, and last of all the saucepan
    ...bone,
    { hz: 620, q: 1.6, decay: 0.07, strikes: 7, over: 0.32, stray: 0.4, level: 0.9 },
    { hz: 2300, q: 2, decay: 0.06, strikes: 9, over: 0.34, stray: 0.4, level: 0.6 },
    ...pan(0.32, 0.25),
  ] },
  thud: { level: 0.3, max: 2, layers: [ // a jumper with somebody in it, and what is in the pockets
    { hz: [210, 130], decay: 0.11, level: 0.6 }, { hz: [900, 380], q: 0.7, decay: 0.09, attack: 0.004 },
    { hz: 560, decay: 0.05, level: 0.5 }, { hz: 3150, decay: 0.05, at: 0.015, level: 0.25 },
  ] },
  spill: { level: 0.4, max: 3, layers: [ // everything it was carrying, all at once: spoons, a cup, and the lid of something going round and round
    { hz: [900, 380], q: 0.7, decay: 0.1, attack: 0.004, level: 0.8 }, { hz: 480, decay: 0.07, level: 0.5 },
    { hz: 3350, decay: 0.08, strikes: 6, over: 0.26, at: 0.03, stray: 0.3, level: 0.55 }, { hz: 1980, decay: 0.09, strikes: 4, over: 0.22, at: 0.05, stray: 0.25, level: 0.6 },
    { hz: 2650, q: 2, decay: 0.05, strikes: 7, over: 0.2, at: 0.12, stray: 0.4, level: 0.7 }, // the cup
    { hz: 1420, decay: 0.06, strikes: 8, over: 0.3, at: 0.22, stray: 0.03, level: 0.4 },
  ] },
  clank: { level: 0.3, max: 2, layers: [ // pressed tin, with nobody in it
    { hz: 1130, decay: 0.09, level: 0.7 }, { hz: 1870, decay: 0.07, level: 0.55 }, { hz: 3050, decay: 0.05, level: 0.35 },
    { hz: [700, 330], q: 0.7, decay: 0.07, attack: 0.003 }, { hz: 390, decay: 0.05, level: 0.4 },
  ] },
  undone: { level: 0.4, max: 2, layers: [ // a mainspring, all of it at once, and then everything it was attached to
    { hz: [420, 1500], decay: 0.24, level: 0.6 }, { hz: [860, 2900], decay: 0.2, level: 0.4 },
    { hz: 1480, decay: 0.08, strikes: 6, over: 0.28, at: 0.06, stray: 0.35, level: 0.6 }, { hz: 2620, decay: 0.06, strikes: 8, over: 0.34, at: 0.08, stray: 0.4, level: 0.5 },
    { hz: [900, 420], q: 0.7, decay: 0.09, attack: 0.004, level: 0.7 }, { hz: 980, decay: 0.05, strikes: 9, over: 0.3, at: 0.24, stray: 0.02, level: 0.35 },
  ] },
  alarm: { level: 0.6, max: 1, layers: [ // it goes off
    { hz: 2090, decay: 0.12, strikes: 7, over: 0.3, stray: 0.01, level: 0.7 }, { hz: 2480, decay: 0.12, strikes: 7, over: 0.3, at: 0.02, stray: 0.01, level: 0.6 },
    { hz: [1400, 160], q: 0.5, decay: 1.1, attack: 0.004 }, { hz: [130, 46], decay: 0.6, level: 0.9 }, { hz: 420, decay: 0.12, level: 0.5 },
    { hz: 1700, decay: 0.06, strikes: 6, over: 0.4, at: 0.3, stray: 0.4, level: 0.3 },
  ] },
  weight: { level: 0.5, max: 1, placed: true, layers: [ // half a ton of iron, to the second, and a chime because it is the hour
    { hz: [170, 74], decay: 0.34, level: 0.9 }, { hz: 366, decay: 0.2, level: 0.8 }, { hz: [900, 260], q: 0.6, decay: 0.18, attack: 0.003, level: 0.9 },
    { hz: 587, decay: 0.9, at: 0.01, level: 0.35 }, { hz: 1244, decay: 0.7, at: 0.01, level: 0.22 }, { hz: 2090, decay: 0.05, strikes: 7, over: 0.3, at: 0.12, stray: 0.06, level: 0.25 },
  ] },
  stamp: { level: 0.42, max: 1, placed: true, layers: [ // half a ton of inspected iron, and the steam that had been holding it up
    { hz: [190, 80], decay: 0.24, level: 0.9 }, { hz: 412, decay: 0.16, level: 0.8 }, { hz: 1130, decay: 0.09, level: 0.5 }, { hz: [900, 260], q: 0.6, decay: 0.14, attack: 0.003, level: 0.9 },
    { hz: [3400, 1500], q: 0.7, decay: 0.45, attack: 0.05, at: 0.08, level: 0.45 },
  ] },
  boulder: { level: 0.44, max: 1, placed: true, layers: [ // most of a wall, and what it lands on
    { hz: [150, 60], decay: 0.34, level: 1 }, { hz: [1100, 240], q: 0.5, decay: 0.32, attack: 0.004, level: 0.9 }, { hz: 520, decay: 0.08, level: 0.5 },
    { hz: 1250, q: 3, decay: 0.05, strikes: 8, over: 0.42, at: 0.12, stray: 0.5, level: 0.45 },
  ] },
  cavein: { level: 0.6, max: 1, placed: true, layers: [ // a quarter of a roof, which has been meaning to for some time
    { hz: [130, 46], decay: 0.9, level: 1 }, { hz: [900, 180], q: 0.5, decay: 1, attack: 0.02, level: 0.9 }, { hz: 340, decay: 0.12, strikes: 5, over: 0.5, at: 0.02, stray: 0.3, level: 0.6 },
    { hz: 1050, q: 3, decay: 0.06, strikes: 16, over: 1.2, at: 0.14, stray: 0.5, level: 0.5 }, { hz: 760, decay: 0.1, at: 0.05, level: 0.5 },
  ] },
  slung: { level: 0.24, max: 1, layers: [ // a rope, a beam, and somebody going the way of the turnips
    { hz: [260, 170], decay: 0.12, level: 0.9 }, { hz: 640, decay: 0.07, level: 0.6 }, { hz: [380, 1150], q: 0.9, decay: 0.42, attack: 0.05, at: 0.03, level: 0.9 }, { hz: [330, 420], q: 6, decay: 0.2, attack: 0.03, at: 0.1, level: 0.4 },
  ] },
  tinkle: { level: 0.11, max: 1, placed: true, layers: [ // three notes off a comb, of which one is wrong
    { hz: 1568, decay: 0.3, level: 0.7 }, { hz: 1976, decay: 0.28, at: 0.07, level: 0.7 }, { hz: 2217, decay: 0.34, at: 0.14, level: 0.7 }, { hz: 4700, decay: 0.05, strikes: 3, over: 0.16, level: 0.25 },
  ] },
  ballista: { level: 0.26, max: 1, placed: true, layers: [ // a string as thick as an arm
    { hz: [210, 130], decay: 0.24, level: 0.9 }, { hz: [430, 260], decay: 0.18, level: 0.8 }, { hz: 1500, q: 0.8, decay: 0.05, level: 0.8 }, { hz: [1700, 500], q: 0.9, decay: 0.24, attack: 0.02, at: 0.02, level: 0.6 },
  ] },
  yelp: { level: 0.18, max: 1, layers: [ // a remark, and then all of him on the ground
    { hz: [760, 1240], decay: 0.07, attack: 0.012, level: 0.6 }, { hz: [1240, 620], decay: 0.12, attack: 0.01, at: 0.07, level: 0.6 },
    { hz: 1350, decay: 0.05, strikes: 7, over: 0.3, at: 0.08, stray: 0.35, level: 0.7 }, { hz: 2100, q: 2, decay: 0.04, strikes: 6, over: 0.28, at: 0.1, stray: 0.4, level: 0.5 },
  ] },
  puncture: { level: 0.23, max: 1, placed: true, layers: [ // a stitch, and then the rest of them
    { hz: 1900, q: 0.6, decay: 0.05, level: 1 }, { hz: [2600, 900], q: 1.4, decay: 0.6, attack: 0.03, at: 0.02, level: 0.7 }, { hz: [520, 240], decay: 0.5, attack: 0.04, at: 0.06, level: 0.4 },
  ] },
  heave: { level: 0.2, max: 1, placed: true, layers: [ // a loaf, leaving
    { hz: [260, 150], decay: 0.12, attack: 0.02, level: 0.7 }, { hz: [380, 900], q: 0.9, decay: 0.26, attack: 0.05, level: 0.8 },
  ] },
  crust: { level: 0.3, max: 1, layers: [ // and arriving. It does not sound like bread
    { hz: [240, 150], decay: 0.12, level: 0.9 }, { hz: 610, decay: 0.07, level: 0.7 }, { hz: 1180, decay: 0.04, level: 0.4 }, { hz: [1500, 600], q: 0.8, decay: 0.08, attack: 0.003, level: 0.6 },
    { hz: 720, decay: 0.05, strikes: 3, over: 0.2, at: 0.12, stray: 0.2, level: 0.4 },
  ] },
  dismiss: { level: 0.4, max: 2, layers: [ // a tin hat, a pike and two boots, handed in
    { hz: [900, 380], q: 0.7, decay: 0.1, attack: 0.004, level: 0.8 }, { hz: 740, decay: 0.16, at: 0.04, level: 0.6 }, { hz: 1610, decay: 0.12, at: 0.04, level: 0.45 }, { hz: 2730, decay: 0.08, at: 0.04, level: 0.3 },
    { hz: 420, decay: 0.06, strikes: 3, over: 0.16, at: 0.1, stray: 0.3, level: 0.7 }, { hz: 180, decay: 0.09, strikes: 2, over: 0.13, at: 0.16, stray: 0.1, level: 0.9 },
    { hz: 760, decay: 0.05, strikes: 7, over: 0.26, at: 0.2, stray: 0.03, level: 0.35 },
  ] },
  drumroll: { level: 0.34, max: 1, layers: [ // a drum, and somebody who has only ever learnt the one tune
    { hz: [230, 170], decay: 0.05, strikes: 11, over: 0.5, stray: 0.02, level: 0.8 }, { hz: 2100, q: 0.8, decay: 0.045, strikes: 11, over: 0.5, stray: 0.02, level: 0.6 },
    { hz: [210, 120], decay: 0.24, at: 0.56, level: 1 }, { hz: 1800, q: 0.7, decay: 0.12, at: 0.56, level: 0.7 },
  ] },
  dong: { level: 0.44, max: 1, placed: true, layers: [ // a bell, put down rather suddenly
    { hz: [150, 70], decay: 0.26, level: 0.9 }, { hz: 392, decay: 0.9, level: 0.7 }, { hz: 784, decay: 0.7, level: 0.45 }, { hz: 932, decay: 0.6, level: 0.4 }, { hz: 1174, decay: 0.45, level: 0.3 }, { hz: 1960, decay: 0.25, level: 0.2 },
    { hz: [900, 300], q: 0.7, decay: 0.12, attack: 0.003, level: 0.7 },
  ] },
  boom: { level: 0.6, max: 2, layers: [
    { hz: [1400, 160], q: 0.5, decay: 1.3, attack: 0.004 },
    { hz: [3000, 700], q: 0.6, decay: 0.16, level: 0.7 },
    { hz: [115, 40], decay: 0.8, level: 0.6 },
    { hz: 1300, q: 3, decay: 0.07, strikes: 10, over: 0.7, at: 0.2, stray: 0.5, level: 0.3 }, // stones coming down
  ] },
  jump: { level: 0.13, max: 1, layers: [{ hz: [420, 950], q: 0.9, decay: 0.22, attack: 0.02 }, { hz: 240, q: 1, decay: 0.06, level: 0.5 }] },
  springs: { level: 0.2, max: 1, layers: [ // a mattress, and every one of its opinions
    { hz: [210, 520], decay: 0.3, attack: 0.01, level: 0.8 }, { hz: [640, 1180], decay: 0.24, strikes: 4, over: 0.22, stray: 0.2, level: 0.5 },
    { hz: [420, 950], q: 0.9, decay: 0.24, attack: 0.02, level: 0.7 },
  ] },
  dodge: { level: 0.16, max: 1, layers: [{ hz: [2000, 450], q: 1, decay: 0.36, attack: 0.04 }, { hz: 1700, q: 2, decay: 0.04, strikes: 5, over: 0.14, at: 0.05, stray: 0.3, level: 0.4 }] },
  snap: { level: 0.4, max: 1, layers: [ // a spring that has been waiting for this, a bar, and a board
    { hz: 2600, q: 0.8, decay: 0.03 }, { hz: [1900, 900], decay: 0.06, level: 0.7 }, { hz: 430, decay: 0.1, level: 0.8 }, { hz: [240, 150], decay: 0.12, level: 0.6 },
    { hz: 1340, decay: 0.05, strikes: 6, over: 0.24, at: 0.04, stray: 0.03, level: 0.35 },
  ] },
  swig: { level: 0.24, max: 1, layers: [ // a cork, three swallows, and the opinion of the throat
    { hz: [620, 1250], decay: 0.05, level: 0.9 }, { hz: 1800, q: 1, decay: 0.03, level: 0.6 },
    { hz: [330, 480], decay: 0.07, strikes: 3, over: 0.36, at: 0.12, stray: 0.08, level: 0.8 }, { hz: [700, 420], q: 2.4, decay: 0.06, strikes: 3, over: 0.36, at: 0.14, level: 0.5 },
    { hz: [1500, 700], q: 0.8, decay: 0.26, attack: 0.05, at: 0.6, level: 0.35 },
  ] },
  whooo: { level: 0.2, max: 1, layers: [ // done from under a sheet, by somebody enjoying it
    { hz: [410, 640], decay: 0.3, attack: 0.14, level: 0.7 }, { hz: [820, 1280], decay: 0.26, attack: 0.14, level: 0.3 },
    { hz: [640, 390], decay: 0.42, attack: 0.05, at: 0.28, level: 0.7 }, { hz: [1280, 780], decay: 0.34, attack: 0.05, at: 0.28, level: 0.3 }, { hz: [900, 600], q: 1.6, decay: 0.5, attack: 0.2, at: 0.1, level: 0.35 },
  ] },
  thump: { level: 0.4, max: 1, layers: [ // a shoulder and a plank
    { hz: [170, 90], decay: 0.18, level: 0.7 },
    { hz: 430, decay: 0.13, level: 0.8 },
    { hz: 1130, decay: 0.08, level: 0.5 },
    { hz: [1000, 450], q: 0.7, decay: 0.16 },
  ] },
  coin: { level: 0.13, max: 3, layers: [{ hz: 2870, decay: 0.16, strikes: 2, over: 0.07, stray: 0.04 }, { hz: 4610, decay: 0.2, level: 0.6 }, { hz: 6890, decay: 0.1, level: 0.3 }] },
  pocket: { level: 0.22, max: 1, layers: [ // a satchel, and its buckle
    { hz: [600, 380], q: 1, decay: 0.16, attack: 0.008 },
    { hz: 620, decay: 0.09, level: 0.4 },
    { hz: 1960, at: 0.09, decay: 0.2, level: 0.35 },
    { hz: 3150, at: 0.09, decay: 0.12, level: 0.2 },
  ] },
  treasure: { level: 0.34, max: 1, vary: 0, layers: [ // a lid coming open on something that has been waiting: three small bells, going up
    { hz: 330, decay: 0.1, level: 0.5 }, { hz: 900, q: 0.8, decay: 0.07, level: 0.5 },
    { hz: 988, at: 0.05, decay: 0.5, level: 0.6 }, { hz: 2470, at: 0.05, decay: 0.25, level: 0.2 },
    { hz: 1319, at: 0.14, decay: 0.55, level: 0.7 }, { hz: 3297, at: 0.14, decay: 0.3, level: 0.2 },
    { hz: 1976, at: 0.24, decay: 0.8, level: 0.8 }, { hz: 1984, at: 0.24, decay: 0.7, level: 0.4 }, { hz: 4940, at: 0.24, decay: 0.3, level: 0.15 },
  ] },
  snatch: { level: 0.14, max: 1, layers: [ // a coin, and then cloth
    { hz: 3240, decay: 0.09, level: 0.7 }, { hz: 5210, decay: 0.07, level: 0.4 },
    { hz: [900, 420], q: 0.9, at: 0.05, decay: 0.16, attack: 0.02, level: 0.8 },
  ] },
  register: { level: 0.2, max: 1, layers: [ // a throat cleared, and a name read out by somebody with no lips
    { hz: [310, 250], decay: 0.11, attack: 0.02, level: 0.6 }, { hz: [930, 760], q: 3, decay: 0.12, attack: 0.02, level: 0.7 },
    { hz: [360, 470], at: 0.17, decay: 0.2, attack: 0.03, level: 0.8 }, { hz: [720, 930], at: 0.17, decay: 0.2, attack: 0.03, level: 0.6 }, { hz: [1500, 1100], q: 3, at: 0.17, decay: 0.2, attack: 0.03, level: 0.7 },
    { hz: [430, 300], at: 0.36, decay: 0.3, attack: 0.03, level: 0.8 }, { hz: [860, 600], at: 0.36, decay: 0.26, attack: 0.03, level: 0.5 }, { hz: [1200, 800], q: 3, at: 0.36, decay: 0.26, attack: 0.03, level: 0.6 },
  ] },
  kettle: { level: 0.2, max: 1, layers: [ // a lid, a spoon going round a cup, and something coming to the boil
    { hz: 2140, decay: 0.09, level: 0.5 }, { hz: 3420, decay: 0.07, level: 0.3 },
    { hz: 2780, decay: 0.07, strikes: 6, over: 0.36, at: 0.1, stray: 0.05, level: 0.5 },
    { hz: [1150, 1720], decay: 0.5, attack: 0.2, at: 0.2, level: 0.6 }, { hz: [2300, 3440], q: 3, decay: 0.5, attack: 0.2, at: 0.2, level: 0.6 },
    { hz: [500, 700], q: 0.7, decay: 0.5, attack: 0.1, at: 0.1, level: 0.5 },
  ] },
  ratchet: { level: 0.2, max: 1, layers: [ // a drop of oil, and a key, nine clicks
    { hz: [1900, 900], q: 3, decay: 0.09, attack: 0.02, level: 0.5 },
    { hz: 1650, decay: 0.03, strikes: 9, over: 0.62, at: 0.12, stray: 0.02, level: 0.8 }, { hz: 3300, q: 2, decay: 0.02, strikes: 9, over: 0.62, at: 0.12, stray: 0.02, level: 0.6 },
    { hz: [360, 720], decay: 0.5, attack: 0.2, at: 0.15, level: 0.4 },
  ] },
  unswung: { level: 0.5, max: 1, layers: [ // a pane of glass, and a warming pan that has kept time for the last time
    { hz: [5200, 2600], q: 0.7, decay: 0.14, attack: 0.002, level: 0.7 }, { hz: 3900, decay: 0.08, strikes: 12, over: 0.5, at: 0.03, stray: 0.5, level: 0.5 },
    { hz: 392, decay: 0.8, at: 0.05, level: 0.8 }, { hz: 1040, decay: 0.6, at: 0.05, level: 0.6 }, { hz: 1870, decay: 0.35, at: 0.05, level: 0.35 }, { hz: 640, decay: 0.12, strikes: 4, over: 0.6, at: 0.34, stray: 0.1, level: 0.6 },
  ] },
  unweighted: { level: 0.55, max: 1, layers: [ // two lots of iron arriving, one just after the other, and the chain catching up
    { hz: [190, 80], decay: 0.3, level: 1 }, { hz: 520, decay: 0.22, level: 0.8 }, { hz: 1210, decay: 0.12, level: 0.5 }, { hz: [900, 300], q: 0.7, decay: 0.14, attack: 0.003, level: 0.7 },
    { hz: [180, 76], decay: 0.3, at: 0.2, level: 1 }, { hz: 480, decay: 0.24, at: 0.2, level: 0.8 }, { hz: 1130, decay: 0.12, at: 0.2, level: 0.5 },
    { hz: 2300, decay: 0.05, strikes: 14, over: 0.6, at: 0.26, stray: 0.4, level: 0.45 },
  ] },
  unwound: { level: 0.5, max: 1, layers: [ // a key shearing off, and everything it had wound up letting go
    { hz: 2700, q: 0.8, decay: 0.05, attack: 0.002, level: 0.9 }, { hz: 1480, decay: 0.16, level: 0.7 }, { hz: 610, decay: 0.16, level: 0.7 },
    { hz: 1700, decay: 0.03, strikes: 24, over: 0.8, at: 0.08, stray: 0.03, level: 0.8 }, { hz: 3300, q: 2, decay: 0.02, strikes: 24, over: 0.8, at: 0.08, stray: 0.03, level: 0.5 },
    { hz: [900, 210], decay: 0.8, attack: 0.02, at: 0.08, level: 0.7 }, { hz: 1960, decay: 0.3, at: 0.94, level: 0.4 },
  ] },
  unpropped: { level: 0.5, max: 1, layers: [ // a tree trunk going, along the grain, and most of it on the floor
    { hz: [1500, 500], q: 0.8, decay: 0.12, attack: 0.002, level: 0.9 }, { hz: 1180, decay: 0.05, strikes: 7, over: 0.2, stray: 0.4, level: 0.7 }, { hz: 430, decay: 0.12, level: 0.9 }, { hz: 270, decay: 0.12, level: 0.8 },
    { hz: 390, decay: 0.09, at: 0.3, level: 0.7 }, { hz: 510, decay: 0.08, at: 0.41, level: 0.5 }, { hz: 350, decay: 0.09, at: 0.49, level: 0.4 },
  ] },
  unhung: { level: 0.5, max: 1, layers: [ // one link giving up, all the others running after it, and what had been on the end of them
    { hz: 2900, q: 0.8, decay: 0.05, attack: 0.002, level: 0.9 }, { hz: 1660, decay: 0.12, level: 0.6 }, { hz: 2300, decay: 0.05, strikes: 18, over: 0.5, at: 0.05, stray: 0.4, level: 0.55 },
    { hz: [210, 90], decay: 0.3, at: 0.36, level: 0.8 }, { hz: 698, decay: 0.7, at: 0.36, level: 0.5 }, { hz: 932, decay: 0.55, at: 0.43, level: 0.4 }, { hz: 1245, decay: 0.4, at: 0.52, level: 0.3 },
  ] },
  furnace: { level: 0.46, max: 1, vary: 0.02, layers: [ // a very large pot being tipped, slowly, by somebody who cannot hear it
    { hz: [92, 58], decay: 1.1, attack: 0.12, level: 1 }, { hz: [330, 240], q: 3, decay: 0.9, attack: 0.15, level: 0.6 }, { hz: [2400, 900], q: 0.5, decay: 1.2, attack: 0.3, at: 0.2, level: 0.5 },
    { hz: [500, 180], q: 0.7, decay: 1.2, attack: 0.25, at: 0.2, level: 0.7 },
  ] },
  chest: { level: 0.42, max: 1, vary: 0.03, layers: [ // a lock, a hinge, and what was in it
    { hz: 1450, decay: 0.05, level: 0.8 }, { hz: 2600, q: 2, decay: 0.04, level: 0.7 }, { hz: 420, decay: 0.09, level: 0.6 },
    { hz: [380, 760], q: 5, at: 0.09, decay: 0.34, attack: 0.08, level: 0.9 }, { hz: [620, 1180], q: 7, at: 0.12, decay: 0.3, attack: 0.08, level: 0.5 },
    { hz: 340, at: 0.42, decay: 0.14, level: 0.7 },
    { hz: 2870, at: 0.46, decay: 0.16, strikes: 6, over: 0.34, stray: 0.25, level: 0.5 }, { hz: 4610, at: 0.48, decay: 0.12, strikes: 5, over: 0.3, stray: 0.2, level: 0.3 },
  ] },
  blessing: { level: 0.3, max: 1, vary: 0, layers: [ // a finger round the rim of four glasses, one after another, and a candle going out
    { hz: 523, decay: 0.95, attack: 0.05, level: 0.6 }, { hz: 526, decay: 0.9, attack: 0.05, level: 0.35 },
    { hz: 659, at: 0.09, decay: 0.95, attack: 0.05, level: 0.6 }, { hz: 784, at: 0.18, decay: 1, attack: 0.05, level: 0.65 },
    { hz: 1046, at: 0.27, decay: 1.05, attack: 0.06, level: 0.7 }, { hz: 1051, at: 0.27, decay: 0.95, attack: 0.06, level: 0.35 }, { hz: 2093, at: 0.3, decay: 0.6, attack: 0.08, level: 0.2 },
    { hz: [2600, 700], q: 0.8, decay: 0.3, attack: 0.01, level: 0.5 },
  ] },
  hurt: { level: 0.6, max: 1, layers: [ // a thump, and the armour it landed on
    { hz: [160, 75], decay: 0.28, level: 0.8 },
    { hz: 520, decay: 0.32, level: 0.7 },
    { hz: 1270, decay: 0.24, level: 0.5 },
    { hz: 2140, decay: 0.15, level: 0.35 },
    { hz: [1200, 400], q: 0.7, decay: 0.2 },
  ] },
  toll: { level: 0.6, max: 1, vary: 0, layers: [ // a cracked bell: its notes are a little out with each other, so it wavers, and the crack buzzes
    { hz: 110, decay: 4.5, level: 0.35, attack: 0.02 },
    { hz: 220, decay: 4, level: 0.6 }, { hz: 223.5, decay: 3.6, level: 0.4 },
    { hz: 268, decay: 3.2, level: 0.6 },
    { hz: 326, decay: 2.2, level: 0.35 },
    { hz: 444, decay: 3, level: 0.8 }, { hz: 451, decay: 2.6, level: 0.6 },
    { hz: 571, decay: 1.8, level: 0.4 },
    { hz: 683, decay: 1.6, level: 0.5 },
    { hz: 911, decay: 1.3, level: 0.5 }, { hz: 926, decay: 1.1, level: 0.35 },
    { hz: 1370, decay: 0.8, level: 0.35 },
    { hz: 2050, decay: 0.45, level: 0.25 },
    { hz: 1500, q: 0.6, decay: 0.06, level: 0.8 }, // the clapper
    { hz: 1850, q: 5, decay: 0.05, strikes: 26, over: 0.9, stray: 0.1, level: 0.4 },
  ] },
};

/** By event, or by event and what it was about: a weapon or its family, an enemy, a pickup. Null: silent, whatever the event usually sounds like. */
const HEARD = {
  [FX.SHOT]: 'bow',
  [`${FX.SHOT}:handaxe`]: 'axe',
  [`${FX.SHOT}:greataxe`]: 'sweep',
  [`${FX.SHOT}:boathook`]: 'sweep',
  [`${FX.SHOT}:knife`]: 'knife',
  [`${FX.SHOT}:tome`]: 'tome',
  [`${FX.SHOT}:hammer`]: 'hammer',
  [`${FX.SHOT}:wand`]: 'wand',
  [`${FX.SHOT}:staff`]: 'staff',
  [`${FX.SHOT}:censer`]: 'censer',
  [`${FX.SHOT}:chapelcenser`]: 'grace',
  [`${FX.SHOT}:javelin`]: 'javelin',
  [`${FX.SHOT}:dart`]: 'dart',
  [`${FX.SHOT}:harpoon`]: 'harpoon',
  [`${FX.SHOT}:string`]: 'axe',
  [`${FX.SHOT}:homingpigeons`]: 'flutter',
  [`${FX.SHOT}:loosegoose`]: 'honk',
  [`${FX.SHOT}:bellclapper`]: 'chain',
  [`${FX.SHOT}:dinnergong`]: 'gong',
  [`${FX.SHOT}:fireeatersflask`]: 'flame',
  [`${FX.SHOT}:gravypump`]: 'squirt',
  [`${FX.SHOT}:glass`]: 'shine',
  [`${FX.SHOT}:glowwormjar`]: 'jar',
  [`${FX.SHOT}:bottleddraught`]: 'gale',
  [`${FX.SHOT}:dustbinlid`]: 'lid',
  [`${FX.SHOT}:barndoor`]: 'sweep',
  [`${FX.SHOT}:wheelofcheese`]: 'hammer',
  [`${FX.SHOT}:rakeinthegrass`]: 'axe',
  [`${FX.SHOT}:stockpot`]: 'slop',
  [`${FX.SHOT}:pigsbladder`]: 'punt',
  [`${FX.SHOT}:cart`]: 'cart',
  [`${FX.EXPLODE}:escapement`]: 'weight',
  [`${FX.EXPLODE}:bellfounder`]: 'dong',
  [`${FX.EXPLODE}:muster`]: 'dong',
  [`${FX.EXPLODE}:bell`]: 'dong',
  [`${FX.CAUGHT}:earth`]: 'snap',
  [`${FX.CAUGHT}:cart`]: 'weight',
  [`${FX.CAUGHT}:hole`]: 'boulder',
  [`${FX.EXPLODE}:roof`]: 'cavein',
  [`${FX.EXPLODE}:loaf`]: 'crust',
  [`${FX.EXPLODE}:boulder`]: 'boulder',
  [`${FX.EXPLODE}:mole`]: 'thump',
  [`${FX.EXPLODE}:basket`]: 'thump',
  [`${FX.EXPLODE}:sandbag`]: 'thud',
  [`${FX.MACHINE}:cart`]: 'cart',
  [`${FX.MACHINE}:press`]: 'stamp',
  [`${FX.MACHINE}:bronze`]: 'furnace',
  [`${FX.SHOT}:note`]: 'tinkle',
  [`${FX.SHOT}:bolt`]: 'ballista',
  [`${FX.SHOT}:charge`]: null, // whoever it meets is heard
  [FX.HIT]: 'hit',
  [FX.CRIT]: 'crit',
  [FX.KILL]: 'kill',
  [`${FX.KILL}:spawner`]: 'boom', // a grave falling in
  [`${FX.KILL}:hound`]: 'yelp',
  [`${FX.KILL}:ghost`]: 'whooo',
  [`${FX.KILL}:balloon`]: 'puncture',
  [FX.EXPLODE]: 'boom',
  [`${FX.EXPLODE}:wand`]: null, // a splash is heard by whom it hits
  [`${FX.EXPLODE}:staff`]: null,
  [`${FX.EXPLODE}:chapelcenser`]: null, // it makes no noise about it
  [`${FX.EXPLODE}:tome`]: null,
  [`${FX.EXPLODE}:pyre`]: null,
  [`${FX.EXPLODE}:rally`]: null,
  [`${FX.EXPLODE}:bulwark`]: 'thump', // a pole going into the ground is much the same as a plank going into somebody
  [`${FX.EXPLODE}:hammer`]: 'thump',
  [`${FX.EXPLODE}:bellclapper`]: 'thump',
  [`${FX.EXPLODE}:dinnergong`]: null, // it has been heard
  [`${FX.EXPLODE}:dive`]: 'thump',
  [`${FX.EXPLODE}:wheelbarrow`]: 'thump',
  [`${FX.EXPLODE}:ward`]: 'thump',
  [`${FX.EXPLODE}:remark`]: null,
  [`${FX.EXPLODE}:slate`]: 'thump',
  [`${FX.EXPLODE}:largemousetrap`]: 'snap',
  [`${FX.EXPLODE}:card`]: 'thump',
  [`${FX.EXPLODE}:rakeinthegrass`]: 'snap',
  [`${FX.EXPLODE}:stockpot`]: 'slop',
  [`${FX.EXPLODE}:ghost`]: 'whooo',
  [`${FX.HEAVY}:drink`]: 'swig',
  [`${FX.HEAVY}:rush`]: 'sweep',
  [FX.JUMP]: 'jump',
  [`${FX.JUMP}:bed`]: 'springs',
  [`${FX.JUMP}:sling`]: 'slung',
  [`${FX.EXPLODE}:load`]: 'thump',
  [FX.DODGE]: 'dodge',
  [`${FX.DODGE}:barge`]: 'sweep',
  [`${FX.DODGE}:dig`]: 'thump',
  [FX.PICKUP]: 'pocket',
  [`${FX.PICKUP}:gold`]: 'coin',
  [FX.TREASURE]: 'treasure',
  [FX.SNATCH]: 'snatch',
  [FX.CHEER]: 'register',
  [`${FX.PART}:pendulum`]: 'unswung',
  [`${FX.PART}:weights`]: 'unweighted',
  [`${FX.PART}:key`]: 'unwound',
  [`${FX.PART}:prop`]: 'unpropped',
  [`${FX.PART}:ladle`]: 'unhung',
  [`${FX.PART}:bells`]: 'unhung',
  [FX.CHEST]: 'chest',
  [FX.SHRINE]: 'blessing',
  [FX.HERO_HURT]: 'hurt',
  [FX.TOLL]: 'toll',
};

/** Where a faction other than the Risen has a sound of its own: what is heard instead of theirs, by the sound or, where that is not enough, by the event. */
const INSTEAD = {
  warren: { archer: 'sling', hit: 'thud', kill: 'spill', register: 'kettle' },
  clockwork: { archer: 'spring', hit: 'clank', kill: 'undone', register: 'ratchet', [`${FX.EXPLODE}:burster`]: 'alarm' },
  army: { archer: 'heave', hit: 'thud', kill: 'dismiss', register: 'drumroll' },
};

/**
 * The name of the sound an event makes, or undefined.
 * @param {import('../shared/contracts.js').FxEvent} event
 * @param {string} [faction]  whose mission it is (MissionDef.faction)
 */
export function soundFor(event, faction) {
  const name = usual(event);
  const theirs = INSTEAD[faction];
  return (theirs && (theirs[`${event.type}:${event.kind}`] || theirs[name])) || name;
}

function usual({ type, kind, hero }) {
  if (type === FX.SHOT && (kind === 'clod' || kind === 'ripple')) return undefined; // the Sexton's spade and handbell: no sound of their own yet, and not a bow's
  if (type === FX.SHOT && !hero && !HEARD[`${type}:${kind}`]) return 'archer'; // nobody's hero shot it, so the horde did
  const own = HEARD[`${type}:${kind}`] || HEARD[`${type}:${familyOf(kind)}`];
  return own === undefined ? HEARD[type] : own || undefined;
}
