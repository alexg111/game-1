import test from 'node:test';
import assert from 'node:assert/strict';
import { FX } from '../src/shared/contracts.js';
import { BASES } from '../src/data/items.js';
import { createFx } from '../src/render/fx.js';
import { stand } from '../src/render/heroes.js';

const WEAPONS = { fletcher: ['shortbow', 'longbow', 'crossbow'], reaver: ['handaxe', 'greataxe', 'hammer'], hexer: ['wand', 'staff', 'censer'], warden: ['javelin', 'dart', 'harpoon'] };
const CLASSES = Object.keys(WEAPONS);
const ABILITY = { fletcher: 'volley', hexer: 'cataclysm', warden: 'bulwark' }; // (the Reaver's whirl turns him round and round)
const FRAME = 1 / 60;

/** Where every part of a hero is put: { name: { at, k: how far a limb is stretched } }. */
function figure(classId, more = {}, info = {}, clock = 0) {
  const parts = {};
  const pen = {
    K: { pal: { linen: '#cccccc' }, light: { shadowCol: '#222222', amb: 0 } },
    lay() {}, line() {},
    part(name, at, deg, box, paint, cast, k = 1) { parts[name.replace(/[-\d.,]+$/, '')] = { at, deg, k }; },
  };
  const s = stand({ id: 1, classId, x: 0, y: 0, vx: 0, facing: 1, aim: 0, anim: 'idle', animT: 1, look: { primary: WEAPONS[classId][0] }, ...more }, info, null, clock);
  s.cls.draw(pen, s.pose, s.act);
  return parts;
}
/** How far the end of the arm that has moved furthest is from where it was, in units. */
function handsMoved(a, b) {
  const hand = (f, n) => { const { at, deg, k } = f[n]; const r = 13 * k; return [at[0] - Math.sin(deg * Math.PI / 180) * r, at[1] + Math.cos(deg * Math.PI / 180) * r]; };
  return Math.max(...Object.keys(a).filter((n) => /^fore/.test(n) && b[n]).map((n) => { const [p, q] = [hand(a, n), hand(b, n)]; return Math.hypot(p[0] - q[0], p[1] - q[1]); }));
}
const moved = (a, b, name) => Math.hypot(a[name].at[0] - b[name].at[0], a[name].at[1] - b[name].at[1]);

test('heroes: letting go of a held shot throws it, whatever the class and the weapon (a crossbow only kicks)', () => {
  for (const classId of CLASSES) {
    for (const primary of WEAPONS[classId]) {
      const held = figure(classId, { look: { primary }, firing: true, charge: 1 });
      const gone = figure(classId, { look: { primary } }, { sinceShot: FRAME });
      assert.ok(handsMoved(held, gone) > (primary === 'crossbow' ? 3 : 6), `${primary}: ${handsMoved(held, gone).toFixed(1)}`);
    }
  }
});

test('heroes: a shot is drawn back further the longer it is held, and by nothing else', () => {
  for (const classId of CLASSES) {
    const at = (charge, clock) => figure(classId, { firing: true, charge }, {}, clock);
    assert.ok(handsMoved(at(0.1, 0), at(1, 0)) > 5, classId);
    assert.ok(handsMoved(at(0.5, 0), at(0.5, 0.05)) < 1, `${classId} goes through the motions of a throw while holding one`);
  }
});

test('heroes: a shot from rest finds the weapon already up', () => {
  for (const classId of CLASSES) {
    const first = figure(classId, {}, { sinceShot: FRAME });
    const next = figure(classId, { firing: true }, { sinceShot: FRAME });
    assert.ok(handsMoved(first, next) < 0.01, classId);
  }
});

test('heroes: a heavy, a shove and an ability move the hands and the body, and then it is over', () => {
  for (const classId of CLASSES) {
    const rest = figure(classId);
    for (const deed of ['lob', 'bolt', 'cone', 'placed', 'shove', ABILITY[classId]].filter(Boolean)) {
      const during = figure(classId, {}, { deed, sinceDeed: 0.08 });
      assert.ok(handsMoved(rest, during) > 6, `${classId} ${deed}: hands ${handsMoved(rest, during).toFixed(1)}`);
      assert.ok(moved(rest, during, 'head') > 2.5, `${classId} ${deed}: head ${moved(rest, during, 'head').toFixed(1)}`);
      assert.deepEqual(figure(classId, {}, { deed, sinceDeed: 2 }), rest, `${classId} ${deed} ends`);
    }
  }
});

test('heroes: every jump pushes off, one in the air too', () => {
  for (const classId of CLASSES) {
    const rising = (animT, sinceJump) => figure(classId, { anim: 'jump', animT }, { sinceJump });
    assert.deepEqual(rising(0.4, 0.02), rising(0.02, 0.02), classId);
    assert.ok(moved(rising(0.4, 0.02), rising(0.4, 0.4), 'footN') > 8, classId);
    assert.ok(handsMoved(figure(classId), rising(0.02, 0.02)) > 4, `${classId}: the arms go up too`);
  }
});

