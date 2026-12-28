// What the heroes have on. The helms, coats, boots and cloaks are the paintings of items-worn.js, items-wardrobe.js, items-costume.js
// and items-outdoors.js, cut to each hero's size and hung on the parts he is made of, so that what is in the stash is what is on his back.
//
// A class draws itself as it always does, through a pen that knows what is worn (`dressed`): when the part a thing goes on
// is drawn, the thing is drawn with it, or in place of it. Only a cloak has to be asked for (`cloakBehind`, `cloakFront`),
// because it hangs from his neck and nothing else of him does. A part's name carries the gear's id: the rig keeps its
// pictures by name.
//
// FIT, in each class's own file, is how gear sits on that class (lengths in units, frames as in that file):
//   torso, shoulder   hips to neck, neck to shoulder
//   arm, leg          [length, width at the top, width at the end] of an upper arm and of a lower leg
//   fore              how far a sleeve comes down the forearm; 0 if he has sleeves there that no coat goes over
//   ankle             how high it is
//   chest             what the part between neck and belt is called
//   skirted           the part below the belt is his 'skirt' and moves with his thighs; if not, he has a robe there
//   skirt             half widths at the waist and at the hips, how far apart the thighs are, how far cloth stands off them
//   helm              [x, y, k]: the middle of his brow, from the middle of his head, and how large his head is
//   bare              what is under his own gear: head(out), shin(far) if his boots come up it, neck if something covers it

import { rgba, mix, darken, lighten } from './color.js';
import { MAT, pattern } from './tex.js';
import { fold, paint, poly, spline } from './paint.js';
import { leaf, rivet, strap, tube } from './items-parts.js';
import { RAD, limb } from './parts.js';
import { clamp } from './rig.js';
import { kettleHelm } from './props.js';
import { bedsheetcloak, buckle, clog, dentedplate, grasshoppercape, mail, poachershood, quilt, quiltedcoat, ringmail, stripes, swallowtailcloak, tartan, tincirclet, wing } from './items-worn.js';
import { beekeepersveil, duellistshat, gannetcape, goosedownmantle, herringbarrel, papercrown, pincushionvest, shoe, slipper, sweepscloak, undertakerscoat } from './items-wardrobe.js';
import { DRAB, GOWN, SHEET, TIDE, WINE, bandmastershat, candlesnuffer, dressinggown, fairgroundmask, feastdaydoublet, freetraderscoat, horsehairvest, marketdaycoat, nightshirt, nightwatchmanscap, pinstripe, slashed, steeplejackscap, tallymanscap, tassels, ticking } from './items-costume.js';
import { castor, dahlia, dandelioncape, motheatencloak, muck, rooferscloak, tarpaulin } from './items-outdoors.js';
import { table } from '../util.js';

// ---- helms -------------------------------------------------------------------------------------------------------

// at: the point of the painting that sits on the middle of the brow, and its scale; box: what it covers on a head, brow at
// (0, 0); back: turned round, for the ones that are painted facing right; hides: nothing of him hangs out of it
const HELMS = table({
  kettlehelm: { draw: kettleHelm, at: [0, 10, 0.35], box: [-12, -16, 9, 3] },
  poachershood: { draw: poachershood, at: [-4.5, -11.5, 0.37], box: [-12, -10, 16, 18], back: true },
  tincirclet: { draw: tincirclet, at: [0, 12, 0.3], box: [-9, -13, 9, 4] },
  duellistshat: { draw: duellistshat, at: [2, 8, 0.44], box: [-15, -15, 19, 7], back: true },
  papercrown: { draw: papercrown, at: [0, 12, 0.3], box: [-9, -13, 9, 4] },
  beekeepersveil: { draw: beekeepersveil, at: [0, -5, 0.44], box: [-16, -12, 16, 18], hides: true },
  nightwatchmanscap: { draw: nightwatchmanscap, at: [2, 12, 0.36], box: [-13, -14, 13, 6], back: true },
  fairgroundmask: { draw: fairgroundmask, at: [-2, -9, 0.36], box: [-13, -11, 14, 15], back: true },
  candlesnuffer: { draw: candlesnuffer, at: [1, 17, 0.38], box: [-13, -20, 14, 7], back: true },
  tallymanscap: { draw: tallymanscap, at: [2, 10, 0.37], box: [-13, -14, 14, 6], back: true },
  bandmastershat: { draw: bandmastershat, at: [1, 19, 0.38], box: [-12, -22, 13, 6], back: true },
  steeplejackscap: { draw: steeplejackscap, at: [0, 11, 0.36], box: [-10, -17, 10, 9] },
});

