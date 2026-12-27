// The relay's rules, without a relay: who is in a room, who runs the horde, and what is passed on to whom.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_TEXT, QUIET_MS, SEATS, createRoom } from '../relay/room.js';

/** A room with a clock, and people in it who write down what they are told. */
function room() {
  const it = createRoom();
  let now = 1000;
  const people = {};
  return {
    it,
    wait(ms) { now += ms; },
    enter(id) {
      const socket = { got: [], closed: null, send(text) { this.got.push(text); }, close(code) { this.closed = code; } };
      const ok = it.enter(id, socket, now);
      if (ok) people[id] = socket;
      return { ok, socket };
    },
    say(id, text) { it.hear(id, typeof text === 'string' ? text : JSON.stringify(text), now); },
    leave(id, socket = people[id]) { it.leave(id, socket, now); },
    /** The last word this one has had from the relay itself. */
    word: (id) => JSON.parse(people[id].got.filter((text) => text.startsWith('{')).at(-1)),
    /** What has been passed on to this one. */
    got: (id) => people[id].got.filter((text) => !text.startsWith('{')),
  };
}

test('relay: what one says goes to every other, with a name on it, and not back', () => {
  const r = room();
  for (const id of ['aaaaaaaa', 'bbbbbbbb', 'cccccccc']) r.enter(id);
  r.say('aaaaaaaa', '=hello');
  assert.deepEqual(r.got('aaaaaaaa'), []);
  assert.deepEqual(r.got('bbbbbbbb'), ['aaaaaaaa=hello']);
  assert.deepEqual(r.got('cccccccc'), ['aaaaaaaa=hello']);
});

test('relay: everybody hears who is there, whenever that changes', () => {
  const r = room();
  r.enter('aaaaaaaa');
  assert.deepEqual(r.word('aaaaaaaa'), { all: ['aaaaaaaa'], in: [], run: null, host: null });
  r.enter('bbbbbbbb');
  assert.deepEqual(r.word('aaaaaaaa').all, ['aaaaaaaa', 'bbbbbbbb']);
  assert.deepEqual(r.word('bbbbbbbb').all, ['aaaaaaaa', 'bbbbbbbb']);
  r.leave('aaaaaaaa');
  assert.deepEqual(r.word('bbbbbbbb').all, ['bbbbbbbb']);
});

test('relay: four seats; a fifth is turned away, and one who comes back on a new line gets their own seat', () => {
  const r = room();
  const ids = ['aaaaaaaa', 'bbbbbbbb', 'cccccccc', 'dddddddd'];
  assert.equal(ids.length, SEATS);
  const first = ids.map((id) => r.enter(id));
  assert.ok(first.every(({ ok }) => ok));
  assert.equal(r.enter('eeeeeeee').ok, false);
  assert.equal(r.word('aaaaaaaa').all.length, SEATS);
  assert.equal(r.enter('bbbbbbbb').ok, true);
  assert.notEqual(first[1].socket.closed, null, 'the old line is hung up');
  r.leave('bbbbbbbb', first[1].socket); // and its end is no news
  assert.deepEqual([...r.word('aaaaaaaa').all].sort(), ids);
});

test('relay: whoever sets off first runs the horde; the others follow', () => {
  const r = room();
  for (const id of ['aaaaaaaa', 'bbbbbbbb', 'cccccccc']) r.enter(id);
  r.say('bbbbbbbb', { in: 'run-1' });
  assert.deepEqual(r.word('aaaaaaaa'), { all: ['aaaaaaaa', 'bbbbbbbb', 'cccccccc'], in: ['bbbbbbbb'], run: 'run-1', host: 'bbbbbbbb' });
  r.say('aaaaaaaa', { in: 'run-1' });
  assert.deepEqual(r.word('cccccccc').in, ['bbbbbbbb', 'aaaaaaaa']);
  assert.equal(r.word('cccccccc').host, 'bbbbbbbb');
});

test('relay: two who set off at the same moment: the first counts, and the other is told so', () => {
  const r = room();
  for (const id of ['aaaaaaaa', 'bbbbbbbb']) r.enter(id);
  r.say('aaaaaaaa', { in: 'run-1' });
  r.say('bbbbbbbb', { in: 'run-2' });
  assert.deepEqual(r.word('bbbbbbbb'), { all: ['aaaaaaaa', 'bbbbbbbb'], in: ['aaaaaaaa'], run: 'run-1', host: 'aaaaaaaa' });
});

