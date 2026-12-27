// Plays the sounds of a fight from the events in each ViewState. Browser only, but for the test: it is handed the
// audio to play on. The sounds are data (sounds.js), made into samples once, at the first tap (synth.js).
import { SOUNDS, soundFor } from './sounds.js';
import { RATE, render } from './synth.js';
import { FX } from '../shared/contracts.js';
import { clamp } from '../shared/math.js';

const GAIN = 1.8; // from the levels in sounds.js to a comfortable phone; the limiter takes care of the peaks
const TRIM = 0.85; // the limiter lets the first edge of a big moment through: this leaves it room
const THEIRS = 0.4; // how loud another player's hero is, against one's own
const PRIVATE = new Set([FX.JUMP, FX.DODGE, FX.HERO_HURT]); // and what is not heard of them: it would be taken for one's own
const STUCK_MS = 1000; // an iPhone can leave audio stopped for good after a call or a trip to another app

/** @param {() => AudioContext} open */
export function createSound(open = () => new AudioContext()) {
  let ctx = null; // none until the first tap: a browser would refuse to start it
  let out = null;
  let buffers = null;
  let playing = {}; // how many of each sound
  let level = null;
  let seen = null;
  let asked = 0; // when it was first asked to start and did not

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
    buffers ||= Object.fromEntries(Object.entries(SOUNDS).map(([name, sound]) => {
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
    const { max, vary = 0.08, placed } = SOUNDS[name];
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
    /** How loud. A change is answered with one arrow at the new volume. */
    set({ volume, muted }) {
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
