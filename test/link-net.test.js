// The network hub: the loopback's endpoints, with some of the peers on somebody else's device.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetHub } from '../src/link/net.js';
import { createWire } from '../src/link/wire.js';
import { DT, HORDE_PEER } from '../src/shared/contracts.js';

/** Two hubs on a wire: a's hero, and b's. */
function pair(options) {
  const wire = createWire(options);
  const hubs = ['a', 'b'].map((name) => {
    const hub = createNetHub({ send: (text) => wire.send(name, text) });
    wire.connect(name, (from, text) => hub.receive(from, text));
    return hub;
  });
  return { wire, hubs, step(n = 1) { for (let i = 0; i < n; i++) { for (const hub of hubs) hub.step(DT); wire.step(DT); } } };
}

test('net: peers on one device hear each other at once, every tick, as over the loopback', () => {
  const { hubs: [a], step } = pair();
  const hero = a.join('h1');
  const horde = a.join(HORDE_PEER);
  for (let n = 1; n <= 20; n++) {
    hero.publish({ n });
    step();
    assert.equal(horde.peers().get('h1').state.n, n);
  }
});

test('net: another device hears fifteen states a second, always the newest', () => {
  const { hubs: [a, b], step } = pair();
  const hero = a.join('h1');
  const far = b.join('h2');
  const heard = [];
  let last = 0;
  for (let n = 1; n <= 600; n++) {
    hero.publish({ n });
    step();
    const got = far.peers().get('h1');
    if (got && got.seq !== last) { heard.push(got.state.n); last = got.seq; }
  }
  assert.ok(heard.length >= 149 && heard.length <= 151, `about 150 in ten seconds: ${heard.length}`);
  for (let i = 1; i < heard.length; i++) assert.equal(heard[i] - heard[i - 1], 4);
  assert.equal(hero.peers().has('h1'), false, 'nobody hears themselves');
});

test('net: everybody on a device goes in one message, since messages are what a relay charges for', () => {
  const { hubs: [a, b], wire, step } = pair();
  a.join('h1').publish({ x: 1 });
  a.join(HORDE_PEER).publish({ enemies: [] });
  const far = b.join('h2');
  step(2);
  assert.equal(wire.sent, 1);
  assert.deepEqual([...far.peers().keys()].sort(), ['h1', HORDE_PEER]);
});

test('net: whoever joins late finds what is known already, and a hub with nothing to say keeps quiet', () => {
  const { hubs: [a, b], wire, step } = pair();
  step(60);
  assert.equal(wire.sent, 0);
  a.join('h1').publish({ x: 1 });
  b.join('h2');
  step(2);
  assert.deepEqual(b.join('h3').peers().get('h1').state, { x: 1 });
});

test('net: a peer that has gone quiet for three seconds is forgotten, and welcome back', () => {
  const { hubs: [a, b], step } = pair();
  const hero = a.join('h1');
  const far = b.join('h2');
  hero.publish({ x: 1 });
  step(2);
  step(175); // the phone is locked
  assert.ok(far.peers().has('h1'), 'not at the first hiccup');
  step(10);
  assert.equal(far.peers().has('h1'), false);
  hero.publish({ x: 2 });
  step(5);
  assert.equal(far.peers().get('h1').state.x, 2);
});

test('net: one who is known to have left is gone in a moment', () => {
  const { hubs: [a, b], step } = pair();
  a.join('h1').publish({ x: 1 });
  const far = b.join('h2');
  step(2);
  b.drop('a');
  assert.ok(far.peers().has('h1'), 'though not before their last word has been read');
  b.step(DT);
  assert.equal(far.peers().size, 0);
});

test('net: what one who leaves has said at the very last still counts', () => {
  const { wire, hubs: [a, b] } = pair({ delayMs: 20, jitterMs: 100, seed: 4 });
  const from = a.join(HORDE_PEER);
  const to = b.join('h2');
  for (let n = 0; n < 200; n++) { from.publish({ n }); a.step(DT); b.step(DT); wire.step(DT); }
  for (let i = 0; i < 20; i++) wire.step(DT);
  b.drop('a');
  assert.ok(to.peers().get(HORDE_PEER).state.n >= 196, `${to.peers().get(HORDE_PEER).state.n}`);
});