/** His head in a helm; `out`: dazed. */
const inHelm = (id, fit, out) => (ctx, K) => {
  const { draw, at: [x, y, k], back } = HELMS[id];
  const [bx, by, size] = fit.helm;
  const s = k * size;
  const face = () => { ctx.save(); fit.bare.head(out)(ctx, K); ctx.restore(); };
  const within = () => { ctx.translate(x, y); ctx.scale(back ? -1 / s : 1 / s, 1 / s); ctx.translate(-bx, -by); face(); };
  if (id !== 'poachershood') face();
  ctx.save();
  ctx.translate(bx, by); ctx.scale(back ? -s : s, s); ctx.translate(-x, -y);
  draw(ctx, K, within); // (to the others it only says that there is a head in it)
  ctx.restore();
};

// ---- coats -------------------------------------------------------------------------------------------------------

const small = (cloth) => (c, K) => { c.save(); c.scale(0.6, 0.6); cloth(c, K); c.restore(); };
const quilted = (cloth) => small((c, K) => { if (cloth) cloth(c); quilt(c, K); });
const rings = small((c) => mail(c, -50, -50, 50, 50, () => 0));

const ropeBelt = (c, K, w) => { tube(c, K, [[-w, -4.4], [-w * 0.4, -3], [w * 0.4, -3], [w, -4.8]], () => 1.9, '#c8b07a', { tex: MAT.linen }); tube(c, K, [[-w * 0.3, -3], [-w * 0.42, 1], [-w * 0.34, 4.4]], () => 1.4, '#c8b07a', { tex: MAT.linen }); };
const leatherBelt = (c, K, w) => {
  paint(c, K, poly([[-w, -6.4], [w, -7], [w + 0.2, -3.8], [-w - 0.2, -3.2]]), { col: K.pal.leather, box: [-w - 0.2, -7, w + 0.2, -3.2], kind: 'cyl', axis: 'x', tex: MAT.leather, ao: 0.6 });
  c.save(); c.translate(-w * 0.36, -4.9); c.scale(0.62, 0.62); buckle(c, K); c.restore();
};
const cordBelt = (c, K, w) => { tube(c, K, [[-w, -4.6], [-w * 0.4, -3.2], [w * 0.4, -3.2], [w, -5]], () => 2, K.pal.gold, { tex: MAT.linen, light: 1.3 }); tassels(c, K, -w * 0.3, -3.2, 0.62); };
const BLACK = '#3a3644';
/** The waist of a tailcoat: a seam, and two buttons to sit on. */
const seam = (c, K, w) => {
  paint(c, K, spline([[-w, -6.6, 0.3], [w, -7, 0.3], [w + 0.3, -3.6, 0.4], [0, -2.8], [-w - 0.3, -3.4, 0.4]], true, 0.4), { col: BLACK, box: [-w - 0.3, -7, w + 0.3, -2.8], kind: 'cyl', axis: 'x', tex: MAT.wool, ao: 0.5 });
  for (const x of [-0.3, 0.3]) rivet(c, K, x * w, -4.8, 0.7, '#6d6a78');
};

