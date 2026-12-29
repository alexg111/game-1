// A party from one end to the other: whole devices, on lines with a delay, to a relay that goes by the real rules (relay/room.js).
// Only the sockets and the pictures are missing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoom } from '../relay/room.js';
import { MISSIONS } from '../src/data/missions/index.js';
import { defaultHeroStats } from '../src/game/stats.js';
import { createWire } from '../src/link/wire.js';
import { createParty } from '../src/party/party.js';
import { DT, MISSION_STATE } from '../src/shared/contracts.js';
import { partyBot } from '../src/sim/party-bot.js';

const CODE = 'KRTMB';
const CLASSES = ['fletcher', 'reaver', 'hexer', 'warden'];

/** A relay, and devices to call it. */
function world({ delayMs = 40, jitterMs = 25, seed = 1 } = {}) {
  const wire = createWire({ delayMs, jitterMs, seed });
  const lines = new Set();
  let rooms = {};
  let calls = 0;
  let ms = 0;
  let words = 0;

  /** A call: one end at the device, one at the relay. What starts with "!" is about the line itself. */
  function dial(code, id, { opened, heard, ended }) {
    const [here, there] = [`${id} ${++calls}`, `relay ${calls}`];
    const line = { id, over: false };
    const end = (why) => { if (line.over) return; line.over = true; lines.delete(line); ended(why); };
    const socket = { send: (text) => wire.send(there, text, here), close: (why) => wire.send(there, `!${why}`, here) };
    line.cut = () => { rooms[code]?.leave(id, socket); wire.disconnect(here); wire.disconnect(there); end(1006); };
    lines.add(line);
    wire.connect(here, (_, text) => { if (line.over) return; if (text === '!open') opened(); else if (text[0] === '!') end(Number(text.slice(1))); else heard(text); });
    wire.connect(there, (_, text) => {
      if (text === '!call') {
        socket.send('!open');
        rooms[code] ||= createRoom();
        if (!rooms[code].enter(id, socket, ms)) socket.close(4001);
      } else if (text === '!bye') rooms[code].leave(id, socket);
      else if (text === 'ping') socket.send('pong');
      else rooms[code].hear(id, text, ms);
    });
    wire.send(here, '!call', there);
    return { send: (text) => { if (!line.over) wire.send(here, text, there); }, hangUp() { if (line.over) return; line.over = true; lines.delete(line); wire.send(here, '!bye', there); } };
  }

  const w = {
    devices: [],
    sent: () => wire.sent,
    restart() { rooms = {}; for (const line of [...lines]) line.cut(); },
    cut(d) { for (const line of [...lines]) if (line.id === d.id) line.cut(); },
    /** @param {{version?:string, paints?:number}} [more] paints: seconds it takes to paint a mission */
    device(classId, { version = 'v1', paints = 1 + w.devices.length * 0.4, id = `${classId}xxxx`.slice(0, 7) + w.devices.length } = {}) {
      const d = { id, classId, asleep: false, unplugged: false, comes: true, run: null, done: [] };
      d.party = createParty({
        me: id, version, clock: () => ms, word: () => `w${++words}`,
        dial: (code, me, on) => { if (!d.unplugged) return dial(code, me, on); on.ended(1006); return { send() {}, hangUp() {} }; },
      });
      d.paints = paints;
      d.party.show({ classId, level: 3, look: { primary: 'shortbow' } });
      w.devices.push(d);
      return d;
    },
    /** What main.js does with one frame. */
    frame(d) {
      const { party } = d;
      party.tick();
      if (!party.trip && party.out && d.comes) party.setOff();
      const { trip } = party;
      if (!trip) { d.run = null; return; }
      if (!d.run || d.run.trip !== trip) d.run = { trip, paint: d.paints * 60, over: 0 };
      const { run } = d;
      if (!run.session) {
        if (run.paint-- > 0) return;
        run.mission = MISSIONS[trip.info.mission];
        run.stats = defaultHeroStats(d.classId, run.mission.level + 2);
        run.session = party.play({ mission: run.mission, stats: run.stats });
        run.side = run.session.hero(run.session.heroIds[0]);
        run.view = run.side.view();
      }
      run.session.step({ [run.session.heroIds[0]]: partyBot(run.view, run.stats) }, DT);
      run.view = run.side.view();
      if (run.side.result() && ++run.over > 130) {
        d.done.push({ ...run.side.result(), deathsSeen: run.side.debug.totals.deathsSeen });
        party.comeBack();
        d.comes = false; // to the camp, for a rest
      }
    },
    /** Let time pass, until something is so, if there is something to wait for. */
    run(seconds, until) {
      for (let i = 0; i < seconds * 60; i++) {
        ms += 1000 / 60;
        for (const d of w.devices) if (!d.asleep) w.frame(d);
        wire.step(DT);
        if (until && until()) return true;
      }
      return !until;
    },
    /** Who runs a horde just now. */
    hosts: () => w.devices.filter((d) => d.run && d.run.session && d.run.session.horde),
    playing: () => w.devices.filter((d) => d.run && d.run.session),
    /** Everybody in the same room, in the camp. */
    gather() { for (const d of w.devices) d.party.join(CODE); assert.ok(w.run(3, () => w.devices.every((d) => d.party.members.length === w.devices.length && d.party.members.every((m) => m.card)))); },
  };
  return w;
}
const crowd = (n, options) => { const w = world(options); for (let i = 0; i < n; i++) w.device(CLASSES[i]); return w; };
const setOff = (d, mission = 'barrowfields-1', seed = 5) => d.party.setOff({ mission, seed });
const seen = (d) => d.run.side.debug.totals.deathsSeen;

