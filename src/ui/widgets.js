// The pieces the camp screens are assembled from: buttons, item tiles and cards, the comparison list, stars,
// the controls table, and the confirmation dialog.

import { BASE_BY_ID } from '../data/items.js';
import { describeItem } from '../game/items.js';
import { setSound, soundOf } from '../game/save.js';
import { h, fill, focusFirst, svg, tabbable } from './dom.js';
import { classEmblem, icon, itemIcon } from './icons.js';
import { padMode } from '../pad/pad.js';
import { touchMode } from '../touch/touch.js';
import { CONTROLS, PAD_CONTROLS, TOUCH_CONTROLS, className } from './words.js';

/**
 * A real button in the game's look.
 * @param {string|Node|Array} label
 * @param {Object} [options]
 * @param {string} [options.action]   goes in data-action: the stable hook for tests and for focus
 * @param {'main'|'danger'} [options.kind]
 * @param {'small'|'big'|'huge'|'round'} [options.size]
 * @param {boolean} [options.off]     the game would refuse this right now: greyed, but still clickable, so the click can say why
 * @param {Object} [options.data]     more data-* attributes
 * @param {function(MouseEvent):void} [options.onClick]
 */
export function button(label, { action, kind, size, off = false, data, onClick, title, ariaLabel } = {}) {
  const classes = ['bb-btn'];
  if (kind) classes.push(`bb-btn-${kind}`);
  if (size) classes.push(`bb-btn-${size}`);
  return h('button', {
    type: 'button', class: classes.join(' '), 'data-action': action, data, 'aria-disabled': off ? 'true' : null, title, 'aria-label': ariaLabel, onClick,
  }, label);
}

/** Shake something briefly: a refused button, or the line that says why. */
export function shake(node) {
  if (!node) return;
  node.classList.remove('bb-is-shaking');
  void node.offsetWidth; // restart the animation
  node.classList.add('bb-is-shaking');
}

const rarityOf = (item) => Math.min(4, Math.max(0, Math.floor(Number(item && item.rarity)) || 0));

/** "Rare · Fletcher primary · Level 6" */
export function itemMeta(item) {
  const info = describeItem(item);
  const base = BASE_BY_ID[item.base];
  const kind = base && base.classId ? `${className(base.classId)} ${info.slotName.toLowerCase()}` : info.slotName;
  return [info.rarityName, kind, `Level ${item.ilvl}`].filter(Boolean).join(' · ');
}

/**
 * An item as a square: its picture on its rarity's colour, with its level in the corner.
 * @param {import('../shared/contracts.js').Item} item
 * @param {Object} [options]
 * @param {boolean} [options.press]    a button (default) or a plain picture
 * @param {boolean} [options.fresh]    arrived in the last mission
 * @param {boolean} [options.off]      the hero being played cannot wear it
 * @param {boolean} [options.sold]     sold on the way in (results screen)
 * @param {string} [options.who]       class id of the character wearing it, when that is somebody else
 */
export function itemTile(item, { press = true, fresh = false, off = false, sold = false, who = '', level = true } = {}) {
  const info = describeItem(item);
  const words = [info.name, `${info.rarityName} ${info.slotName}`.trim().toLowerCase(), `level ${item.ilvl}`];
  if (fresh) words.push('new');
  if (off) words.push('cannot be worn by this character yet');
  if (who) words.push(`worn by the ${className(who)}`);
  if (sold) words.push('sold');
  if (item.keep) words.push('kept');
  const classes = ['bb-tile', `bb-r${rarityOf(item)}`];
  if (off) classes.push('bb-is-off');
  if (sold) classes.push('bb-is-sold');
  const node = h(press ? 'button' : 'span', {
    class: classes.join(' '), type: press ? 'button' : null, title: info.name, 'aria-label': words.join(', '), role: press ? null : 'img',
    data: { uid: item.uid },
  }, itemIcon(item));
  if (level) node.append(h('span', { class: 'bb-tile-lv', 'aria-hidden': 'true', text: item.ilvl }));
  if (fresh) node.append(h('span', { class: 'bb-tile-flag', 'aria-hidden': 'true', text: 'New' }));
  if (sold) node.append(h('span', { class: 'bb-tile-flag bb-is-coin', 'aria-hidden': 'true', text: 'Sold' }));
  if (item.keep) node.append(h('span', { class: 'bb-tile-flag bb-is-kept', 'aria-hidden': 'true', text: 'Kept' }));
  if (who) node.append(h('span', { class: 'bb-tile-who', 'aria-hidden': 'true' }, classEmblem(who)));
  return node;
}