// cut: [half its width at the shoulders, the height of its neck, of its foot], in the painting, and where the foot comes on
//      him, from his hips
// skirt: what hangs from the belt; without one his own does. whole: one stiff piece, over his own skirt
// sleeve: of the arm nearer to us or the one further off; without one his own shirt does
const COATS = table({
  quiltedcoat: { draw: quiltedcoat, cut: [13.4, -24, 9, -3], skirt: { col: '#7f7a5c', tex: MAT.wool, len: 11, cloth: quilted(), belt: ropeBelt }, sleeve: (near, K) => ({ col: near ? K.pal.woolRed : '#d9cba6', tex: MAT.wool, cloth: quilted(near ? tartan : stripes) }) },
  ringmail: { draw: ringmail, cut: [13, -24, 9, -3], skirt: { col: '#6d7178', tex: MAT.iron, len: 9.6, cloth: rings, belt: leatherBelt }, sleeve: (near, K) => ({ col: mix(K.pal.iron, K.pal.ironDark, 0.3), tex: MAT.iron, cloth: rings, cuff: K.pal.leather }) },
  dentedplate: { draw: dentedplate, cut: [19, -20, 20, -4.6], skirt: { lames: true } },
  pincushionvest: { draw: pincushionvest, cut: [18.4, -24, 27, 1] },
  undertakerscoat: { draw: undertakerscoat, cut: [13.4, -24, 9, -3], skirt: { col: BLACK, tex: MAT.wool, len: 13, tails: true, belt: seam }, sleeve: () => ({ col: BLACK, tex: MAT.wool, cuff: '#efe7d2' }) },
  herringbarrel: { draw: herringbarrel, cut: [14.4, -21, 27, 10], whole: true },
  dressinggown: { draw: dressinggown, cut: [13.4, -24, 9, -3], skirt: { col: GOWN, tex: MAT.wool, len: 14, cloth: small(ticking), belt: cordBelt }, sleeve: () => ({ col: GOWN, tex: MAT.wool, cloth: small(ticking), cuff: '#9a4650' }) },
  feastdaydoublet: { draw: feastdaydoublet, cut: [13, -24, 17, -1], skirt: { col: WINE, tex: MAT.wool, len: 7 }, sleeve: () => ({ col: WINE, tex: MAT.wool, cloth: small(slashed), cuff: '#efe6d2' }) },
  marketdaycoat: { draw: marketdaycoat, cut: [13.4, -24, 12, -3], skirt: { col: DRAB, tex: MAT.wool, len: 12.4, belt: leatherBelt }, sleeve: () => ({ col: DRAB, tex: MAT.wool, cuff: '#8a6a42' }) },
  freetraderscoat: { draw: freetraderscoat, cut: [13.4, -24, 9, -3], skirt: { col: TIDE, tex: MAT.wool, len: 14, belt: leatherBelt }, sleeve: () => ({ col: TIDE, tex: MAT.wool, cuff: '#25404b' }) },
  nightshirt: { draw: nightshirt, cut: [13.4, -24, 9, -3], skirt: { col: SHEET, tex: MAT.linen, len: 16, cloth: small(pinstripe) }, sleeve: () => ({ col: SHEET, tex: MAT.linen, cloth: small(pinstripe), cuff: '#f8f4ea' }) },
  horsehairvest: { draw: horsehairvest, cut: [18.4, -24, 27, 1] },
});

/** The front of a coat, hips at (0, 0), its shoulders tipped by `tilt`. */
const front = (id, fit, tilt) => (ctx, K) => {
  const { draw, cut: [half, top, foot, at], skirt } = COATS[id];
  ctx.save();
  if (skirt) { // it goes in at the belt, and the rest is under that
    const [w, x] = [fit.skirt[0] + 0.6, fit.shoulder * 1.75];
    ctx.clip(spline([[-x, -fit.torso - 9, 0], [x, -fit.torso - 9, 0], [x, 9 - fit.torso, 0.3], [w, -8, 0.3], [w, at + 1, 0], [-w, at + 1, 0], [-w, -8, 0.3], [-x, 9 - fit.torso, 0.3]], true, 0.5));
  }
  ctx.translate(0, -fit.torso);
  if (!COATS[id].whole) ctx.transform(1, Math.tan(tilt * RAD), 0, 1, 0, 0);
  ctx.scale((fit.shoulder + 1.2) / half, (fit.torso + at) / (foot - top));
  ctx.translate(0, -top);
  draw(ctx, K, true);
  ctx.restore();
};

