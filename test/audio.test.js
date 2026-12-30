// Sound: which event plays what, how many at once, mute, and what an iPhone does to it. A stand-in takes the place of
// the browser's audio, so no browser is needed; test/e2e/sound.mjs listens to the real one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FX } from '../src/shared/contracts.js';
import { createSound } from '../src/audio/player.js';
import { SOUNDS, soundFor } from '../src/audio/sounds.js';
import { RATE, render } from '../src/audio/synth.js';

/** Remembers what was started on it. `end()` lets everything playing finish. */
function fakeContext(state = 'running') {
  const ctx = {
    state, currentTime: 0, destination: {}, started: [], resumes: 0, closed: false,
    createGain: () => ({ gain: { value: 1, setTargetAtTime(to) { this.value = to; } }, connect() {} }),
    createDynamicsCompressor: () => ({ threshold: {}, knee: {}, ratio: {}, attack: {}, release: {}, connect() {} }),
    createStereoPanner: () => ({ pan: { value: 0 }, connect() {} }),
    createBuffer: (channels, length, rate) => ({ length, duration: length / rate, samples: null, copyToChannel(samples) { this.samples = samples; } }),
    createBufferSource: () => {
      const source = { playbackRate: { value: 1 }, connect(to) { this.to = to; }, start(at) { this.at = at; ctx.started.push(source); }, stop(at) { this.stopped = at; } };
      return source;
    },
    end() { for (const source of ctx.started.splice(0)) source.onended(); },
    resume: async () => { ctx.resumes++; },
    suspend: async () => { ctx.state = 'suspended'; },
    close: async () => { ctx.closed = true; },
  };
  return ctx;
}
/** A player that has been tapped awake, and the context it plays on. `mix` stands in for the band. */
function awake({ volume = 1, music = 0.7, muted = false } = {}, mix) {
  const ctx = fakeContext();
  const sound = createSound(() => ctx, mix);
  sound.set({ volume, music, muted });
  sound.tap();
  return { ctx, sound };
}
const mine = { x: 0, y: 0, hero: 'hero-1' };

