// The HUD, laid out and styled as in the tone mockup: class and level, health with a heart, five Fervor pips,
// second winds, the objective pill with the encounters along the road, the Toll countdown, gold and kills, the
// ability ring and the heavy weapon. Banners carry the narrator's voice; numbers and controls stay plain.
// Names (class, ability, heavy weapon, champion) come from the game's data through names.js.
//
// Everything is drawn in view coordinates (0..VIEW_W, 0..VIEW_H). Text sits on a thin halo of the colour behind
// it (sky above, soil below), so it looks like the mockup over open sky and stays readable over anything else.

import { FX, MISSION_STATE, VIEW_W } from '../shared/contracts.js';
import { textStyle } from './gfx.js';
import { abilityName, championName, className, itemName } from './names.js';
import { INK, BONE, RED, GOLD, WHITE, STEEL, body, display, themeOf } from './palette.js';
import { P, bell as bellPath, circ, fillInk, fillInkP, heart, poly, rr, seg } from './shapes.js';
import { clamp, clamp01, commas, easeOut, easeOutBack, list, num, table } from './util.js';

const LEFT = 30;
const RIGHT = VIEW_W - 30;
const MID = VIEW_W / 2;
const BANNER_Y = 111; // centre of a banner
const BANNER_LOW_Y = 143; // ... when the champion's health bar is showing above it
const BANNER_HOLD = 3.2; // seconds
const URGENT = 10; // the last seconds of a hold-out
const TOLL_URGENT = 5;

const MAX_PIPS = 12; // encounters shown as pips beside the objective; no mission has this many
const CROWN = 'M-12 0L-14 -17L-6 -8L0 -20L6 -8L14 -17L12 0Z';
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// The narrator. Dry, unimpressed, specific.
const TOLL_LINES = [
  ['BONG! Here they come!', 'From both sides. Rude.'],
  ['BONG! More of them.', 'They do not seem to be getting tired.'],
  ['BONG! That bell again.', 'Somebody ought to break it. Possibly you.'],
  ['BONG! Company.', 'Nobody remembers inviting them.'],
];
const GATE_LINES = table({
  graves: ['The gate gives up.', 'Every grave closed. Nobody left to hold it shut.'],
  holdout: ['The gate gives up.', 'You are still here. It did not expect that.'],
  slay: ['The gate gives up.', 'Its champion is down. It has reconsidered.'],
});
const COMPLETE_LINES = ['CRACK! That is the bell done.', 'It will not be missed.'];
const FAILED_LINES = ['And down you go.', 'The bell, meanwhile, is fine.'];
const CHAMPION_LINES = ['Here it comes.', 'It does not look reasonable.'];

const DONE = '#5aa585'; // the green of an opened gate: its banner, and the encounters already behind the hero
const BANNER_COLORS = { toll: RED, gate: DONE, complete: GOLD, failed: '#75657f', champion: RED };