/** What hangs from the belt of a coat, on thighs at `a` and `b` degrees (the class files have their own of these). */
const below = (id, fit, a, b) => (ctx, K) => {
  const o = COATS[id].skirt;
  if (COATS[id].whole) front(id, fit, 0)(ctx, K);
  if (!o) return;
  const [waist, hip, side, off] = fit.skirt;
  if (o.lames) { // three hoops of steel, the lowest first
    const steel = mix(K.pal.iron, K.pal.tin, 0.25);
    for (let i = 2; i >= 0; i--) {
      const y = -5 + i * 2.7; const w = waist + 0.4 + i * (hip - waist + 1.6) * 0.42;
      const L = new Path2D(); L.moveTo(-w, y - 0.6); L.quadraticCurveTo(0, y + 1.8, w, y - 0.6); L.lineTo(w + 0.6, y + 2.6); L.quadraticCurveTo(0, y + 5.2, -w - 0.6, y + 2.6); L.closePath();
      strap(ctx, K, L, [-w - 0.7, y - 0.7, w + 0.7, y + 4], { col: darken(steel, 0.08), axis: 'y', rust: 0.9, gloss: 0.7 });
      for (const s of [-1, 1]) rivet(ctx, K, s * (w - 1.6), y + 1.4, 0.55);
    }
    return;
  }
  const at = (deg, x, len, out) => { const s = Math.sin(deg * RAD); const c = Math.cos(deg * RAD); return [x - s * len - c * out, 0.5 + c * len - s * out]; };
  const f = at(a, -side, o.len, off - Math.max(0, a - 40) * 0.05);
  const h = at(b, side, o.len + (o.tails ? 3 : 0), -off);
  const f1 = at(a, -side, o.len + 0.8, 1);
  const h1 = at(b, side, o.len + 0.8, -1);
  const low = o.tails ? 3 : Math.max(f1[1], h1[1]) * 0.55 + o.len * 0.52; // tails part in front
  const P = spline([[-waist, -5.4, 0.3], [-hip, -0.8], [...f, 0.3], [...f1, 0.3], [-1.4, low, 0.3], [2, low + 0.5, 0.3], [...h1, 0.3], [...h, 0.3], [hip, -0.8], [waist, -5.8, 0.3]], true, 0.55);
  const box = [Math.min(f[0], -hip) - 0.5, -6, Math.max(h[0], hip) + 0.5, Math.max(low, f1[1], h1[1], h[1]) + 1];
  if (o.tails) { // the lining is nobody's business
    const lining = poly([[-waist * 0.6, -4], [waist * 0.6, -4], [h1[0] * 0.6, h1[1] - 2], [f1[0] * 0.6, f1[1] - 2]]);
    paint(ctx, K, lining, { col: '#d9973c', box, kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.6, detail: (c) => { c.fillStyle = 'rgba(168,56,42,0.85)'; for (let i = 0; i < 60; i++) { c.beginPath(); c.arc(-12 + (i % 10) * 2.6 + (Math.floor(i / 10) % 2) * 1.3, -4 + Math.floor(i / 10) * 2.8, 0.7, 0, Math.PI * 2); c.fill(); } } });
  }
  paint(ctx, K, P, {
    col: o.col, box, kind: 'cyl', axis: 'y', tex: o.tex, ao: 0.6, light: o.tails ? 0.7 : 1,
    detail: (c) => {
      if (o.cloth) o.cloth(c, K);
      for (const t of [0.12, 0.34, 0.62, 0.88]) fold(c, K, [[(t - 0.5) * 2 * waist, -5], [(t - 0.5) * 2 * hip, 1], [f[0] + (h[0] - f[0]) * t, box[3]]], 0.7, 0.45);
      c.globalAlpha = 0.5 * K.wear; c.fillStyle = pattern(c, 'grime', 0.13, 3, 5); c.fillRect(box[0], 3, box[2] - box[0], 16); c.globalAlpha = 1;
    },
  });
  if (o.belt) o.belt(ctx, K, waist + 0.6);
};

/** A sleeve of a coat, `len` long from (0, 0); `cuffed`: it ends there. */
const sleeve = (coat, far, len, w0, w1, cuffed) => (ctx, K) => {
  const o = coat.sleeve(!far, K);
  limb(ctx, K, len, w0, w1, o.col, o.tex, { far, light: o.col === BLACK ? 1.4 : 1, detail: (c) => { if (o.cloth) o.cloth(c, K); fold(c, K, [[-w0 / 2, len * 0.62], [0, len * 0.72], [w0 / 2, len * 0.64]], 0.4, 0.45); } });
  if (cuffed && o.cuff) paint(ctx, K, spline([[-w1 * 0.56, len - 1.2, 0.3], [w1 * 0.56, len - 1.3, 0.3], [w1 * 0.6, len + 1.2, 0.3], [-w1 * 0.6, len + 1.3, 0.3]], true, 0.3), { col: o.cuff, box: [-w1 * 0.6, len - 1.3, w1 * 0.6, len + 1.3], kind: 'cyl', axis: 'y', tex: MAT.linen, far, ao: 0.5 });
};

// ---- boots -------------------------------------------------------------------------------------------------------

// Feet are painted with the ankle at (0, 0), the toe to the left and the sole on y = 3.6.
const brown = (K) => mix(K.pal.leatherDark, K.pal.leather, 0.5);
const HIDE = '#a9743c';
const MOULD = '#6d7c3f';