test('party: in a room everybody knows who else is there, and what they look like', () => {
  const w = crowd(3);
  const [a, b, c] = w.devices;
  assert.equal(a.party.state, 'off');
  w.gather();
  assert.equal(a.party.state, 'up');
  assert.equal(a.party.code, CODE);
  assert.deepEqual(a.party.members.map((m) => [m.card.classId, m.me, m.out]), [['fletcher', true, false], ['reaver', false, false], ['hexer', false, false]]);
  b.party.show({ classId: 'warden', level: 9, look: {} });
  w.run(0.3);
  assert.deepEqual(c.party.members.map((m) => `${m.card.classId} ${m.card.level}`), ['fletcher 3', 'warden 9', 'hexer 3']);
  b.party.leave();
  assert.equal(b.party.state, 'off');
  assert.deepEqual(b.party.members, []);
  w.run(0.3);
  assert.equal(a.party.members.length, 2);
});

test('party: a card off the line is cleaned before anybody draws it', () => {
  const w = crowd(2);
  w.gather();
  const [a, b] = w.devices;
  for (const [card, want] of [
    [{ classId: '__proto__', level: 3 }, null], [{ classId: 'wizard' }, null], ['hello', null], [null, null],
    [{ classId: 'hexer', level: 1e9, look: { primary: '<img>', heavy: 7, helm: 'nosuchhelm' }, more: 1 }, { classId: 'hexer', level: 30, look: { primary: null, heavy: null, helm: null, armor: null, boots: null, cloak: null }, version: 'v1' }],
  ]) {
    a.party.show(card);
    w.run(0.3);
    assert.deepEqual(b.party.members[0].card, want);
  }
});

test('party: a fifth is told that it is full, and does not keep asking', () => {
  const w = crowd(4);
  w.gather();
  const late = w.device('fletcher');
  late.party.join(CODE);
  w.run(5);
  assert.equal(late.party.state, 'full');
  assert.deepEqual(late.party.members, []);
});

test('party: the same player on a second line: the first one lets go, and they do not fight over it', () => {
  const w = crowd(2);
  w.gather();
  const [a, b] = w.devices;
  const again = w.device('fletcher', { id: a.id }); // a second tab of the same page
  again.party.join(CODE);
  w.run(20);
  assert.equal(again.party.state, 'up');
  assert.equal(a.party.state, 'elsewhere');
  assert.equal(b.party.members.length, 2);
  assert.ok(again.party.members.every((m) => m.card), 'and the second knows who everybody is');
});

test('party: whoever sets off may take their time over painting: the others wait on a line that is perfectly good', () => {
  const w = world();
  const [a, b] = [w.device('fletcher', { paints: 8 }), w.device('reaver', { paints: 1 })];
  w.gather();
  setOff(a);
  let down = 0;
  let alone = 0;
  assert.ok(w.run(12, () => { if (b.party.state !== 'up') down += 1; if (b.run && b.run.session && b.run.session.horde) alone += 1; return a.run && a.run.session && a.run.session.horde; }), 'and then it begins');
  assert.equal(down, 0);
  assert.equal(alone, 0);
});