function clock(seconds) {
  const s = Math.max(0, Math.ceil(num(seconds)));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function makeStyles(col) {
  return {
    title: textStyle(display(800, 17), INK, col.sky, 4),
    label: textStyle(display(700, 14), INK, col.sky, 4),
    gold: textStyle(display(800, 16), INK, col.sky, 4),
    small: textStyle(body(800, 13), INK, col.sky, 3.5),
    pill: textStyle(display(800, 14), INK),
    pillHot: textStyle(display(800, 14), BONE),
    foot: textStyle(display(800, 15), BONE, col.soil, 4),
    footReady: textStyle(display(800, 15), GOLD, col.soil, 4),
    banner: textStyle(display(900, 36), BONE, INK, 6),
    sub: textStyle(body(800, 18), INK, col.sky, 5),
  };
}

export function createHud() {
  let styles = null;
  let styleKey = '';
  let lastStep = -1;
  const pipPop = [0, 0, 0, 0, 0]; // seconds left of a "gained" pop per pip
  const pipLoss = [0, 0, 0, 0, 0]; // seconds left of a "lost" flash per pip
  let shownHp = -1; // health fraction the pale "just lost" chunk has drained down to
  let hpHold = 0;
  let hurtJolt = 0;
  let lastGold = -1;
  let goldPop = 0;
  let lastObjective = '';
  let objPop = 0;
  let windsMax = 0;
  let banner = null; // { kind, title, sub, age, hold }
  let tolls = 0;
  let lastState = MISSION_STATE.PLAYING;
  let championHere = false; // the slay target has appeared (its health is known)
  let lastMission = null;
  let lastT = 0;

  function show(kind, lines, hold = BANNER_HOLD) {
    if (banner && (banner.kind === 'complete' || banner.kind === 'failed')) return; // the end has the last word
    banner = { kind, title: lines[0], sub: lines[1], age: 0, hold };
  }

  /** React to one FxEvent. */
  function on(ev, view) {
    if (!ev) return;
    const lock = view.hud && view.hud.objective && view.hud.objective.lock;
    if (ev.type === FX.TOLL) show('toll', TOLL_LINES[tolls++ % TOLL_LINES.length]);
    else if (ev.type === FX.GATE_OPEN) show('gate', GATE_LINES[lock] || GATE_LINES.graves);
    else if (ev.type === FX.MISSION_END) {
      if (ev.kind === MISSION_STATE.FAILED) show('failed', FAILED_LINES, Infinity);
      else show('complete', COMPLETE_LINES, Infinity);
    }
  }

  function pill(g, cx, cy, text, style, fill, k = 1) {
    // a rounded label centred on (cx, cy); returns its half width
    const ctx = g.ctx;
    const tw = g.textWidth(style, text);
    const w = (tw + 32) * k;
    const h = 30 * k;
    g.world();
    rr(ctx, cx - w / 2, cy - h / 2, w, h, h / 2);
    ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    const s = g.label(style, text);
    if (k === 1) g.blit(s, cx - tw / 2, cy + 5);
    else g.blitK(s, cx - (tw / 2) * k, cy + 5 * k, k);
    return w / 2;
  }

  function drawBanner(g, b, cy) {
    const ctx = g.ctx;
    const col = BANNER_COLORS[b.kind] || RED;
    const st = styles;
    const tin = clamp01(b.age / 0.28);
    const tout = b.hold === Infinity ? 0 : clamp01((b.age - b.hold) / 0.22);
    const k = (0.5 + 0.5 * easeOutBack(tin)) * (1 - tout);
    if (k <= 0.02) return;
    const title = g.label(st.banner, b.title);
    const fit = Math.min(1, 620 / (title.tw + 68));
    const w = (title.tw + 68) * fit;
    const h = 63 * fit;
    const rot = -0.035 - 0.05 * (1 - easeOut(tin));
    g.world();
    ctx.save();
    ctx.translate(MID, cy);
    ctx.rotate(rot);
    ctx.scale(k, k);
    rr(ctx, -w / 2, -h / 2 + 6, w, h, 18 * fit); ctx.fillStyle = INK; ctx.fill(); // the mockup's hard drop shadow
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    rr(ctx, -w / 2, -h / 2, w, h, 18 * fit); ctx.fillStyle = col; ctx.fill();
    ctx.stroke();
    ctx.restore();
    g.blitRotC(title, MID + Math.sin(-rot) * 2, cy + 2, rot, k * fit);
    if (b.sub && tin >= 1 && tout <= 0) g.text(st.sub, b.sub, MID, cy + 62 * fit + 8, 0.5);
  }

  /** At the edge of the view, on the side the champion is: a crown and an arrow, for as long as it is out of sight. */
  function pointer(g, side, y) {
    const ctx = g.ctx;
    g.world();
    ctx.save();
    ctx.translate((side < 0 ? 36 : VIEW_W - 36) + side * (2 + 3 * Math.sin(g.t * 7)), y);
    ctx.lineJoin = 'round';
    poly(ctx, [side * 13, -10, side * 27, 0, side * 13, 10]); fillInk(ctx, RED, 2.5);
    circ(ctx, 0, 0, 17); fillInk(ctx, BONE, 3);
    ctx.translate(0, 8); ctx.scale(0.82, 0.82);
    fillInkP(ctx, P(CROWN), GOLD, 2.5);
    ctx.restore();
  }

  /**
   * Draw the HUD. Call with the origin at the view's top-left corner.
   * @param {number} [camX] world x of the view's left edge, to point at a champion that is out of sight
   */
  function draw(g, view, dt, camX) {
    const ctx = g.ctx;
    const hud = view.hud && typeof view.hud === 'object' ? view.hud : null;
    const mission = view.mission || {};
    const col = themeOf(mission.decor && mission.decor.theme);
    if (styleKey !== col.sky) { styleKey = col.sky; styles = makeStyles(col); }
    const st = styles;
    const vt = num(view.t, lastT);
    if (view.mission !== lastMission || vt < lastT - 0.25) { // a new mission, or the same one started again: start clean
      lastMission = view.mission; banner = null; tolls = 0; lastStep = -1; shownHp = -1; lastGold = -1; windsMax = 0;
      lastObjective = ''; championHere = false; lastState = MISSION_STATE.PLAYING;
    }
    lastT = vt;
    if (banner) { banner.age += dt; if (banner.age > banner.hold + 0.25) banner = null; }
    if (!hud) { if (banner) drawBanner(g, banner, BANNER_Y); return; }

    let me = null;
    for (const h of list(view.heroes)) if (h && h.id === view.me) me = h;
    const t = g.t;

    // the end of the mission, in case its event was missed; an end banner lasts only as long as the end does
    const state = hud.state || MISSION_STATE.PLAYING;
    const over = state === MISSION_STATE.COMPLETE || state === MISSION_STATE.FAILED;
    if (!over && banner && banner.hold === Infinity) banner = null;
    if (state !== lastState) {
      if (state === MISSION_STATE.COMPLETE) show('complete', COMPLETE_LINES, Infinity);
      else if (state === MISSION_STATE.FAILED) show('failed', FAILED_LINES, Infinity);
      lastState = state;
    }

    // ---- top left: who you are, health, Fervor, second winds --------------------------------------------------
    if (me) {
      const level = num(hud.level, 0);
      const who = className(me.classId);
      g.text(st.title, level >= 1 ? `${who} · Level ${Math.floor(level)}` : who, LEFT, 37);
    }

    const maxHp = Math.max(1, num(hud.maxHp, 1));
    const hp = clamp(num(hud.hp), 0, maxHp);
    const f = hp / maxHp;
    if (shownHp < 0 || f >= shownHp) shownHp = f;
    else {
      if (f < shownHp - 0.001 && hpHold <= 0 && hurtJolt <= 0) { hpHold = 0.3; hurtJolt = 0.25; }
      hpHold -= dt;
      if (hpHold <= 0) shownHp = Math.max(f, shownHp - dt * 0.9);
    }
    hurtJolt = Math.max(0, hurtJolt - dt);
    const low = f > 0 && f <= 0.25;
    const beat = low ? Math.max(0, Math.sin(t * 9)) * 0.16 : 0;
    g.world();
    ctx.lineJoin = 'round';
    ctx.save();
    ctx.translate(LEFT + 13, 62 + (hurtJolt > 0 ? Math.sin(hurtJolt * 70) * 2 : 0));
    ctx.scale(1 + beat + hurtJolt, 1 + beat + hurtJolt);
    heart(ctx, -13, -12, 1); ctx.fillStyle = f > 0 ? RED : BONE; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
    rr(ctx, 64, 52, 220, 20, 10);
    ctx.fillStyle = BONE; ctx.fill();
    ctx.save();
    ctx.clip();
    if (shownHp > f) { ctx.fillStyle = '#f4b7a0'; ctx.fillRect(64, 52, 220 * shownHp, 20); }
    ctx.fillStyle = RED; ctx.fillRect(64, 52, 220 * f, 20);
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    g.textLive(st.label, `${Math.ceil(hp)} / ${Math.round(maxHp)}`, 294, 67);

    const step = Math.max(0, Math.min(5, num(hud.fervorStep) | 0));
    if (lastStep >= 0 && step !== lastStep) {
      if (step > lastStep) for (let i = lastStep; i < step; i++) pipPop[i] = 0.35;
      else for (let i = step; i < lastStep; i++) pipLoss[i] = 0.4;
    }
    lastStep = step;
    const fill = clamp01(num(hud.fervorFill));
    g.world();
    for (let i = 0; i < 5; i++) {
      pipPop[i] = Math.max(0, pipPop[i] - dt);
      pipLoss[i] = Math.max(0, pipLoss[i] - dt);
      const cx = LEFT + 8 + i * 22 + (pipLoss[i] > 0 ? Math.sin(pipLoss[i] * 60) * 2 : 0);
      const r = 6.5 * (1 + 1.1 * easeOut(pipPop[i] / 0.35) * (pipPop[i] > 0 ? 1 : 0));
      circ(ctx, cx, 90.5, r);
      ctx.fillStyle = pipLoss[i] > 0.2 ? RED : pipPop[i] > 0.22 ? WHITE : i < step ? GOLD : BONE; ctx.fill();
      if (i === step && fill > 0.02 && pipLoss[i] <= 0) { // the next pip fills from the bottom
        const a = Math.acos(clamp(1 - 2 * fill, -1, 1));
        ctx.beginPath(); ctx.arc(cx, 90.5, r, Math.PI / 2 - a, Math.PI / 2 + a); ctx.closePath();
        ctx.fillStyle = GOLD; ctx.fill();
        circ(ctx, cx, 90.5, r);
      }
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    }
    g.text(st.label, step > 0 ? `Fervor +${step * 25}%` : 'Fervor', 144, 95);

    const winds = Math.max(0, num(hud.secondWinds) | 0);
    windsMax = Math.max(windsMax, winds);
    if (windsMax > 0) {
      g.world();
      const n = Math.min(windsMax, 5);
      for (let i = 0; i < n; i++) {
        heart(ctx, LEFT + i * 21, 105, 0.66);
        ctx.fillStyle = i < winds ? GOLD : BONE; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      }
      g.text(st.label, `Second winds: ${winds}`, LEFT + n * 21 + 6, 119);
    }

    // ---- top centre: what opens the gate, and when the bell rings next ------------------------------------------
    const o = hud.objective && typeof hud.objective === 'object' ? hud.objective : {};
    const lock = o.lock === 'holdout' || o.lock === 'slay' ? o.lock : 'graves';
    let text;
    let urgent = false;
    let here = false; // a slay target that is up and has to come down
    if (o.gateOpen) text = 'Gate open. Onward.';
    else if (lock === 'holdout') {
      const left = num(o.timeLeft, 0);
      text = `Hold out: ${clock(left)}`;
      urgent = left > 0 && left <= URGENT;
    } else if (lock === 'slay') {
      // the target is known from the start; its health is null until it has appeared
      here = !over && !!o.target && o.targetHp != null;
      text = here ? `Bring down ${championName(mission, o)}` : 'Something big is coming';
    } else {
      const total = Math.max(0, num(o.spawnersTotal) | 0);
      text = `Graves closed: ${clamp(total - (num(o.spawnersLeft) | 0), 0, total)} of ${total}`;
    }
    if (text !== lastObjective) { if (lastObjective && !urgent) objPop = 0.25; lastObjective = text; }
    objPop = Math.max(0, objPop - dt);
    // in the last seconds of a hold-out the pill turns red and thumps once a second
    const thump = urgent ? 0.16 * Math.pow(1 - (num(o.timeLeft) - Math.floor(num(o.timeLeft))), 3) : 0;
    const pop = 1 + 0.18 * easeOut(objPop / 0.25) + thump;
    const pillStyle = urgent ? st.pillHot : st.pill;
    if (!over) pill(g, MID, 37, text, pillStyle, urgent ? RED : BONE, pop);
    const half = over ? 0 : (g.textWidth(pillStyle, text) + 32) / 2; // at rest: its neighbours do not move when it pops

    // the encounters along the road, left of the pill: done, this one, still to come
    const zones = Math.min(MAX_PIPS, Math.max(0, num(o.zones) | 0));
    if (!over && zones > 1) {
      const zone = clamp(num(o.zone) | 0, 0, zones - 1);
      const gap = 22;
      const end = MID - half - 26; // the last pip
      g.world();
      ctx.lineCap = 'round';
      ctx.beginPath(); seg(ctx, end - (zones - 1) * gap, 37, end, 37);
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      for (let i = 0; i < zones; i++) {
        const now = i === zone && !o.gateOpen;
        circ(ctx, end - (zones - 1 - i) * gap, 37, now ? 7.5 + 0.9 * Math.sin(t * 5) : 6.5);
        ctx.fillStyle = now ? RED : i <= zone ? DONE : BONE; ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      }
    }

    const champion = here;
    if (here && !championHere) show('champion', [CHAMPION_LINES[0], `${capital(championName(mission, o))}. ${CHAMPION_LINES[1]}`]);
    championHere = here;
    if (champion) { // a wide health bar for the one that matters
      const w = 420;
      const x = MID - w / 2;
      g.world();
      rr(ctx, x, 62, w, 18, 9);
      ctx.fillStyle = BONE; ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = RED; ctx.fillRect(x, 62, w * clamp01(num(o.targetHp)), 18);
      ctx.restore();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      ctx.save();
      ctx.translate(x - 4, 82);
      fillInkP(ctx, P(CROWN), GOLD, 2.5); // a crown at the head of the bar
      ctx.restore();
      if (camX != null && num(o.targetHp) > 0) { // out of sight: say which way it is
        for (const e of list(view.enemies)) {
          if (!e || e.champion !== true) continue;
          const sx = num(e.x) - num(camX);
          if (sx < 20 || sx > VIEW_W - 20) pointer(g, sx < 20 ? -1 : 1, clamp(num(e.y) - num(mission.groundY, 600) + 530, 190, 540));
          break;
        }
      }
    }

    if (hud.tollIn != null && !over) {
      const left = num(hud.tollIn);
      const hot = left <= TOLL_URGENT;
      const label = `Toll in ${clock(left)}`;
      const tw = g.textWidth(hot ? st.pillHot : st.pill, label);
      const w = tw + 52;
      const x = MID + half + 14;
      g.world();
      rr(ctx, x, 22, w, 30, 15);
      ctx.fillStyle = hot ? RED : BONE; ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      ctx.save();
      ctx.translate(x + 19, 31);
      ctx.rotate(hot ? Math.sin(t * 16) * 0.35 : Math.sin(t * 2) * 0.08);
      bellPath(ctx, 0, 7, 7); fillInk(ctx, GOLD, 2.2);
      ctx.fillStyle = INK; circ(ctx, 0, 13.5, 2); ctx.fill();
      ctx.restore();
      g.text(hot ? st.pillHot : st.pill, label, x + 34, 42);
    }

    // ---- top right: gold, kills, the clock ----------------------------------------------------------------------
    const gold = Math.max(0, Math.round(num(hud.gold)));
    if (lastGold >= 0 && gold > lastGold) goldPop = 0.16;
    lastGold = gold;
    goldPop = Math.max(0, goldPop - dt);
    // these three change many times a second in a fight, so they are drawn as live text, not cached sprites
    const goldText = `${commas(gold)} gold`;
    const gy = 38 - 3 * easeOut(goldPop / 0.16);
    const gw = g.measure(st.gold, goldText);
    g.textLive(st.gold, goldText, RIGHT, gy, 1);
    circ(ctx, RIGHT - gw - 17, gy - 6, 8); ctx.fillStyle = GOLD; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    g.textLive(st.label, `${commas(hud.kills)} bonked`, RIGHT, 58, 1);
    g.textLive(st.small, `${clock(Math.floor(num(hud.time)))} · ${commas(hud.xp)} XP`, RIGHT, 77, 1);

    // ---- bottom left: the class ability and the heavy weapon -----------------------------------------------------
    const charge = clamp01(num(hud.ability));
    const ready = charge >= 0.999;
    const pulse = ready ? 1 + 0.07 * Math.sin(t * 7) : 1;
    g.world();
    circ(ctx, 52, 678, 18 * pulse);
    ctx.fillStyle = BONE; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    if (charge > 0.01) {
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(52, 678, 12 * pulse, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge);
      ctx.strokeStyle = ready ? GOLD : RED; ctx.lineWidth = 6; ctx.stroke();
    }
    const ability = abilityName(me && me.classId);
    let x = 84 + g.text(ready ? st.footReady : st.foot, ready ? `Q: ${ability}, ready` : `Q: ${ability}`, 84, 683) + 26;
    const heavyMax = Math.max(0, num(hud.heavyMax) | 0);
    if (heavyMax > 0) {
      const left = Math.max(0, num(hud.heavyCharges) | 0);
      const name = itemName(me && me.look && me.look.heavy) || 'Heavy';
      g.world();
      for (let i = 0; i < Math.min(heavyMax, 6); i++) {
        rr(ctx, x + i * 13, 669, 9, 18, 4.5);
        ctx.fillStyle = i < left ? GOLD : STEEL; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      }
      x += Math.min(heavyMax, 6) * 13 + 5;
      g.text(st.foot, `Right click: ${name}, ${left} left`, x, 683);
    }

    if (banner) drawBanner(g, banner, champion ? BANNER_LOW_Y : BANNER_Y);
  }

  return { on, draw };
}