/** The foot of a leather boot. */
function foot(ctx, K, col, toe, far) {
  const P = spline([[3.3, -1.8, 0.4], [3.5, 3.5, 0.3], [-toe + 0.8, 3.5, 0.3], [-toe - 0.3, 1.8], [-toe + 1.4, -0.2], [-3.9, -1.7], [-2.9, -3.2]], true, 0.6);
  paint(ctx, K, P, {
    col, box: [-toe - 0.4, -3.2, 3.6, 3.6], kind: 'cyl', axis: 'x', tex: MAT.leather, far, ao: 0.7, light: 1.2,
    detail: (c) => { c.fillStyle = rgba('#1c130d', 0.85); c.fillRect(-toe - 1, 2.6, toe + 6, 1); c.globalAlpha = 0.5 * K.wear + 0.15; c.fillStyle = pattern(c, 'grime', 0.08, 4, 3); c.fillRect(-toe - 1, 0.6, toe + 6, 3); },
  });
}
/** The painting of a low shoe, toe to the right: turned round, and its opening put at the ankle. */
const low = (x, y, k, draw) => (ctx, K, toe, far) => { ctx.translate(0, 3.7); ctx.scale(-k * (toe / 9.2), k); ctx.translate(-x, -y); draw(ctx, K, far); };