test('net: the horde is only taken from whoever is said to run it', () => {
  const wire = createWire();
  let host = 'a';
  const [a, b, c] = ['a', 'b', 'c'].map((name) => {
    const hub = createNetHub({ send: (text) => wire.send(name, text), runsHorde: (from) => from === host });
    wire.connect(name, (from, text) => hub.receive(from, text));
    return hub;
  });
  const step = () => { for (let i = 0; i < 5; i++) { for (const hub of [a, b, c]) hub.step(DT); wire.step(DT); } };
  const [byA, byB, hero] = [a.join(HORDE_PEER), b.join(HORDE_PEER), b.join('h2')];
  const far = c.join('h3');
  const both = () => { byA.publish({ by: 'a' }); byB.publish({ by: 'b' }); hero.publish({}); step(); };
  both();
  assert.equal(far.peers().get(HORDE_PEER).state.by, 'a');
  assert.ok(far.peers().has('h2'), 'the other one\'s hero is still heard');
  host = 'b';
  both();
  assert.equal(far.peers().get(HORDE_PEER).state.by, 'b');
});

test('net: taking the horde over here replaces the one that was heard from there, and giving it up lets it be heard again', () => {
  const { hubs: [a, b], step } = pair();
  const theirs = a.join(HORDE_PEER);
  const hero = b.join('h2');
  for (let n = 0; n < 100; n++) { theirs.publish({ by: 'a', n }); step(); }
  assert.equal(hero.peers().get(HORDE_PEER).state.by, 'a');
  theirs.leave();
  const mine = b.join(HORDE_PEER);
  mine.publish({ by: 'b' });
  step();
  assert.equal(hero.peers().get(HORDE_PEER).state.by, 'b', 'at once, however many states there were before it');
  mine.leave();
  assert.equal(hero.peers().has(HORDE_PEER), false);
  a.join(HORDE_PEER).publish({ by: 'a again' });
  step(5);
  assert.equal(hero.peers().get(HORDE_PEER).state.by, 'a again');
});

test('net: rubbish off the wire is dropped, and does no harm', () => {
  const hub = createNetHub({ send() {} });
  const hero = hub.join('h1');
  for (const text of ['', 'nonsense', '[]', 'null', '7', '{"h2":null}', '{"h2":5}', '{"h1":{"x":9}}', '{"h2":{"~":1e12,"k":{},"v":{}}}']) hub.receive('z', text);
  assert.equal(hero.peers().size, 0);
});

test('wire: the same seed gives the same deliveries; order is kept, as on a real line, whatever the jitter', () => {
  const run = (seed) => {
    const wire = createWire({ delayMs: 60, jitterMs: 80, loss: 0.1, seed });
    const got = [];
    wire.connect('a', () => {});
    wire.connect('b', (from, text) => got.push(text));
    for (let i = 0; i < 300; i++) { wire.send('a', String(i)); wire.step(DT); }
    return got;
  };
  assert.deepEqual(run(1), run(1));
  assert.notDeepEqual(run(1), run(2));
  const numbers = run(3).map(Number);
  for (let i = 1; i < numbers.length; i++) assert.ok(numbers[i] > numbers[i - 1]);
  assert.ok(numbers.length > 220 && numbers.length < 290);
});

test('net: what has to arrive is not lost when a device stalls and several states come in before it reads one', () => {
  const wire = createWire();
  const [a, b] = ['a', 'b'].map((name) => {
    const hub = createNetHub({ send: (text) => wire.send(name, text), mustArrive: ['deaths'] });
    wire.connect(name, (from, text) => hub.receive(from, text));
    return hub;
  });
  const from = a.join('h1');
  const to = b.join('h2');
  const read = [];
  let last = 0;
  const look = () => { for (const d of to.peers().get('h1').state.deaths) if (d.seq > last) { last = d.seq; read.push(d.seq); } };
  const news = (n) => ({ seq: n, at: n });
  for (let tick = 0; tick < 600; tick++) {
    const recent = Array.from({ length: Math.min(tick, 6) }, (_, i) => news(tick - Math.min(tick, 6) + i + 1)); // each is repeated for a tenth of a second
    from.publish({ x: tick, deaths: recent, shots: recent });
    a.step(DT);
    wire.step(DT);
    if (tick >= 200 && tick < 320) continue; // two seconds in which this page does nothing at all
    if (tick >= 4) look();
    if (tick === 320) {
      const { state } = to.peers().get('h1');
      assert.equal(state.shots.length, 6, 'an old arrow is nobody\'s business any more');
      assert.ok(state.x >= 300, `and where somebody is, is where they are now, or nearly: ${state.x}`);
    }
    b.step(DT);
  }
  assert.equal(read.length, last, `nothing is missing: ${read.length} of ${last}`);
});