test('party: a line that breaks for a moment pays nobody twice', () => {
  let cuts = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const w = world({ seed });
    const [a, b] = [w.device('fletcher'), w.device('reaver')];
    w.gather();
    setOff(a, 'barrowfields-1', seed);
    w.run(10, () => w.playing().length === 2 && a.party.members.every((m) => m.out));
    w.run(20, () => seen(b) > 8);
    const before = seen(b);
    if (!w.run(20, () => seen(b) > before)) continue;
    w.cut(b); // just after a death; it is called again at once
    cuts += 1;
    let own = 0; // what b's own horde decides in the meantime
    w.run(6, () => { if (b.run.session.horde) own = b.run.session.horde.debug.counters.deaths; });
    assert.equal(b.party.state, 'up');
    assert.ok(seen(b) <= seen(a) + own + 1, `seed ${seed}: ${seen(b)} paid for, of ${seen(a)} and ${own}`);
  }
  assert.ok(cuts > 3);
});

test('party of four: one sets off, all go, they finish it, and every one of them has seen the same dead', (t) => {
  const w = crowd(4, { delayMs: 50, jitterMs: 40 });
  w.gather();
  setOff(w.devices[1]);
  assert.ok(w.run(10, () => w.playing().length === 4 && w.hosts().length === 1), 'all are off');
  let wrong = 0;
  const finished = w.run(600, () => { if (w.devices.every((d) => d.run && d.run.session && !d.run.over) && w.hosts().length !== 1) wrong += 1; return w.devices.every((d) => d.done.length === 1); });
  assert.ok(finished, 'and home again');
  assert.equal(wrong, 0, 'with one horde between them all the way');
  const results = w.devices.map((d) => d.done[0]);
  t.diagnostic(`four clients: ${results[0].state} in ${(results[0].time / 60).toFixed(1)} min; deaths seen ${results.map((r) => r.deathsSeen).join(', ')}; kills ${results.map((r) => r.kills).join(', ')}; downs ${results.map((r) => r.downs).join(', ')}`);
  for (const r of results) {
    assert.equal(r.state, 'complete');
    assert.equal(r.deathsSeen, results[0].deathsSeen);
  }
  w.run(1);
  assert.equal(w.devices[0].party.out, null, 'and nobody is out any more');
});

test('party: the horde does not start before everybody who is on the way is there, however long their phone takes to paint', () => {
  const w = world();
  const [a, b, c] = [w.device('fletcher', { paints: 0.5 }), w.device('reaver', { paints: 5 }), w.device('hexer', { paints: 2 })];
  w.gather();
  setOff(a);
  assert.ok(w.run(2, () => a.run && a.run.session));
  assert.ok(!w.run(3, () => w.hosts().length > 0), 'nothing stirs');
  assert.ok(w.run(2, () => b.run.session));
  assert.ok(w.run(0.5, () => w.hosts().length === 1));
  w.run(20);
  assert.deepEqual([a, b, c].map((d) => d.run.side.debug.readers.deaths.last - seen(d)), [0, 0, 0], 'and nobody has missed a thing');
});

test('party: but it does not wait for ever, nor for somebody who is not coming', () => {
  const w = world();
  const [a, b] = [w.device('fletcher', { paints: 0.5 }), w.device('reaver', { paints: 60 })];
  w.gather();
  setOff(a);
  assert.ok(!w.run(8, () => w.hosts().length > 0));
  assert.ok(w.run(4, () => w.hosts().length === 1), 'ten seconds is enough');

  const other = world();
  const [c, d] = [other.device('fletcher', { paints: 0.5 }), other.device('reaver')];
  other.gather();
  d.comes = false; // reading what they found last time
  setOff(c);
  assert.ok(other.run(1.5, () => other.hosts().length === 1));
  assert.ok(b && d);
});