// leg: the colour of a boot that comes up the shin, and what is on it; box: what the foot covers
const BOOTS = table({
  courierboots: {
    leg: (K) => mix(K.pal.leather, '#a4622e', 0.3), box: [-12, -15, 15, 6],
    on: (ctx, K, w, far) => paint(ctx, K, spline([[-w * 0.6, -1.2], [w * 0.6, -1.4], [w * 0.64, 2.6], [-w * 0.64, 2.9]], true, 0.4), { col: lighten(K.pal.leather, 0.14), box: [-w * 0.64, -1.4, w * 0.64, 2.9], kind: 'cyl', axis: 'y', tex: MAT.leather, far, ao: 0.6 }),
    foot: (ctx, K, toe, far) => { foot(ctx, K, mix(K.pal.leather, '#a4622e', 0.3), toe, far); ctx.scale(-1, 1); wing(ctx, K, -2.2, -2, 0.52, far); },
  },
  greasedclogs: { box: [-12, -7, 7, 7], foot: low(-7, 2, 0.28, (ctx, K, far) => clog(ctx, K, 0, 0, 1, far, 6)) },
  millstoneboots: {
    leg: (K) => mix(K.pal.leatherDark, K.pal.leather, 0.35), box: [-14, -7, 9, 8],
    on: (ctx, K, w) => strap(ctx, K, poly([[-w * 0.58, 1.6], [w * 0.58, 1.2], [w * 0.58, 3.2], [-w * 0.58, 3.6]]), [-w * 0.6, 1.2, w * 0.6, 3.6], { axis: 'y', rust: 1 }),
    foot: (ctx, K, toe, far) => {
      const [x0, x1] = [-toe - 2.6, 6.4]; const mid = (x0 + x1) / 2; const r = (x1 - x0) / 2; const y = 1.4;
      const rim = new Path2D(); rim.moveTo(x0, y); rim.lineTo(x0, y + 1.6); rim.bezierCurveTo(x0, y + 4.8, x1, y + 4.8, x1, y + 1.6); rim.lineTo(x1, y); rim.closePath();
      paint(ctx, K, rim, { col: K.pal.stoneDark, box: [x0, y, x1, y + 4], kind: 'cyl', axis: 'y', tex: MAT.stone, ao: 0.5, far });
      const face = new Path2D(); face.ellipse(mid, y, r, 2, 0, 0, Math.PI * 2);
      paint(ctx, K, face, { col: K.pal.stone, box: [x0, y - 2, x1, y + 2], kind: 'flat', face: [-0.2, -1], tex: MAT.stone, ao: 0.3, far });
      ctx.save(); ctx.translate(0, -1.2); foot(ctx, K, mix(K.pal.leatherDark, K.pal.leather, 0.35), toe, far); ctx.restore();
      for (const [x, w] of [[-toe * 0.55, 1.5], [1.6, 1.5]]) { strap(ctx, K, poly([[x, -1.6], [x + w, -1.6], [x + w + 0.4, 4], [x - 0.4, 4]]), [x - 0.5, -1.6, x + w + 0.5, 4], { axis: 'y', rust: 1 }); rivet(ctx, K, x + w / 2, 3.2, 0.5); }
    },
  },
  debtorsshoes: { box: [-12, -7, 7, 7], foot: low(-7, 4.4, 0.27, (ctx, K, far) => shoe(ctx, K, 0, 0, 0, 1, far, 7)) },
  absentslippers: { box: [-12, -7, 8, 7], foot: low(-8, 4, 0.29, (ctx, K) => slipper(ctx, K, 8)) },
  hobnailboots: {
    leg: (K) => brown(K), box: [-12, -5, 6, 6],
    on: (ctx, K, w, far, len) => { ctx.strokeStyle = rgba('#d8c69a', far ? 0.6 : 0.95); ctx.lineWidth = 0.42; ctx.lineCap = 'round'; ctx.beginPath(); for (let y = 0.8; y < len - 1; y += 1.7) { ctx.moveTo(-w * 0.46, y); ctx.lineTo(-w * 0.12, y + 0.9); ctx.moveTo(-w * 0.12, y); ctx.lineTo(-w * 0.46, y + 0.9); } ctx.stroke(); },
    foot: (ctx, K, toe, far) => {
      foot(ctx, K, brown(K), toe, far);
      paint(ctx, K, spline([[-toe + 2.8, -0.7, 0.3], [-toe + 0.6, 0.4], [-toe - 0.5, 2], [-toe + 0.4, 3.5, 0.3], [-toe + 3, 3.4, 0.3]], true, 0.6), { col: K.pal.iron, box: [-toe - 0.5, -0.7, -toe + 3, 3.5], kind: 'ball', tex: MAT.iron, gloss: 0.8, ao: 0.6, far });
      for (let x = -toe + 1; x < 3.4; x += 1.5) rivet(ctx, K, x, 3.9, 0.55, '#a9adb2');
    },
  },
  cattlemarketboots: {
    leg: () => HIDE, box: [-12, -5, 6, 6],
    on: (ctx, K, w, far) => { for (const y of [0.9, 2.3]) tube(ctx, K, [[-w * 0.6, y], [0, y + 0.6], [w * 0.6, y]], () => 1.1, '#e2bf6c', { tex: MAT.linen, far }); tube(ctx, K, [[-w * 0.5, 1.6], [-w * 0.95, 0.2], [-w * 1.1, 2.4]], () => 0.8, '#e2bf6c', { tex: MAT.linen, far }); },
    foot: (ctx, K, toe, far) => {
      foot(ctx, K, HIDE, toe, far);
      paint(ctx, K, spline([[-toe + 2.6, -0.7, 0.3], [-toe + 0.6, 0.4], [-toe - 0.5, 2], [-toe + 0.4, 3.5, 0.3], [-toe + 2.8, 3.4, 0.3]], true, 0.6), { col: K.pal.iron, box: [-toe - 0.5, -0.7, -toe + 2.8, 3.5], kind: 'ball', tex: MAT.iron, gloss: 0.8, ao: 0.6, far });
      paint(ctx, K, poly([[-toe + 2.8, 2], [3.4, 1.4], [3.5, 3.5], [-toe + 2.8, 3.5]]), { col: K.pal.soil, box: [-toe + 2.8, 1.4, 3.5, 3.5], kind: 'flat', tex: MAT.earth, texUnit: 0.4, far, cast: false });
    },
  },
  allotmentboots: {
    leg: () => MOULD, box: [-13, -12, 7, 7],
    on: (ctx, K, w, far) => paint(ctx, K, spline([[-w * 0.6, -1.2], [w * 0.6, -1.4], [w * 0.64, 1.8], [-w * 0.64, 2.1]], true, 0.4), { col: lighten(MOULD, 0.24), box: [-w * 0.64, -1.4, w * 0.64, 2.1], kind: 'cyl', axis: 'y', tex: MAT.leather, far, ao: 0.6 }),
    foot: (ctx, K, toe, far) => { // some of the bed has come with them
      foot(ctx, K, MOULD, toe, far);
      if (!far) { tube(ctx, K, [[-3.4, 0], [-4.4, -3], [-3.8, -5.4]], () => 0.8, '#5e7c38', { tex: MAT.linen }); leaf(ctx, K, -4.2, -2.6, -2.7, 3.6, '#7ba048'); dahlia(ctx, K, -3.8, -6.6, 3.1); }
      muck(ctx, K, [[-toe - 1.4, 3.6, 0.3], [-toe - 1.4, 1.6], [-toe + 2, 0.4], [-2, 1.4], [2, 0], [4.8, 1], [5, 3.6, 0.3]], [-toe - 1.4, 0, 5, 3.6], far);
    },
  },
  downhillshoes: {
    box: [-13, -8, 8, 7],
    foot: (ctx, K, toe, far) => {
      ctx.save(); ctx.translate(0, -1.7); foot(ctx, K, '#c08650', toe, far); ctx.restore();
      paint(ctx, K, poly([[-toe - 0.8, 1.2], [4.4, 1.2], [4.4, 2.4], [-toe - 0.8, 2.4]]), { col: K.pal.wood, box: [-toe - 0.8, 1.2, 4.4, 2.4], kind: 'cyl', axis: 'x', tex: MAT.woodAcross, far, ao: 0.4 });
      for (const x of [-toe + 1.4, 2.4]) castor(ctx, K, x, 2.9, 1.9, far);
    },
  },
  unwipedboots: {
    leg: () => '#7a5636', box: [-14, -7, 8, 8],
    on: (ctx, K, w, far) => muck(ctx, K, [[-w * 0.62, 3.6], [-w * 0.2, 2.2], [w * 0.2, 3.4], [w * 0.62, 2.4], [w * 0.7, 9], [-w * 0.7, 9]], [-w * 0.7, 2.2, w * 0.7, 9], far),
    foot: (ctx, K, toe, far) => { foot(ctx, K, '#7a5636', toe, far); muck(ctx, K, [[-toe - 2.6, 3.9, 0.3], [-toe - 2.4, 0.6], [-toe + 1, -1.4], [-toe * 0.4, -1.2], [-1, -3.4], [3.6, -3], [5.6, 0.4], [6, 3.9, 0.3], [1, 4.6], [-toe * 0.5, 4]], [-toe - 2.6, -3.4, 6, 4.6], far); },
  },
});

