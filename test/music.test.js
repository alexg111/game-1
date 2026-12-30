// The tunes, as data: whole bars, every note one an instrument can play, a tune for everywhere there is to be, and the
// sounds of the menus. The room it is all played in is the browser's; test/e2e/sound.mjs listens to that.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TUNES, notesOf } from '../src/audio/music.js';
import { VOICES, perform } from '../src/audio/band.js';
import { MENU, changed, pressed } from '../src/audio/menu.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { RATE, render } from '../src/audio/synth.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { BASES } from '../src/data/items.js';
import { generateItem } from '../src/game/items.js';
import { applyMissionResult, equip, newSave, rankUpTalent, sell, setSound, unequip } from '../src/game/save.js';
import { TALENT_TREES } from '../src/data/talents.js';
import { createRng } from '../src/shared/rng.js';

test('music: the camp has a tune, and so has every faction there is a mission against', () => {
  assert.ok(TUNES.camp);
  for (const { id, faction } of Object.values(MISSIONS)) assert.ok(TUNES[faction], `${id}: nothing to play for ${faction}`);
});

test('music: every line fills its bars, and fits the chords it goes over', () => {
  for (const [name, { bar, form, voices, sections }] of Object.entries(TUNES)) {
    for (const s of form.split(' ')) assert.ok(sections[s], `${name}: no section ${s}`);
    for (const [s, { chords, ...lines }] of Object.entries(sections)) {
      const bars = chords.split(' ').length;
      for (const [voice, line] of Object.entries(lines)) {
        assert.ok(voices[voice] && VOICES[voices[voice].on || voice], `${name} ${s}: who is ${voice}?`);
        const written = line.split('|').map((b) => b.trim().split(/\s+/));
        written.forEach((b, i) => assert.equal(b.length, bar, `${name} ${s} ${voice}, bar ${i + 1}: ${b.join(' ')}`));
        assert.equal(bars % written.length, 0, `${name} ${s} ${voice}: ${written.length} bars over ${bars}`);
      }
    }
  }
});

test('music: a chord is read as the notes it is made of, and a held note lasts', () => {
  const tune = {
    step: 0.5, bar: 4, form: 'A A', voices: { bass: { level: 1, low: 'c2' }, squeeze: { level: 1, low: 'c4' }, drum: { level: 1 } },
    sections: { A: { chords: 'Dm G7', bass: '1 - . 5', squeeze: '. 135 . . | f#4 - - .', drum: 'x . . .' } },
  };
  const { seconds, notes } = notesOf(tune);
  assert.equal(seconds, 8);
  const near = (at) => (n) => Math.abs(n.at - at) < 0.02;
  const keys = (voice, at) => notes.filter((n) => n.voice === voice && near(at)(n)).map((n) => n.key).sort((a, b) => a - b);
  assert.deepEqual(keys('bass', 0), [38], 'D, the first at or over c2');
  assert.deepEqual(keys('bass', 1.5), [45]);
  assert.deepEqual(keys('squeeze', 0.5), [62, 65, 69], 'D minor: D, F, A');
  assert.deepEqual(keys('squeeze', 2), [66]);
  assert.deepEqual(keys('bass', 2), [43], 'G under the second bar');
  assert.deepEqual(keys('bass', 4), [38], 'and round again');
  assert.equal(notes.find((n) => n.voice === 'bass').length, 1, 'held for two steps');
  assert.equal(notes.filter((n) => n.voice === 'drum').length, 4);
});

test('music: each tune is most of a minute or more, all of it can be played, and it is the same every time', () => {
  for (const [name, tune] of Object.entries(TUNES)) {
    const { seconds, notes } = notesOf(tune);
    assert.ok(seconds > 45 && seconds < 90, `${name} lasts ${seconds.toFixed(0)} s`);
    assert.ok(notes.length > 150 && notes.length < 1500, `${name} has ${notes.length} notes`);
    for (const n of notes) {
      assert.ok(n.at >= 0 && n.at < seconds && n.length > 0 && n.loud > 0 && n.loud < 1.5, `${name}: ${JSON.stringify(n)}`);
      assert.ok(n.key === null || (n.key >= 28 && n.key <= 96), `${name}: ${n.voice} cannot play ${n.key}`);
    }
    assert.deepEqual(notesOf(tune), { seconds, notes });
  }
});

