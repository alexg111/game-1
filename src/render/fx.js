// What each event looks like. The renderer feeds ViewState.events through `on`, and this module answers with flashes,
// grave dust and chips of bone, skeletons coming apart into their pieces, explosions, the Toll's waves, damage numbers,
// glints, streaks of air, screen shake and screen flashes. The moving parts themselves live in particles.js.
//
// Event positions follow what the simulation sends today (see docs/requests-render.md): hits, explosions and
// hero hurts at the middle of the body; kills, spawns and footwork at the feet; heals at the top of the head.

import { ENEMY, FX, VIEW_H, VIEW_W } from '../shared/contracts.js';
import { createRng } from '../shared/rng.js';
import { BASE_BY_ID } from '../data/items.js';
import { TUNING } from '../data/tuning.js';
import { familyOf } from './names.js';
import { warmAreas } from './areas.js';
import { SEEN_W } from './camera.js';
import { handOf } from './heroes.js';
import { rgba } from './art/color.js';
import { BLESSING_COLOR } from './art/shrine.js';
import { GOLD, RARITY_COLOR, WHITE, elementColor } from './palette.js';
import { DEBRIS, NUMBER, POP, PUFF, burnOf, createParticles } from './particles.js';
import { warmPickups } from './pickups.js';
import { clamp, list, num } from './util.js';

/** What comes off a boss with each of his parts, and how many of it. */
const PART_BITS = { pendulum: [['shard', 7], ['bob', 1], ['cog', 2]], weights: [['ingot', 2], ['nut', 5], ['coil', 1]], key: [['bigkey', 1], ['cog', 4], ['coil', 2]], prop: [['slat', 9], ['chip', 6], ['nut', 2]], ladle: [['pot', 1], ['nut', 5]], bells: [['smallbell', 4], ['nut', 5]] };
const MAX_SHAKE = 13; // px at full trauma
const CONE_HALF = (num(TUNING.heavy && TUNING.heavy.coneHalfAngle, 35) * Math.PI) / 180; // how wide a horn blows

