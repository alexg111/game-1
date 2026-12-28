// Thumbs to HeroInput, for phones. Browser only; the looks are in touch.css, the decisions in aim.js, dodge.js, jump.js and shoot.js.
// Left half: a stick that appears under the thumb; up jumps, a tap jumps, down drops through a ledge,
// a quick swipe to a side dodges.
// Right half: buttons. Shoot, or anywhere that is not another button: tap to shoot, hold to keep shooting (or to draw back,
// with a weapon that wants it), drag to aim. One more, Use, is only there while there is something to be used.
import { FX } from '../shared/contracts.js';
import { abilityName, itemName } from '../render/names.js';
import { createTrigger } from './shoot.js';
import { createThumbAim } from './aim.js';
import { swipe } from './dodge.js';
import { createJump, onLedge, stickUp } from './jump.js';

/** Is the player using fingers? It follows what was used last, so keyboard and mouse always work, whatever the device. */
export const touchMode = { on: matchMedia('(hover: none) and (pointer: coarse)').matches };
export const setMode = (on) => { touchMode.on = on; document.documentElement.classList.toggle('bb-touch', on); };
const typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName); // a phone's own keyboard is not a keyboard to play with
const REACH = 42; // px from the stick's centre to full speed
const AIM_START = 24; // px of drag before it counts as aiming: a thumb that only holds still wanders less
const TAP_MS = 200; // the stick's tap: this quick and
const TAP_PX = 12; // this still
const BUTTONS = ['dodge', 'shove', 'ability', 'heavy', 'use'];
const USE = { chest: 'Open', shrine: 'Ask', ally: 'Help' }; // what is on it, by what it is for

