// Things that must arrive ride as rolling lists: every damage report and every death is applied exactly
// once, however lossy the link is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRollingList, createRollingReader } from '../src/sim/rolling.js';
import { createRig } from '../src/sim/testkit.js';
import { testHeroStats } from '../src/sim/session.js';

const GROUND = 600;

test('rolling list: a reader applies each entry once, in order, across overlapping copies', () => {
  const sender = createRollingList(1);
  const reader = createRollingReader();
  const applied = [];
  const read = () => reader.read(JSON.parse(JSON.stringify(sender.list)), (e) => applied.push(e.n));
  sender.push({ n: 'a' }, 0);
  sender.push({ n: 'b' }, 0.1);
  read();
  read();
  sender.push({ n: 'c' }, 0.2);
  // a state is lost here
  sender.push({ n: 'd' }, 0.3);
  read();
  assert.deepEqual(applied, ['a', 'b', 'c', 'd']);
  assert.equal(reader.last, 4);
  sender.prune(1.15);
  assert.deepEqual(sender.list.map((e) => e.n), ['c', 'd'], 'entries older than the window are dropped');
  sender.prune(5);
  assert.equal(sender.list.length, 0);
  sender.push({ n: 'e' }, 5);
  assert.equal(sender.list[0].seq, 5, 'numbering carries on');
  read();
  assert.deepEqual(applied, ['a', 'b', 'c', 'd', 'e']);
});

test('damage reports: applied exactly once each over a link losing 20% of its states', () => {
  const stats = {
    ...testHeroStats('fletcher'),
    critChance: 0,
    maxHealth: 1e9,
    primary: { ...testHeroStats('fletcher').primary, damage: 1, interval: 0.05, spread: 0, knockback: 0 },
  };
  const rig = createRig({ stats, link: { rateHz: 15, delayMs: 100, jitterMs: 30, loss: 0.2 }, seed: 21 });
  const brutes = [250, 320, 390].map((dx) => rig.spawn('brute', rig.h.x + dx, GROUND, { inert: true, hp: 1e6 }));
  rig.run(1);
  rig.run(20, (tick) => rig.aim({ fire: tick % 90 < 70 }));
  rig.run(3); // let the last reports arrive
  const sent = rig.ctx.reports.seq;
  assert.ok(sent > 250, `plenty of reports were sent: ${sent}`);
  assert.equal(rig.H.counters.reports, sent, 'the horde applied every report');
  const dealt = brutes.reduce((sum, id) => sum + (rig.enemy(id).maxHp - rig.enemy(id).hp), 0);
  assert.ok(Math.abs(dealt - sent * 1 * 0.8) < 1e-6, `damage on the brutes equals reports sent: ${dealt} vs ${sent * 0.8}`);
});

test('deaths: every death reaches the hero side exactly once over the same lossy link', () => {
  const stats = { ...testHeroStats('fletcher'), maxHealth: 1e9 };
  const rig = createRig({ stats, link: { rateHz: 15, delayMs: 100, jitterMs: 30, loss: 0.2 }, seed: 22 });
  rig.place(3000);
  rig.run(0.5);
  let killed = 0;
  rig.run(20, (tick) => {
    if (tick % 7 === 0) {
      rig.horde.hurt(rig.spawn('shooter', rig.h.x - 1200 - (tick % 200), GROUND, { inert: true }), 1e9, { by: 'h1' });
      killed++;
    }
    return null;
  });
  rig.run(3);
  assert.equal(rig.H.counters.deaths, killed);
  assert.equal(rig.ctx.totals.deathsSeen, killed, 'the hero side saw each death once');
  assert.equal(rig.view.hud.kills, killed);
});