// Every event that is meant to be heard, as the simulation sends it, and whose mission it is in when that matters.
const HEARD = [
  ['bow', { type: FX.SHOT, kind: 'shortbow', ...mine }],
  ['bow', { type: FX.SHOT, kind: 'clatterbow', ...mine }],
  ['axe', { type: FX.SHOT, kind: 'handaxe', ...mine }],
  ['axe', { type: FX.SHOT, kind: 'hatchets', ...mine }],
  ['sweep', { type: FX.SHOT, kind: 'orchardfeller', ...mine }],
  ['sweep', { type: FX.SHOT, kind: 'boathook', ...mine }],
  ['knife', { type: FX.SHOT, kind: 'breadknives', ...mine }],
  ['tome', { type: FX.SHOT, kind: 'unabridged', ...mine }],
  ['hammer', { type: FX.SHOT, kind: 'tentmallet', ...mine }],
  ['wand', { type: FX.SHOT, kind: 'tuningfork', ...mine }],
  ['staff', { type: FX.SHOT, kind: 'weathervane', ...mine }],
  ['censer', { type: FX.SHOT, kind: 'kippersmoker', ...mine }],
  ['grace', { type: FX.SHOT, kind: 'chapelcenser', ...mine }],
  ['javelin', { type: FX.SHOT, kind: 'churchrailing', ...mine }],
  ['dart', { type: FX.SHOT, kind: 'taverndarts', ...mine }],
  ['harpoon', { type: FX.SHOT, kind: 'harpoon', ...mine }],
  ['thump', { type: FX.EXPLODE, kind: 'bulwark', r: 150, ...mine }],
  ['thump', { type: FX.EXPLODE, kind: 'anvilonastick', r: 115, ...mine }],
  ['thump', { type: FX.EXPLODE, kind: 'dive', r: 95, ...mine }],
  ['boom', { type: FX.EXPLODE, kind: 'cataclysm', r: 75, ...mine }],
  ['archer', { type: FX.SHOT, kind: 'bonearrow', x: 0, y: 0 }],
  ['axe', { type: FX.SHOT, kind: 'coathanger', ...mine }],
  ['flutter', { type: FX.SHOT, kind: 'homingpigeons', ...mine }],
  ['honk', { type: FX.SHOT, kind: 'loosegoose', ...mine }],
  ['chain', { type: FX.SHOT, kind: 'bellclapper', ...mine }],
  ['gong', { type: FX.SHOT, kind: 'dinnergong', ...mine }],
  ['flame', { type: FX.SHOT, kind: 'fireeatersflask', ...mine }],
  ['squirt', { type: FX.SHOT, kind: 'gravypump', ...mine }],
  ['shine', { type: FX.SHOT, kind: 'stainedglass', ...mine }],
  ['jar', { type: FX.SHOT, kind: 'glowwormjar', ...mine }],
  ['gale', { type: FX.SHOT, kind: 'bottleddraught', ...mine }],
  ['lid', { type: FX.SHOT, kind: 'dustbinlid', ...mine }],
  ['sweep', { type: FX.SHOT, kind: 'barndoor', ...mine }],
  ['hammer', { type: FX.SHOT, kind: 'wheelofcheese', ...mine }],
  ['axe', { type: FX.SHOT, kind: 'rakeinthegrass', ...mine }],
  ['snap', { type: FX.EXPLODE, kind: 'rakeinthegrass', r: 34, ...mine }],
  ['slop', { type: FX.SHOT, kind: 'stockpot', ...mine }],
  ['slop', { type: FX.EXPLODE, kind: 'stockpot', r: 95, ...mine }],
  ['punt', { type: FX.SHOT, kind: 'pigsbladder', ...mine }],
  ['thump', { type: FX.EXPLODE, kind: 'bellclapper', r: 85, ...mine }],
  ['hit', { type: FX.HIT, kind: 'rusher', value: 10, ...mine }],
  ['crit', { type: FX.CRIT, kind: 'rusher', value: 20, ...mine }],
  ['kill', { type: FX.KILL, kind: 'rusher', ...mine }],
  ['boom', { type: FX.KILL, kind: 'spawner', ...mine }],
  ['boom', { type: FX.EXPLODE, kind: 'firepot', r: 110, ...mine }],
  ['boom', { type: FX.EXPLODE, kind: 'burster', r: 120, x: 0, y: 0 }],
  ['jump', { type: FX.JUMP, ...mine }],
  ['dodge', { type: FX.DODGE, kind: 'dash', ...mine }],
  ['coin', { type: FX.PICKUP, kind: 'gold', value: 3, ...mine }],
  ['pocket', { type: FX.PICKUP, kind: 'item', value: 1, ...mine }],
  ['pocket', { type: FX.PICKUP, kind: 'food', value: 1, ...mine }],
  ['treasure', { type: FX.TREASURE, value: 4, ...mine }],
  ['snatch', { type: FX.SNATCH, value: 4, ...mine }],
  ['register', { type: FX.CHEER, r: 260, x: 0, y: 0 }],
  ['chest', { type: FX.CHEST, ...mine }],
  ['blessing', { type: FX.SHRINE, kind: 'gale', x: 0, y: 0 }],
  ['hurt', { type: FX.HERO_HURT, value: 8, ...mine }],
  ['toll', { type: FX.TOLL, x: 0, y: 0 }],
  ['cart', { type: FX.SHOT, kind: 'cart', x: 0, y: 0 }, 'warren'],
  ['sling', { type: FX.SHOT, kind: 'doorknob', x: 0, y: 0 }, 'warren'],
  ['thud', { type: FX.HIT, kind: 'rusher', value: 10, ...mine }, 'warren'],
  ['spill', { type: FX.KILL, kind: 'rusher', ...mine }, 'warren'],
  ['boom', { type: FX.KILL, kind: 'spawner', ...mine }, 'warren'],
  ['bow', { type: FX.SHOT, kind: 'shortbow', ...mine }, 'warren'],
  ['kettle', { type: FX.CHEER, r: 260, x: 0, y: 0 }, 'warren'],
  ['spring', { type: FX.SHOT, kind: 'hexbolt', x: 0, y: 0 }, 'clockwork'],
  ['clank', { type: FX.HIT, kind: 'rusher', value: 10, ...mine }, 'clockwork'],
  ['undone', { type: FX.KILL, kind: 'rusher', ...mine }, 'clockwork'],
  ['alarm', { type: FX.EXPLODE, kind: 'burster', r: 120, x: 0, y: 0 }, 'clockwork'],
  ['boom', { type: FX.EXPLODE, kind: 'firepot', r: 110, ...mine }, 'clockwork'],
  ['weight', { type: FX.EXPLODE, kind: 'escapement', r: 100, x: 0, y: 0 }, 'clockwork'],
  ['ratchet', { type: FX.CHEER, r: 260, x: 0, y: 0 }, 'clockwork'],
  ['dong', { type: FX.EXPLODE, kind: 'bell', x: 0, y: 0, r: 70 }, 'risen'],
  ['snap', { type: FX.CAUGHT, kind: 'earth', x: 0, y: 0 }, 'risen'],
  ['cavein', { type: FX.EXPLODE, kind: 'roof', x: 0, y: 0, r: 200 }, 'warren'],
  ['unpropped', { type: FX.PART, kind: 'prop', x: 0, y: 0 }, 'warren'],
  ['unswung', { type: FX.PART, kind: 'pendulum', x: 0, y: 0 }, 'clockwork'],
  ['unweighted', { type: FX.PART, kind: 'weights', x: 0, y: 0 }, 'clockwork'],
  ['unwound', { type: FX.PART, kind: 'key', x: 0, y: 0 }, 'clockwork'],
  ['heave', { type: FX.SHOT, kind: 'loaf', x: 0, y: 0 }, 'army'],
  ['crust', { type: FX.EXPLODE, kind: 'loaf', r: 54, x: 0, y: 0 }, 'army'],
  ['thud', { type: FX.HIT, kind: 'rusher', value: 10, ...mine }, 'army'],
  ['dismiss', { type: FX.KILL, kind: 'rusher', ...mine }, 'army'],
  ['drumroll', { type: FX.CHEER, r: 260, x: 0, y: 0 }, 'army'],
  ['dong', { type: FX.EXPLODE, kind: 'bellfounder', r: 74, x: 0, y: 0 }, 'army'],
  ['dong', { type: FX.EXPLODE, kind: 'muster', r: 90, x: 0, y: 0 }, 'army'],
  ['yelp', { type: FX.KILL, kind: 'hound', ...mine }, 'risen'],
  ['whooo', { type: FX.KILL, kind: 'ghost', ...mine }, 'risen'],
  ['thump', { type: FX.EXPLODE, kind: 'mole', r: 78, x: 0, y: 0 }, 'warren'],
  ['cart', { type: FX.MACHINE, kind: 'cart', x: 0, y: 0 }, 'warren'],
  ['tinkle', { type: FX.SHOT, kind: 'note', x: 0, y: 0 }, 'clockwork'],
  ['stamp', { type: FX.MACHINE, kind: 'press', x: 0, y: 0 }, 'clockwork'],
  ['furnace', { type: FX.MACHINE, kind: 'bronze', x: 0, y: 0 }, 'army'],
  ['unhung', { type: FX.PART, kind: 'ladle', x: 0, y: 0 }, 'army'],
  ['unhung', { type: FX.PART, kind: 'bells', x: 0, y: 0 }, 'army'],
  ['ballista', { type: FX.SHOT, kind: 'bolt', x: 0, y: 0 }, 'army'],
  ['puncture', { type: FX.KILL, kind: 'balloon', ...mine }, 'army'],
  ['thud', { type: FX.EXPLODE, kind: 'sandbag', r: 40, x: 0, y: 0 }, 'army'],
  ['thump', { type: FX.EXPLODE, kind: 'basket', r: 60, x: 0, y: 0 }, 'army'],
  ['boulder', { type: FX.EXPLODE, kind: 'boulder', r: 64, x: 0, y: 0 }, 'army'],
  ['slung', { type: FX.JUMP, kind: 'sling', ...mine }, 'army'],
  ['springs', { type: FX.JUMP, kind: 'bed', ...mine }],
  ['thump', { type: FX.EXPLODE, kind: 'load', r: 130 }],
  ['boom', { type: FX.EXPLODE, kind: 'barrel', r: 150 }],
  ['snap', { type: FX.EXPLODE, kind: 'largemousetrap', r: 40, ...mine }],
  ['boom', { type: FX.EXPLODE, kind: 'chamberpot', r: 110, ...mine }],
  ['thump', { type: FX.EXPLODE, kind: 'slate', r: 60, ...mine }],
  ['thump', { type: FX.EXPLODE, kind: 'card', r: 110, ...mine }],
  ['whooo', { type: FX.EXPLODE, kind: 'ghost', r: 130, ...mine }],
  ['swig', { type: FX.HEAVY, kind: 'medicinalbrandy', ...mine }],
  ['sweep', { type: FX.HEAVY, kind: 'churchpew', ...mine }],
  ['sweep', { type: FX.DODGE, kind: 'barge', ...mine }],
  ['thump', { type: FX.DODGE, kind: 'dig', ...mine }],
];