test('party of three: the host goes home in the middle of it, and the other two finish it with one count of the dead', (t) => {
  const w = crowd(3);
  w.gather();
  const [a, b, c] = w.devices;
  setOff(a);
  assert.ok(w.run(10, () => w.playing().length === 3));
  w.run(40);
  assert.deepEqual(w.hosts(), [a]);
  a.comes = false;
  a.party.comeBack();
  assert.ok(w.run(1, () => w.hosts().length === 1 && w.hosts()[0] !== a), 'somebody else has it within the second');
  assert.equal(a.party.out.mission, 'barrowfields-1', 'and the one at home can see that they are still out');
  assert.ok(w.run(600, () => b.done.length + c.done.length === 2));
  t.diagnostic(`after the host left: ${b.done[0].state}, deaths seen ${b.done[0].deathsSeen} and ${c.done[0].deathsSeen}`);
  assert.equal(b.done[0].state, 'complete');
  assert.equal(b.done[0].deathsSeen, c.done[0].deathsSeen);
});

test('party: the host\'s phone goes to sleep without a word: another carries on, and when it wakes it follows', () => {
  const w = crowd(2);
  w.gather();
  const [a, b] = w.devices;
  setOff(a);
  assert.ok(w.run(10, () => w.playing().length === 2 && a.party.members.every((m) => m.out)));
  w.run(10);
  a.asleep = true;
  assert.ok(w.run(3, () => b.run.session.horde), 'two seconds and a bit');
  w.run(1.5);
  assert.equal(b.run.view.heroes.length, 1, 'the sleeper is not left standing about for the horde to chew on');
  w.run(20);
  const before = seen(b);
  a.asleep = false;
  a.party.awake(true);
  assert.ok(w.run(3, () => !a.run.session.horde && a.run.view.heroes.length === 2));
  w.run(5);
  assert.deepEqual(w.hosts(), [b]);
  assert.ok(seen(b) > before);
  const strangers = a.run.view.enemies.filter((e) => !b.run.view.enemies.some((o) => o.id === e.id));
  assert.ok(strangers.length <= 3, 'and they fight the same horde');
});

test('party: a page that knows it is being hidden hands the horde over at once', () => {
  const w = crowd(2);
  w.gather();
  const [a, b] = w.devices;
  setOff(a);
  assert.ok(w.run(10, () => a.party.members.every((m) => m.out)));
  a.party.awake(false);
  a.asleep = true;
  assert.ok(w.run(0.5, () => b.run.session.horde));
});

test('party: whoever is cut off carries on alone from where they were, and joins the others again when the line is back', () => {
  const w = crowd(3);
  w.gather();
  const [a, b, c] = w.devices;
  setOff(a);
  assert.ok(w.run(10, () => w.playing().length === 3 && a.party.members.every((m) => m.out)));
  w.run(8);
  b.unplugged = true;
  w.cut(b);
  w.run(1);
  assert.equal(b.party.state, 'down');
  assert.ok(b.run.session.horde, 'a horde to themselves');
  assert.ok(b.run.view.enemies.length > 0);
  w.run(4);
  assert.equal(b.run.view.heroes.length, 1);
  assert.equal(a.run.view.heroes.length, 2);
  b.unplugged = false;
  assert.ok(w.run(12, () => b.party.state === 'up' && !b.run.session.horde && b.run.view.heroes.length === 3), 'back with the others');
  assert.deepEqual(w.hosts(), [a]);
  const got = seen(b);
  assert.ok(w.run(30, () => seen(b) > got + 5), 'and paid for what falls there');
  assert.ok(c.run);
});

test('party: the relay starts again and has forgotten everything: they find each other, with one horde between them', () => {
  const w = crowd(3);
  w.gather();
  const [a, b, c] = w.devices;
  setOff(a);
  assert.ok(w.run(10, () => w.playing().length === 3 && a.party.members.every((m) => m.out)));
  w.run(5);
  w.restart();
  assert.ok(w.run(5, () => w.hosts().length === 1 && w.devices.every((d) => d.party.state === 'up' && d.run.view.heroes.length === 3)));
  w.run(3);
  assert.equal(w.hosts().length, 1);
  const [host] = w.hosts();
  const alike = () => [a, b, c].every((d) => Math.abs(d.run.view.enemies.length - host.run.view.enemies.length) <= 2);
  assert.ok(w.run(1, alike), 'the same horde, but for what is on its way: a whole guard climbs out at once');
  assert.ok(w.run(600, () => w.devices.every((d) => d.done.length === 1)));
  for (const d of w.devices) assert.equal(d.done[0].state, 'complete');
});