/** A line of what an item does. A bonus carries its sign out in front: green for more, red for less. */
function itemLine(line) {
  const sign = line[0];
  if (sign !== '+' && sign !== '-') return h('li', { class: 'bb-item-line', text: line });
  return h('li', { class: 'bb-item-line bb-is-bonus' }, h('span', { class: sign === '+' ? 'bb-plus' : 'bb-minus', text: sign }), h('span', { text: line.slice(1) }));
}

/**
 * An item written out: its picture, its name, what it is in its rarity's colour, a rule, a legendary's power, what it does, and the
 * narrator's line.
 * @param {import('../shared/contracts.js').Item} item
 * @param {{worth?:Node|string|null, heading?:string}} [options]  `worth`: a closing line about gold
 */
export function itemCard(item, { worth = null, heading = 'h3' } = {}) {
  const info = describeItem(item);
  return h('div', { class: `bb-item bb-r${rarityOf(item)}` },
    h('div', { class: 'bb-item-head' },
      itemTile(item, { press: false, level: false }),
      h('div', null,
        h(heading, { class: 'bb-item-name', text: info.name }),
        h('div', { class: 'bb-caps bb-item-meta', text: itemMeta(item) }))),
    h('hr', { class: 'bb-rule' }),
    info.power ? h('p', { class: 'bb-item-power', text: info.power }) : null,
    info.style ? h('p', { class: 'bb-item-style', text: info.style }) : null,
    info.lines.length > 0 ? h('ul', { class: 'bb-item-lines' }, info.lines.map(itemLine)) : null,
    info.flavor ? h('p', { class: 'bb-item-flavor', text: info.flavor }) : null,
    worth ? h('div', { class: 'bb-item-worth' }, icon('coin'), worth) : null);
}

const ARROW = '<path d="M1.5 5L10 5M6.5 1.5L10.2 5L6.5 8.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
const arrow = () => svg(ARROW, { viewBox: '0 0 12 10', class: 'bb-arrow', label: 'becomes' });

/**
 * What would change for the hero, one line each: better on green with an up mark, worse on red with a down mark.
 * @param {ReturnType<import('./model.js').compareStats>} rows
 */
export function diffList(rows) {
  return h('ul', { class: 'bb-diff' }, rows.map((line) => {
    const tone = line.tone === 'better' ? 'bb-is-better' : line.tone === 'worse' ? 'bb-is-worse' : '';
    const mark = line.tone === 'better' ? icon('up', { label: 'better' }) : line.tone === 'worse' ? icon('down', { label: 'worse' }) : null;
    if (line.label === 'Special' || (line.change === '' && `${line.from || ''}${line.to || ''}`.length > 22)) {
      // long text: a gained or lost special, or a change of kind
      const words = line.from === null ? [`Gains: ${line.to}`] : line.to === null ? [`Loses: ${line.from}`] : [line.from, ' ', arrow(), ' ', line.to];
      return h('li', { class: `bb-diff-row bb-is-wide ${tone}`, data: { stat: line.key } },
        line.label === 'Special' ? null : h('span', { class: 'bb-diff-label', text: line.label }),
        h('span', { class: 'bb-diff-vals' }, words));
    }
    const values = line.from === null
      ? h('span', { class: 'bb-diff-vals' }, 'none', arrow(), line.to)
      : line.to === null
        ? h('span', { class: 'bb-diff-vals' }, line.from, arrow(), 'none')
        : h('span', { class: 'bb-diff-vals' }, line.from, arrow(), line.to);
    return h('li', { class: `bb-diff-row ${tone}`, data: { stat: line.key } },
      h('span', { class: 'bb-diff-label', text: line.label }),
      h('span', { class: 'bb-diff-right' }, values, mark || line.change ? h('span', { class: 'bb-diff-change' }, mark, line.change) : null));
  }));
}

