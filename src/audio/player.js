// Plays the sounds of a fight from the events in each ViewState, those of the menus, and the music. Browser only, but for the
// test: it is handed the audio to play on. The sounds are data (sounds.js, menu.js), made into samples once, at the first tap
// (synth.js); a tune is mixed when it is first wanted (band.js).
import { mix as mixTune } from './band.js';
import { MENU } from './menu.js';
import { TUNES } from './music.js';
import { SOUNDS, soundFor } from './sounds.js';
import { RATE, render } from './synth.js';
import { FX } from '../shared/contracts.js';
import { clamp } from '../shared/math.js';

const GAIN = 1.8; // from the levels in sounds.js to a comfortable phone; the limiter takes care of the peaks
const TRIM = 0.85; // the limiter lets the first edge of a big moment through: this leaves it room
const THEIRS = 0.4; // how loud another player's hero is, against one's own
const PRIVATE = new Set([FX.JUMP, FX.DODGE, FX.HERO_HURT]); // and what is not heard of them: it would be taken for one's own
const ALL = { ...SOUNDS, ...MENU };
const USUAL = 0.7; // where the music's own volume starts out: there a tune is as loud as music.js says
const TRY_MS = 3000; // changed while the game is paused, the music is heard for this long
const STUCK_MS = 1000; // an iPhone can leave audio stopped for good after a call or a trip to another app

/**
 * @param {() => AudioContext} open
 * @param {typeof mixTune} mix
 */