test('each chosen event plays its own sound, and every sound has an event', () => {
  for (const [name, event, faction = 'risen'] of HEARD) {
    const { ctx, sound } = awake();
    sound.react([event], undefined, faction);
    assert.equal(ctx.started.length, 1, `${event.type} ${event.kind || ''}`);
    assert.deepEqual(ctx.started[0].buffer.samples, render(SOUNDS[name]), `${event.type} ${event.kind || ''} plays ${name}`);
  }
  assert.deepEqual([...new Set(HEARD.map(([name]) => name))].sort(), Object.keys(SOUNDS).sort());
});

test('mute silences all of them, and so does no volume; unmuting brings them back', () => {
  for (const quiet of [{ volume: 1, muted: true }, { volume: 0, muted: false }]) {
    const { ctx, sound } = awake(quiet);
    for (const [, event] of HEARD) sound.react([event]);
    assert.equal(ctx.started.length, 0);
    sound.set({ volume: 1, muted: false });
    ctx.end();
    sound.react([HEARD[0][1]]);
    assert.equal(ctx.started.length, 1);
  }
});

test('an event nobody chose, an unknown one and a broken one are silent', () => {
  const { ctx, sound } = awake();
  sound.react([{ type: FX.LAND }, { type: FX.SPAWN, kind: 'rusher' }, { type: 'yodel' }, {}]);
  sound.react([{ type: FX.SHOT, kind: 'clod', x: 0, y: 0 }, { type: FX.SHOT, kind: 'ripple', x: 0, y: 0 }]); // the Sexton's: no bow
  sound.react(['hazelwand', 'weathervane', 'unabridged', 'pyre', 'rally', 'remark'].map((kind) => ({ type: FX.EXPLODE, kind, r: 40, ...mine }))); // a splash: whoever it hits is heard
  sound.react(undefined);
  assert.equal(ctx.started.length, 0);
});

