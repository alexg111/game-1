// Plays the tunes of music.js. Each is mixed once, ahead of time and off to the side, into one piece that goes round: nothing
// has to keep time while a fight is on, and a busy phone cannot make it stumble.
import { TUNES, notesOf } from './music.js';
import { RATE, render } from './synth.js';

const MIX_RATE = 22050; // half the samples: nothing in it is brighter than that lets through
const TAIL = 2; // seconds for the last notes to die away, over the first ones of the next time round

const partials = (hz, rows) => rows.map(([times, decay, level]) => ({ hz: hz * times, decay, level }));
/** The same, but blown: each swells up, the higher ones a little later, and stays for as long as anybody holds a note. */
const blown = (hz, attack, rows) => rows.map(([times, level], i) => ({ hz: hz * times, level, attack: attack * (1 + i * 0.2), hold: 1.7, decay: 0.6 }));

/**
 * The instruments: what a note is made of (synth.js says what a layer is), and how long it goes on after it is let go. A deep note
 * carries most of itself in its overtones: a phone plays nothing much below 300 Hz.
 */
export const VOICES = {
  lute: { rings: 0.7, layers: (hz) => [ // pairs of gut strings, no two of them quite in tune
    ...partials(hz, [[1, 1.5, 1], [2, 1.1, 0.6], [3, 0.7, 0.42], [4, 0.45, 0.25], [5, 0.3, 0.16], [7, 0.15, 0.08]]),
    ...partials(hz * 1.003, [[1, 1.4, 0.6], [2, 0.9, 0.35], [3, 0.5, 0.2]]),
    { hz: 1900, q: 0.8, decay: 0.03, level: 0.22 },
  ] },
  bass: { rings: 0.12, layers: (hz) => [ // plucked, by somebody large
    ...partials(hz, [[1, 1.1, 1], [2, 0.9, 0.9], [3, 0.7, 0.62], [4, 0.45, 0.42], [5, 0.3, 0.26], [6, 0.2, 0.16]]),
    { hz: 520, q: 0.8, decay: 0.04, level: 0.3 },
  ] },
  squeeze: { rings: 0.05, layers: (hz) => [ // two reeds to a note, arguing
    ...blown(hz, 0.05, [[1, 1], [2, 0.5], [3, 0.5], [4, 0.2], [5, 0.2], [7, 0.07]]), ...blown(hz * 1.006, 0.05, [[1, 0.8], [2, 0.4], [3, 0.35]]),
  ] },
  reed: { rings: 0.06, layers: (hz) => [ // long, wooden and mournful
    ...blown(hz, 0.035, [[1, 0.6], [2, 0.9], [3, 0.75], [4, 0.36], [5, 0.24], [6, 0.1]]), ...blown(hz * 1.002, 0.05, [[1, 0.2], [2, 0.25]]),
    { hz: hz * 3, q: 2, decay: 0.08, level: 0.1, attack: 0.02 },
  ] },
  horn: { rings: 0.07, layers: (hz) => [ // brass, brightest as it speaks, and more breath than it needs
    ...blown(hz, 0.03, [[1, 1], [2, 0.7], [3, 0.4], [4, 0.2], [5, 0.1]]), ...partials(hz, [[3, 0.5, 0.3], [4, 0.4, 0.26], [5, 0.3, 0.2], [6, 0.25, 0.14]]).map((l) => ({ ...l, attack: 0.03 })),
    { hz: hz * 2, q: 1, decay: 0.07, level: 0.14, attack: 0.015 },
  ] },
  fife: { rings: 0.05, layers: (hz) => [
    ...blown(hz, 0.03, [[1, 1], [2, 0.26], [3, 0.08]]), ...blown(hz * 1.004, 0.08, [[1, 0.25]]),
    { hz, q: 5, decay: 1.2, level: 0.16, attack: 0.02 }, { hz: 3200, q: 0.8, decay: 0.05, level: 0.08, attack: 0.01 },
  ] },
  bones: { rings: 0.5, layers: (hz) => [ // a rib cage, tuned
    ...partials(hz, [[1, 0.55, 1], [3, 0.2, 0.5], [6.1, 0.08, 0.3]]),
    { hz: 2700, q: 0.8, decay: 0.02, level: 0.35 },
  ] },
  comb: { rings: 1, layers: (hz) => [ // the steel comb of a musical box, and the pin that lets each tooth go
    ...partials(hz, [[1, 1.6, 1], [2, 0.8, 0.18], [3.01, 0.6, 0.2], [6.2, 0.2, 0.2]]),
    { hz: 4200, q: 1.2, decay: 0.012, level: 0.2 },
  ] },
  chime: { rings: 1.6, layers: (hz) => partials(hz, [[1, 2.2, 1], [2.76, 1, 0.3], [5.4, 0.4, 0.14]]) },
  bell: { rings: 3, layers: (hz) => partials(hz, [[0.5, 3.8, 0.5], [1, 3.4, 1], [1.19, 2.6, 0.55], [1.5, 2, 0.4], [2, 2.4, 0.7], [2.67, 1.2, 0.3], [4.1, 0.6, 0.2]]) },
  drum: { rings: 0.4, layers: () => [{ hz: [150, 72], decay: 0.32 }, { hz: [330, 210], decay: 0.1, level: 0.5 }, { hz: 700, q: 0.7, decay: 0.03, level: 0.35 }] },
  snare: { rings: 0.2, layers: () => [{ hz: 2300, q: 0.6, decay: 0.15 }, { hz: 215, decay: 0.08, level: 0.7 }, { hz: 340, decay: 0.06, level: 0.5 }] },
  brush: { rings: 0.2, layers: () => [{ hz: 3600, q: 0.6, decay: 0.12, attack: 0.012 }] },
  clink: { rings: 0.4, layers: () => [{ hz: 2140, decay: 0.3 }, { hz: 3390, decay: 0.2, level: 0.6 }, { hz: 5230, decay: 0.08, level: 0.4 }] }, // a pick, on rock
  tick: { rings: 0.1, layers: () => [{ hz: 1720, decay: 0.045 }, { hz: 3900, decay: 0.02, level: 0.5 }] },
  tock: { rings: 0.1, layers: () => [{ hz: 1180, decay: 0.06 }, { hz: 2700, decay: 0.02, level: 0.5 }] },
};
/** The room they are in, a stone one: what a clap in it would sound like. It has to be at the mix's own rate, so it is written an
 * octave up and twice as fast. */