test('music: every instrument is whole, and starts and ends without a click', () => {
  for (const [name, { layers }] of Object.entries(VOICES)) {
    const samples = render({ level: 0.5, layers: layers(262) });
    assert.ok(samples.length / RATE < 5 && samples.every(Number.isFinite), name);
    assert.ok(Math.abs(samples[0]) < 0.05 && Math.abs(samples.at(-1)) < 0.005, name);
  }
});

test('music: what is written is what is heard: the note, when, from which side, and for how long', () => {
  const rate = 22050;
  const tune = { step: 0.5, bar: 4, form: 'A', voices: { squeeze: { level: 1, side: -1 } }, sections: { A: { chords: 'Am', squeeze: '. a4 - .' } } };
  const playing = perform(tune, notesOf(tune));
  let result;
  do result = playing.next(); while (!result.done);
  const [left, right] = result.value;
  const strength = (hz, from, to) => { let [re, im] = [0, 0]; for (let i = Math.round(from * rate); i < to * rate; i++) { re += left[i] * Math.cos((2 * Math.PI * hz * i) / rate); im += left[i] * Math.sin((2 * Math.PI * hz * i) / rate); } return Math.hypot(re, im); };
  const most = (samples, from, to) => samples.subarray(from * rate, to * rate).reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  assert.ok(strength(440, 0.7, 1.3) > 10 * strength(466.2, 0.7, 1.3) && strength(440, 0.7, 1.3) > 10 * strength(415.3, 0.7, 1.3), 'an A');
  assert.equal(most(left, 0, 0.48), 0, 'not before its time');
  assert.ok(most(left, 0.6, 1.4) > 0.1);
  assert.ok(most(left, 2, 4) < 0.002, 'and let go');
  assert.ok(most(right, 0, 4) < 1e-6, 'on the left alone');
});

test('menus: every sound is short, quiet, and not one of the fight', () => {
  for (const [name, sound] of Object.entries(MENU)) {
    assert.ok(!SOUNDS[name], `${name} is taken`);
    const samples = render(sound);
    assert.ok(samples.length / RATE < 1.5 && samples.every(Number.isFinite) && sound.level <= 0.3, name);
    assert.ok(Math.abs(samples[0]) < 0.05 && Math.abs(samples.at(-1)) < 0.002, name);
  }
});

test('menus: a press sounds like what was pressed', () => {
  assert.equal(pressed({ action: 'resume' }), 'press');
  assert.equal(pressed({}), 'press');
  assert.equal(pressed({ tab: 'loadout' }), 'page');
  assert.equal(pressed({ action: 'pick-mission' }), 'page');
  assert.equal(pressed({ action: 'start-mission' }), 'setoff');
  assert.equal(pressed({ action: 'again' }), 'setoff');
  assert.equal(pressed({ action: 'buy' }, true), 'refuse');
  assert.equal(pressed({ action: 'start-mission' }, true), 'refuse');
  assert.equal(pressed({ action: 'mute' }), null, 'the volume has a sound of its own');
  for (const s of ['press', 'page', 'setoff', 'refuse']) assert.ok(MENU[s], s);
});

test('menus: putting something on, trading and learning are heard when they have happened, however it was asked for', () => {
  const rng = createRng(3);
  const items = [generateItem({ ilvl: 1, classId: 'fletcher', rng, slot: 'helm', rarity: 1, base: BASES.find((b) => b.slot === 'helm').id })];
  const got = applyMissionResult(newSave({ seed: 1 }), { missionId: 'barrowfields-1', state: 'complete', time: 9, kills: 9, gold: 100, xp: 1200, downs: 0, score: 1, stars: 1, items, fervorPeak: 1 }, []);
  const { save } = got;
  const { uid } = save.stash.at(-1);
  const on = equip(save, uid).save;
  assert.equal(changed(save, on), 'wear');
  assert.equal(changed(on, unequip(on, 'helm').save), 'wear');
  assert.equal(changed(save, sell(save, uid).save), 'coins');
  const learned = rankUpTalent(save, TALENT_TREES.fletcher[0].talents[0].id);
  assert.ok(learned.ok);
  assert.equal(changed(save, learned.save), 'learn');
  assert.equal(changed(save, setSound(save, { volume: 0.2 }).save), null);
  for (const s of ['wear', 'coins', 'learn']) assert.ok(MENU[s], s);
});