test('heroes: no arm comes out of its socket', () => {
  for (const classId of CLASSES) {
    for (const aim of [-1.4, -0.7, 0, 0.7, 1.4]) {
      const check = (what, more, info) => {
        for (const [name, { k }] of Object.entries(figure(classId, { aim, ...more }, info))) {
          const most = name === 'foreD' ? 1.7 : 1.12; // (the Fletcher's drawing arm has always been stretched at a steep aim)
          if (/^(arm|fore)/.test(name)) assert.ok(k < most, `${classId} ${what} at ${aim}: ${name} is stretched ${k.toFixed(2)} times`);
        }
      };
      for (const charge of [0.3, 1]) check('charging', { firing: true, charge });
      for (const t of [0.017, 0.06, 0.12, 0.2, 0.3]) {
        check('shooting', { firing: true }, { sinceShot: t });
        for (const deed of ['lob', 'bolt', 'cone', 'placed', 'shove', 'volley', 'cataclysm', 'bulwark']) check(deed, {}, { deed, sinceDeed: t });
        for (const anim of ['jump', 'fall']) check(anim, { anim, animT: t }, { sinceJump: t });
      }
    }
  }
});

/** The names of everything drawn of a hero, by which the pictures of his parts are kept. */
function names(classId, look, more = {}, info = {}) {
  const all = [];
  const pen = { K: { pal: { linen: '#cccccc' }, light: { shadowCol: '#222222', amb: 0 } }, lay() {}, line() {}, part(name) { all.push(name); } };
  const s = stand({ id: 1, classId, x: 0, y: 0, vx: 0, facing: 1, aim: 0, anim: 'idle', animT: 1, look: { primary: WEAPONS[classId][0], ...look }, ...more }, info, null, 0);
  s.cls.draw(pen, s.pose, s.act);
  return all;
}
const WORN = ['helm', 'armor', 'boots', 'cloak'];

test('heroes: every helm, coat, pair of boots and cloak shows on every class, and each as itself', () => {
  for (const classId of CLASSES) {
    const plain = names(classId, {});
    for (const slot of WORN) {
      const seen = new Set();
      const bases = BASES.filter((b) => b.slot === slot);
      assert.ok(bases.length > 0, slot);
      for (const { id } of bases) {
        const fresh = names(classId, { [slot]: id }).filter((n) => !plain.includes(n));
        assert.ok(fresh.length > 0, `${classId} in ${id} looks like ${classId} without`);
        for (const n of fresh) assert.ok(n === 'neck' || n.includes(id), `${classId} in ${id}: the picture of ${n} would be kept for whatever is worn next`);
        seen.add(fresh.join());
      }
      assert.equal(seen.size, bases.length, `${classId}: two of ${slot} look alike`);
    }
  }
});

test('heroes: what anybody can hold shows in the hands of every class, each as itself, and a ball that is out does not', () => {
  const anybodys = BASES.filter((b) => b.slot === 'primary' && !b.classId).map((b) => b.id);
  assert.equal(anybodys.length, 4);
  for (const classId of CLASSES) {
    const without = names(classId, { primary: 'pigsbladder' }, {}, { out: true });
    const seen = anybodys.map((primary) => names(classId, { primary }).filter((n) => !without.includes(n)));
    for (const [i, fresh] of seen.entries()) assert.equal(fresh.length, 1, `${classId} with ${anybodys[i]}: ${fresh}`);
    assert.equal(new Set(seen.flat()).size, 4, `${classId}: two of them look alike`);
  }
});

test('heroes: gear moves nothing: hands, feet and head are where they were', () => {
  const look = { helm: 'kettlehelm', armor: 'quiltedcoat', boots: 'hobnailboots', cloak: 'sweepscloak' };
  for (const classId of CLASSES) {
    for (const anim of ['idle', 'run', 'jump', 'glide', 'down']) {
      const bare = figure(classId, { anim, down: anim === 'down' });
      const dressed = figure(classId, { anim, down: anim === 'down', look: { primary: WEAPONS[classId][0], ...look } });
      const worn = Object.fromEntries(Object.entries(dressed).map(([n, v]) => [n.replace(/^\w+\|/, ''), v])); // a part with gear on it is named for both
      const same = Object.keys(bare).filter((n) => worn[n]);
      for (const n of ['foreN', 'footN', 'footF', 'head']) assert.ok(classId === 'fletcher' && n === 'foreN' || anim === 'down' || same.includes(n), `${classId} ${anim}: no ${n}`);
      for (const n of same) assert.deepEqual(worn[n], bare[n], `${classId} ${anim}: ${n}`);
    }
  }
});

test('heroes: gear nobody has heard of is not drawn, and nothing worn is the class as it always was', () => {
  for (const classId of CLASSES) {
    const plain = names(classId, {});
    assert.deepEqual(names(classId, { helm: 'fez', armor: 'toString', boots: 7, cloak: '__proto__' }), plain, classId);
    assert.deepEqual(names(classId, { helm: null, armor: null, boots: null, cloak: null }), plain, classId);
    assert.ok(!plain.some((n) => BASES.some((b) => WORN.includes(b.slot) && n.includes(b.id))), classId);
  }
});

test('effects: they remember what each hero did last, and when', () => {
  const fx = createFx();
  const view = { me: 'a', heroes: [{ id: 'a', x: 0, y: 0, aim: 0, facing: 1 }] };
  const tell = (type, kind) => { fx.on({ type, kind, hero: 'a', x: 0, y: 0 }, view, null); fx.update(0.1, 600); return fx.heroInfo('a', {}); };
  assert.equal(tell(FX.HEAVY, 'firepot').deed, 'lob');
  assert.equal(tell(FX.SHOVE).deed, 'shove');
  const { deed, sinceDeed } = tell(FX.ABILITY, 'volley');
  assert.equal(deed, 'volley');
  assert.ok(Math.abs(sinceDeed - 0.1) < 1e-9);
  assert.ok(Math.abs(tell(FX.JUMP).sinceJump - 0.1) < 1e-9);
});