test('the same frame drawn again, as while paused, is not heard again', () => {
  const { ctx, sound } = awake();
  const events = [HEARD[0][1]];
  sound.react(events);
  sound.react(events);
  assert.equal(ctx.started.length, 1);
  sound.react([HEARD[0][1]]);
  assert.equal(ctx.started.length, 2);
});

test('a crowd is held to a few of each sound, and never crowds out the bell or the hero being hurt', () => {
  const { ctx, sound } = awake();
  const of = (type, n) => Array.from({ length: n }, () => ({ type, ...mine }));
  sound.react([...of(FX.KILL, 60), ...of(FX.HIT, 60), ...of(FX.EXPLODE, 20), { type: FX.HERO_HURT, ...mine }, { type: FX.TOLL }]);
  const playing = (name) => ctx.started.filter((s) => s.buffer.length === render(SOUNDS[name]).length).length;
  assert.deepEqual(['kill', 'hit', 'boom', 'hurt', 'toll'].map(playing), [SOUNDS.kill.max, SOUNDS.hit.max, SOUNDS.boom.max, 1, 1]);
  assert.ok(new Set(ctx.started.filter((s) => s.buffer.length === render(SOUNDS.kill).length).map((s) => s.at)).size === SOUNDS.kill.max, 'and they land one after another');
  ctx.end();
  sound.react(of(FX.KILL, 1));
  assert.equal(ctx.started.length, 1, 'once they have finished there is room again');
  const weapons = new Set(HEARD.filter(([, event]) => event.type === FX.SHOT && event.hero).map(([name]) => name));
  const most = (names) => names.reduce((sum, name) => sum + SOUNDS[name].max, 0);
  for (const faction of ['risen', 'warren', 'clockwork', 'army']) {
    const here = new Set(HEARD.filter(([name, , only = faction]) => !weapons.has(name) && only === faction).map(([, event]) => soundFor(event, faction))); // (a mine cart is only ever met in Deepwarren)
    const never = here.has('unwound') ? 1 : 0; // of a boss's three parts the last one does not break, so one of their sounds is never heard
    assert.ok(most([...here]) - never + 2 <= 36 && [...weapons].every((name) => SOUNDS[name].max <= 2), `and all together, with one weapon in hand, there is a ceiling: ${faction}`);
  }
});