/** Up to `of` stars, `n` of them earned. */
export function stars(n, of = 3) {
  const earned = Math.min(of, Math.max(0, Math.floor(Number(n)) || 0));
  const row = h('span', { class: 'bb-stars', role: 'img', 'aria-label': `${earned} of ${of} stars` });
  for (let i = 0; i < of; i++) row.append(icon(i < earned ? 'star' : 'starEmpty', { class: 'bb-star' }));
  return row;
}

/** A progress bar; `share` is 0 to 1. */
export function bar(share, label) {
  const pct = Math.round(Math.min(1, Math.max(0, Number(share) || 0)) * 100);
  return h('div', { class: 'bb-bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct, 'aria-label': label },
    h('div', { class: 'bb-bar-fill', style: `width:${pct}%` }));
}

/**
 * The controls, as key caps: for keyboard and mouse, or for a controller or fingers while those are what the player uses.
 * @param {AbortSignal} signal   the screen going away
 */
export function controlsList(signal) {
  const list = h('dl', { class: 'bb-controls' });
  const draw = () => fill(list, (padMode.on ? PAD_CONTROLS : touchMode.on ? TOUCH_CONTROLS : CONTROLS).map((entry) => h('div', { class: 'bb-control' },
    h('dt', { class: 'bb-control-name' }, entry.action, entry.note ? h('span', { class: 'bb-control-note', text: entry.note }) : null),
    h('dd', { class: 'bb-keys' }, entry.keys.map((combo, index) => [
      index > 0 ? h('span', { class: 'bb-key-join', text: 'or' }) : null,
      combo.map((key) => (key === '+' ? h('span', { class: 'bb-key-join', text: '+' }) : h('kbd', { class: 'bb-key', text: key }))),
    ])))));
  draw();
  window.addEventListener('bb-pad', draw, { signal });
  return list;
}

/** Mute, the volume of everything and that of the music. Moving either unmutes. @param {import('./ui.js').UiHost} host */
export function soundControl(host) {
  const mute = button('', { action: 'mute', size: 'round', onClick: () => change({ muted: !soundOf(host.getSave()).muted }) });
  const slider = (what, label, min) => h('input', { type: 'range', min, max: 100, step: 5, class: 'bb-volume', 'data-action': what, 'aria-label': label, onInput: (event) => fillUp(event.target), onChange: (event) => change({ [what]: event.target.value / 100, muted: false }) });
  const sliders = { volume: slider('volume', 'Volume', 5), music: slider('music', 'Music', 0) }; // (never all of it down to nothing: that is what mute is for)
  const el = h('div', { class: 'bb-sound', role: 'group', 'aria-label': 'Sound' }, mute, sliders.volume, icon('music'), sliders.music);
  function fillUp(one) { one.style.setProperty('--at', (one.value - one.min) / (one.max - one.min)); }
  function show() {
    const { muted, ...loud } = soundOf(host.getSave());
    mute.replaceChildren(icon(muted ? 'muted' : 'sound'));
    mute.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
    for (const [what, one] of Object.entries(sliders)) { one.value = loud[what] * 100; fillUp(one); }
    el.classList.toggle('bb-is-muted', muted);
  }
  function change(what) {
    host.setSave(setSound(host.getSave(), what).save);
    show();
  }
  show();
  return { el, show };
}

/**
 * Lay a card over everything else in `layer`, which cannot be reached until it is gone. Escape, a press beside it, or the screen
 * going away close it, without an answer.
 * @param {HTMLElement} layer  where it goes (the app element)
 * @param {HTMLElement} dialog
 * @param {{signal?:AbortSignal, closed?:function(any):void}} options  closed is told what `close` was given
 * @returns {function(any=):void} close
 */
export function openModal(layer, dialog, { signal, closed = () => {} } = {}) {
  const before = document.activeElement;
  const others = [...layer.children];
  const modal = h('div', { class: 'bb-modal' }, dialog);
  let open = true;
  const close = (answer) => {
    if (!open) return;
    open = false;
    window.removeEventListener('keydown', onKey, true);
    if (signal) signal.removeEventListener('abort', onAbort);
    for (const other of others) other.inert = false;
    modal.remove();
    if (before && before.isConnected && typeof before.focus === 'function') before.focus();
    closed(answer);
  };
  function onAbort() { close(); }
  function onKey(event) {
    if (event.key === 'Escape') { // ours alone: the game's own Escape handler must not hear this one
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === 'Tab') {
      const stops = tabbable(dialog);
      if (stops.length === 0) return;
      const first = stops[0];
      const last = stops[stops.length - 1];
      if (!dialog.contains(document.activeElement)) { event.preventDefault(); first.focus(); } else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  }
  window.addEventListener('keydown', onKey, true);
  if (signal) signal.addEventListener('abort', onAbort, { once: true });
  modal.addEventListener('mousedown', (event) => { if (event.target === modal) close(); });
  for (const other of others) other.inert = true;
  layer.append(modal);
  return close;
}

/**
 * Ask before something that cannot be taken back. Escape and the quiet button say no.
 * @param {HTMLElement} layer   where the dialog goes (the app element)
 * @param {Object} options
 * @param {string} options.title
 * @param {string[]} [options.lines]
 * @param {string} [options.yes]
 * @param {string} [options.no]
 * @param {boolean} [options.danger]  a red button, and the quiet one gets the focus
 * @param {string} [options.check]    a box that must be ticked before yes works
 * @param {AbortSignal} [options.signal]  the screen going away answers no
 * @returns {Promise<boolean>}
 */
export function confirmDialog(layer, { title, lines = [], yes = 'Yes', no = 'No, leave it', danger = false, check = '', signal } = {}) {
  return new Promise((resolve) => {
    const yesButton = button(yes, { action: 'confirm-yes', kind: danger ? 'danger' : 'main', off: Boolean(check) });
    const noButton = button(no, { action: 'confirm-no' });
    const box = check ? h('input', { type: 'checkbox', 'data-action': 'confirm-check' }) : null;
    const dialog = h('div', { class: 'bb-card bb-dialog', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'bb-dialog-title', 'aria-describedby': 'bb-dialog-text' },
      h('h2', { class: 'bb-dialog-title', id: 'bb-dialog-title', text: title }),
      h('div', { id: 'bb-dialog-text' }, lines.map((line) => h('p', { text: line }))),
      box ? h('label', { class: 'bb-dialog-check' }, box, h('span', { text: check })) : null,
      h('div', { class: 'bb-dialog-actions' }, noButton, yesButton));
    const close = openModal(layer, dialog, { signal, closed: (answer) => resolve(answer === true) });
    noButton.addEventListener('click', () => close(false));
    yesButton.addEventListener('click', () => {
      if (box && !box.checked) { shake(box.parentElement); box.focus(); return; }
      close(true);
    });
    if (box) box.addEventListener('change', () => { if (box.checked) yesButton.removeAttribute('aria-disabled'); else yesButton.setAttribute('aria-disabled', 'true'); });

    focusFirst(danger || check ? noButton : yesButton);
  });
}
