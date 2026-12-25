// The close-up sheet: the cast and the things, large, standing in a small piece of the game's own world, with
// the interface pieces laid on the earth below. It also shows the rig: one skeleton, twice, in two poses.

import { backdrop } from './backdrop.js';
import { ground, headstone, ledge, signpost, pit, coin, gem, beam, kettleHelm } from './props.js';
import { skeleton, jitter } from './skeleton.js';
import { fletcher, knight, crow } from './cast.js';
import { bake, put, groundShadow } from './lib/paint.js';
import { atmosphere, mistBehind } from './play.js';
import { levelTag, itemCard, button, vitals, captions, label } from './ui.js';

const W = 720;
const H = 720;
const FLOOR = 470;
const DECK = 292;
const at = (ctx, x, y, fn, rot = 0, k = 1) => { ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (k !== 1) ctx.scale(k, k); fn(); ctx.restore(); };

const NOTES = {
  r1: [
    ['PROPORTION', 'Hero 5\u00be heads tall. The dead have rib cages, hips and hinged jaws.'],
    ['LIGHT', 'One low sun from the left: forms turn into shade and cast soft shadows.'],
    ['MATERIAL', 'Bone, rusted iron, leather, wool, timber and mossy stone all read apart.'],
    ['WEAR', 'Patches, dents, soot and muddy hems, lightly. A thin contour holds shapes.'],
  ],
  r2: [
    ['PROPORTION', 'The same cut-out figures and joints as Illustrated. Only the paint changes.'],
    ['LIGHT', 'Blue hour: warm key, cold rim light, long ground shadows, lit belfry, mist.'],
    ['MATERIAL', 'No contour: light makes the edges. Metal glints, bone chalks, wool is matt.'],
    ['WEAR', 'Heavier rust, verdigris and fraying. Interface forged, stitched and nailed.'],
  ],
  m1: [
    ['EDGES', 'No contour line. Warm light catches the side that faces the sun.'],
    ['WEAR', 'Heavy rust, verdigris, moss and frayed hems.'],
    ['LIGHT', 'Low afternoon sun from the left. Each mission picks its own hour.'],
    ['INTERFACE', 'Clean cream cards, ink lettering, one gold button.'],
  ],
  m2: [
    ['EDGES', 'No contour line. Moonlight catches the side that faces the moon.'],
    ['WEAR', 'Heavy rust, verdigris, moss and frayed hems.'],
    ['LIGHT', 'The blue hour: a moon, a lit belfry, long shadows and mist.'],
    ['INTERFACE', 'The same clean cards and gold button as by day.'],
  ],
};
const TAGS = { r1: 'R1 \u00b7 ILLUSTRATED', r2: 'R2 \u00b7 RENDERED', m1: 'AFTERNOON', m2: 'BLUE HOUR' };

