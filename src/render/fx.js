// What each event looks like. The renderer feeds ViewState.events through `on`, and this module answers with
// hit stars, bone puffs, explosions, the Toll's shockwave, damage numbers, sparkles, heal plus signs, dodge
// streaks, screen shake and screen flashes. The moving parts themselves live in particles.js.
//
// Event positions follow what the simulation sends today (see docs/requests-render.md): hits, explosions and
// hero hurts at the middle of the body; kills, spawns and footwork at the feet; heals at the top of the head.

import { ENEMY, FX, VIEW_H, VIEW_W } from '../shared/contracts.js';
import { createRng } from '../shared/rng.js';
import { TUNING } from '../data/tuning.js';
import { familyOf } from './names.js';
import { BONE, GOLD, WHITE, ELITE_COLOR, RARITY_COLOR, elementColor } from './palette.js';
import { DEBRIS, NUMBER, POP, PUFF, createParticles } from './particles.js';
import { clamp, list, num } from './util.js';

const MAX_SHAKE = 13; // px at full trauma
const CONE_HALF = (num(TUNING.heavy && TUNING.heavy.coneHalfAngle, 35) * Math.PI) / 180; // how wide a horn blows

export function createFx() {
  const rng = createRng(0xbe11); // seeded: the same events always draw the same frame
  const fx = createParticles(rng);
  const { emit, spray, number, ring, some, busy } = fx;
  const heroInfo = new Map(); // hero id -> { shot, land, hurt } as renderer clock times
  let now = 0;
  let trauma = 0; // screen shake, 0..1; the offset goes with its square
  let flash = 0; // pale screen flash, 0..1
  let hurt = 0; // red edge flash, 0..1

  const shake = (amount) => { trauma = Math.min(1, trauma + amount); };
  const jitter = () => rng.next() - 0.5;
  const info = (id) => {
    let h = heroInfo.get(id);
    if (!h) {
      if (heroInfo.size > 32) heroInfo.clear(); // a party is four; this is only a guard
      h = { shot: -99, land: -99, hurt: -99 };
      heroInfo.set(id, h);
    }
    return h;
  };
  const heroOf = (view, id) => { for (const h of list(view.heroes)) if (h && h.id === id) return h; return null; };

  function killed(kind, x, y) {
    if (kind === ENEMY.FLYER) {
      spray('feather', x, y - 10, some(5), 150, 0.8, 1, DEBRIS, 260, 0.4, 8);
      spray('puff', x, y - 10, 2, 60, 0.35, 0.9, PUFF);
    } else if (kind === ENEMY.BURSTER) {
      spray('goo', x, y - 26, some(6), 190, 0.5, 1.1, PUFF, 300);
      spray('bone', x, y - 26, some(3), 220, 0.8, 1, DEBRIS, 900, 0.7, 14);
    } else if (kind === ENEMY.BRUTE) { // the big lad goes to pieces, and loses the crown
      spray('puff', x, y - 60, some(9), 190, 0.6, 2, PUFF);
      spray('bone', x, y - 60, some(9), 330, 1, 1.3, DEBRIS, 900, 0.8, 14);
      emit('crown', x, y - 150, jitter() * 160, -460, 1.3, 1.2, DEBRIS, 900, 9);
      emit('club', x - 40, y - 90, -180, -320, 1.1, 2.4, DEBRIS, 900, 11);
      shake(0.4);
    } else if (kind === ENEMY.PILE) {
      spray('bone', x, y - 8, some(3), 180, 0.6, 0.9, DEBRIS, 900, 0.8, 14);
      spray('puff', x, y - 8, 1, 40, 0.3, 0.8, PUFF);
    } else if (kind !== 'spawner') { // (a spawner's end has its own event, SPAWNER_DEAD)
      // rushers, shooters and anything unknown: a puff of bone dust, some bits, sometimes the pot or the club
      const ty = y - 28;
      spray('puff', x, ty, some(2), 70, 0.36, 1.1, PUFF);
      spray('bone', x, ty, some(3), 240, 0.75, 1, DEBRIS, 900, 0.75, 14);
      if (!busy()) emit('skull', x, ty - 12, jitter() * 220, -330 - rng.next() * 120, 0.85, 1, DEBRIS, 900, 10);
      if (kind !== ENEMY.SHOOTER && rng.next() < 0.33) emit('pot', x, ty - 24, jitter() * 200, -380, 0.9, 1, DEBRIS, 900, 9);
      else if (rng.next() < 0.5) emit('club', x, ty, jitter() * 260, -300, 0.8, 1.2, DEBRIS, 900, 12);
    }
  }

  function exploded(ev, x, y) {
    const r = clamp(num(ev.r, 80), 16, 420);
    const col = elementColor(ev.element) || elementColor('fire');
    const sparks = ev.element && ev.element !== 'fire' ? 'sparkWhite' : 'ember';
    fx.blast(x, y, r, col[0], col[1]);
    ring(x, y, r * 0.35, r * 1.08, 0.36, col[1], Math.min(10, 4 + r / 30));
    spray('smoke', x, y, some(Math.round(3 + r / 28)), r * 2.4, 0.7, 1 + r / 110, PUFF, -60, 0.15);
    spray(sparks, x, y, some(Math.round(4 + r / 22)), r * 4.4, 0.5, 1.1, DEBRIS, 500, 0.3);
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
    switch (ev.type) {
      case FX.HIT:
        emit('star', x, y, 0, 0, 0.2, 0.62 + rng.next() * 0.2, POP);
        if (!busy()) spray(elementColor(ev.element) ? 'sparkWhite' : 'spark', x, y, 2, 210, 0.26, 0.8, DEBRIS, 0, 0.2);
        if (value > 0) number(NUMBER.HIT, `${Math.round(value)}!`, x, y - 14);
        break;
      case FX.CRIT:
        emit('star', x, y, 0, 0, 0.3, 1.25, POP);
        emit('starWhite', x, y, 0, 0, 0.22, 0.62, POP);
        spray('spark', x, y, some(5), 330, 0.34, 1, DEBRIS, 0, 0.2);
        if (value > 0) number(NUMBER.CRIT, `${Math.round(value)}!!`, x, y - 20);
        shake(0.07);
        break;
      case FX.KILL: killed(ev.kind, x, y); break;
      case FX.EXPLODE: exploded(ev, x, y); break;
      case FX.SHOT: // nothing to draw, but the hero's bow arm wants to know
        if (ev.hero != null) info(ev.hero).shot = now;
        break;
      case FX.DEFLECT:
        ring(x, y, 6, 30, 0.22, WHITE, 5);
        spray('sparkWhite', x, y, some(5), 260, 0.32, 1, DEBRIS, 0, 0.2);
        emit('starWhite', x, y, 0, 0, 0.2, 0.7, POP);
        break;
      case FX.SHOVE: { // the event sits a little in front of the hero, at chest height
        const h = heroOf(view, ev.hero);
        fx.arc(h ? num(h.x) : x - 30, y, h && x < num(h.x) ? -1 : 1);
        spray('dust', x, h ? num(h.y) - 4 : y + 24, 2, 90, 0.3, 0.8, PUFF);
        break;
      }
      case FX.HERO_HURT:
        if (ev.hero != null) info(ev.hero).hurt = now;
        emit('starRed', x, y, 0, 0, 0.26, 1, POP);
        spray('spark', x, y, 3, 240, 0.3, 0.9, DEBRIS, 0, 0.2);
        if (value > 0) number(NUMBER.HURT, `-${Math.round(value)}`, x, y - 40);
        if (mine) { shake(0.34); hurt = 1; } else shake(0.08);
        break;
      case FX.HERO_DOWN:
        spray('puff', x, y - 20, 5, 150, 0.5, 1.3, PUFF);
        spray('star', x, y - 40, 3, 190, 0.5, 0.6, DEBRIS, 300, 0.6);
        shake(mine ? 0.65 : 0.2);
        break;
      case FX.REVIVE:
        ring(x, y - 30, 10, 74, 0.5, GOLD, 8);
        for (let i = 0; i < 6; i++) emit('plus', x + jitter() * 50, y - 10 - rng.next() * 40, 0, -80 - rng.next() * 60, 0.8, 0.9, POP);
        for (let i = 0; i < 4; i++) emit('twinkle', x + jitter() * 70, y - 20 - rng.next() * 60, 0, -20, 0.5, 0.8, POP);
        break;
      case FX.HEAL: // at the top of the hero's head
        for (let i = 0; i < 4; i++) emit('plus', x + jitter() * 36, y + 8 + rng.next() * 34, 0, -70 - rng.next() * 50, 0.7, 0.8, POP);
        if (value > 0) number(NUMBER.HEAL, `+${Math.round(value)}`, x, y - 20);
        break;
      case FX.PICKUP:
        if (ev.kind === 'item') { // for an item the event's value is its rarity
          ring(x, y - 16, 6, 46, 0.34, RARITY_COLOR[value] || WHITE, 6);
          for (let i = 0; i < 5; i++) emit('twinkle', x + jitter() * 50, y - 14 - rng.next() * 40, 0, -40, 0.5, 0.9, POP);
        } else if (ev.kind === 'mote' || ev.kind === 'food') {
          emit('plus', x, y - 20, 0, -80, 0.6, 0.9, POP);
          emit('twinkle', x + 10, y - 26, 0, -30, 0.4, 0.7, POP);
        } else if (ev.kind === 'charge') {
          emit('twinkle', x, y - 12, 0, -30, 0.32, 0.7, POP);
          emit('spark', x, y - 16, 0, -90, 0.4, 1.1, DEBRIS);
        } else { // gold
          emit('twinkle', x, y - 12, 0, -30, 0.32, 0.7, POP);
          if (value > 0 && !busy()) number(NUMBER.GOLD, `+${Math.round(value)}`, x, y - 30);
        }
        break;
      case FX.ABILITY:
        ring(x, y, 20, 190, 0.5, GOLD, 12);
        ring(x, y, 10, 120, 0.4, WHITE, 7);
        spray('spark', x, y, 8, 420, 0.45, 1.2, DEBRIS, 0, 0.1);
        shake(0.5);
        flash = Math.max(flash, 0.22);
        break;
      case FX.HEAVY: { // a puff at the muzzle; a bolt and a horn have no projectile, so their reach is drawn here
        const family = familyOf(ev.kind);
        const h = heroOf(view, ev.hero);
        if (h && (family === 'bolt' || family === 'cone')) {
          const aim = num(h.aim, num(h.facing, 1) < 0 ? Math.PI : 0);
          const col = elementColor(ev.element);
          if (family === 'bolt') {
            const reach = clamp(num(ev.r, 600), 0, 3000);
            fx.bolt(x, y, Math.cos(aim) * reach, Math.sin(aim) * reach, col ? col[1] : BONE);
          } else fx.cone(x, y, aim, CONE_HALF, clamp(num(ev.r, 260), 0, 1500));
          shake(0.14);
        }
        spray('smoke', x, y, 3, 110, 0.4, 0.9, PUFF);
        spray('ember', x, y, 4, 260, 0.3, 1, DEBRIS, 300);
        shake(0.16);
        break;
      }
      case FX.DODGE: { // the mockup's motion lines, trailing behind the hero
        const h = heroOf(view, ev.hero);
        const dir = h ? (num(h.vx) < 0 ? -1 : num(h.vx) > 0 ? 1 : (num(h.facing, 1) < 0 ? -1 : 1)) : 1;
        for (let i = 0; i < 4; i++) fx.line(x - dir * 6, y - 10 - i * 15, -dir * (34 + rng.next() * 30), 0, 0.2 + rng.next() * 0.08);
        spray('dust', x, y - 3, 2, 70, 0.34, 0.9, PUFF);
        break;
      }
      case FX.LAND:
        if (ev.hero != null) info(ev.hero).land = now;
        emit('dust', x - 10, y - 3, -90, -20, 0.3, 0.8, PUFF);
        emit('dust', x + 10, y - 3, 90, -20, 0.3, 0.8, PUFF);
        break;
      case FX.JUMP:
        emit('dust', x, y - 3, 0, 10, 0.26, 0.7, PUFF);
        break;
      case FX.TOLL: { // the event is at the hero; the waves start from the bell
        const bell = hooks && hooks.bell ? hooks.bell : { x, y };
        fx.wave(num(bell.x), num(bell.y));
        shake(0.8);
        flash = Math.max(flash, 0.16);
        break;
      }
      case FX.GATE_OPEN:
        spray('dust', x, y - 6, 6, 170, 0.6, 1.5, PUFF);
        emit('lock', x, y - 92, jitter() * 120, -360, 1, 1, DEBRIS, 900, 8);
        for (let i = 0; i < 5; i++) emit('twinkle', x + jitter() * 80, y - 40 - rng.next() * 140, 0, -30, 0.6, 0.9, POP);
        shake(0.3);
        break;
      case FX.SPAWNER_STAGE: // the headstone, which stands to the right of the hole, takes the damage
        spray('chip', x + 50, y - 46, some(6), 250, 0.8, 1.1, DEBRIS, 900, 0.7, 12);
        spray('dust', x + 30, y - 20, some(4), 120, 0.5, 1.4, PUFF);
        ring(x + 50, y - 40, 10, 58, 0.3, BONE, 6);
        shake(0.3);
        break;
      case FX.SPAWNER_DEAD:
        spray('dust', x, y - 10, some(12), 240, 0.75, 2.1, PUFF);
        spray('chip', x + 50, y - 40, some(8), 300, 0.9, 1.2, DEBRIS, 900, 0.8, 12);
        spray('clod', x, y - 6, some(8), 280, 0.8, 1.2, DEBRIS, 900, 0.9);
        ring(x, y - 10, 20, 130, 0.45, BONE, 9);
        shake(0.55);
        break;
      case FX.SPAWN:
        if (!busy()) spray('clod', x, y - 3, 3, 150, 0.45, 1, DEBRIS, 900, 0.9);
        break;
      case FX.FERVOR_UP: { // the event is at the top of the hero's head; the ring goes round the hero
        const h = heroOf(view, ev.hero) || heroOf(view, view.me);
        const hx = h ? num(h.x) : x;
        const hy = h ? num(h.y) : y + 56;
        ring(hx, hy - 34, 14, 66, 0.36, GOLD, 7);
        for (let i = 0; i < 4; i++) emit('spark', hx + jitter() * 44, hy - 20 - rng.next() * 40, 0, -150 - rng.next() * 80, 0.42, 1, DEBRIS);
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
            const name = ['confettiGold', 'confettiRed', 'confettiBone'][i % 3];
            emit(name, cx + rng.next() * VIEW_W, cy - 20 - rng.next() * 160, jitter() * 70, 150 + rng.next() * 130, 3.2, 1.2, DEBRIS, 30, 9);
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
      trauma = Math.max(0, trauma - dt * 1.7);
      flash = Math.max(0, flash - dt * 1.4);
      hurt = Math.max(0, hurt - dt * 2.2);
      fx.update(dt, floor);
    },
    /** A shielded elite's shield has just broken at (x, y): it goes in pieces. */
    shieldBreak(x, y) {
      ring(x, y, 8, 46, 0.3, ELITE_COLOR.shielded, 7);
      spray('shieldChip', x, y, some(6), 250, 0.6, 1.1, DEBRIS, 900, 0.6, 12);
      emit('starWhite', x, y, 0, 0, 0.24, 0.9, POP);
      shake(0.12);
    },
    /** Everything in world space; call with the world origin set. */
    draw: fx.draw,
    /** Screen-space flashes; call with the origin at the view's top-left corner. */
    drawScreen(g, lowHealth) {
      const ctx = g.ctx;
      if (flash > 0.01) {
        g.world();
        ctx.globalAlpha = Math.min(0.6, flash);
        ctx.fillStyle = BONE; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        ctx.globalAlpha = 1;
      }
      const edge = Math.max(hurt * 0.7, lowHealth ? 0.22 + 0.12 * Math.sin(g.t * 5) : 0);
      if (edge <= 0.01) return;
      // red creeping in from the edges: four copies of one small gradient strip, stretched
      const strip = g.sprite('fx|edge', 0, 0, 1, 72, (c) => {
        const grad = c.createLinearGradient(0, 0, 0, 72);
        grad.addColorStop(0, 'rgba(228, 87, 46, 0.95)');
        grad.addColorStop(1, 'rgba(228, 87, 46, 0)');
        c.fillStyle = grad;
        c.fillRect(-2, -2, 6, 78);
      });
      const w = VIEW_W * g.S;
      const h = VIEW_H * g.S;
      const d = 80 * g.S;
      const sh = strip.h - 6;
      ctx.globalAlpha = edge;
      ctx.setTransform(1, 0, 0, 1, g.ox, g.oy); ctx.drawImage(strip.img, 2, 3, 1, sh, 0, 0, w, d); // top
      ctx.setTransform(1, 0, 0, -1, g.ox, g.oy + h); ctx.drawImage(strip.img, 2, 3, 1, sh, 0, 0, w, d); // bottom
      ctx.setTransform(0, 1, 1, 0, g.ox, g.oy); ctx.drawImage(strip.img, 2, 3, 1, sh, 0, 0, h, d); // left
      ctx.setTransform(0, 1, -1, 0, g.ox + w, g.oy); ctx.drawImage(strip.img, 2, 3, 1, sh, 0, 0, h, d); // right
      ctx.globalAlpha = 1;
      g.dirty();
    },
    /** Screen shake offset in world pixels at renderer time t. */
    shakeX: (t) => MAX_SHAKE * trauma * trauma * (Math.sin(t * 61) * 0.6 + Math.sin(t * 97 + 1.3) * 0.4),
    shakeY: (t) => MAX_SHAKE * trauma * trauma * (Math.sin(t * 73 + 2.1) * 0.6 + Math.sin(t * 113) * 0.4),
    /** What the renderer remembers about a hero, as seconds ago, written into `out`. */
    heroInfo(id, out) {
      const h = heroInfo.get(id);
      out.sinceShot = h ? now - h.shot : 99;
      out.sinceLand = h ? now - h.land : 99;
      out.sinceHurt = h ? now - h.hurt : 99;
      return out;
    },
    /** Live counts, for tests and the gallery. */
    counts: fx.counts,
  };
}