test('net: what another horde side has numbered is not mixed up with what this one has', () => {
  const hub = createNetHub({ send() {}, mustArrive: ['deaths'] });
  const hero = hub.join('h2');
  const say = (by, ...seqs) => hub.receive('a', JSON.stringify({ [HORDE_PEER]: { by, deaths: seqs.map((seq) => ({ seq })) } }));
  say('one', 7, 8);
  say('one', 9);
  assert.deepEqual(hero.peers().get(HORDE_PEER).state.deaths.map((d) => d.seq), [7, 8, 9]);
  say('two', 1);
  assert.deepEqual(hero.peers().get(HORDE_PEER).state.deaths.map((d) => d.seq), [1]);
});

/** How unevenly something that moves steadily on one device moves on the other: the spread of its steps, against a step. */
function unevenness(options, seconds = 20) {
  const { hubs: [a, b], step } = pair(options);
  const from = a.join('h1');
  const to = b.join('h2');
  const taken = []; // ticks between one new state and the next
  let last = 0;
  let since = 0;
  for (let tick = 0; tick < seconds * 60; tick++) {
    from.publish({ x: tick });
    step();
    since += 1;
    const got = to.peers().get('h1');
    if (!got || got.seq === last) continue;
    if (tick > 180) taken.push(since);
    last = got.seq;
    since = 0;
  }
  const mean = taken.reduce((sum, n) => sum + n, 0) / taken.length;
  return Math.sqrt(taken.reduce((sum, n) => sum + (n - mean) ** 2, 0) / taken.length) / mean;
}

test('net: states come out as evenly as they were sent, however unevenly the line brings them', () => {
  assert.equal(unevenness({ delayMs: 60 }), 0);
  for (const jitterMs of [20, 40, 80]) assert.ok(unevenness({ delayMs: 60, jitterMs }) < 0.12, `up to ${jitterMs} ms late: ${unevenness({ delayMs: 60, jitterMs }).toFixed(2)}`);
});

test('net: evenness costs no more than the line is uneven', () => {
  const late = (options) => {
    const { hubs: [a, b], step } = pair(options);
    const from = a.join('h1');
    const to = b.join('h2');
    let sum = 0;
    for (let tick = 0; tick < 1200; tick++) { from.publish({ x: tick }); step(); if (tick >= 600) sum += tick - to.peers().get('h1').state.x; }
    return (sum / 600 / 60) * 1000; // ms
  };
  const steady = late({ delayMs: 60 });
  assert.ok(steady < 60 + 67, `on an even line it costs nothing: ${steady.toFixed(0)} ms`);
  assert.ok(late({ delayMs: 60, jitterMs: 40 }) - steady < 60);
  assert.ok(late({ delayMs: 60, jitterMs: 600 }) - steady < 700, 'and on a dreadful one nobody waits for the worst of it');
});

test('net: a device whose clock has stood still, or whose peer\'s has, is up to date again at once', () => {
  const { wire, hubs: [a, b] } = pair({ delayMs: 50 });
  const from = a.join('h1');
  const to = b.join('h2');
  let n = 0;
  const tick = (stepsA, stepsB) => { if (stepsA) { from.publish({ n: ++n }); a.step(DT); } if (stepsB) b.step(DT); wire.step(DT); };
  for (let i = 0; i < 120; i++) tick(true, true);
  for (let i = 0; i < 60 * 30; i++) tick(true, false); // this page was hidden for half a minute
  for (let i = 0; i < 12; i++) tick(true, true);
  assert.ok(n - to.peers().get('h1').state.n < 20, `${n - to.peers().get('h1').state.n} ticks behind`);
  for (let i = 0; i < 60 * 30; i++) tick(false, true); // and now the other one
  for (let i = 0; i < 12; i++) tick(true, true);
  assert.ok(n - to.peers().get('h1').state.n < 20);
});

test('net: flush lets out whatever is waiting, in order', () => {
  const { wire, hubs: [a, b] } = pair({ delayMs: 20, jitterMs: 100, seed: 4 });
  const from = a.join('h1');
  const to = b.join('h2');
  for (let n = 0; n < 200; n++) { from.publish({ n }); a.step(DT); b.step(DT); wire.step(DT); }
  for (let i = 0; i < 20; i++) wire.step(DT); // all of it is here, and not all of it is out
  const before = to.peers().get('h1').state.n;
  b.flush();
  const after = to.peers().get('h1').state.n;
  assert.ok(after > before);
  assert.ok(after >= 196);
});
