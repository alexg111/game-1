// The Pit Boss, who runs Deepwarren. Drawn FACING LEFT, feet on (0, 0), about 178 units to the top of his hat. He has not dug
// anything in eleven years, and it shows: the cuffs are white, the waistcoat is full, and the medal is one he gave himself.

import { darken, lighten, mix, rgba } from './color.js';
import { foot, head, PELT, SKIN } from './gob.js';
import { bigHand, mirrored } from './mover.js';
import { boxOf, ellipse, fold, glow, paint, rrect, spline, strand } from './paint.js';
import { RAD, frame, ik, seg } from './parts.js';
import { MAT, pattern } from './tex.js';

const TAU = Math.PI * 2;
const FONT = "Grandstander, 'Trebuchet MS', sans-serif";
const HIPS = [0, -52];
const COAT = '#3d3646';
const VEST = '#a07c3c';

/** Standing about, prop on his shoulder: what a pose leaves out, it takes from here. `prop`: degrees off straight up, back positive; null: he has put it down. */
const STAND = {
  x: 0, bob: 0, lean: -4, footN: [-17, 0], footF: [17, 0], handN: [-30, -84], handF: [34, -76], prop: 38, both: false,
  head: [0, 0], jaw: 5, ears: 8, sway: 0, whistle: false, belly: [0, 0], look: 0, up: 0,
};

/** A pit prop: a length of trunk with an iron shoe, from the hand that holds it at (0, 0), running up -y. */
export function pitProp(ctx, K) {
  const C = K.pal;
  paint(ctx, K, spline([[-5.4, 20, 0.2], [-6.2, -10], [-7.6, -48], [-8.4, -92, 0.2], [8.2, -92, 0.2], [7.6, -48], [6, -10], [5.2, 20, 0.2]], true, 0.4), {
    col: mix(C.wood, C.woodOld, 0.5), box: [-8.4, -92, 8.4, 20], kind: 'cyl', axis: 'y', tex: MAT.wood, texUnit: 1.8, ao: 0.6,
    detail: (c) => { fold(c, K, [[-2, 18], [-3, -30], [-4, -88]], 1, 0.5); fold(c, K, [[3, 10], [3, -40], [4, -88]], 0.8, 0.4); for (const [x, y] of [[1, -20], [-3, -58], [4, -74]]) { c.fillStyle = rgba(K.light.shadowCol, 0.65); c.beginPath(); c.ellipse(x, y, 2, 3, 0.1, 0, TAU); c.fill(); } },
  });
  for (const y of [-88, -64]) paint(ctx, K, rrect(-10, y, 20, 9, 2), { col: C.ironDark, box: [-10, y, 10, y + 9], kind: 'cyl', axis: 'y', tex: MAT.iron, gloss: 0.6, ao: 0.5, detail: (c) => { c.globalAlpha = 0.8; c.fillStyle = pattern(c, 'rust', 0.25, y, 3); c.fillRect(-11, y, 22, 10); c.globalAlpha = 1; } });
  paint(ctx, K, ellipse(0, -92, 8.2, 2.8), { col: lighten(C.wood, 0.2), box: [-8.2, -94.8, 8.2, -89.2], kind: 'soft', tex: MAT.wood, ao: 0.4, detail: (c) => { c.strokeStyle = rgba(C.woodDark, 0.8); c.lineWidth = 0.6; for (const r of [2, 4, 6]) { c.beginPath(); c.ellipse(0, -92, r, r * 0.34, 0, 0, TAU); c.stroke(); } } });
}

/** His hat, in the head's frame: a bowler, with a plate on it in case of doubt. */
function bowler(ctx, K, flip) {
  const C = K.pal;
  const felt = '#2f2a33';
  paint(ctx, K, spline([[-6.8, -5, 0.3], [-7.4, -10], [-4, -14.6], [1, -15.8], [6, -14.2], [8.4, -9.6], [7.8, -4.6, 0.3]], true, 0.6), { col: felt, box: [-7.5, -15.9, 8.5, -4.6], kind: 'ball', tex: MAT.wool, ao: 0.6, light: 1.5, gloss: 0.35 });
  paint(ctx, K, spline([[-7.4, -7.4, 0.3], [0, -8.2], [8.2, -7, 0.3], [8, -4.8, 0.3], [0, -6], [-7.2, -5, 0.3]], true, 0.5), { col: C.woolRed, box: [-7.4, -8.2, 8.2, -4.8], kind: 'cyl', axis: 'x', tex: MAT.linen, ao: 0.4 });
  paint(ctx, K, spline([[-13, -5.6, 0.4], [-7, -6.2], [0, -5.6], [8, -5.8], [13.4, -6.8, 0.4], [10, -3.6], [0, -3.2], [-9.6, -3.4]], true, 0.6), { col: felt, box: [-13, -6.8, 13.4, -3.2], kind: 'cyl', axis: 'x', tex: MAT.wool, ao: 0.5, light: 1.4 });
  paint(ctx, K, rrect(-6, -12.4, 9.4, 4.4, 0.8), { col: C.brass, box: [-6, -12.4, 3.4, -8], kind: 'cyl', axis: 'x', gloss: 1.2, ao: 0.4, light: 1.4 });
  ctx.save(); ctx.translate(-1.3, -9.1); if (flip) ctx.scale(-1, 1); ctx.fillStyle = rgba('#2a1a10', 0.9); ctx.textAlign = 'center'; ctx.font = `900 3.6px ${FONT}`; ctx.fillText('BOSS', 0, 0.1); ctx.restore();
}

