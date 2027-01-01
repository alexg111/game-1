// What has been painted is let go of when nobody can want it again (headless). Android closes a page that holds on to it all.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LIGHT } from '../src/shared/contracts.js';
import { createGfx } from '../src/render/gfx.js';
import { createBackdrop } from '../src/render/backdrop.js';
import { createCavern } from '../src/render/cavern.js';
import { createWorkshop } from '../src/render/workshop.js';

const anything = new Proxy(() => {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : anything), apply: () => anything, set: () => true });
const pictures = []; // every one that was finished
globalThis.OffscreenCanvas = class {
  constructor(width, height) { Object.assign(this, { width, height }); }
  getContext() { return anything; }
  transferToImageBitmap() { const picture = { closed: false, close() { this.closed = true; } }; pictures.push(picture); return picture; }
};
globalThis.Path2D = function () { return anything; };
globalThis.DOMMatrix = globalThis.Path2D;
const open = () => pictures.filter((p) => !p.closed).length;
const one = (g, key) => g.sprite(key, 0, 0, 10, 10, () => {});

test('gfx: a sprite is a finished picture, not the canvas it was painted on', () => {
  const g = createGfx(anything);
  assert.ok(pictures.includes(one(g, 'bone').img));
  g.shadow(one(g, 'bone'), 0, 0, 4);
  assert.ok(pictures.includes(one(g, 'bone').shade.img), 'and so is its shadow');
});

test('gfx: another light, or another size of window, lets go of everything that was painted for the last', () => {
  const g = createGfx(anything);
  const before = open();
  g.light(LIGHT.NOON);
  g.shadow(one(g, 'bone'), 0, 0, 4);
  g.light(LIGHT.NOON);
  assert.equal(open(), before + 2, 'the same light again changes nothing');
  g.light(LIGHT.LAMPLIGHT);
  assert.equal(open(), before, 'the sprite and its shadow');
  one(g, 'bone');
  g.scale(2);
  one(g, 'bone');
  assert.equal(open(), before + 2, 'the world and the sky each have a scale of their own');
  g.scale(3, true);
  assert.equal(open(), before);
});

for (const [name, create, light] of [['hills', createBackdrop, LIGHT.NOON], ['cave', createCavern, LIGHT.LAMPLIGHT], ['workshop', createWorkshop, LIGHT.FURNACE]]) {
  test(`gfx: the ${name} behind one mission make way for those behind the next`, () => {
    const g = createGfx(anything);
    g.light(light);
    const layer = create();
    const mine = (seed) => [...g.cache.keys()].filter((key) => key.startsWith(`~${seed}|`)).length;
    layer.warm(g, { width: 6000, decor: { seed: 1 } }).at(-1)();
    one(g, 'bone');
    assert.equal(mine(1), 1);
    const before = open();
    layer.warm(g, { width: 6000, decor: { seed: 1 } });
    assert.equal(mine(1), 1, 'the same mission again finds it painted');
    layer.warm(g, { width: 6000, decor: { seed: 2 } });
    assert.equal(mine(1), 0);
    assert.equal(open(), before - 1);
    assert.ok(g.cache.has('bone'), 'what any mission can use stays');
  });
}