test('party: two set off at the same moment, to different places: they end up in the same one', () => {
  const w = crowd(2);
  w.gather();
  const [a, b] = w.devices;
  setOff(a, 'barrowfields-1');
  setOff(b, 'barrowfields-2');
  assert.ok(w.run(10, () => w.playing().length === 2 && a.run.view.heroes.length === 2 && b.run.view.heroes.length === 2));
  assert.equal(a.run.mission.id, b.run.mission.id);
  assert.equal(w.hosts().length, 1);
});

test('party: somebody who turns up in the middle of it goes in beside the others; whoever comes back from the camp does as well, and still hits things', () => {
  const w = crowd(1);
  w.gather();
  const [a] = w.devices;
  setOff(a);
  w.run(45);
  const late = w.device('warden');
  late.party.join(CODE);
  assert.ok(w.run(5, () => late.run && late.run.session));
  assert.ok(Math.abs(late.run.side.debug.hero.x - a.run.side.debug.hero.x) < 700);
  w.run(12);
  const kills = late.run.side.debug.totals.kills;
  assert.ok(kills > 0);
  late.comes = false;
  late.party.comeBack();
  w.run(5);
  assert.equal(a.run.view.heroes.length, 1);
  late.comes = true;
  assert.ok(w.run(5, () => late.run && late.run.session));
  const heard = w.hosts()[0].run.session.horde.debug.counters.reports;
  w.run(12);
  const { applied } = w.hosts()[0].run.session.horde.debug;
  assert.equal(Object.keys(applied).length, 3, 'as somebody new');
  assert.ok(w.hosts()[0].run.session.horde.debug.counters.reports > heard);
  assert.ok(late.run.side.debug.totals.kills > 0, 'whose hits count');
});

test('party: a host who leaves while the others are still painting does not leave them with nothing', () => {
  const w = crowd(2);
  w.gather();
  const [a, b] = w.devices;
  setOff(a);
  w.run(0.5);
  a.comes = false;
  a.party.comeBack();
  assert.ok(w.run(6, () => b.run && b.run.session && b.run.session.horde && b.run.view.spawners.length > 0));
  assert.equal(b.run.side.debug.over, null);
  assert.equal(b.run.session.horde.debug.state, MISSION_STATE.PLAYING);
});

test('party: a run of some other version of the game is not joined, and it is said whose', () => {
  const w = world();
  const a = w.device('fletcher');
  const b = w.device('reaver', { version: 'v2' });
  w.gather();
  setOff(a);
  w.run(4);
  assert.equal(b.party.trip, null);
  assert.equal(b.party.out, null);
  assert.equal(b.party.stranger, true);
  assert.equal(a.party.stranger, true);

  setOff(b); // who would rather not wait: alone, then, and without getting in anybody's way
  w.run(6);
  assert.notEqual(b.party.trip.info.tag, a.party.trip.info.tag);
  assert.ok(b.run.session.horde && a.run.session.horde);
  assert.equal(a.run.view.heroes.length, 1);
  assert.equal(b.run.view.heroes.length, 1);
  assert.equal(a.party.members.filter((m) => m.out).length, 1);

  const c = w.device('hexer', { version: 'v2' }); // and when somebody they could go with sets off later, nobody is dragged out of what they are doing
  a.comes = false;
  a.party.comeBack();
  c.party.join(CODE);
  w.run(1);
  const { trip } = b.party;
  c.party.setOff({ mission: 'barrowfields-2', seed: 9 });
  w.run(4);
  assert.equal(b.party.trip, trip);
});

test('party: whoever is alone in the room does not talk to themselves, since a relay counts messages', () => {
  const w = crowd(1);
  w.gather();
  const [a] = w.devices;
  setOff(a);
  w.run(4);
  const before = w.sent();
  w.run(10);
  assert.ok(w.sent() - before < 12, `${w.sent() - before} messages in ten seconds`);
});

test('party: a relay that hangs up on everybody is not called again and again without a pause', () => {
  let calls = 0;
  let ms = 0;
  const party = createParty({
    me: 'aaaaaaaa', version: 'v1', clock: () => ms, word: () => 'w',
    dial: (code, me, { opened, ended }) => { calls += 1; opened(); ended(1011); return { send() {}, hangUp() {} }; },
  });
  party.join(CODE);
  for (; ms < 60000; ms += 16) party.tick();
  assert.ok(calls < 15, `${calls} calls in a minute`);
  assert.equal(party.state, 'down');
});