test("an archer is heard from its own side, even off the screen, and never in one ear alone", () => {
  const { ctx, sound } = awake();
  const across = (x) => x / 500; // -1 to 1 is what the screen shows
  for (const x of [-900, 0, 250, 5000]) {
    sound.react([{ type: FX.SHOT, kind: 'bonearrow', x, y: 0 }], across);
    ctx.started.at(-1).onended();
  }
  assert.deepEqual(ctx.started.map((s) => s.to.pan.value), [-0.8, 0, 0.5, 0.8]);
  sound.react([{ type: FX.SHOT, kind: 'shortbow', hero: 'hero-1', x: 400, y: 0 }], across);
  assert.equal(ctx.started.at(-1).to.pan, undefined, 'everything else is in the middle');
});

test('changing the volume plays one sound at the new volume, so it can be judged', () => {
  const { ctx, sound } = awake({ volume: 0.5 });
  assert.equal(ctx.started.length, 0, 'not on starting up');
  sound.set({ volume: 0.5, muted: false });
  assert.equal(ctx.started.length, 0, 'nor when nothing changed');
  sound.set({ volume: 0.8, muted: false });
  assert.equal(ctx.started.length, 1);
  sound.set({ volume: 0.8, muted: true });
  assert.equal(ctx.started.length, 1);
});

test('nothing is asked of the browser before the first tap, and nothing piles up while it is not running', () => {
  let opened = 0;
  const ctx = fakeContext('suspended');
  const sound = createSound(() => { opened++; return ctx; });
  sound.set({ volume: 1, muted: false });
  sound.away(true);
  sound.away(false);
  sound.react([HEARD[0][1]]);
  assert.equal(opened, 0);
  sound.tap();
  assert.deepEqual([opened, ctx.resumes], [1, 1]);
  sound.react([HEARD[0][1]]);
  assert.equal(ctx.started.length, 0);
  ctx.state = 'running';
  sound.react([HEARD[0][1]]);
  assert.equal(ctx.started.length, 1);
});

test('sound stops when the page goes away and starts again when it is back', () => {
  const { ctx, sound } = awake();
  sound.away(true);
  assert.equal(ctx.state, 'suspended');
  sound.away(false);
  assert.equal(ctx.resumes, 1);
});

