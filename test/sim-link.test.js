// The loopback link: latest-state-wins, rate limited, optionally late and lossy, always deterministic.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLoopbackHub } from '../src/link/loopback.js';
import { DT } from '../src/shared/contracts.js';

/** Publish a counter from `a` every tick and record what `b` sees. Returns [{tick, n, seq}] for every newly seen state. */
function runCounter(options, ticks = 600) {
  const hub = createLoopbackHub(options);
  const a = hub.join('a');
  const b = hub.join('b');
  const seen = [];
  let lastSeq = 0;
  for (let tick = 0; tick < ticks; tick++) {
    a.publish({ n: tick });
    hub.step(DT);
    const got = b.peers().get('a');
    if (got && got.seq !== lastSeq) {
      seen.push({ tick, n: got.state.n, seq: got.seq });
      lastSeq = got.seq;
    }
  }
  return seen;
}

test('link: with the default settings a published state arrives on the same hub step', () => {
  const hub = createLoopbackHub();
  const a = hub.join('a');
  const b = hub.join('b');
  assert.equal(b.peers().size, 0, 'nothing has been delivered yet');
  a.publish({ hello: 1 });
  hub.step(DT);
  const got = b.peers().get('a');
  assert.deepEqual(got.state, { hello: 1 });
  assert.equal(got.seq, 1);
  assert.equal(got.age, 0);
  assert.equal(a.peers().has('a'), false, 'an endpoint never sees itself');
  hub.step(DT);
  assert.ok(Math.abs(b.peers().get('a').age - DT) < 1e-9, 'age counts up from delivery');
});

test('link: states are deep-copied, once per receiver', () => {
  const hub = createLoopbackHub();
  const a = hub.join('a');
  const b = hub.join('b');
  const c = hub.join('c');
  const state = { list: [{ v: 1 }], nested: { deep: { x: 1 } } };
  a.publish(state);
  hub.step(DT);
  const atB = b.peers().get('a').state;
  const atC = c.peers().get('a').state;
  assert.deepEqual(atB, state);
  assert.notEqual(atB, state);
  assert.notEqual(atB.list[0], state.list[0]);
  assert.notEqual(atB, atC, 'receivers do not share a copy');
  state.list[0].v = 99; // the sender keeps mutating its own object
  atB.nested.deep.x = 42; // a receiver scribbles on its copy
  assert.equal(b.peers().get('a').state.list[0].v, 1);
  assert.equal(atC.nested.deep.x, 1);
});

test('link: sends at most rateHz states a second, always the newest', () => {
  const seen = runCounter({ rateHz: 15 }, 600); // ten seconds at 60 ticks a second
  assert.ok(seen.length >= 149 && seen.length <= 151, `about 150 states in 10 s, got ${seen.length}`);
  for (let i = 1; i < seen.length; i++) {
    assert.equal(seen[i].seq, seen[i - 1].seq + 1, 'sequence numbers count sends');
    assert.equal(seen[i].tick - seen[i - 1].tick, 4, 'one send every fourth tick');
    assert.equal(seen[i].n, seen[i].tick, 'the state sent is the one published that tick');
  }
});

test('link: delay holds every state back by delayMs', () => {
  const seen = runCounter({ rateHz: 60, delayMs: 150 }, 120);
  assert.ok(seen.length > 100);
  for (const s of seen) assert.equal(s.tick - s.n, 9, '150 ms is nine ticks');
});

test('link: jitter can reorder states in flight, and an older state never replaces a newer one', () => {
  const seen = runCounter({ rateHz: 60, delayMs: 50, jitterMs: 80, seed: 5 }, 600);
  assert.ok(seen.length < 600, 'some states were overtaken and dropped');
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i].seq > seen[i - 1].seq);
  for (const s of seen) {
    const late = s.tick - s.n;
    assert.ok(late >= 3 && late <= 8, `between 50 and 130 ms late, got ${late} ticks`);
  }
});

test('link: loss drops about the configured share of states', () => {
  const seen = runCounter({ rateHz: 60, loss: 0.2, seed: 3 }, 6000);
  const lost = 1 - seen.length / 6000;
  assert.ok(lost > 0.17 && lost < 0.23, `about 20% lost, got ${(lost * 100).toFixed(1)}%`);
});

test('link: the same seed gives the same deliveries, a different seed does not', () => {
  const options = { rateHz: 15, delayMs: 150, jitterMs: 40, loss: 0.1 };
  const one = runCounter({ ...options, seed: 11 });
  const two = runCounter({ ...options, seed: 11 });
  const other = runCounter({ ...options, seed: 12 });
  assert.deepEqual(one, two);
  assert.notDeepEqual(one, other);
});

test('link: every endpoint sees every other peer, and leave() removes one', () => {
  const hub = createLoopbackHub();
  const a = hub.join('a');
  const b = hub.join('b');
  const c = hub.join('c');
  a.publish({ who: 'a' });
  b.publish({ who: 'b' });
  c.publish({ who: 'c' });
  hub.step(DT);
  assert.deepEqual([...a.peers().keys()].sort(), ['b', 'c']);
  assert.deepEqual([...c.peers().keys()].sort(), ['a', 'b']);
  b.leave();
  hub.step(DT);
  assert.deepEqual([...a.peers().keys()], ['c']);
  assert.throws(() => hub.join('a'), /already/);
});