export function drawClose(ctx, K0) {
  const key = K0.level.key;
  // a quieter sky than the game's: one low bank of cloud, and the moon brought into the frame
  const sky = { ...K0.level.sky, banks: [{ y0: 0.5, h: 0.24, sx: 300, seed: 23, cov: 0.455 }], moon: { ...K0.level.sky.moon, x: 652, y: 232, r: 30 } };
  const K = { ...K0, level: { ...K0.level, sky } };
  const C = K.pal;
  ctx.save();
  ctx.translate(0, FLOOR - 600);
  backdrop(ctx, K, W, H + 130, 600);
  ctx.restore();
  mistBehind(ctx, K, W, FLOOR);

  ledge(ctx, K, 236, DECK + 5, 474, FLOOR, [262, 690], 3);
  ground(ctx, K, W, H, FLOOR);

  // --- on the ground: the champion, the grave, the loot ---
  at(ctx, 306, FLOOR, () => signpost(ctx, K, 'MIND THE', 'GRAVE'), 0, 1.12);
  at(ctx, 508, FLOOR + 2, () => headstone(ctx, K, { w: 60, h: 104, seed: 6, text: 'BRB', px: 23, tilt: 0.02 }));
  const climber = bake(K, [-38, -88, 34, 6], 1.3, (c, K2) => skeleton(c, K2, 'climb', { sunk: 19, seed: 9, gap: true }));
  at(ctx, 416, FLOOR, () => pit(ctx, K, () => put(ctx, K, climber, 6, 13, { k: 1 / 1.3 }), { lip: 20 }), 0, 1.3);
  beam(ctx, K, 586, FLOOR - 2, 120, 30);
  at(ctx, 586, FLOOR - 15, () => gem(ctx, K), 0, 1.9);
  for (const [x, y, k] of [[628, FLOOR - 10, 0], [652, FLOOR - 8, 1], [672, FLOOR - 11, 2]]) at(ctx, x, y, () => coin(ctx, K, k), 0, 1.5);
  const kn = bake(K, [-100, -270, 70, 8], 1.45, (c, K2) => knight(c, K2, {}));
  groundShadow(ctx, K, kn, 138, FLOOR + 3, { foot: 84, fx: 6, flat: 0.08 });
  put(ctx, K, kn, 138, FLOOR + 3);

  // --- on the ledge: the hero, the rabble (one skeleton in two poses), the archer ---
  const S = 2.1;
  const hero = bake(K, [-40, -100, 30, 6], S, (c, K2) => fletcher(c, K2, {}), { flip: true });
  groundShadow(ctx, K, hero, 290, DECK + 1, { flat: 0.045, foot: 36 });
  put(ctx, K, hero, 290, DECK + 1);
  const kit = { weapon: 'club', hat: 'pan', rag: '#6f4a3c', crack: true, seed: 5 };
  [['lurch', 432], ['swing', 532]].forEach(([pose, x]) => {
    const spr = bake(K, [-38, -88, 34, 6], S, (c, K2) => skeleton(c, K2, pose, kit));
    groundShadow(ctx, K, spr, x, DECK, { flat: 0.045, foot: 28 });
    put(ctx, K, spr, x, DECK);
  });
  const arch = bake(K, [-38, -88, 34, 6], S, (c, K2) => skeleton(c, K2, 'draw', { weapon: 'bow', hat: 'cap', rag: '#5d6650', seed: 21 }));
  groundShadow(ctx, K, arch, 646, DECK, { flat: 0.045, foot: 28 });
  put(ctx, K, arch, 646, DECK);
  const cr = bake(K, [-22, -30, 24, 22], 2.2, (c, K2) => crow(c, K2, { helm: true, flap: 0.9 }));
  put(ctx, K, cr, 566, 84);

  atmosphere(ctx, K, W, H, FLOOR);

  // --- names ---
  label(ctx, K, 'the Fletcher', 290, DECK + 27);
  label(ctx, K, 'Bone rabble', 432, DECK + 27);
  label(ctx, K, 'same parts, new pose', 536, DECK + 27);
  label(ctx, K, 'Grave archer', 648, DECK + 27);
  label(ctx, K, 'Carrion crow', 566, 132);
  label(ctx, K, 'Barrow knight', 138, FLOOR + 21);
  label(ctx, K, 'Open grave', 440, FLOOR + 21);
  label(ctx, K, 'Gem and coins', 630, FLOOR + 21);

  // --- the interface pieces, on the earth ---
  levelTag(ctx, K, 14, 14, TAGS[key]);
  const iconK = { ...K, light: { ...K.light, amb: null } };
  itemCard(ctx, K, 14, 502, 272, 204, {
    name: ['Sturdy Kettle Helm', 'of Long Arms'], kind: 'RARE \u00b7 HELM \u00b7 LEVEL 1', stats: ['+10 max health', '+18.9% pickup range'], flavour: 'Was a kettle. Still whistles in a high wind.',
  }, (c) => { c.scale(1.08, 1.08); kettleHelm(c, iconK); });
  button(ctx, K, 302, 504, 160, 46, 'Let\u2019s go!');
  vitals(ctx, K, 302, 574, 160);
  captions(ctx, K, 480, 500, 228, NOTES[key]);
}