const ROOM = { level: 1, layers: [{ hz: 1800, q: 0.4, decay: 0.65, attack: 0.005 }, { hz: 4800, q: 0.5, decay: 0.25, level: 0.5 }] };

const hertz = (key) => 440 * 2 ** ((key - 69) / 12);

/** Add a note to both ears: `samples` played `speed` times as fast from `start`, let go after `held`; all in the mix's samples. */
function add(ears, samples, speed, start, held, loud, side) {
  const [left, right] = [Math.cos(((side + 1) * Math.PI) / 4) * loud, Math.sin(((side + 1) * Math.PI) / 4) * loud];
  const damp = Math.exp(-1 / (0.04 * MIX_RATE));
  const step = (speed * RATE) / MIX_RATE;
  let force = 1;
  for (let i = 0, at = 0; at < samples.length - 1 && force > 0.001 && start + i < ears[0].length; i++, at += step) {
    const before = Math.floor(at);
    const x = (samples[before] + (samples[before + 1] - samples[before]) * (at - before)) * force;
    ears[0][start + i] += x * left;
    ears[1][start + i] += x * right;
    if (i > held) force *= damp;
  }
}

/** Everybody's notes, added up: one time round, and the last of them dying away. A step at a time, for a frame to be drawn between. */
export function* perform({ voices }, { seconds, notes }) {
  const ears = [0, 1].map(() => new Float32Array(Math.round(seconds * MIX_RATE) + TAIL * MIX_RATE));
  const samples = {}; // one to an octave of each instrument: the notes between are the same one, played faster or slower
  for (const { voice, key, at, length, loud } of notes) {
    const { on: played = voice, level, side = 0 } = voices[voice];
    const { layers, rings } = VOICES[played];
    const near = key === null ? 60 : Math.round(key / 12) * 12;
    samples[played + near] ||= render({ level: 0.5, layers: layers(hertz(near)) });
    add(ears, samples[played + near], key === null ? 1 : 2 ** ((key - near) / 12), Math.round(at * MIX_RATE), (length + rings) * MIX_RATE, loud * level, side);
    yield;
  }
  return ears;
}

/**
 * Mix a tune.
 * @param {string} name  in TUNES
 * @returns {Promise<{buffer:AudioBuffer, seconds:number, gain:number}>}  what to play, when to start it again, and how loud
 */
export async function mix(name) {
  const score = notesOf(TUNES[name]);
  const playing = perform(TUNES[name], score);
  let ears = null;
  for (let since = performance.now(); !ears;) {
    const { done, value } = playing.next();
    if (done) ears = value;
    else if (performance.now() - since > 8) { await new Promise((go) => { setTimeout(go); }); since = performance.now(); }
  }
  const all = ears[0].length;
  const length = all - TAIL * MIX_RATE;
  const ctx = new OfflineAudioContext(2, all, MIX_RATE);
  const source = ctx.createBufferSource();
  source.buffer = ctx.createBuffer(2, all, MIX_RATE);
  ears.forEach((ear, i) => source.buffer.copyToChannel(ear, i));
  const desk = ctx.createDynamicsCompressor(); // evens it out, so that a plucked note does not push the fight aside
  Object.entries({ threshold: -16, knee: 10, ratio: 3, attack: 0.003, release: 0.15 }).forEach(([k, v]) => { desk[k].value = v; });
  const wet = ctx.createGain();
  wet.gain.value = 0.22;
  const room = ctx.createConvolver();
  const clap = render(ROOM);
  room.buffer = ctx.createBuffer(1, clap.length, MIX_RATE);
  room.buffer.copyToChannel(clap, 0);
  source.connect(desk);
  source.connect(wet);
  wet.connect(room);
  room.connect(desk);
  desk.connect(ctx.destination);
  source.start();
  const buffer = await ctx.startRendering();
  let sum = 0;
  for (const ear of [0, 1]) {
    const data = buffer.getChannelData(ear);
    for (let i = 0; i < all - length; i++) data[i] += data[length + i]; // the end of it, over the beginning
    for (let i = 0; i < length; i++) sum += data[i] ** 2;
  }
  return { buffer, seconds: length / MIX_RATE, gain: TUNES[name].loud / Math.sqrt(sum / (2 * length)) };
}