// ---- cloaks ------------------------------------------------------------------------------------------------------

// draw, and what the back of it covers, hanging from his neck at (0, 0)
const CLOAKS = table({
  grasshoppercape: [grasshoppercape, [-22, -2.5, 22, 48]], bedsheetcloak: [bedsheetcloak, [-20, -2.5, 20, 47]], swallowtailcloak: [swallowtailcloak, [-24, -2.5, 24, 48]],
  goosedownmantle: [goosedownmantle, [-22, -2.5, 22, 42]], sweepscloak: [sweepscloak, [-24, -13, 26, 47]], gannetcape: [gannetcape, [-30, -2.5, 30, 46]],
  rooferscloak: [rooferscloak, [-22, -2.5, 22, 47]], dandelioncape: [dandelioncape, [-24, -2.5, 24, 48]], motheatencloak: [motheatencloak, [-22, -2.5, 22, 48]], tarpaulin: [tarpaulin, [-22, -2.5, 22, 47]],
});

/**
 * A cloak, behind everything else of him, from his neck: it hangs a little back, streams out behind him when he runs and up
 * when he falls, and in a glide it is what he glides on.
 */
export function cloakBehind(pen, act, p, neck) {
  const id = act.wear.cloak;
  if (!id) return;
  const wind = Math.max(0, p.wind);
  const wave = (1.2 + 5 * wind + 4 * p.wide) * Math.sin(act.clock * (1.8 + 9 * Math.min(1, wind + p.wide)));
  const deg = -clamp(7 + 40 * wind + 34 * Math.max(0, p.lift) + 84 * p.wide, 0, 104) * (1 - p.low) + wave * (1 - p.low);
  pen.part(`${id}Back`, [neck[0] + 1.4, neck[1] + 1], deg, CLOAKS[id][1], (ctx, K) => { ctx.scale(0.78, 0.82); ctx.translate(0, 23); CLOAKS[id][0](ctx, K, 'back'); });
}

/** What of a cloak is over his shoulders, tipped by `tilt`: its collar, and whatever holds it shut. */
export function cloakFront(pen, act, neck, tilt, fit) {
  const id = act.wear.cloak;
  if (!id) return;
  const k = (fit.shoulder + 1) / 13;
  pen.part(`${id}Front`, neck, tilt, [-15 * k, -5 * k, 15 * k, 26 * k], (ctx, K) => { ctx.scale(k, k * 0.86); ctx.translate(0, 23); CLOAKS[id][0](ctx, K, 'front'); });
}

// ---- putting it on -----------------------------------------------------------------------------------------------