export function createSound(open = () => new AudioContext(), mix = mixTune) {
  let ctx = null; // none until the first tap: a browser would refuse to start it
  let out = null;
  let buffers = null;
  let playing = {}; // how many of each sound
  let level = null;
  let share = null; // the music's own volume
  let tried = -Infinity; // when that was last changed
  let seen = null;
  let asked = 0; // when it was first asked to start and did not
  const mixed = {}; // name of a tune -> what the band made of it; null until it has, and if it could not
  let tune = null; // the one that is playing: { name, source, volume, loud }

  function start() {
    if (ctx) ctx.close().catch(() => {});
    ctx = open();
    const limiter = ctx.createDynamicsCompressor(); // a busy moment is held down instead of crackling
    Object.entries({ threshold: -14, knee: 6, ratio: 20, attack: 0, release: 0.15 }).forEach(([k, v]) => { limiter[k].value = v; });
    const trim = ctx.createGain();
    trim.gain.value = TRIM;
    limiter.connect(trim);
    trim.connect(ctx.destination);
    out = ctx.createGain();
    out.gain.value = level * GAIN;
    out.connect(limiter);
    playing = {};
    tune = null;
    buffers ||= Object.fromEntries(Object.entries(ALL).map(([name, sound]) => {
      const samples = render(sound);
      const buffer = ctx.createBuffer(1, samples.length, RATE);
      buffer.copyToChannel(samples, 0);
      return [name, buffer];
    }));
  }

  function resume() {
    asked ||= performance.now();
    ctx.resume().catch(() => {});
  }

  function play(name, wait = 0, side = 0, loud = 1) {
    const { max, vary = 0.08, placed } = ALL[name];
    if (!level || !ctx || ctx.state !== 'running' || playing[name] >= max) return;
    const count = playing;
    count[name] = (count[name] || 0) + 1;
    const source = ctx.createBufferSource();
    source.buffer = buffers[name];
    source.playbackRate.value = 1 + (Math.random() * 2 - 1) * vary; // no two arrows quite alike
    source.onended = () => { count[name]--; };
    let to = out;
    if (loud !== 1) {
      to = ctx.createGain();
      to.gain.value = loud;
      to.connect(out);
    }
    if (placed) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = clamp(side, -0.8, 0.8); // never all in one ear: a hand may be over that end of the phone
      pan.connect(to);
      to = pan;
    }
    source.connect(to);
    source.start(ctx.currentTime + wait);
  }

  /** Turn the tune up or down over about three times `time` seconds. */
  const fade = (loud, time) => { tune.loud = loud; tune.volume.gain.setTargetAtTime(loud, ctx.currentTime, time); };

  /** The tune that is playing makes way for another, or for none. */
  function change(name) {
    if (tune) {
      fade(0, 0.3);
      tune.source.stop(ctx.currentTime + 2);
      tune = null;
    }
    if (!name) return;
    const { buffer, seconds } = mixed[name];
    const [source, volume] = [ctx.createBufferSource(), ctx.createGain()];
    source.buffer = buffer;
    source.loop = true;
    source.loopEnd = seconds;
    volume.gain.value = 0;
    source.connect(volume);
    volume.connect(out);
    source.start(ctx.currentTime);
    tune = { name, source, volume, loud: 0 };
  }

  return {
    /**
     * Play what a frame brought. The same frame drawn again, as while paused, is not heard again.
     * @param {(x:number) => number} [across]  where a world x is on the screen: -1 its left edge, 1 its right
     * @param {string} [faction]  whose mission it is
     * @param {string} [me]  the hero whose screen it is, in a party
     */
    react(events, across = () => 0, faction, me) {
      if (!events || events === seen) return;
      seen = events;
      const heard = {};
      for (const event of events) {
        const theirs = me !== undefined && event.hero !== undefined && event.hero !== me;
        const name = theirs && PRIVATE.has(event.type) ? null : soundFor(event, faction);
        if (!name) continue;
        heard[name] = (heard[name] || 0) + 1;
        play(name, (heard[name] - 1) * 0.03, across(event.x), theirs ? THEIRS : 1); // several at once land one after another, not as one louder one
      }
    },
    /** Play one of the menus' sounds, or none. The press that wakes the audio up is heard as soon as it is awake. */
    menu(name) {
      if (!ctx || !name) return;
      if (ctx.state === 'running') play(name);
      else ctx.resume().then(() => play(name), () => {});
    },
    /**
     * Which tune there should be: call it every frame. The last one plays on until this one is ready.
     * @param {string|null} name  in TUNES
     * @param {boolean} [hushed]  not a sound for now, but it does not lose its place; somebody setting its volume hears it all the same
     */
    music(name, hushed = false) {
      if (!ctx || ctx.state !== 'running') return;
      const wanted = level && share && TUNES[name] ? name : null;
      if (wanted && mixed[wanted] === undefined) {
        for (const old of Object.keys(mixed)) if (old !== 'camp' && old !== (tune && tune.name)) delete mixed[old]; // some ten megabytes each
        mixed[wanted] = null;
        mix(wanted).then((made) => { mixed[wanted] = made; }, (error) => console.warn('No music:', error)); // and the game goes on without
      }
      if (wanted !== (tune && tune.name) && (!wanted || mixed[wanted])) change(wanted);
      if (!tune) return;
      const loud = hushed && performance.now() - tried > TRY_MS ? 0 : mixed[tune.name].gain * (share / USUAL) ** 2;
      if (loud !== tune.loud) fade(loud, hushed ? 0.1 : 0.4);
    },
    /** How loud everything is, and how much of that the music gets. A change of the first is answered with one arrow at the new volume. */
    set({ volume, music, muted }) {
      if (share !== null && music !== share) tried = performance.now();
      share = music;
      const before = level;
      level = muted ? 0 : volume * volume; // ears judge loudness by ratio: this makes half way sound like half
      if (out) out.gain.value = level * GAIN;
      if (before !== null && level !== before) play('bow');
    },
    /** Call on every tap and key press: the only moments a browser lets sound start. */
    tap() {
      if (ctx && ctx.state === 'running') { asked = 0; return; }
      if (!ctx || (asked && performance.now() - asked > STUCK_MS)) { start(); asked = 0; }
      if (ctx.state !== 'running') resume();
    },
    /** The page went out of sight, or came back. */
    away(hidden) {
      if (!ctx) return;
      if (hidden) ctx.suspend().catch(() => {});
      else resume();
    },
  };
}