export function createFx() {
  const rng = createRng(0xbe11); // seeded: the same events always draw the same frame
  const fx = createParticles(rng);
  const { emit, spray, number, ring, some, busy } = fx;
  const beams = new Map(); // hero and which of them -> { hero, off: radians off the aim, r, color, el, at }
  const heroInfo = new Map(); // hero id -> { shot, land, hurt, jump, deed, deedAt } as renderer clock times
  let now = 0;
  let trauma = 0; // screen shake, 0..1; the offset goes with its square
  let flash = 0; // pale screen flash, 0..1
  let hurt = 0; // red edge flash, 0..1
  let ground = Infinity; // where the ground is, for debris to land on and light to fall on

  const shake = (amount) => { trauma = Math.min(1, trauma + amount); };
  const jitter = () => rng.next() - 0.5;
  const info = (id) => {
    let h = heroInfo.get(id);
    if (!h) {
      if (heroInfo.size > 32) heroInfo.clear(); // a party is four; this is only a guard
      h = { shot: -99, land: -99, hurt: -99, jump: -99, deed: null, deedAt: -99, swung: false, shots: 0 };
      heroInfo.set(id, h);
    }
    return h;
  };
  const did = (id, deed) => { if (id != null) { const h = info(id); h.deed = deed; h.deedAt = now; } };
  const heroOf = (view, id) => { for (const h of list(view.heroes)) if (h && h.id === id) return h; return null; };

  /** Is it a great many small hits that this hero does, and not a few to be counted? */
  const pours = (view, id) => { const h = heroOf(view, id); const base = h && h.look ? BASE_BY_ID[h.look.primary] : null; return !!base && !!base.weapon && base.weapon.interval < 0.14 && base.weapon.damage < 5; };
  const sums = []; // small hits in one place, added up before they are shown: { x, y, sum, at }
  function tally(value, x, y) {
    const near = sums.find((s) => Math.abs(s.x - x) < 60 && Math.abs(s.y - y) < 60);
    if (near) near.sum += value; else sums.push({ x, y, sum: value, at: now });
  }

  /** Something with bones in it comes apart: `n` long bones, and whatever else it had on it, each at its own height. */
  function pieces(list, x, y, spread = 1) {
    for (const [name, dy, chance] of list) {
      if (chance < 1 && rng.next() > chance) continue;
      emit(name, x + jitter() * 10, y - dy, jitter() * 300 * spread, (-170 - rng.next() * 200) * spread, 0.75 + rng.next() * 0.35, 1.05, DEBRIS, 900, (jitter() < 0 ? -1 : 1) * (5 + rng.next() * 7));
    }
  }

  /**
   * One of the Warren-folk has had enough. Nobody has ever seen where they go: there is a puff of earth, and what they had on
   * them is in the air. No bones about it.
   */
  function bolted(kind, x, y) {
    const flying = kind === ENEMY.FLYER;
    spray('earth', x, y - (flying ? 10 : 22), some(3), 90, 0.45, 1.2, PUFF);
    if (kind === ENEMY.BRUTE) {
      spray('dust', x, y - 60, some(7), 190, 0.7, 2.2, PUFF);
      spray('slat', x - 20, y - 70, some(9), 360, 1.1, 1.3, DEBRIS, 900, 0.8, 12);
      pieces([['oddsock', 90, 1], ['oddsock', 60, 1], ['knob', 80, 1], ['spoon', 70, 1], ['rag', 110, 1], ['scrap', 50, 1]], x, y, 1.15);
      shake(0.4);
      return;
    }
    if (kind === ENEMY.PITBOSS) { // he leaves by the nearest hole, which is a good deal smaller than he is
      spray('earth', x, y - 40, some(12), 230, 0.9, 2.6, PUFF);
      spray('clod', x, y - 20, some(12), 340, 1, 1.4, DEBRIS, 900, 0.9);
      emit('bowler', x, y - 170, jitter() * 120, -480, 1.6, 1.2, DEBRIS, 900, 7);
      emit('rosette', x + 14, y - 100, 120 + rng.next() * 80, -380, 1.5, 1.2, DEBRIS, 900, 8);
      pieces([['button', 110, 1], ['button', 90, 1], ['button', 70, 1], ['button', 50, 1], ['oddsock', 20, 1], ['spoon', 60, 1], ['slat', 80, 1], ['slat', 90, 1]], x, y, 1.3);
      shake(0.6);
      return;
    }
    if (kind === ENEMY.COAT) { // the coat goes one way, and everybody who was in it (the simulation has them) another
      spray('dust', x, y - 44, some(4), 120, 0.5, 1.6, PUFF);
      pieces([['bowler', 96, 1], ['button', 70, 1], ['button', 54, 1], ['button', 38, 1], ['scrap', 60, 1], ['scrap', 40, 1], ['stick', 40, 1]], x, y);
      return;
    }
    if (busy()) return;
    if (kind === ENEMY.MOLE) { spray('clod', x, y - 6, some(5), 220, 0.7, 1, DEBRIS, 900, 0.9); pieces([['potlid', 54, 1], ['spoon', 34, 1], ['oddsock', 14, 1]], x, y); return; }
    if (kind === ENEMY.BURSTER) {
      spray('steam', x, y - 34, some(6), 180, 0.7, 1.4, PUFF, -60);
      pieces([['potlid', 60, 1], ['pan', 34, 1], ['knob', 26, 0.6], ['oddsock', 12, 1]], x, y);
      return;
    }
    if (kind === ENEMY.SUPPORT) { spray('steam', x, y - 34, some(3), 90, 0.6, 1.1, PUFF, -50); pieces([['teacup', 40, 1], ['teacup', 36, 1], ['teacup', 30, 0.6], ['spoon', 30, 1]], x, y); }
    if (kind === ENEMY.THIEF) for (let i = 0; i < 5; i++) emit('twinkle', x + jitter() * 44, y - 12 - rng.next() * 40, 0, -40, 0.5, 0.9, POP);
    if (kind === ENEMY.SHOOTER) pieces([['knob', 30, 1], ['knob', 24, 0.6]], x, y);
    pieces([['cosy', flying ? 20 : 50, flying ? 0.4 : 0.85], ['oddsock', flying ? 6 : 24, 1], ['spoon', 30, 0.35], ['scrap', 28, 0.3]], x, y);
  }

  /** One of the Clockwork Host has come undone: whatever it was made of, all at once, and a key with nobody on it. */
  function undone(kind, x, y) {
    const flying = kind === ENEMY.FLYER;
    const at = flying ? 12 : 28;
    spray('spark', x, y - at, some(4), 300, 0.32, 1, DEBRIS, 300, 0.3);
    if (kind === ENEMY.BRUTE) { // and one dinner, cold
      spray('dust', x, y - 60, some(7), 190, 0.7, 2.2, PUFF);
      for (const name of ['cog', 'cog', 'nut']) spray(name, x, y - 74, some(4), 360, 1.1, 1.6, DEBRIS, 900, 0.8, 12);
      emit('cover', x - 40, y - 96, -140 + jitter() * 80, -440, 1.5, 1.9, DEBRIS, 900, 7);
      pieces([['coil', 90, 1], ['coil', 70, 1], ['teacup', 80, 1], ['teacup', 70, 1], ['spoon', 66, 1], ['glove', 80, 1], ['key', 84, 1], ['boot', 12, 1]], x, y, 1.15);
      shake(0.4);
      return;
    }
    if (kind === ENEMY.TROLLEY) { // and there goes pudding
      spray('dust', x, y - 40, some(4), 150, 0.6, 1.8, PUFF);
      spray('nut', x, y - 40, some(4), 320, 0.9, 1.2, DEBRIS, 900, 0.8, 14);
      pieces([['cover', 60, 1], ['teacup', 62, 1], ['teacup', 56, 1], ['teacup', 50, 0.6], ['spoon', 60, 1], ['spoon', 54, 1], ['crust', 58, 1], ['crust', 64, 1], ['cog', 16, 1], ['cog', 14, 1], ['key', 40, 1]], x, y, 1.1);
      shake(0.2);
      return;
    }
    if (kind === ENEMY.MUSICBOX) { // everything it had left to play
      for (let i = 0; i < 5; i++) emit('note', x + jitter() * 40, y - 40 - rng.next() * 20, jitter() * 150, -120 - rng.next() * 110, 1.3, 0.8, DEBRIS, 90, 1.5);
      spray('slat', x, y - 30, some(4), 260, 0.9, 0.9, DEBRIS, 900, 0.8, 12);
      pieces([['coil', 40, 1], ['cog', 34, 1], ['nut', 30, 1], ['key', 34, 1]], x, y);
      return;
    }
    if (kind === ENEMY.ESCAPEMENT) { // it was only ever a clock
      spray('dust', x, y - 70, some(12), 210, 0.9, 2.6, PUFF);
      for (const name of ['cog', 'cog', 'nut', 'coil']) spray(name, x, y - 100, some(6), 420, 1.4, 1.9, DEBRIS, 900, 0.9, 12);
      emit('dial', x, y - 150, jitter() * 120, -520, 1.8, 1.5, DEBRIS, 900, 6);
      for (const side of [-1, 1]) emit('hand', x + side * 10, y - 150, side * (160 + rng.next() * 80), -420, 1.5, 1.4, DEBRIS, 900, 9 * side);
      pieces([['slat', 90, 1], ['slat', 70, 1], ['slat', 60, 1], ['slat', 100, 1], ['glove', 90, 1], ['glove', 80, 1], ['key', 90, 1]], x, y, 1.3);
      shake(0.7);
      return;
    }
    if (busy()) return;
    spray('nut', x, y - at, some(3), 260, 0.8, 1, DEBRIS, 900, 0.8, 14);
    if (flying) { spray('sliver', x, y - 10, 4, 240, 0.7, 1.4, DEBRIS, 700, 0.6, 14); pieces([['spoon', 26, 1], ['spoon', 24, 0.6], ['cog', 10, 1], ['coil', 14, 1]], x, y); return; }
    if (kind === ENEMY.BURSTER) { pieces([['dial', 30, 1], ['hand', 32, 1], ['coil', 30, 1], ['cog', 26, 1], ['boot', 10, 0.5]], x, y); return; }
    if (kind === ENEMY.THIEF) for (let i = 0; i < 5; i++) emit('twinkle', x + jitter() * 44, y - 12 - rng.next() * 40, 0, -40, 0.5, 0.9, POP);
    const plain = kind === ENEMY.RUSHER;
    pieces([['cog', 32, 1], ['cog', 26, 0.6], ['coil', 40, 0.8], ['key', 34, 0.7], [plain ? 'wig' : 'scrap', 54, plain ? 0.85 : 0.6], ['glove', 28, 0.5]], x, y);
  }

  /**
   * One of the Standing Army has been told that he can go home, and has gone: there is a good deal of dust going the other way, and his kit,
   * which is not his, comes down where he was.
   */
  function dismissed(kind, x, y) {
    if (kind === ENEMY.BALLOON) { // it goes down; what hung from it goes down faster (traps.js)
      ring(x, y - 110, 14, 86, 0.26, '#fdf2d4', 9);
      for (let i = 0; i < some(9); i++) emit('canvas', x + jitter() * 80, y - 110 + jitter() * 60, jitter() * 300, -60 - rng.next() * 120, 1.3, 1.6, DEBRIS, 320, 6);
      spray('steam', x, y - 104, some(5), 170, 0.5, 1.6, PUFF);
      shake(0.1);
      return;
    }
    if (kind === ENEMY.BALLISTA) { // two gone home, and one engine
      spray('dust', x, y - 30, some(5), 160, 0.6, 1.8, PUFF);
      spray('slat', x, y - 40, some(7), 330, 1, 1.2, DEBRIS, 900, 0.8, 12);
      for (const d of [-1, 1]) emit('wheel', x + d * 20, y - 18, d * (120 + rng.next() * 90), -200 - rng.next() * 100, 1.3, 1.4, DEBRIS, 900, 9 * d);
      pieces([['kettle', 60, 1], ['kettle', 56, 1], ['tabard', 40, 1], ['pikehead', 44, 1], ['boot', 10, 1], ['boot', 10, 1]], x, y);
      shake(0.2);
      return;
    }
    const flying = kind === ENEMY.FLYER;
    if (flying) { spray('feather', x, y - 10, some(6), 170, 1.1, 1, DEBRIS, 240, 0.4, 8); emit('paperCream', x, y - 6, jitter() * 60, -120, 1.3, 1.9, DEBRIS, 200, 4); return; }
    spray('dust', x, y - 24, some(3), 90, 0.5, 1.2, PUFF);
    if (kind === ENEMY.BRUTE) { // he gets down, and the horse comes apart, there being nobody in it after all
      spray('dust', x, y - 60, some(7), 190, 0.7, 2.2, PUFF);
      spray('slat', x, y - 70, some(9), 360, 1.1, 1.4, DEBRIS, 900, 0.8, 12);
      for (const d of [-1, -0.5, 0.5, 1]) emit('wheel', x + d * 50, y - 18, d * (150 + rng.next() * 90), -200 - rng.next() * 120, 1.4, 1.35, DEBRIS, 900, 9 * d);
      pieces([['helm', 140, 1], ['plate', 110, 1], ['tabard', 100, 1], ['pikehead', 110, 1], ['boot', 12, 1], ['boot', 12, 1]], x, y, 1.15);
      shake(0.4);
      return;
    }
    if (kind === ENEMY.BELLFOUNDER) { // he takes it off, at last
      spray('dust', x, y - 70, some(12), 210, 0.9, 2.6, PUFF);
      spray('spark', x, y - 90, some(12), 420, 0.6, 1.4, DEBRIS, 500, 0.5);
      emit('crownbell', x, y - 180, jitter() * 90, -480, 1.9, 1.15, DEBRIS, 900, 5);
      pieces([['boot', 12, 1], ['boot', 12, 1], ['glove', 90, 1], ['slat', 80, 1], ['slat', 60, 1], ['crust', 90, 1], ['spoon', 80, 1]], x, y, 1.3);
      for (const [r, life] of [[120, 0.5], [210, 0.8], [320, 1.1]]) ring(x, y - 150, 20, r, life, '#ffe2a0', 9);
      shake(0.7);
      return;
    }
    if (busy()) return;
    if (kind === ENEMY.SHOOTER) { pieces([['crust', 40, 1], ['crust', 34, 1], ['crust', 28, 0.6], ['spoon', 30, 1], ['tabard', 30, 0.5]], x, y); return; }
    if (kind === ENEMY.SUPPORT) { pieces([['drum', 30, 1], ['stick', 40, 1], ['stick', 36, 1], ['tabard', 32, 0.6]], x, y); return; }
    if (kind === ENEMY.BURSTER) { pieces([['slat', 30, 1], ['slat', 26, 1], ['kettle', 52, 0.6], ['boot', 10, 1], ['boot', 10, 1]], x, y); return; }
    if (kind === ENEMY.THIEF) { for (let i = 0; i < 5; i++) emit('twinkle', x + jitter() * 44, y - 12 - rng.next() * 40, 0, -40, 0.5, 0.9, POP); for (let i = 0; i < 6; i++) emit('paperCream', x + jitter() * 30, y - 30 - rng.next() * 30, jitter() * 260, -160 - rng.next() * 140, 1.1, 1.3, DEBRIS, 260, 7); } // receipts
    pieces([[kind === ENEMY.RUSHER ? 'kettle' : 'scrap', 56, 0.85], ['tabard', 32, 0.75], ['pikehead', 40, kind === ENEMY.RUSHER ? 0.6 : 0], ['boot', 10, 0.35], ['spoon', 30, 0.4]], x, y);
  }

  function killed(kind, x, y, faction) {
    if (kind !== 'spawner' && faction === 'army') { dismissed(kind, x, y); return; }
    if (kind !== 'spawner' && faction === 'warren') { bolted(kind, x, y); return; }
    if (kind !== 'spawner' && faction === 'clockwork') { undone(kind, x, y); return; }
    if (kind === ENEMY.GHOST) { // she has said all she is going to say
      ring(x, y - 36, 10, 74, 0.44, '#d6e8ff', 7);
      for (let i = 0; i < some(5); i++) emit('steam', x + jitter() * 34, y - 14 - rng.next() * 50, jitter() * 40, -60 - rng.next() * 60, 0.9, 1.2, PUFF, -40);
      for (let i = 0; i < 6; i++) emit('twinkle', x + jitter() * 50, y - 10 - rng.next() * 60, 0, -60, 0.6, 0.9, POP);
    } else if (kind === ENEMY.HOUND) { // it is all still his, and he knows where he will be putting it
      spray('dust', x, y - 18, some(2), 70, 0.42, 1, PUFF);
      spray('bone', x, y - 20, some(5), 260, 0.8, 0.95, DEBRIS, 900, 0.75, 14);
      pieces([['ribs', 26, 1], ['collar', 34, 1]], x, y);
    } else if (kind === ENEMY.FLYER) {
      spray('feather', x, y - 10, some(6), 170, 1.1, 1, DEBRIS, 240, 0.4, 8);
      spray('dust', x, y - 10, 2, 60, 0.35, 0.8, PUFF);
    } else if (kind === ENEMY.BURSTER) {
      spray('gas', x, y - 26, some(6), 190, 0.6, 1.3, PUFF, -40);
      pieces([['skull', 44, 1], ['scrap', 34, 1], ['scrap', 26, 1], ['button', 34, 1], ['button', 26, 1], ['bone', 16, 1]], x, y);
    } else if (kind === ENEMY.BRUTE) { // the big lad's armour falls off him, and there turns out to be mostly dust in it
      spray('dust', x, y - 60, some(9), 190, 0.7, 2.4, PUFF);
      spray('bone', x, y - 60, some(5), 330, 1, 1.5, DEBRIS, 900, 0.8, 14);
      pieces([['helm', 150, 1], ['plate', 110, 1], ['plate', 100, 1], ['boot', 12, 1], ['boot', 12, 1], ['rag', 40, 1]], x, y, 1.15);
      emit('crown', x, y - 160, jitter() * 160, -460, 1.3, 1.2, DEBRIS, 900, 9);
      emit('club', x - 40, y - 90, -180, -320, 1.1, 2.6, DEBRIS, 900, 11);
      shake(0.4);
    } else if (kind === ENEMY.SEXTON) { // he goes the way everybody he buried went, and leaves his hat
      spray('dust', x, y - 70, some(12), 210, 0.9, 2.6, PUFF);
      spray('clod', x, y - 40, some(10), 320, 1, 1.4, DEBRIS, 900, 0.9);
      spray('bone', x, y - 70, some(6), 320, 1, 1.4, DEBRIS, 900, 0.8, 14);
      pieces([['skull', 160, 1], ['rag', 120, 1], ['rag', 90, 1], ['scrap', 60, 1], ['boot', 10, 1], ['boot', 10, 1]], x, y, 1.1);
      shake(0.6);
    } else if (kind === ENEMY.PILE) {
      spray('bone', x, y - 8, some(3), 180, 0.6, 0.9, DEBRIS, 900, 0.8, 14);
      spray('dust', x, y - 8, 1, 40, 0.3, 0.8, PUFF);
    } else if (kind !== 'spawner') { // (a spawner's end has its own event, SPAWNER_DEAD)
      // rushers, shooters and anything unknown: a skeleton goes to pieces, each from about where it was
      spray('dust', x, y - 28, some(2), 70, 0.42, 1.1, PUFF);
      spray('bone', x, y - 26, some(3), 240, 0.8, 1, DEBRIS, 900, 0.75, 14);
      if (busy()) return;
      if (kind === ENEMY.SUPPORT) for (let i = 0; i < 7; i++) emit('paperCream', x + jitter() * 30, y - 30 - rng.next() * 30, jitter() * 260, -160 - rng.next() * 140, 1.1, 1.3, DEBRIS, 260, 7); // the register
      if (kind === ENEMY.THIEF) for (let i = 0; i < 5; i++) emit('twinkle', x + jitter() * 44, y - 12 - rng.next() * 40, 0, -40, 0.5, 0.9, POP);
      const archer = kind === ENEMY.SHOOTER;
      const rabble = kind !== ENEMY.SUPPORT && kind !== ENEMY.THIEF;
      pieces([['skull', 52, 1], ['ribs', 34, 0.8], [archer ? 'cap' : 'pan', 58, archer ? 0.7 : rabble ? 0.33 : 0], [archer || !rabble ? 'rag' : 'club', 30, 0.45]], x, y);
    }
  }

  function exploded(ev, x, y, floor, faction) {
    const r = clamp(num(ev.r, 80), 16, 420);
    if (ev.kind === ENEMY.ESCAPEMENT) { // half a ton of iron, on time (the weight itself is in areas.js)
      ring(x, y + 50, r * 0.2, r, 0.3, '#ffe2a8', 8);
      spray('dust', x, y + 50, some(7), r * 2.6, 0.7, 1.9, PUFF);
      spray('spark', x, y + 52, some(8), r * 5, 0.34, 1.3, DEBRIS, 400, 0.9);
      spray('nut', x, y + 50, some(3), r * 3.6, 0.8, 1.1, DEBRIS, 900, 0.9, 12);
      shake(0.32);
      return;
    }
    if (ev.kind === ENEMY.BELLFOUNDER) { // three hundredweight of it, in tune
      ring(x, y + 30, r * 0.2, r * 1.1, 0.4, '#ffe2a0', 9);
      spray('dust', x, y + 28, some(5), r * 2.6, 0.6, 1.7, PUFF);
      spray('spark', x, y + 28, some(6), r * 5, 0.34, 1.2, DEBRIS, 400, 0.9);
      shake(0.2);
      return;
    }
    if (ev.kind === 'loaf') { // it bounces
      spray('crust', x, y, some(4), r * 5, 0.7, 1, DEBRIS, 900, 0.8, 14);
      spray('dust', x, y + 6, some(3), r * 1.8, 0.4, 1.1, PUFF);
      ring(x, y + 4, r * 0.25, r, 0.24, '#ecd9ae', 5);
      shake(0.06);
      return;
    }
    if (ev.kind === 'boulder') { // returned to sender, whoever that is
      ring(x, y + 6, r * 0.2, r * 1.1, 0.3, '#ecd9ae', 9);
      spray('chip', x, y, some(9), r * 5, 0.9, 1.5, DEBRIS, 900, 0.9, 12);
      spray('clod', x, y + 4, some(7), r * 4.4, 0.8, 1.2, DEBRIS, 900, 0.9, 12);
      spray('earth', x, y + 6, some(6), r * 2.6, 0.7, 2, PUFF);
      shake(0.3);
      return;
    }
    if (ev.kind === ENEMY.MOLE) { // up through the floor, pick first
      ring(x, y, r * 0.2, r, 0.28, '#d9b98a', 7);
      for (let i = 0; i < some(12); i++) emit('clod', x + jitter() * r * 0.8, y - 4, jitter() * r * 4, -240 - rng.next() * 260, 0.8, 1.2, DEBRIS, 900, 12);
      spray('earth', x, y - 8, some(6), r * 2.4, 0.6, 1.8, PUFF);
      shake(0.18);
      return;
    }
    if (ev.kind === 'sandbag') {
      spray('dust', x, y, some(5), r * 2.4, 0.5, 1.5, PUFF);
      emit('canvas', x, y, jitter() * 160, -200, 0.7, 0.8, DEBRIS, 900, 8);
      ring(x, y + 4, r * 0.2, r, 0.24, '#ecd9ae', 5);
      shake(0.06);
      return;
    }
    if (ev.kind === 'basket') { // and its lunch
      ring(x, y + 10, r * 0.2, r, 0.3, '#ecd9ae', 8);
      spray('slat', x, y, some(5), r * 4, 0.9, 0.9, DEBRIS, 900, 0.9, 12);
      spray('sliver', x, y, some(8), r * 4, 0.7, 1.4, DEBRIS, 700, 0.8, 14);
      spray('dust', x, y + 10, some(5), r * 2, 0.6, 1.7, PUFF);
      pieces([['crust', 20, 1], ['teacup', 16, 1]], x, y);
      shake(0.2);
      return;
    }
    if (ev.kind === 'muster') { // that is enough of that
      ring(x, y - 10, 10, r, 0.4, '#ffe2a0', 8);
      spray('spark', x, y - 10, some(8), r * 4, 0.4, 1.2, DEBRIS, 400, 0.4);
      spray('chip', x, y - 10, some(4), r * 3, 0.8, 1, DEBRIS, 900, 0.8, 12);
      shake(0.14);
      return;
    }
    if (ev.kind === 'bell') { // the Sexton's, and it can be heard in the next parish
      for (const [r0, r1, life] of [[12, r * 1.5, 0.5], [8, r * 1.05, 0.4], [4, r * 0.6, 0.3]]) ring(x, y - 20, r0, r1, life, '#ffe2a0', 9);
      spray('spark', x, y - 20, some(12), r * 6, 0.5, 1.4, DEBRIS, 400, 0.4);
      spray('dust', x, y + 20, some(6), r * 2.4, 0.7, 1.8, PUFF);
      spray('chip', x, y, some(6), r * 4, 0.8, 1.1, DEBRIS, 900, 0.8, 12);
      shake(0.45);
      return;
    }
    if (ev.kind === 'roof') { // a quarter of it. The dust is a good while going
      for (const d of [-1, 0, 1]) {
        spray('earth', x + d * r * 0.6, y + 50, some(9), r * 1.5, 1, 3, PUFF);
        spray('dust', x + d * r * 0.7, y + 20, some(5), r * 0.9, 1.5, 3.2, PUFF);
        spray('clod', x + d * r * 0.5, y + 40, some(8), r * 2.4, 0.9, 1.6, DEBRIS, 900, 0.9, 12);
      }
      spray('slat', x, y + 20, some(6), r * 2.2, 1, 1.4, DEBRIS, 900, 0.8, 12);
      ring(x, y + 40, r * 0.4, r * 1.1, 0.4, '#d9b98a', 12);
      shake(0.9);
      return;
    }
    if (ev.kind === ENEMY.SEXTON || ev.kind === ENEMY.PITBOSS) { // no powder in it: a great deal of floor, all at once
      spray('earth', x, y + 30, some(12), r * 2.6, 0.8, 2.4, PUFF);
      spray('clod', x, y + 40, some(16), r * 5, 0.9, 1.5, DEBRIS, 900, 0.9, 12);
      spray('chip', x, y + 40, some(6), r * 4, 0.8, 1.1, DEBRIS, 900, 0.8, 12);
      ring(x, y + 20, r * 0.3, r, 0.34, '#d9b98a', 10);
      shake(0.5);
      return;
    }
    const el = burnOf(ev.element);
    const family = familyOf(ev.kind);
    if (family === 'wand' || family === 'staff' || family === 'tome' || family === 'glass' || ev.kind === 'cataclysm' || ev.kind === 'pyre') { // spells burst without powder: no quake, and nobody hidden behind it
      if (family === 'wand') emit(`ball|${el}`, x, y, 0, 0, 0.3, r / 38, PUFF);
      else fx.blast(x, y, r * 0.86, el);
      ring(x, y, r * 0.3, r, 0.24, elementColor(el)[1], 3 + r / 28);
      spray(`ember|${el}`, x, y, some(Math.round(2 + r / 30)), r * 4, 0.45, 0.8, DEBRIS, 300, 0.4);
      if (el === 'frost' && !busy()) spray('shard', x, y, 2, r * 3, 0.5, 0.45, DEBRIS, 800, 0.5);
      if (el === 'storm') spray('zap', x, y, some(2), r * 1.4, 0.18, 0.7 + r / 200, POP);
      if (family !== 'wand') shake(0.05);
      return;
    }
    if (ev.kind === 'chapelcenser') { // no bang: only everybody in it all at once very easy to see
      for (let i = 0; i < some(6); i++) emit('twinkle', x + jitter() * r * 1.7, y - 14 - rng.next() * 190, 0, 26, 0.7, 0.9, POP);
      spray('dust', x, y - 2, some(3), r * 2.4, 0.5, 1, PUFF);
      return;
    }
    if (ev.kind === 'dinnergong') { // no harm in it to look at: a note, and everybody coming in on it
      for (const [r0, r1, life, w] of [[r, r * 0.16, 0.42, 9], [r * 0.7, r * 0.1, 0.34, 6], [12, r * 0.5, 0.26, 5]]) ring(x, y, r0, r1, life, ev.element ? elementColor(el)[1] : '#ffdf8a', w);
      for (let i = 0; i < some(10); i++) { const a = rng.next() * Math.PI * 2; const d = r * (0.6 + 0.4 * rng.next()); fx.line(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, -Math.cos(a) * d * 0.4, -Math.sin(a) * d * 0.32, 0.24); }
      if (ev.element) spray(`ember|${el}`, x, y, some(6), r * 3, 0.4, 0.9, DEBRIS, 300, 0.4);
      shake(0.05);
      return;
    }
    if (family === 'hammer' || family === 'peal' || ev.kind === 'dive' || ev.kind === 'wheelbarrow') { // something heavy, arriving
      if (ev.element) fx.blast(x, y, r * 0.7, el);
      ring(x, y, r * 0.25, r, 0.26, ev.element ? elementColor(el)[1] : '#ecd9ae', 5 + r / 20);
      emit('hit', x, y, 0, 0, 0.16, 0.8 + r / 90, POP);
      spray('earth', x, y + 4, some(Math.round(2 + r / 24)), r * 2.2, 0.5, 1.2, PUFF);
      spray('clod', x, y, some(Math.round(2 + r / 24)), r * 3.4, 0.6, 1, DEBRIS, 900, 0.9, 12);
      shake(0.06 + r / 1400);
      return;
    }
    if (ev.kind === 'load') { // several hundredweight of it, all at once
      spray(faction === 'warren' ? 'slat' : 'chip', x, y + 20, some(faction === 'warren' ? 9 : 14), r * 4.4, 1, 1.6, DEBRIS, 900, 0.9, 12);
      spray('earth', x, y + 30, some(10), r * 2.4, 0.7, 2, PUFF);
      spray('clod', x, y + 30, some(8), r * 4, 0.7, 1.1, DEBRIS, 900, 0.9, 12);
      ring(x, y + 24, r * 0.25, r, 0.32, '#ecd9ae', 11);
      shake(0.4);
      return;
    }
    if (ev.kind === 'barrel') spray('slat', x, y, some(8), r * 4, 0.9, 1, DEBRIS, 900, 0.8, 12);
    if (ev.kind === 'lightning') { // all the way down from wherever it is kept
      fx.bolt(x, y - 460, 0, 460, '#fff3a4');
      for (let i = 0; i < 6; i++) emit('zap', x + jitter() * 16, y - 14 - i * 62, 0, 0, 0.24 + 0.02 * i, 3.2, POP);
      fx.blast(x, y, r * 0.8, 'storm');
      ring(x, y, r * 0.3, r, 0.26, '#fff3a4', 7);
      spray('sparkWhite', x, y, some(6), r * 5, 0.3, 1.2, DEBRIS, 200, 0.2);
      shake(0.16);
      flash = Math.max(flash, 0.1);
      return;
    }
    if (ev.kind === 'slate') { // off the roof, and in a good many pieces
      spray('chip', x, y, some(5), r * 5, 0.6, 0.9, DEBRIS, 900, 0.8, 14);
      spray('dust', x, y + 4, some(2), r * 1.8, 0.36, 0.9, PUFF);
      ring(x, y, r * 0.25, r, 0.2, '#cfd6e2', 4);
      shake(0.03);
      return;
    }
    if (ev.kind === 'largemousetrap') { // and it is shut
      emit('crit', x, y - 6, 0, 0, 0.22, 1.1, POP);
      ring(x, y, r > 60 ? r : 8, r > 60 ? 16 : r, 0.24, r > 60 ? '#ffd76a' : '#ecd9ae', 6); // with company, it comes in from all round
      spray('spark', x, y - 4, some(5), 340, 0.28, 1, DEBRIS, 500, 0.8);
      spray('slat', x, y - 4, some(3), 300, 0.8, 0.8, DEBRIS, 900, 0.9, 12);
      shake(0.1);
      return;
    }
    if (ev.kind === 'rakeinthegrass') { // there it is
      emit('rake', x, y - 14, 0, 0, 0.3, 1, POP);
      emit('crit', x, y - 44, 0, 0, 0.22, 0.9, POP);
      ring(x, y - 44, 6, 26, 0.2, ev.element ? elementColor(el)[1] : '#ecd9ae', 4);
      if (!busy()) for (let i = 0; i < 3; i++) emit('twinkle', x + jitter() * 50, y - 52 - rng.next() * 20, 0, -30, 0.6, 0.8, POP);
      shake(0.03);
      return;
    }
    if (ev.kind === 'stockpot') { // dinner is served
      ring(x, y, r * 0.25, r, 0.26, ev.element ? elementColor(el)[1] : '#f0cf8c', 5);
      spray('steam', x, y - 6, some(5), r * 1.4, 0.7, 1.4, PUFF, -60);
      spray(ev.element ? `ember|${el}` : 'crust', x, y, some(4), r * 3.4, 0.6, 0.7, DEBRIS, 900, 0.9, 12);
      shake(0.05);
      return;
    }
    if (ev.kind === 'card') { // it has been five minutes
      emit('crit', x, y, 0, 0, 0.24, r / 60, POP);
      ring(x, y, r * 0.2, r, 0.3, '#ffe2a0', 9);
      spray('dust', x, y + 6, some(4), r * 2, 0.5, 1.4, PUFF);
      spray('sliver', x, y, some(10), r * 4, 0.7, 1.4, DEBRIS, 600, 0.7, 16);
      shake(0.12);
      return;
    }
    if (ev.kind === 'ghost') { // whooo
      ring(x, y, r * 0.15, r, 0.42, '#d6e8ff', 10);
      ring(x, y, r * 0.1, r * 0.7, 0.54, '#ffffff', 5);
      for (let i = 0; i < some(8); i++) { const a = rng.next() * Math.PI * 2; emit('twinkle', x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.4, Math.cos(a) * 90, Math.sin(a) * 60 - 30, 0.5, 0.9, POP); }
      return;
    }
    if (ev.kind === 'chamberpot') spray('shard', x, y, some(4), r * 3.4, 0.7, 0.5, DEBRIS, 900, 0.8, 12); // and the pot
    if (ev.kind === 'remark') { // small, and to the point
      emit('crit', x, y, 0, 0, 0.22, r / 34, POP);
      ring(x, y, r * 0.3, r, 0.2, GOLD, 4);
      if (!busy()) spray('sliver', x, y, 4, r * 5, 0.3, 1.1, DEBRIS, 300, 0.4, 20);
      return;
    }
    if (ev.kind === 'ward') { // the door, answered
      ring(x, y, 14, r, 0.3, '#ffffff', 12);
      ring(x, y, 8, r * 0.8, 0.38, '#cfe2ff', 6);
      emit('glint', x, y, 0, 0, 0.26, 2, POP);
      spray('sparkWhite', x, y, some(10), r * 4, 0.36, 1.2, DEBRIS, 200, 0.2);
      shake(0.2);
      return;
    }
    if (ev.kind === 'beehive') { // straw, and then the rest of it comes out (areas.js)
      ring(x, y, r * 0.2, r, 0.36, '#f0cf7a', 9);
      spray('dust', x, y, some(6), r * 2, 0.5, 1.6, PUFF);
      spray('sliver', x, y, some(14), r * 4, 0.8, 1.2, DEBRIS, 700, 0.6, 14);
      shake(0.16);
      return;
    }
    if (ev.kind === 'bulwark') { // a pole driven into the ground, by somebody who meant it
      ring(x, y + 14, r * 0.2, r, 0.36, GOLD, 14);
      spray('earth', x, y + 16, some(9), r * 2, 0.6, 1.5, PUFF);
      spray('clod', x, y + 14, some(8), r * 2.6, 0.7, 1.1, DEBRIS, 900, 0.9, 12);
      shake(0.3);
      return;
    }
    if (ev.kind === 'rally') {
      ring(x, y, r * 0.15, r, 0.42, GOLD, 12);
      ring(x, y, r * 0.1, r * 0.8, 0.5, '#fff6dc', 6);
      for (let i = 0; i < some(6); i++) emit('mote', x + jitter() * r * 1.5, y + 20 - rng.next() * 60, 0, -70 - rng.next() * 60, 0.6, 1.1, DEBRIS);
      return;
    }
    if (ev.kind === 'thunderclap') {
      ring(x, y, 20, r, 0.3, elementColor(el)[1], 16);
      ring(x, y, 10, r * 0.7, 0.4, '#ffffff', 8);
      for (let i = 0; i < some(12); i++) { const a = (i / 12) * Math.PI * 2; emit('zap', x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.45, Math.cos(a) * 160, Math.sin(a) * 120, 0.26, 1.4, POP); }
      shake(0.3);
      flash = Math.max(flash, 0.12);
      return;
    }
    if (faction === 'army' && ev.kind === ENEMY.BURSTER) spray('slat', x, y, some(6), r * 4, 0.9, 1, DEBRIS, 900, 0.8, 12); // that end
    if (faction === 'clockwork' && ev.kind === ENEMY.BURSTER) for (const name of ['cog', 'coil', 'hand', 'nut']) spray(name, x, y, some(2), r * 4, 0.9, 1.2, DEBRIS, 800, 0.9, 13); // it has gone off
    if (faction === 'warren' && ev.kind === ENEMY.BURSTER) { // it has boiled
      spray('steam', x, y, some(9), r * 3, 0.9, 2, PUFF, -70);
      for (let i = 0; i < 3; i++) emit('slat', x + jitter() * 20, y, jitter() * 500, -260 - rng.next() * 200, 0.8, 0.9, DEBRIS, 900, 12);
    }
    fx.blast(x, y, r, el);
    ring(x, y, r * 0.35, r * 1.05, 0.36, elementColor(el)[1], Math.min(12, 4 + r / 24));
    spray(`fume|${el}`, x, y - r * 0.1, some(Math.round(3 + r / 34)), r * 2, 0.85, 0.8 + r / 70, PUFF, -90, 0.2);
    spray(`ember|${el}`, x, y, some(Math.round(3 + r / 30)), r * 3.4, 0.6, 0.9, DEBRIS, 420, 0.4);
    spray(el === 'fire' || el === 'radiant' ? 'spark' : 'sparkWhite', x, y, some(Math.round(3 + r / 30)), r * 5, 0.3, 1.2, DEBRIS, 200, 0.2);
    if (el === 'frost') spray('shard', x, y, some(4), r * 3.4, 0.6, 0.6, DEBRIS, 800, 0.5);
    else if (el === 'storm') spray('zap', x, y, some(4), r * 1.6, 0.2, 1.1, POP);
    else if (floor - y < r) spray('clod', x, Math.min(y, floor), some(Math.round(2 + r / 40)), r * 3.6, 0.7, 1, DEBRIS, 900, 0.9, 12); // it digs
    shake(clamp(0.16 + r / 380, 0, 0.6));
    flash = Math.max(flash, clamp(r / 900, 0, 0.16));
  }

  /**
   * React to one FxEvent. Unknown types and missing fields are ignored.
   * @param {object} hooks { bell: {x, y} where the Toll's waves start, camX, camY: the view's top-left corner }
   */
  function on(ev, view, hooks) {
    if (!ev || typeof ev !== 'object') return;
    const x = num(ev.x);
    const y = num(ev.y);
    const value = num(ev.value, NaN);
    const mine = ev.hero === view.me || ev.hero == null;
    const faction = (view.mission && view.mission.faction) || 'risen';
    const crumb = faction === 'warren' || faction === 'army' ? 'fluff' : faction === 'clockwork' ? 'nut' : 'sliver'; // what a blow knocks off them: cloth, or a nut, where the dead would be bones
    const rubble = faction === 'warren' ? 'slat' : faction === 'army' ? 'canvas' : faction === 'clockwork' ? 'brick' : 'chip'; // and what comes off the thing they come out of
    const beside = faction === 'risen' ? 50 : 0; // the headstone stands to the right of the hole
    switch (ev.type) {
      case FX.HIT:
        emit('hit', x, y, 0, 0, 0.17, 0.72 + rng.next() * 0.25, POP);
        if (!busy()) {
          emit('dust', x + jitter() * 8, y, jitter() * 60, -20, 0.3, 0.55, PUFF);
          spray(elementColor(ev.element) ? 'sparkWhite' : faction === 'clockwork' ? 'spark' : crumb, x, y, 2, 230, 0.34, 0.9, DEBRIS, 500, 0.4, 20);
        }
        if (value > 0) { if (pours(view, ev.hero)) tally(value, x, y - 14); else if (ev.dazed) number(NUMBER.CRIT, `${Math.round(value)}!!`, x, y - 14); else number(NUMBER.HIT, `${Math.round(value)}!`, x, y - 14); } // (dazed: a boss, taking twice as much)
        break;
      case FX.CRIT:
        emit('crit', x, y, 0, 0, 0.24, 1, POP);
        spray('spark', x, y, some(5), 380, 0.3, 1.1, DEBRIS, 200, 0.2);
        spray(crumb, x, y, some(3), 300, 0.5, 1.2, DEBRIS, 700, 0.5, 20);
        spray('dust', x, y, 1, 60, 0.36, 0.8, PUFF);
        if (value > 0) number(NUMBER.CRIT, `${Math.round(value)}!!`, x, y - 20);
        shake(0.07);
        break;
      case FX.KILL: killed(ev.kind, x, y, faction); break;
      case FX.EXPLODE: exploded(ev, x, y, num(view.mission && view.mission.groundY, 600), faction); break;
      case FX.SHOT: // the hero's bow arm wants to know
        if (ev.hero != null) {
          const him = info(ev.hero);
          him.shot = now;
          him.swung = num(ev.arc) > 0;
          him.shots += 1;
        }
        if (num(ev.arc) > 0) { // nothing leaves the hand: the air shows where it went
          const h = heroOf(view, ev.hero);
          if (h) fx.slash(num(h.x), num(h.y) - TUNING.hero.muzzleY, num(h.vx), num(h.vy), num(h.aim), clamp(num(ev.arc), 10, 360), clamp(num(ev.r, 100), 20, 400), elementColor(ev.element));
        }
        if (ev.arc === 0 && ev.r > 0) { // a beam: it stays on until the next one, or a moment longer
          const h = heroOf(view, ev.hero);
          const off = h ? num(ev.value) - num(h.aim) : 0;
          if (h) beams.set(`${ev.hero}|${Math.round(off * 12)}`, { hero: ev.hero, off, r: num(ev.r), color: elementColor(ev.element) || ['#ffe9a8', '#fffbe6'], el: burnOf(ev.element), at: now });
        }
        if (ev.kind === 'fireeatersflask' || ev.kind === 'bottleddraught') { // more of it than there is of what counts
          const h = heroOf(view, ev.hero);
          const a = (h ? num(h.aim) : 0) + jitter() * 0.4;
          const el = burnOf(ev.element);
          if (el === 'fire' || rng.next() < 0.5) emit(`ember|${el}`, x + Math.cos(a) * 30, y + Math.sin(a) * 30, Math.cos(a) * 420, Math.sin(a) * 420 - 30, 0.45, 0.9, DEBRIS, -60);
          emit(`fume|${el}`, x + Math.cos(a) * 60, y + Math.sin(a) * 60, Math.cos(a) * 520, Math.sin(a) * 520 - 40, 0.5, 0.9, PUFF, -90);
        }
        if (familyOf(ev.kind) === 'censer') { // but a censer gives off more smoke than the one breath that counts
          const h = heroOf(view, ev.hero);
          const up = ev.kind === 'chapelcenser'; // whose smoke only goes up, and what comes of it comes down
          const aim = up ? -Math.PI / 2 : h ? num(h.aim) : 0;
          for (let i = 0; i < some(5); i++) {
            const a = aim + jitter() * 0.7;
            const v = (380 + rng.next() * 620) * (up ? 0.3 : 1);
            emit(`fume|${burnOf(ev.element)}`, x + Math.cos(a) * 14, y + Math.sin(a) * 14, Math.cos(a) * v, Math.sin(a) * v, 0.45, 0.8 + rng.next() * 0.9, PUFF, -30);
          }
          spray(`ember|${burnOf(ev.element)}`, x + Math.cos(aim) * 30, y + Math.sin(aim) * 30, some(3), 220, 0.4, 0.8, DEBRIS, 120, 0.3);
        }
        break;
      case FX.DEFLECT:
        ring(x, y, 6, 30, 0.22, '#e8f1ff', 6);
        spray('spark', x, y, some(6), 330, 0.32, 1, DEBRIS, 500, 0.2);
        emit('glint', x, y, 0, 0, 0.2, 0.9, POP);
        break;
      case FX.HERO_HURT:
        if (ev.hero != null) info(ev.hero).hurt = now;
        emit('hurt', x, y, 0, 0, 0.26, 1, POP);
        spray('spark', x, y, 3, 260, 0.3, 0.9, DEBRIS, 0, 0.2);
        spray('earth', x, y, 1, 50, 0.32, 0.7, PUFF);
        if (value > 0) number(NUMBER.HURT, `-${Math.round(value)}`, x, y - 40);
        if (mine) { shake(0.34); hurt = 1; } else shake(0.08);
        break;
      case FX.HERO_DOWN:
        spray('earth', x, y - 12, 6, 170, 0.6, 1.4, PUFF);
        emit('hurt', x, y - 34, 0, 0, 0.32, 1.3, POP);
        shake(mine ? 0.65 : 0.2);
        break;
      case FX.REVIVE:
        ring(x, y - 30, 10, 74, 0.5, GOLD, 12);
        for (let i = 0; i < 6; i++) emit(i % 2 ? 'heal' : 'wisp', x + jitter() * 50, y - 10 - rng.next() * 40, 0, -80 - rng.next() * 60, 0.8, 0.9, POP);
        for (let i = 0; i < 4; i++) emit('twinkle', x + jitter() * 70, y - 20 - rng.next() * 60, 0, -20, 0.5, 0.8, POP);
        break;
      case FX.HEAL: // at the top of the hero's head
        for (let i = 0; i < 4; i++) emit(i % 2 ? 'wisp' : 'heal', x + jitter() * 36, y + 8 + rng.next() * 34, 0, -70 - rng.next() * 50, 0.7, 1, POP);
        if (value > 0) number(NUMBER.HEAL, `+${Math.round(value)}`, x, y - 20);
        break;
      case FX.PICKUP:
        if (ev.kind === 'item') { // for an item the event's value is its rarity
          ring(x, y - 16, 6, 46, 0.34, RARITY_COLOR[value] || WHITE, 9);
          const grand = value === RARITY_COLOR.length - 1;
          for (let i = 0; i < (grand ? 18 : 5); i++) emit('twinkle', x + jitter() * (grand ? 110 : 50), y - 14 - rng.next() * (grand ? 110 : 40), 0, -40, grand ? 0.9 : 0.5, 0.9, POP);
          if (grand) { ring(x, y - 30, 10, 130, 0.6, GOLD, 16); flash = Math.max(flash, 0.12); }
        } else if (ev.kind === 'mote' || ev.kind === 'food') {
          emit('heal', x, y - 20, 0, -80, 0.6, 1, POP);
          emit('twinkle', x + 10, y - 26, 0, -30, 0.4, 0.7, POP);
        } else if (ev.kind === 'charge') {
          emit('twinkle', x, y - 12, 0, -30, 0.32, 0.7, POP);
          emit('mote', x, y - 16, 0, -90, 0.4, 1.1, DEBRIS);
        } else if (ev.kind === 'key') {
          ring(x, y - 16, 6, 60, 0.4, GOLD, 10);
          for (let i = 0; i < 7; i++) emit('twinkle', x + jitter() * 60, y - 14 - rng.next() * 50, 0, -40, 0.6, 0.9, POP);
        } else { // gold
          emit('twinkle', x, y - 12, 0, -30, 0.32, 0.7, POP);
          if (value > 0 && !busy()) number(NUMBER.GOLD, `+${Math.round(value)}`, x, y - 30);
        }
        break;
      case FX.SNATCH: // into the bag
        emit('twinkle', x, y - 10, 0, -50, 0.3, 0.8, POP);
        number(NUMBER.HURT, `-${Math.round(value)}`, x, y - 34);
        break;
      case FX.ESCAPE:
        spray('earth', x, y - 6, 5, 150, 0.5, 1.2, PUFF);
        spray('clod', x, y - 6, some(5), 220, 0.6, 1, DEBRIS, 900, 0.9);
        number(NUMBER.HURT, `-${Math.round(value)} gold`, x, y - 50);
        break;
      case FX.CHEER: { // as far as his voice carries
        const r = clamp(num(ev.r, 200), 20, 600);
        ring(x, y - 10, 24, r, 0.5, '#fdf2d4', 9);
        ring(x, y - 10, 12, r * 0.72, 0.6, '#d9573f', 4);
        if (faction === 'warren') { spray('steam', x, y - 30, some(5), 120, 0.7, 1.3, PUFF, -60); break; }
        if (faction === 'army') { ring(x, y - 10, 12, r * 0.5, 0.36, '#fdf2d4', 6); break; } // a roll, and then another
        if (faction === 'clockwork') { spray('spark', x, y - 24, some(6), 260, 0.4, 1.1, DEBRIS, 400, 0.4); spray('cog', x, y - 20, some(3), 200, 0.8, 1.1, DEBRIS, 700, 0.6, 10); break; }
        for (let i = 0; i < 4; i++) emit('paperCream', x + jitter() * 40, y - 20 - rng.next() * 20, jitter() * 160, -120, 0.9, 1, DEBRIS, 200, 6);
        break;
      }
      case FX.CHEST:
        ring(x, y - 24, 10, 120, 0.5, GOLD, 14);
        for (const d of [-1, 1]) emit('dust', x + d * 20, y - 4, d * 130, -14, 0.5, 1.1, PUFF);
        for (let i = 0; i < 12; i++) emit('twinkle', x + jitter() * 90, y - 30 - rng.next() * 70, 0, -70, 0.8, 1, POP);
        spray('chip', x, y - 16, 3, 200, 0.6, 0.8, DEBRIS, 900, 0.6, 12); // so much for the lock
        shake(0.14);
        break;
      case FX.SHRINE: { // out of the niche, and on to everybody
        const col = BLESSING_COLOR[ev.kind] || WHITE;
        ring(x, y - 56, 12, 210, 0.6, col, 18);
        ring(x, y - 56, 8, 120, 0.46, '#ffffff', 8);
        for (const h of list(view.heroes)) if (h) { ring(num(h.x), num(h.y) - 30, 70, 14, 0.5, col, 10); for (let i = 0; i < 6; i++) emit('twinkle', num(h.x) + jitter() * 60, num(h.y) - 10 - rng.next() * 60, 0, -60, 0.7, 1, POP); }
        flash = Math.max(flash, 0.12);
        break;
      }
      case FX.TREASURE: // it lands, and everybody looks round
        ring(x, y - 10, 8, 96, 0.5, GOLD, 14);
        ring(x, y - 10, 6, 52, 0.36, '#fff6dc', 8);
        for (let i = 0; i < 10; i++) emit('twinkle', x + jitter() * 90, y - 10 - rng.next() * 90, 0, -50, 0.8, 1, POP);
        for (const d of [-1, 1]) emit('earth', x + d * 10, y - 2, d * 120, -14, 0.4, 0.8, PUFF);
        shake(0.14);
        break;
      case FX.ABILITY:
        did(ev.hero, ev.kind);
        ring(x, y, 20, 190, 0.5, GOLD, 22);
        ring(x, y, 10, 120, 0.4, '#fff6dc', 12);
        spray('spark', x, y, 8, 460, 0.45, 1.3, DEBRIS, 0, 0.1);
        for (const d of [-1, 1]) { emit('earth', x + d * 16, y + 22, d * 260, -10, 0.45, 1, PUFF); emit('earth', x + d * 34, y + 24, d * 380, -20, 0.5, 0.8, PUFF); }
        shake(mine ? 0.5 : 0.15);
        flash = Math.max(flash, mine ? 0.22 : 0.06);
        break;
      case FX.HEAVY: { // a puff at the muzzle; a bolt and a horn have no projectile, so their reach is drawn here
        const family = familyOf(ev.kind);
        did(ev.hero, family);
        const h = heroOf(view, ev.hero);
        if (family === 'drink') { // it goes down, and then it comes up again as a warm feeling
          if (h) for (let i = 0; i < some(7); i++) emit('mote', num(h.x) + jitter() * 34, num(h.y) - 14 - rng.next() * 40, 0, -50 - rng.next() * 60, 0.8, 1, DEBRIS);
          ring(x, y, 4, 34, 0.3, '#f0b860', 4);
          break;
        }
        if (family === 'rush') { // everybody up
          for (let i = 0; i < 5; i++) if (h) emit('earth', num(h.x) - num(h.facing, 1) * i * 10, num(h.y) - 4, -num(h.facing, 1) * (90 + rng.next() * 160), -20 - rng.next() * 40, 0.5, 0.7 + 0.2 * i, PUFF);
          shake(0.12);
          break;
        }
        if (h && (family === 'bolt' || family === 'cone')) {
          const aim = num(h.aim, num(h.facing, 1) < 0 ? Math.PI : 0);
          const col = elementColor(ev.element);
          if (family === 'bolt') {
            const reach = clamp(num(ev.r, 600), 0, 3000);
            fx.bolt(x, y, Math.cos(aim) * reach, Math.sin(aim) * reach, col ? col[1] : undefined);
          } else {
            const reach = clamp(num(ev.r, 260), 0, 1500);
            fx.cone(x, y, aim, CONE_HALF, reach);
            for (let i = 1; i < 4; i++) emit('earth', x + Math.cos(aim) * reach * i * 0.2, num(h.y) - 5, Math.cos(aim) * 320, -20, 0.5, 0.7 + 0.2 * i, PUFF); // it lifts the dust
          }
          if (col) { // and whatever it carries goes with it: along the line of a bolt, all over the front of a horn
            const el = burnOf(ev.element);
            const reach = clamp(num(ev.r, 260), 0, family === 'bolt' ? 900 : 400);
            for (let i = 0; i < some(family === 'cone' ? 22 : 14); i++) {
              const a = aim + (family === 'cone' ? jitter() * 2 * CONE_HALF : 0);
              const d = reach * (family === 'cone' ? 0.06 + 0.3 * rng.next() : rng.next());
              const v = family === 'cone' ? reach * (0.2 + 2.2 * ((i * 0.618) % 1)) : 60; // spread evenly from the mouth outwards
              const px = x + Math.cos(a) * d;
              const py = y + Math.sin(a) * d;
              if (el === 'storm') emit('zap', px, py + jitter() * 16, 0, 0, 0.2 + rng.next() * 0.12, 1.1, POP);
              else emit(i % 3 ? `ball|${el}` : `fume|${el}`, px, py, Math.cos(a) * v, Math.sin(a) * v, 0.34 + rng.next() * 0.2, 0.5 + rng.next() * 0.5, PUFF, -60);
              if (i % 2) emit(`ember|${el}`, px, py, Math.cos(a) * v * 1.3, Math.sin(a) * v * 1.3, 0.5, 0.9, DEBRIS, 240);
            }
          }
          shake(0.14);
        }
        emit('hit', x, y, 0, 0, 0.12, 1.1, POP);
        spray('smoke', x, y, 3, 110, 0.45, 0.7, PUFF, -60);
        spray('spark', x, y, 4, 300, 0.26, 0.9, DEBRIS, 300);
        shake(0.16);
        break;
      }
      case FX.DODGE: { // streaks of air trailing behind the hero, and the dust his heels kick up
        const h = heroOf(view, ev.hero);
        if (ev.kind === 'blink' && h) { // gone from here, and there already
          for (const [bx, by] of [[x, y], [num(h.x), num(h.y)]]) {
            ring(bx, by - 32, bx === x ? 40 : 8, bx === x ? 6 : 44, 0.26, '#e6d2ff', 7);
            spray('dust', bx, by - 26, 3, 70, 0.4, 1.1, PUFF);
            for (let i = 0; i < 4; i++) emit('twinkle', bx + jitter() * 34, by - 8 - rng.next() * 54, 0, -30, 0.4, 0.8, POP);
          }
          break;
        }
        if (ev.kind === 'dig') { // two heels, and a good deal of somebody's lawn
          for (const d of [-1, 1]) { emit('earth', x + d * 14, y - 3, d * 130, -20, 0.45, 0.9, PUFF); for (let i = 0; i < 3; i++) emit('clod', x + d * 14, y - 5, d * (60 + rng.next() * 160), -160 - rng.next() * 140, 0.6, 0.8, DEBRIS, 900, 12); }
          ring(x, y - 4, 10, 52, 0.24, '#d9b98a', 5);
          break;
        }
        if (ev.kind === 'slates') { // there go some
          for (let i = 0; i < 3; i++) emit('chip', x + jitter() * 30, y - 26, jitter() * 160, 60 + rng.next() * 120, 0.5, 0.8, DEBRIS, 900, 12);
          emit('dust', x, y - 10, 0, 60, 0.3, 0.7, PUFF);
          break;
        }
        const dir = h ? (num(h.vx) < 0 ? -1 : num(h.vx) > 0 ? 1 : (num(h.facing, 1) < 0 ? -1 : 1)) : 1;
        for (let i = 0; i < 4; i++) fx.line(x - dir * 6, y - 10 - i * 15, -dir * (34 + rng.next() * 30), 0, 0.2 + rng.next() * 0.08);
        for (let i = 0; i < (ev.kind === 'barge' ? 6 : 3); i++) emit('earth', x - dir * i * 9, y - 4, -dir * (60 + rng.next() * 120), -14 - rng.next() * 30, 0.42, 0.55 + 0.2 * i, PUFF);
        break;
      }
      case FX.LAND:
        if (ev.hero != null) info(ev.hero).land = now;
        emit('earth', x - 10, y - 3, -110, -16, 0.36, 0.7, PUFF);
        emit('earth', x + 10, y - 3, 110, -16, 0.36, 0.7, PUFF);
        break;
      case FX.JUMP:
        if (ev.hero != null) info(ev.hero).jump = now;
        if (ev.kind === 'updraft') { // a chimney's worth of air, from below
          ring(x, y - 6, 12, 110, 0.36, '#f4ecd8', 9);
          for (let i = 0; i < 6; i++) fx.line(x + jitter() * 46, y - 10 - rng.next() * 30, 0, -(46 + rng.next() * 50), 0.24 + rng.next() * 0.1);
          for (const d of [-1, 1]) for (let i = 0; i < 3; i++) emit('dust', x + d * 10, y - 4, d * (120 + rng.next() * 160), 30 + rng.next() * 40, 0.45, 0.8 + 0.2 * i, PUFF);
        } else if (ev.kind === 'sling') { // over
          ring(x, y - 10, 12, 80, 0.3, '#f4ecd8', 7);
          for (let i = 0; i < 6; i++) fx.line(x + jitter() * 40, y - 14 - rng.next() * 30, 0, -(50 + rng.next() * 50), 0.26 + rng.next() * 0.1);
          spray('dust', x, y - 6, some(3), 140, 0.45, 1.1, PUFF);
          shake(mine ? 0.12 : 0.04);
        } else if (ev.kind === 'bed') { // feathers
          ring(x, y - 26, 14, 74, 0.3, '#f4ecd8', 7);
          for (let i = 0; i < 8; i++) emit('feather', x + jitter() * 60, y - 34, jitter() * 160, -60 - rng.next() * 150, 1.1, 0.8, DEBRIS, 160, 6);
        } else if (ev.kind === 'dive') { // up again, off whoever it was
          ring(x, y - 4, 10, 60, 0.26, '#d8ecf6', 6);
          for (let i = 0; i < 5; i++) fx.line(x + jitter() * 36, y - 8 - rng.next() * 24, 0, -(40 + rng.next() * 40), 0.22 + rng.next() * 0.1);
        } else if (ev.kind === 'stomp') {
          emit('crit', x, y, 0, 0, 0.2, 0.8, POP);
          for (const d of [-1, 1]) emit('dust', x, y, d * 150, 20, 0.3, 0.7, PUFF);
          shake(0.08);
        } else emit('earth', x, y - 3, 0, 10, 0.3, 0.65, PUFF);
        break;
      case FX.CAUGHT: // (a bell has made its own entrance)
        if (ev.kind === 'earth') { spray('clod', x, y - 8, some(10), 260, 0.8, 1.2, DEBRIS, 900, 0.9, 12); spray('earth', x, y - 4, some(6), 120, 0.7, 1.8, PUFF); }
        if (ev.kind === 'cart') { emit('crit', x, y - 40, 0, 0, 0.3, 1.5, POP); spray('spark', x, y - 30, some(8), 380, 0.4, 1.2, DEBRIS, 500, 0.4); spray('nut', x, y - 30, some(4), 300, 0.9, 1.2, DEBRIS, 900, 0.8, 12); spray('dust', x, y - 6, some(5), 160, 0.6, 1.8, PUFF); shake(0.35); }
        if (ev.kind === 'hole') { spray('earth', x, y - 6, some(10), 240, 0.8, 2.4, PUFF); spray('clod', x, y - 20, some(10), 300, 0.9, 1.3, DEBRIS, 900, 0.9, 12); shake(0.6); }
        break;
      case FX.PART: // the thing itself goes, and what held it on
        emit('crit', x, y, 0, 0, 0.3, 1.5, POP);
        ring(x, y, 12, 90, 0.34, '#ffe2a0', 9);
        spray('spark', x, y, some(10), 420, 0.4, 1.2, DEBRIS, 500, 0.4);
        for (const [name, n] of PART_BITS[ev.kind] || []) spray(name, x, y, n, 330, 1, 1.3, DEBRIS, 900, 0.8, 12);
        shake(0.35);
        break;
      case FX.MACHINE:
        if (ev.kind === 'press') {
          for (const d of [-1, 1]) for (let i = 0; i < 4; i++) emit('steam', x + d * 58, y - 5, d * (90 + rng.next() * 170), -10 - rng.next() * 24, 0.5, 1 + 0.2 * i, PUFF);
          spray('spark', x, y - 6, some(6), 380, 0.3, 1.1, DEBRIS, 400, 0.4);
          shake(0.16);
        } else if (ev.kind === 'bronze') shake(0.22);
        else for (let i = 0; i < 5; i++) emit('earth', x + jitter() * 40, y - 6, jitter() * 160, -20 - rng.next() * 30, 0.6, 1.3, PUFF); // out of the tunnel
        break;
      case FX.TOLL: { // the event is at the hero; the waves start from the bell
        const bell = hooks && hooks.bell ? hooks.bell : { x, y };
        fx.wave(num(bell.x), num(bell.y));
        shake(0.8);
        flash = Math.max(flash, 0.16);
        break;
      }
      case FX.GATE_OPEN:
        spray('earth', x, y - 6, 6, 170, 0.6, 1.5, PUFF);
        emit('lock', x, y - 92, jitter() * 120, -360, 1, 1, DEBRIS, 900, 8);
        for (let i = 0; i < 5; i++) emit('twinkle', x + jitter() * 80, y - 40 - rng.next() * 140, 0, -30, 0.6, 0.9, POP);
        shake(0.3);
        break;
      case FX.SPAWNER_STAGE: // the headstone, which stands to the right of the hole, takes the damage
        spray(rubble, x + beside, y - 46, some(6), 250, 0.8, 1.1, DEBRIS, 900, 0.7, 12);
        spray('dust', x + 40, y - 34, some(4), 120, 0.5, 1.2, PUFF);
        emit('hit', x + 50, y - 40, 0, 0, 0.16, 1.3, POP);
        shake(0.3);
        break;
      case FX.SPAWNER_DEAD:
        spray('earth', x, y - 10, some(8), 240, 0.8, 2, PUFF);
        spray('dust', x + 30, y - 30, some(4), 160, 0.8, 2, PUFF);
        spray(rubble, x + beside, y - 40, some(8), 300, 0.9, 1.2, DEBRIS, 900, 0.8, 12);
        spray('clod', x, y - 6, some(8), 280, 0.8, 1.2, DEBRIS, 900, 0.9);
        emit('hit', x + 40, y - 40, 0, 0, 0.18, 1.8, POP);
        shake(0.55);
        break;
      case FX.SPAWN:
        if (!busy()) spray('clod', x, y - 3, 3, 150, 0.45, 1, DEBRIS, 900, 0.9);
        break;
      case FX.FERVOR_UP: { // the event is at the top of the hero's head; the ring goes round the hero
        const h = heroOf(view, ev.hero) || heroOf(view, view.me);
        const hx = h ? num(h.x) : x;
        const hy = h ? num(h.y) : y + 56;
        ring(hx, hy - 34, 14, 66, 0.36, GOLD, 11);
        for (let i = 0; i < 4; i++) emit(i % 2 ? 'spark' : 'mote', hx + jitter() * 44, hy - 20 - rng.next() * 40, 0, -150 - rng.next() * 80, 0.42, 1, DEBRIS);
        break;
      }
      case FX.FERVOR_DOWN: {
        const h = heroOf(view, ev.hero) || heroOf(view, view.me);
        if (h) spray('smoke', num(h.x), num(h.y) - 70, 2, 50, 0.4, 0.8, PUFF);
        break;
      }
      case FX.MISSION_END:
        if (ev.kind !== 'failed') { // confetti from the top of the view
          const cx = num(hooks && hooks.camX);
          const cy = num(hooks && hooks.camY);
          for (let i = 0; i < 46; i++) {
            const name = ['paperGold', 'paperRed', 'paperCream'][i % 3];
            emit(name, cx + rng.next() * SEEN_W, cy - 20 - rng.next() * 160, jitter() * 70, 150 + rng.next() * 130, 3.2, 1.2, DEBRIS, 30, 9);
          }
        }
        break;
      default: // FX.BEAT, and anything this renderer does not know yet
    }
  }

  return {
    on,
    /** Advance everything by dt seconds. Falling debris lands on `floor` (the mission's ground line). */
    update(dt, floor) {
      now += dt;
      ground = floor;
      trauma = Math.max(0, trauma - dt * 1.7);
      flash = Math.max(0, flash - dt * 1.4);
      hurt = Math.max(0, hurt - dt * 2.2);
      for (let i = sums.length - 1; i >= 0; i--) {
        if (now - sums[i].at < 0.24) continue;
        number(NUMBER.HIT, `${Math.round(sums[i].sum)}!`, sums[i].x, sums[i].y);
        sums.splice(i, 1);
      }
      fx.update(dt, floor);
    },
    /** A shielded elite's shield has just broken at (x, y): it goes in pieces. */
    shieldBreak(x, y) {
      emit('glint', x, y, 0, 0, 0.24, 1.3, POP);
      spray('board', x, y, some(4), 260, 0.75, 1, DEBRIS, 900, 0.6, 14);
      emit('hoop', x, y, jitter() * 260, -260, 0.8, 1, DEBRIS, 900, 11);
      emit('boss', x, y, jitter() * 200, -320, 0.9, 1, DEBRIS, 900, 9);
      spray('sparkWhite', x, y, 3, 260, 0.26, 1, DEBRIS, 300, 0.3);
      shake(0.12);
    },
    /** Everything in world space; call with the world origin set. */
    draw(g, left, right, viewY) { fx.draw(g, left, right, viewY, ground); },
    /** Small jobs that bake what a fight throws about, lies about in and leaves behind, for the renderer's prepare(). */
    warm: (g, mission, hero) => [...fx.warm(g, hero && hero.element), ...warmAreas(g, hero), ...warmPickups(g)],
    /** Screen-space flashes; call with the origin at the view's top-left corner. */
    drawScreen(g, lowHealth) {
      const ctx = g.ctx;
      if (flash > 0.01) {
        g.world();
        ctx.globalAlpha = Math.min(0.6, flash);
        ctx.fillStyle = '#fff4da'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        ctx.globalAlpha = 1;
      }
      const edge = Math.max(hurt * 0.62, lowHealth ? 0.22 + 0.12 * Math.sin(g.t * 5) : 0);
      if (edge <= 0.01) return;
      // red creeping in from the edges: four copies of one small gradient strip, stretched
      const strip = g.sprite('fx|edge', 0, 0, 1, 72, (c) => {
        const grad = c.createLinearGradient(0, 0, 0, 72);
        for (const [at, a] of [[0, 0.95], [0.25, 0.62], [0.5, 0.3], [0.75, 0.09], [1, 0]]) grad.addColorStop(at, rgba('#9c1410', a));
        c.fillStyle = grad;
        c.fillRect(-2, -2, 6, 78);
      });
      const w = VIEW_W * g.S;
      const h = VIEW_H * g.S;
      const d = 116 * g.S;
      const sh = strip.h - 6;
      ctx.globalAlpha = edge;
      ctx.setTransform(1, 0, 0, 1, g.ox, g.oy); ctx.drawImage(strip.img, 2, 3, 1, sh, 0, 0, w, d); // top
      ctx.setTransform(1, 0, 0, -1, g.ox, g.oy + h); ctx.drawImage(strip.img, 2, 3, 1, sh, 0, 0, w, d); // bottom
      ctx.setTransform(0, 1, 1, 0, g.ox, g.oy); ctx.drawImage(strip.img, 2, 3, 1, sh, 0, 0, h, d); // left
      ctx.setTransform(0, 1, -1, 0, g.ox + w, g.oy); ctx.drawImage(strip.img, 2, 3, 1, sh, 0, 0, h, d); // right
      ctx.globalAlpha = 1;
      g.dirty();
    },
    /** Light that is still shining, from whoever is holding it: drawn under them, so that it comes out of the glass. */
    drawBeams(g, heroes) {
      if (beams.size === 0) return;
      const { ctx } = g;
      g.world();
      ctx.lineCap = 'round';
      for (const [key, b] of beams) {
        const h = heroes.find((one) => one && one.id === b.hero);
        const k = 1 - Math.max(0, now - b.at - 0.1) / 0.08;
        if (!h || k <= 0) { beams.delete(key); continue; }
        const a = num(h.aim) + b.off;
        const [cx, cy] = [Math.cos(a), Math.sin(a)];
        const [x, y] = [num(h.x), num(h.y) - TUNING.hero.muzzleY];
        const hand = handOf(g, b.hero); // out of the glass, wherever that is just now, and on to where it falls
        const [x0, y0] = hand && b.r > 60 ? [hand.x + cx * 8, hand.y + cy * 8] : [x, y];
        const hum = 1 + 0.16 * Math.sin(now * 57) + 0.08 * Math.sin(now * 131);
        for (const [w, alpha, col] of [[17, 0.2, b.color[0]], [9, 0.42, b.color[0]], [4.6, 0.85, b.color[1]], [1.8, 1, '#ffffff']]) {
          ctx.globalAlpha = alpha * k; ctx.strokeStyle = col; ctx.lineWidth = w * hum;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x + cx * b.r, y + cy * b.r); ctx.stroke();
        }
        ctx.fillStyle = b.color[1]; // where it falls
        for (const [r, alpha] of [[13, 0.3], [7, 0.6], [3.4, 1]]) { ctx.globalAlpha = alpha * k; ctx.beginPath(); ctx.arc(x + cx * b.r, y + cy * b.r, r * hum, 0, Math.PI * 2); ctx.fill(); }
        if (rng.next() < 0.5) emit(`ember|${b.el}`, x + cx * b.r, y + cy * b.r, -cx * 90 + jitter() * 190, -cy * 90 - 60 - rng.next() * 120, 0.4, 0.8, DEBRIS, 300);
      }
      ctx.globalAlpha = 1;
    },
    /** Screen shake offset in world pixels at renderer time t. */
    shakeX: (t) => MAX_SHAKE * trauma * trauma * (Math.sin(t * 61) * 0.6 + Math.sin(t * 97 + 1.3) * 0.4),
    shakeY: (t) => MAX_SHAKE * trauma * trauma * (Math.sin(t * 73 + 2.1) * 0.6 + Math.sin(t * 113) * 0.4),
    /** What the renderer remembers about a hero, as seconds ago, written into `out`; `deed`: the last heavy (its kind) or ability. */
    heroInfo(id, out) {
      const h = heroInfo.get(id);
      out.sinceShot = h ? now - h.shot : 99;
      out.sinceLand = h ? now - h.land : 99;
      out.sinceHurt = h ? now - h.hurt : 99;
      out.sinceJump = h ? now - h.jump : 99;
      out.sinceDeed = h ? now - h.deedAt : 99;
      out.deed = h ? h.deed : null;
      out.swung = h ? h.swung : false; // the last shot was a blow
      out.shots = h ? h.shots : 0;
      return out;
    },
    /** Live counts, for tests and the gallery. */
    counts: fx.counts,
  };
}