/** @param {object} [pose] what differs from STAND. `up` > 0: he is hanging, and his feet are where they are and not on the floor */
export function pitboss(ctx, K, pose) {
  const p = { ...STAND, ...pose };
  const C = K.pal;
  const Ls = K.light.shadowCol;
  const flip = mirrored(ctx);
  const cos = Math.cos(p.lean * RAD);
  const sin = Math.sin(p.lean * RAD);
  const at = ([x, y]) => { const dx = x - HIPS[0]; const dy = y - HIPS[1]; return [p.x + HIPS[0] + dx * cos + dy * sin, p.bob + HIPS[1] - dx * sin + dy * cos]; };
  const inTrunk = (fn) => { ctx.save(); ctx.translate(p.x + HIPS[0], p.bob + HIPS[1]); ctx.rotate(-p.lean * RAD); ctx.translate(-HIPS[0], -HIPS[1]); fn(); ctx.restore(); };
  const [bx, by] = p.belly;

  const arm = (sh, to, far) => {
    const from = at(sh);
    const elbow = ik(from, to, 29, 28, p.up ? 1 : -1);
    seg(ctx, K, from, elbow, 23, 18, COAT, MAT.wool, { far, texUnit: 2, detail: (c) => { fold(c, K, [[-9, 16], [0, 20], [9, 16]], 1.2, 0.5); fold(c, K, [[-8, 24], [0, 26], [8, 23]], 1, 0.4); } });
    seg(ctx, K, elbow, to, 18, 15, COAT, MAT.wool, { far, texUnit: 2, on: (len) => {
      paint(ctx, K, rrect(-8, len - 8, 16, 8, 2.4), { col: '#ece5d4', box: [-8, len - 8, 8, len], kind: 'cyl', axis: 'y', tex: MAT.linen, far, ao: 0.5, light: 1.2 }); // spotless
      paint(ctx, K, ellipse(0, len - 4, 1.4, 1.4), { col: C.brass, box: [-1.4, len - 5.4, 1.4, len - 2.6], kind: 'ball', gloss: 1, far, ao: 0.3 });
      frame(ctx, [0, len], 0, () => bigHand(ctx, K, far));
    } });
  };
  const leg = (hx, [fx, lift], far) => {
    const hip = at([hx, -50]);
    const ank = [fx, -7 - lift];
    const knee = ik(hip, ank, 23, 22, 1);
    const stripe = (c) => { c.strokeStyle = rgba(C.linen, 0.35); c.lineWidth = 0.7; for (const x of [-9, -4.6, 0, 4.6, 9]) { c.beginPath(); c.moveTo(x, -8); c.lineTo(x, 30); c.stroke(); } fold(c, K, [[-9, 12], [0, 16], [9, 12]], 1.1, 0.5); };
    seg(ctx, K, hip, knee, 26, 20, '#4d4654', MAT.wool, { far, texUnit: 2, detail: stripe });
    seg(ctx, K, knee, ank, 19, 14, '#4d4654', MAT.wool, { far, texUnit: 2, detail: stripe });
    frame(ctx, ank, p.up ? 34 : Math.min(30, lift * 1.6), () => {
      paint(ctx, K, rrect(-10, -7, 20, 9, 3), { col: C.linen, box: [-10, -7, 10, 2], kind: 'cyl', axis: 'y', tex: MAT.linen, texUnit: 2, far, ao: 0.5 }); // spats, with no shoes to go under them
      ctx.scale(2.6, 2.6); foot(ctx, K, { skin: PELT, far });
    });
  };

  arm([24, -116], p.handF, 0.75);
  leg(12, p.footF, 0.7);
  leg(-11, p.footN, 0);
  // the coat behind: two tails
  const tail = (x, y, t = 0.4) => [p.x + x + p.sway, y + p.bob * 0.6 + (p.up ? 14 : 0), t];
  const back = [[...at([8, -126])], [...at([34, -114])], [...at([44, -86])], [...at([40, -56])], tail(42, -30), tail(34, -22, 0.2), tail(26, -34, 0.2), tail(16, -24, 0.2), tail(8, -44)];
  paint(ctx, K, spline(back, true, 0.55), { col: COAT, box: boxOf(back, 3), kind: 'cyl', axis: 'y', tex: MAT.wool, texUnit: 2, ao: 0.6, detail: (c) => { fold(c, K, [at([26, -110]), at([34, -80]), tail(32, -34).slice(0, 2)], 1.3, 0.5); } });
  inTrunk(() => {
    // the waistcoat: every inch of it in use
    const belly = spline([[-10, -126], [-27 + bx * 0.5, -112], [-41 + bx, -86 + by], [-39 + bx, -62 + by], [-25 + bx, -46 + by, 0.4], [2, -43, 0.4], [26, -50], [35, -76], [30, -108], [12, -126]], true, 0.6);
    paint(ctx, K, belly, {
      col: VEST, box: [-43 + bx, -127, 36, -42 + by], kind: 'ball', tex: MAT.linen, texUnit: 2, ao: 0.65, light: 1.2,
      detail: (c) => {
        c.fillStyle = rgba('#5a3a1c', 0.38); for (let y = -124; y < -40; y += 9) for (let x = -44 + ((y / 9) % 2) * 4.5; x < 38; x += 9) { c.beginPath(); c.moveTo(x, y - 2.6); c.lineTo(x + 2.2, y); c.lineTo(x, y + 2.6); c.lineTo(x - 2.2, y); c.closePath(); c.fill(); } // brocade
        const bt = [[-24, -112], [-33, -96], [-37, -80], [-35, -64], [-26, -52]].map(([x, y]) => [x + bx * 0.9 + 4, y + by * 0.8]);
        c.strokeStyle = rgba(Ls, 0.7); c.lineWidth = 1.4; c.stroke(spline(bt, false, 0.6));
        for (const [x, y] of bt) for (const [dx, dy] of [[14, -4], [15, 5]]) fold(c, K, [[x + 1, y], [x + dx * 0.5, y + dy * 0.6], [x + dx, y + dy]], 0.9, 0.5); // it is asking a lot of the buttons
        bt.forEach(([x, y], i) => { if (i === 3) return; c.fillStyle = C.brass; c.beginPath(); c.arc(x, y, 2.4, 0, TAU); c.fill(); c.fillStyle = rgba('#fff4cc', 0.9); c.beginPath(); c.arc(x - 0.7, y - 0.8, 0.8, 0, TAU); c.fill(); });
        const crumbs = [[-20, -78], [-14, -70], [-24, -70], [-8, -84]]; c.fillStyle = rgba('#e8d6a8', 0.9); for (const [x, y] of crumbs) { c.beginPath(); c.arc(x + bx, y + by, 0.9, 0, TAU); c.fill(); }
      },
    });
    // the watch chain
    const chain = spline([[-34 + bx, -74 + by], [-22 + bx, -60 + by], [-6, -68]], false, 0.6);
    ctx.save(); ctx.strokeStyle = darken(C.gold, 0.35); ctx.lineWidth = 2.6; ctx.setLineDash([2.6, 1.2]); ctx.stroke(chain); ctx.strokeStyle = C.gold; ctx.lineWidth = 1.5; ctx.stroke(chain); ctx.restore();
    // the coat in front, held open by all that
    const lapel = spline([[-8, -128, 0.3], [2, -118], [8, -96], [10, -70], [16, -46], [36, -50], [43, -82], [36, -112], [18, -128, 0.3]], true, 0.55);
    paint(ctx, K, lapel, { col: COAT, box: [-8, -128, 43, -46], kind: 'cyl', axis: 'y', tex: MAT.wool, texUnit: 2, ao: 0.6, light: 1.2, detail: (c) => { fold(c, K, [[6, -120], [16, -96], [18, -52]], 1.4, 0.5); fold(c, K, [[24, -118], [30, -90], [27, -54]], 1.3, 0.45); c.globalAlpha = 0.35; c.fillStyle = pattern(c, 'grime', 0.6, 3, 8); c.fillRect(-10, -130, 56, 90); c.globalAlpha = 1; } });
    // first prize, in a field of one
    for (const [dx, a] of [[-2.4, 12], [2.4, -12]]) frame(ctx, [15 + dx, -96], a, () => paint(ctx, K, rrect(-2.6, 0, 5.2, 17, 0.6), { col: '#3f6fa8', box: [-2.6, 0, 2.6, 17], kind: 'cyl', axis: 'y', tex: MAT.linen, ao: 0.4 }));
    const frill = []; for (let i = 0; i < 20; i++) { const t = (i / 20) * TAU; const r = i % 2 ? 9.6 : 7.8; frill.push([15 + Math.cos(t) * r, -99 + Math.sin(t) * r]); }
    paint(ctx, K, spline(frill, true, 0.6), { col: '#3f6fa8', box: [5, -109, 25, -89], kind: 'ball', tex: MAT.linen, ao: 0.4, light: 1.3 });
    paint(ctx, K, ellipse(15, -99, 5.6, 5.6), { col: C.gold, box: [9.4, -104.6, 20.6, -93.4], kind: 'ball', gloss: 1, ao: 0.4, light: 1.3 });
    ctx.save(); ctx.translate(15, -96.4); if (flip) ctx.scale(-1, 1); ctx.fillStyle = rgba('#3a2208', 0.9); ctx.textAlign = 'center'; ctx.font = `900 7.6px ${FONT}`; ctx.fillText('1', 0, 0); ctx.restore();
  });
  // the head, on as much neck as he has left
  frame(ctx, at([-9, -134 + p.head[1]]), -p.lean * 0.5 - p.head[0], () => {
    paint(ctx, K, spline([[-18, 8], [-15, 16], [0, 20], [16, 15], [19, 7], [0, 10]], true, 0.6), { col: '#ece5d4', box: [-18, 7, 19, 20], kind: 'cyl', axis: 'x', tex: MAT.linen, texUnit: 2, ao: 0.5, light: 1.2 }); // a clean collar
    paint(ctx, K, spline([[-20, 12, 0.3], [-11, 15], [-13, 21], [-22, 19, 0.3]], true, 0.5), { col: C.woolRed, box: [-22, 12, -11, 21], kind: 'soft', tex: MAT.linen, ao: 0.4 }); paint(ctx, K, spline([[-10, 15], [-1, 13, 0.3], [1, 20, 0.3], [-9, 20.6]], true, 0.5), { col: C.woolRed, box: [-10, 13, 1, 20.6], kind: 'soft', tex: MAT.linen, ao: 0.4 }); // a bow tie
    ctx.scale(2.35, 2.35);
    head(ctx, K, { jaw: p.whistle ? 0 : p.jaw, ears: p.ears, look: p.look }, {
      skin: p.whistle ? mix(PELT, '#c45a45', 0.3) : PELT, seed: 9, hat: (c, k) => bowler(c, k, flip),
      face: (c, k) => {
        if (p.whistle) paint(c, k, ellipse(-3.4, 3, 4.6, 3.6), { col: mix(PELT, '#c45a45', 0.45), box: [-8, -0.6, 1.2, 6.6], kind: 'ball', tex: SKIN, ao: 0.3, rim: false }); // cheeks
        const hair = '#8d8577'; // a moustache with somewhere to be
        for (const [pts, box] of [[[[-9.6, 2.6], [-6.4, 2], [-3, 3], [0.6, 1.2], [2.8, -0.6, 0.3], [2.4, 3], [-1.6, 5.4], [-6.4, 5]], [-9.6, -0.6, 2.8, 5.4]], [[[-9.4, 2.6], [-11, 2.4], [-13.4, 1.4, 0.3], [-12.6, 3.8], [-9.6, 4.8]], [-13.4, 1.4, -9.4, 4.8]]]) paint(c, k, spline(pts, true, 0.6), { col: hair, box, kind: 'cyl', axis: 'x', tex: MAT.feather, ao: 0.5, light: 1.2 });
        if (p.whistle) { paint(c, k, rrect(-16.6, 3, 7, 3, 0.8), { col: C.brass, box: [-16.6, 3, -9.6, 6], kind: 'cyl', axis: 'x', gloss: 1.2, ao: 0.4, light: 1.4 }); paint(c, k, ellipse(-15, 6, 2.6, 2.4), { col: C.brass, box: [-17.6, 3.6, -12.4, 8.4], kind: 'ball', gloss: 1.2, ao: 0.4, light: 1.4 }); glow(c, -17.6, 2, 5, '#fff6dc', 0.6, 'source-over'); }
      },
    });
  });
  if (p.prop !== null) frame(ctx, p.handN, p.prop, () => pitProp(ctx, K));
  if (p.both) { const a = (p.prop - 180) * RAD; arm([24, -116], [p.handN[0] - Math.sin(a) * 18, p.handN[1] + Math.cos(a) * 18], 0.3); }
  arm([-24, -114], p.handN, 0);
}