test('a phone that will not carry on with the old audio gets a new one, but only after a second of asking', (t) => {
  let now = 5000;
  t.mock.method(performance, 'now', () => now);
  const opened = [];
  const sound = createSound(() => { const ctx = fakeContext('running'); opened.push(ctx); return ctx; });
  sound.set({ volume: 1, muted: false });
  sound.tap();
  opened[0].state = 'interrupted'; // what an iPhone says after a call, and sometimes for ever after
  sound.tap();
  now += 300;
  sound.tap();
  assert.deepEqual([opened.length, opened[0].resumes], [1, 2]);
  now += 900;
  sound.tap();
  assert.equal(opened.length, 2);
  assert.ok(opened[0].closed);
  sound.react([HEARD[0][1]]);
  assert.equal(opened[1].started.length, 1);
});

// ---- the sounds themselves, by numbers: nobody listens to a test ----

const db = (x) => 20 * Math.log10(x);
/** What a phone's little speaker lets through: everything below 300 Hz fades away. */
function phone(samples) {
  const w = (2 * Math.PI * 300) / RATE;
  const [cos, alpha] = [Math.cos(w), Math.sin(w) / Math.SQRT2];
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  return samples.map((x) => {
    const y = (((1 + cos) / 2) * (x - 2 * x1 + x2) + 2 * cos * y1 - (1 - alpha) * y2) / (1 + alpha);
    [x2, x1, y2, y1] = [x1, x, y1, y];
    return y;
  });
}
/** The loudest tenth of a second, in decibels: about what an ear makes of a short sound. */
function loudness(samples) {
  const span = RATE / 10;
  let sum = 0;
  let most = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i] ** 2 - (i >= span ? samples[i - span] ** 2 : 0);
    most = Math.max(most, sum);
  }
  return db(Math.sqrt(most / span));
}
const peak = (samples) => samples.reduce((most, x) => Math.max(most, Math.abs(x)), 0);

test('every sound is short, whole and starts and ends without a click', () => {
  for (const [name, sound] of Object.entries(SOUNDS)) {
    const samples = render(sound);
    const seconds = samples.length / RATE;
    assert.ok(seconds > 0.05 && seconds < (name === 'toll' ? 5 : 1.5), `${name} lasts ${seconds.toFixed(2)} s`);
    assert.ok(samples.every(Number.isFinite), `${name} is all numbers`);
    assert.ok(Math.abs(peak(samples) - sound.level) < 1e-6 && sound.level < 1, `${name} peaks at its level`);
    assert.ok(Math.abs(samples[0]) < 0.05 && Math.abs(samples.at(-1)) < 0.002, `${name} starts and ends near silence`);
    assert.ok(Math.abs(samples.reduce((a, b) => a + b, 0) / samples.length) < 0.01, `${name} is centred`);
    assert.deepEqual(render(sound), samples, `${name} is the same every time`);
  }
});

test('the sounds are balanced: what is heard most is quietest, and all of it carries on a phone', () => {
  const loud = Object.fromEntries(Object.entries(SOUNDS).map(([name, sound]) => [name, loudness(phone(render(sound)))]));
  const range = (names, least, most) => { for (const n of names) assert.ok(loud[n] >= least && loud[n] <= most, `${n} is ${loud[n].toFixed(1)} dB, wanted ${least} to ${most}`); };
  range(['bow', 'archer', 'axe', 'wand', 'staff', 'censer', 'grace', 'javelin', 'dart', 'harpoon', 'flutter', 'honk', 'chain', 'gong', 'flame', 'squirt', 'shine', 'jar', 'gale', 'lid', 'hit', 'jump', 'dodge', 'coin', 'pocket', 'snatch', 'register', 'tinkle', 'ballista', 'yelp', 'puncture', 'slung'], -36, -27);
  range(['crit', 'kill', 'thump'], -28, -24);
  range(['stamp', 'boulder'], -28, -20);
  range(['treasure', 'chest', 'blessing'], -28, -17);
  range(['hurt', 'boom', 'toll', 'unswung', 'unweighted', 'unwound'], -24, -16);
});

/** How strong one frequency is in it (Goertzel). */
function power(samples, hz) {
  const turn = 2 * Math.cos((2 * Math.PI * hz) / RATE);
  let [a, b] = [0, 0];
  for (const x of samples) [a, b] = [x + turn * a - b, a];
  return a * a + b * b - turn * a * b;
}