/** @param {HTMLElement} before the element the controls go under @param {() => void} pause */
export function createTouch(before, pause) {
  setMode(touchMode.on);
  window.addEventListener('keydown', (e) => { if (!typing(e)) setMode(false); }, true);
  window.addEventListener('pointerdown', (e) => setMode(e.pointerType !== 'mouse'), true);
  window.addEventListener('pointermove', (e) => { // browsers make up mouse moves that go nowhere, on phones too
    if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) setMode(false);
  }, true);
  const pick = createThumbAim();
  const trigger = createTrigger();
  const jump = createJump();
  before.insertAdjacentHTML('beforebegin', `<div id="touch" hidden><i class="move"></i><i class="aim"></i>
    ${['shoot', ...BUTTONS].map((b) => `<button class="${b}">${b[0].toUpperCase()}${b.slice(1)}</button>`).join('')}<button class="pause" aria-label="Pause">II</button></div>`);
  before.insertAdjacentHTML('afterend', '<div id="turn">Turn your phone sideways.<br>The dead only come from the left and the right.</div>');
  const pad = document.getElementById('touch');
  const $ = (cls) => pad.querySelector(`.${cls}`);
  const held = {};
  const tapped = {}; // a press shorter than a frame still reaches one tick
  const sticks = { move: null, aim: null };
  let swiped = 0; // -1 or 1 for one tick after a swipe

  const engaged = (s) => Math.hypot(s.dx, s.dy) > AIM_START;
  const place = (name) => {
    const s = name === 'aim' && sticks.aim && !engaged(sticks.aim) ? null : sticks[name]; // no knob over the button until it aims
    const el = $(name);
    el.classList.toggle('held', s !== null);
    const far = s ? Math.max(1, Math.hypot(s.dx, s.dy) / REACH) : 1;
    el.style.setProperty('--x', `${s ? s.dx / far : 0}px`);
    el.style.setProperty('--y', `${s ? s.dy / far : 0}px`);
    if (s) { el.style.left = `${s.x}px`; el.style.top = `${s.y}px`; }
  };
  const release = (e) => {
    for (const b of BUTTONS) if (held[b] === e.pointerId) { held[b] = null; $(b).classList.remove('on'); }
    const { move, aim } = sticks;
    if (move && move.id === e.pointerId) {
      if (e.type === 'pointerup' && e.timeStamp - move.t < TAP_MS && Math.hypot(move.dx, move.dy) < TAP_PX) jump.tap();
      if (e.type === 'pointerup') swiped = swipe(move.dx, move.dy, e.timeStamp - move.t, REACH);
      sticks.move = null;
      place('move');
    }
    if (aim && aim.id === e.pointerId) { trigger.release(); $('shoot').classList.remove('on'); sticks.aim = null; place('aim'); }
  };

  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.target.classList.contains('pause')) { pause(); return; }
    const b = BUTTONS.find((name) => e.target.classList.contains(name));
    if (b) { held[b] = e.pointerId; tapped[b] = true; e.target.classList.add('on'); return; }
    const name = e.clientX < innerWidth * 0.45 ? 'move' : 'aim';
    if (sticks[name]) return;
    sticks[name] = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: e.timeStamp, up: false };
    if (name === 'aim') { trigger.press(); $('shoot').classList.add('on'); }
    place(name);
  });
  pad.addEventListener('pointermove', (e) => {
    for (const name of ['move', 'aim']) {
      const s = sticks[name];
      if (s && s.id === e.pointerId) { s.dx = e.clientX - s.x; s.dy = e.clientY - s.y; place(name); }
    }
  });
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
  pad.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); // no magnifier, no swipe back
  if (/Android/.test(navigator.userAgent)) document.addEventListener('click', () => { document.documentElement.requestFullscreen?.().catch(() => {}); }, { once: true });

  const press = (b) => { const on = held[b] != null || tapped[b] === true; tapped[b] = false; return on; };
  return {
    /** @returns {import('../shared/contracts.js').HeroInput} */
    read(view, stats) {
      const { move, aim } = sticks;
      const x = move ? Math.max(-1, Math.min(1, move.dx / REACH)) : 0;
      const moveX = Math.abs(x) < 0.2 ? 0 : x;
      const drag = aim && engaged(aim) ? Math.atan2(aim.dy, aim.dx) : null;
      const down = move !== null && move.dy > REACH * 0.6 && move.dy > Math.abs(move.dx);
      const up = move !== null && stickUp(move.up, move.dx, move.dy, REACH);
      if (up && !move.up) jump.flick();
      if (move) move.up = up;
      const me = view.heroes.find((h) => h.id === view.me);
      const fire = trigger.read(me.charge > 0 || view.events.some((e) => e.type === FX.SHOT && e.hero === view.me));
      const side = swiped;
      swiped = 0;
      return {
        moveX: side || moveX, down, interact: press('use'), fire,
        jump: jump.read(up) || (down && onLedge(view)), dodge: press('dodge') || side !== 0, shove: press('shove'), ability: press('ability'), heavy: press('heavy'),
        ...pick(view, stats, drag, moveX, !fire && me.charge === 0),
      };
    },
    /** Once a frame: show the controls only while a mission is running, and what the buttons have left. */
    update(view, playing) {
      if (pad.hidden === playing) {
        pad.hidden = !playing;
        for (const b of BUTTONS) { held[b] = null; tapped[b] = false; $(b).classList.remove('on'); }
        for (const name of ['move', 'aim']) { sticks[name] = null; place(name); }
        swiped = 0;
        trigger.release();
        $('shoot').classList.remove('on');
      }
      if (!playing) return;
      const { hud } = view;
      const me = view.heroes.find((h) => h.id === view.me);
      const ready = hud.abilityReady;
      const text = (cls, s) => { const el = $(cls); if (el.textContent !== s) el.textContent = s; };
      text('ability', ready ? abilityName(me.classId) : `${Math.floor(hud.ability * 100)}%`);
      $('ability').classList.toggle('ready', ready);
      $('ability').classList.toggle('off', !ready);
      text('heavy', hud.heavyMax > 0 ? `${itemName(me.look.heavy)} ${hud.heavyCharges}` : 'Heavy');
      $('heavy').classList.toggle('off', hud.heavyCharges <= 0);
      const use = hud.use && hud.use.ready ? USE[hud.use.kind] : null; // (a chest without a key says so over itself)
      if (use) text('use', use);
      if ($('use').hidden === !!use) { $('use').hidden = !use; held.use = null; tapped.use = false; $('use').classList.remove('on'); }
    },
  };
}
