// What is heard of the others in a party: their weapons, further off, and not what would be taken for one's own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSound } from '../src/audio/player.js';
import { FX } from '../src/shared/contracts.js';

function listen(events, me) {
  const started = [];
  const node = (more) => ({ ...more, to: null, connect(to) { this.to = to; } });
  const ctx = {
    state: 'running', currentTime: 0, destination: node(),
    createGain: () => node({ gain: { value: 1 } }),
    createDynamicsCompressor: () => node({ threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} }),
    createStereoPanner: () => node({ pan: { value: 0 } }),
    createBuffer: () => ({ copyToChannel() {} }),
    createBufferSource: () => node({ playbackRate: { value: 1 }, start() { started.push(this); } }),
  };
  const sound = createSound(() => ctx);
  sound.set({ volume: 1, muted: false });
  sound.tap();
  sound.react(events, () => 0, 'risen', me);
  /** How loud each sound is, all the way to the ear. */
  return started.map((source) => { let loud = 1; for (let n = source.to; n && n !== ctx.destination; n = n.to) if (n.gain) loud *= n.gain.value; return loud; });
}
const shot = (hero) => ({ type: FX.SHOT, kind: 'shortbow', x: 0, y: 0, hero });

test('sound: another hero\'s shot is quieter than one\'s own, and alone nothing is', () => {
  const [mine] = listen([shot('h1')], 'h1');
  const [theirs] = listen([shot('h2')], 'h1');
  const [alone] = listen([shot('hero-1')]);
  assert.ok(theirs > 0 && theirs < mine * 0.6);
  assert.equal(alone, mine);
});

test('sound: nobody hears the others jump, dodge or get hurt', () => {
  const events = [FX.JUMP, FX.DODGE, FX.HERO_HURT].map((type) => ({ type, x: 0, y: 0, hero: 'h2' }));
  assert.equal(listen(events, 'h1').length, 0);
  assert.equal(listen(events, 'h2').length, 3);
});