test('a struck skeleton has weight behind it, and does not ring like a wooden bar', () => {
  for (const name of ['hit', 'kill']) { // (a critical hit rings on purpose: that is the saucepan)
    const samples = render(SOUNDS[name]);
    const step = RATE / samples.length;
    const powers = Array.from({ length: Math.floor(6000 / step) }, (_, i) => power(samples, i * step));
    const between = (from, to) => powers.slice(Math.ceil(from / step), Math.ceil(to / step)).reduce((sum, x) => sum + x, 0);
    const body = between(20, 800) / between(20, 6000);
    assert.ok(body > 0.3, `${name} has ${Math.round(body * 100)}% of it below 800 Hz`);
    for (let hz = 320; hz < 5000; hz *= 1.03) {
      const note = between(hz / 1.06, hz * 1.06) / between(300, 6000);
      assert.ok(note < 0.2, `${name} has ${Math.round(note * 100)}% of it on one note, at ${Math.round(hz)} Hz`);
    }
  }
});

test('what the ground of a realm does is heard from where it does it', () => {
  for (const name of ['cart', 'stamp', 'boulder']) assert.ok(SOUNDS[name].placed, name);
});

test('a weapon or enemy the sounds have not met still makes the ordinary noise', () => {
  assert.equal(soundFor({ type: FX.SHOT, kind: 'peashooter', hero: 'a' }), 'bow');
  assert.equal(soundFor({ type: FX.SHOT, kind: 'spanner' }), 'archer');
  assert.equal(soundFor({ type: FX.KILL, kind: 'pitboss' }), 'kill');
});

// ---- the menus and the music ----

/** A band that hands over a tune when it is told to, and remembers what it was asked for. */
function band() {
  const asked = [];
  const mix = (name) => new Promise((done) => { asked.push({ name, done: () => done({ buffer: { name }, gain: 0.5 }) }); });
  return { asked, mix };
}
const settle = () => new Promise((done) => { setImmediate(done); });
const tunes = (ctx) => ctx.started.filter((s) => s.loop);

test('menus: a press is heard, also the one that starts the audio, and not when muted', async () => {
  const { ctx, sound } = awake();
  sound.menu('press');
  assert.equal(ctx.started.length, 1);
  sound.menu(null);
  assert.equal(ctx.started.length, 1, 'nothing for nothing');

  const asleep = fakeContext('suspended');
  asleep.resume = async () => { asleep.state = 'running'; };
  const first = createSound(() => asleep);
  first.set({ volume: 1, muted: false });
  first.menu('press'); // before anything was tapped there is nothing to play it on
  first.tap();
  asleep.state = 'suspended';
  first.menu('press');
  await settle();
  assert.equal(asleep.started.length, 1);

  const quiet = awake({ muted: true });
  quiet.sound.menu('press');
  assert.equal(quiet.ctx.started.length, 0);
});

test('music: a tune is mixed once, goes round for as long as it is wanted, and makes way for the next when that is ready', async () => {
  const { asked, mix } = band();
  const { ctx, sound } = awake({}, mix);
  for (let i = 0; i < 5; i++) sound.music('camp');
  assert.deepEqual(asked.map((a) => a.name), ['camp']);
  assert.equal(tunes(ctx).length, 0);
  asked[0].done();
  await settle();
  for (let i = 0; i < 5; i++) sound.music('camp');
  const [camp] = tunes(ctx);
  assert.equal(tunes(ctx).length, 1);
  assert.equal(camp.buffer.name, 'camp');

  sound.music('risen');
  assert.equal(camp.stopped, undefined, 'the camp plays on while the other is got ready');
  asked[1].done();
  await settle();
  sound.music('risen');
  assert.ok(camp.stopped > 0, 'then it fades');
  assert.equal(tunes(ctx).at(-1).buffer.name, 'risen');
  sound.music('camp');
  assert.deepEqual(asked.map((a) => a.name), ['camp', 'risen'], 'the camp is still known by heart');
  sound.music('nobody has written this one');
  assert.equal(asked.length, 2);
  assert.ok(tunes(ctx).at(-1).stopped > 0);
});