/** What of a HeroStats.look shows on him: { helm, armor, boots, cloak }, base ids, null for nothing and for what nobody has heard of. */
export function wearOf(look) {
  const known = (kinds, id) => (typeof id === 'string' && kinds[id] ? id : null);
  const { helm, armor, boots, cloak } = look || {};
  return { helm: known(HELMS, helm), armor: known(COATS, armor), boots: known(BOOTS, boots), cloak: known(CLOAKS, cloak) };
}

/** `pen` for a hero in `wear`: what he wears is drawn with the part it goes on, or in its place. */
export function dressed(pen, wear, fit) {
  const { helm, armor, boots, cloak } = wear;
  if (!helm && !armor && !boots && !cloak) return pen;
  const coat = COATS[armor];
  const boot = BOOTS[boots];
  const { bare } = fit;
  const [upper, w0, w1] = fit.arm;
  const [shin, c0, c1] = fit.leg;

  const part = (name, at, deg, box, paint, cast, k) => {
    const [, kind, which] = /^([a-z]+)(.*)$/.exec(name);
    const own = () => pen.part(name, at, deg, box, paint, cast, k);
    /** Another part in its place, `id` being whose it is; and one with something over what was there. */
    const put = (id, room, painter) => pen.part(`${id}|${name}`, at, deg, room, painter, cast, k);
    const over = (id, room, painter) => put(id, room, (ctx, K) => { ctx.save(); paint(ctx, K); ctx.restore(); painter(ctx, K); });
    const far = which[0] === 'F' || which[0] === 'D' ? 0.35 : 0;

    if (helm && kind === 'head') {
      const [x, y, size] = fit.helm;
      const [x0, y0, x1, y1] = HELMS[helm].box;
      return put(helm, [Math.min(box[0], x + x0 * size), y + y0 * size, Math.max(box[2], x + x1 * size), Math.max(box[3], y + y1 * size)], inHelm(helm, fit, which === 'Out'));
    }
    if (helm && (kind === 'plume' || (kind === 'beard' && HELMS[helm].hides))) return undefined;
    if ((coat || cloak) && (kind === 'mantle' || kind === 'fur')) return bare.neck && pen.part('neck', at, deg, [-5, -5, 4, 3], bare.neck);
    if (coat && kind === fit.chest) {
      const w = (fit.shoulder + 1.2) * 1.75;
      if (coat.whole) own(); else over(armor, [Math.min(box[0], -w), Math.min(box[1], -fit.torso - 6), Math.max(box[2], w), Math.max(box[3], 5)], front(armor, fit, Number(which)));
      return fit.skirted ? undefined : pen.part(`${armor}|skirt`, at, deg, [-20, -fit.torso - 9, 20, 20], below(armor, fit, 10, -10), true);
    }
    if (coat && kind === 'skirt') {
      if (!coat.skirt || coat.skirt.lames) own();
      if (coat.whole || (coat.skirt && coat.skirt.lames)) return pen.part(`${armor}|skirt`, at, deg, [-20, -fit.torso - 9, 20, 20], below(armor, fit, 0, 0), true);
      return coat.skirt && put(armor, [box[0], box[1], box[2], box[3] + 4], below(armor, fit, ...which.split(',').map(Number)));
    }
    if (coat && coat.sleeve && kind === 'arm') return put(armor, box, sleeve(coat, far, upper, w0, w1));
    if (coat && coat.sleeve && kind === 'fore' && fit.fore) return over(armor, box, sleeve(coat, far, fit.fore, w1 + 0.3, w1 - 0.5, true));
    if (boot && kind === 'shin') return put(boots, box, (ctx, K) => {
      ctx.save(); (bare.shin ? bare.shin(far) : paint)(ctx, K); ctx.restore();
      if (!boot.leg) return;
      ctx.translate(0, shin * 0.46);
      limb(ctx, K, shin * 0.54, c0, c1, boot.leg(K), MAT.leather, { far, detail: (c) => { for (const y of [4.4, 6.2]) fold(c, K, [[-3, y - 0.8], [0, y], [3, y - 0.9]], 0.4, 0.5); } });
      boot.on(ctx, K, c0, far, shin * 0.54);
    });
    if (boot && kind === 'foot') return put(boots, boot.box, (ctx, K) => { ctx.scale(1, fit.ankle / 3.6); boot.foot(ctx, K, which.endsWith('1') ? 9.2 : 7, far); });
    return own();
  };
  return { ...pen, part };
}