test('relay: when the host leaves the run or the room, the one longest in it takes over; when the last has left there is no run', () => {
  const r = room();
  for (const id of ['aaaaaaaa', 'bbbbbbbb', 'cccccccc']) { r.enter(id); r.say(id, { in: 'run-1' }); }
  r.say('aaaaaaaa', { in: null });
  assert.equal(r.word('aaaaaaaa').host, 'bbbbbbbb');
  assert.deepEqual(r.word('aaaaaaaa').in, ['bbbbbbbb', 'cccccccc']);
  r.leave('bbbbbbbb');
  assert.equal(r.word('aaaaaaaa').host, 'cccccccc');
  r.say('aaaaaaaa', { in: 'run-1' });
  assert.equal(r.word('aaaaaaaa').host, 'cccccccc', 'coming back does not take it off anybody');
  r.leave('cccccccc');
  assert.equal(r.word('aaaaaaaa').host, 'aaaaaaaa');
  r.say('aaaaaaaa', { in: null });
  assert.deepEqual(r.word('aaaaaaaa'), { all: ['aaaaaaaa'], in: [], run: null, host: null });
});

test('relay: a host who goes quiet is out of the run as soon as anybody else in it speaks up', () => {
  const r = room();
  for (const id of ['aaaaaaaa', 'bbbbbbbb']) { r.enter(id); r.say(id, { in: 'run-1' }); }
  r.wait(QUIET_MS - 100);
  r.say('bbbbbbbb', '=state');
  assert.equal(r.word('bbbbbbbb').host, 'aaaaaaaa', 'not at the first hiccup');
  r.wait(200);
  r.say('bbbbbbbb', '=state');
  assert.equal(r.word('bbbbbbbb').host, 'bbbbbbbb');
  assert.deepEqual(r.word('bbbbbbbb').in, ['bbbbbbbb']);
  assert.deepEqual(r.word('bbbbbbbb').all, ['aaaaaaaa', 'bbbbbbbb'], 'but still in the room');
  r.say('aaaaaaaa', { in: 'run-1' });
  assert.deepEqual(r.word('aaaaaaaa').in, ['bbbbbbbb', 'aaaaaaaa']);
  assert.equal(r.word('aaaaaaaa').host, 'bbbbbbbb');
});

test('relay: somebody who sits in the camp saying nothing is not thrown out of anything', () => {
  const r = room();
  for (const id of ['aaaaaaaa', 'bbbbbbbb']) r.enter(id);
  r.say('aaaaaaaa', { in: 'run-1' });
  r.wait(60000);
  r.say('aaaaaaaa', '=state');
  assert.deepEqual(r.word('bbbbbbbb').all, ['aaaaaaaa', 'bbbbbbbb']);
  assert.equal(r.word('bbbbbbbb').host, 'aaaaaaaa');
});

test('relay: a room that has lost its memory gets it back from the first who claims the run', () => {
  const r = room(); // the same people, on new lines
  for (const id of ['aaaaaaaa', 'bbbbbbbb']) r.enter(id);
  r.say('bbbbbbbb', { in: 'run-1' });
  r.say('aaaaaaaa', { in: 'run-1' });
  assert.equal(r.word('aaaaaaaa').host, 'bbbbbbbb');
  assert.deepEqual(r.word('aaaaaaaa').in, ['bbbbbbbb', 'aaaaaaaa']);
});

test('relay: a room that has slept puts everybody back before it says a word', () => {
  const it = createRoom();
  const got = [];
  const socket = (id) => ({ send: (text) => got.push([id, JSON.parse(text).all.length]), close() {} });
  it.restore([['aaaaaaaa', socket('aaaaaaaa')], ['bbbbbbbb', socket('bbbbbbbb')], ['cccccccc', socket('cccccccc')]], 5000);
  assert.deepEqual(got, [['aaaaaaaa', 3], ['bbbbbbbb', 3], ['cccccccc', 3]], 'one word each, and nobody missing from it');
  it.hear('aaaaaaaa', '{"in":"run-1"}', 5001);
  assert.equal(got.length, 6);
});

test('relay: nonsense, strangers, giants and floods go nowhere', () => {
  const r = room();
  for (const id of ['aaaaaaaa', 'bbbbbbbb']) r.enter(id);
  for (const text of ['{', '{}', '{"in":5}', '{"in":{}}', JSON.stringify({ in: 'x'.repeat(5000) }), '']) r.say('aaaaaaaa', text);
  assert.equal(r.word('bbbbbbbb').run, null);
  r.say('zzzzzzzz', '=who is this');
  r.say('aaaaaaaa', `=${'x'.repeat(MAX_TEXT)}`);
  assert.deepEqual(r.got('bbbbbbbb'), []);
  for (let i = 0; i < 1000; i++) r.say('aaaaaaaa', '=again');
  assert.ok(r.got('bbbbbbbb').length < 400, `a flood is thinned: ${r.got('bbbbbbbb').length}`);
  r.wait(1000);
  r.say('aaaaaaaa', '=sorry');
  assert.equal(r.got('bbbbbbbb').at(-1), 'aaaaaaaa=sorry', 'and forgiven');
});

test('relay: a line that breaks while it is being spoken to does not stop the others from hearing', () => {
  const r = room();
  r.enter('aaaaaaaa');
  r.enter('bbbbbbbb').socket.send = () => { throw new Error('gone'); };
  r.enter('cccccccc');
  r.say('aaaaaaaa', '=still here');
  assert.deepEqual(r.got('cccccccc'), ['aaaaaaaa=still here']);
});