test('music: a pause hushes it where it is, mute stops it, and there is none before the first tap', async () => {
  const { asked, mix } = band();
  const { ctx, sound } = awake({}, mix);
  sound.music('risen');
  asked[0].done();
  await settle();
  sound.music('risen');
  const [tune] = tunes(ctx);
  assert.equal(tune.to.gain.value, 0.5);
  sound.music('risen', true);
  assert.equal(tune.to.gain.value, 0);
  assert.equal(tune.stopped, undefined);
  sound.music('risen');
  assert.equal(tune.to.gain.value, 0.5);
  sound.set({ volume: 1, music: 0.7, muted: true });
  sound.music('risen');
  assert.ok(tune.stopped >= 0);
  sound.set({ volume: 1, music: 0.7, muted: false });
  sound.music('risen');
  assert.equal(tunes(ctx).length, 2, 'and unmuting starts it again');

  const early = band();
  const untapped = createSound(() => fakeContext(), early.mix);
  untapped.set({ volume: 1, music: 0.7, muted: false });
  untapped.music('camp');
  assert.equal(early.asked.length, 0);
});

test('music: it has a volume of its own, down to none, which leaves everything else as loud as it was', async () => {
  const { asked, mix } = band();
  const { ctx, sound } = awake({ music: 0 }, mix);
  sound.music('camp');
  assert.equal(asked.length, 0, 'nothing is got ready that nobody wants to hear');
  sound.set({ volume: 1, music: 0.7, muted: false });
  sound.music('camp');
  asked[0].done();
  await settle();
  sound.music('camp');
  const [tune] = tunes(ctx);
  assert.equal(tune.to.gain.value, 0.5, 'where it starts out, a tune is as loud as it was written');
  sound.set({ volume: 1, music: 0.35, muted: false });
  sound.music('camp');
  assert.equal(tune.to.gain.value, 0.125);
  sound.set({ volume: 1, music: 1, muted: false });
  sound.music('camp');
  assert.ok(tune.to.gain.value > 0.9);
  assert.equal(ctx.started.length, 1, 'the tune is the answer: no arrow');
  sound.set({ volume: 1, music: 0, muted: false });
  sound.music('camp');
  assert.ok(tune.stopped >= 0);
  sound.menu('press');
  assert.equal(ctx.started.length, 2, 'the menus are still heard');
});

test('music: turned up or down while the game is paused, it is heard for a moment, to judge it by', async (t) => {
  let now = 1000;
  t.mock.method(performance, 'now', () => now);
  const { asked, mix } = band();
  const { ctx, sound } = awake({}, mix);
  sound.music('risen');
  asked[0].done();
  await settle();
  sound.music('risen', true);
  const { gain } = tunes(ctx)[0].to;
  assert.equal(gain.value, 0, 'paused');
  sound.set({ volume: 0.5, music: 0.7, muted: false });
  sound.music('risen', true);
  assert.equal(gain.value, 0, 'the volume of everything has its arrow');
  sound.set({ volume: 0.5, music: 0.35, muted: false });
  sound.music('risen', true);
  assert.equal(gain.value, 0.125);
  now += 10000;
  sound.music('risen', true);
  assert.equal(gain.value, 0);
});

test('music: a band that cannot play leaves the game without music, and does not ask again every frame', async (t) => {
  const warned = t.mock.method(console, 'warn', () => {});
  let asked = 0;
  const { ctx, sound } = awake({}, async () => { asked++; throw new Error('no'); });
  for (let i = 0; i < 3; i++) { sound.music('camp'); await settle(); }
  assert.equal(asked, 1);
  assert.equal(warned.mock.callCount(), 1, 'and says so');
  assert.equal(tunes(ctx).length, 0);
  sound.menu('press');
  assert.equal(ctx.started.length, 1);
});
