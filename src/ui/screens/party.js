// Playing together, in the camp: a button in the bar that says who is in the party, and the card it opens, to start a party, join
// one, ask somebody along, and leave.

import { h, fill, focusFirst } from '../dom.js';
import { classEmblem } from '../icons.js';
import { portrait } from '../portrait.js';
import { button, openModal, shake } from '../widgets.js';
import { PARTY } from '../party-words.js';
import { className } from '../words.js';

const SEATS = 4;
/** In a room, or on the way to one: not turned away, and not there in another window. */
const inRoom = (party) => ['calling', 'up', 'down'].includes(party.state);

/** @param {Object} ctx what the screens share (ui.js) */
export function partyControl(ctx) {
  const { host } = ctx;
  const { party } = host;
  const label = h('span', { class: 'bb-party-label' });
  const who = h('span', { class: 'bb-party-who', 'aria-hidden': 'true' });
  const el = h('button', { type: 'button', class: 'bb-party', 'data-action': 'party', 'aria-haspopup': 'dialog', onClick: open }, label, who);
  let card = null; // while it is open: { draw, close }

  function show() {
    const there = inRoom(party);
    label.textContent = there ? party.code : PARTY.open;
    fill(who, there ? party.members.map((m) => (m.card ? classEmblem(m.card.classId) : null)) : null);
    el.classList.toggle('bb-is-in', there);
    el.classList.toggle('bb-is-down', party.state === 'down');
    el.setAttribute('aria-label', there ? `${PARTY.inIt} ${party.code}: ${party.members.length} of ${SEATS}` : PARTY.open);
    if (card) card.draw();
  }

  function open() {
    if (card) return;
    const body = h('div', { class: 'bb-party-body' });
    const dialog = h('div', { class: 'bb-card bb-dialog bb-party-card bb-scroll', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'bb-party-title' }, body);
    let drawn = ''; // which of the two it shows
    const draw = () => {
      const now = inRoom(party) ? 'in' : 'out';
      if (now === 'out' && drawn === 'out') { reason.textContent = why(); return; } // somebody may be typing
      const at = body.contains(document.activeElement) ? document.activeElement.dataset.action : '';
      fill(body, now === 'in' ? inside() : outside());
      drawn = now;
      if (!focusFirst(at ? body.querySelector(`[data-action="${at}"]`) : null)) focusFirst(body.querySelector(now === 'in' ? '[data-action="party-invite"]' : '[data-action="party-start"]'));
    };
    card = { draw, close: openModal(ctx.layer, dialog, { signal: ctx.signal, closed: () => { card = null; } }) };
    draw();
  }

  const why = () => ({ full: PARTY.full, elsewhere: PARTY.elsewhere })[party.state] || '';
  const reason = h('p', { class: 'bb-reason', role: 'alert' });

  /** Not in a party. */
  function outside() {
    const box = h('input', { type: 'text', class: 'bb-party-code', 'data-field': 'party-code', 'aria-label': PARTY.code, placeholder: PARTY.code, maxlength: 9, autocapitalize: 'characters', autocomplete: 'off', spellcheck: false });
    const join = () => {
      if (host.joinParty(box.value)) return;
      reason.textContent = PARTY.notACode;
      shake(reason);
      box.focus();
    };
    box.addEventListener('input', () => { reason.textContent = ''; });
    box.addEventListener('keydown', (event) => { if (event.key === 'Enter') join(); });
    reason.textContent = why();
    return [
      h('h2', { class: 'bb-dialog-title', id: 'bb-party-title', text: PARTY.title }),
      h('p', { text: PARTY.pitch }),
      button(PARTY.start, { action: 'party-start', kind: 'main', size: 'big', onClick: () => host.startParty() }),
      h('div', { class: 'bb-party-or', 'aria-hidden': 'true' }, h('span', { text: PARTY.or })),
      h('div', { class: 'bb-party-join' }, box, button(PARTY.join, { action: 'party-join', onClick: join })),
      reason,
      h('div', { class: 'bb-dialog-actions' }, button(PARTY.done, { action: 'party-close', onClick: () => card.close() })),
    ];
  }

  function seat(member) {
    if (!member || !member.card) return h('li', { class: 'bb-seat bb-is-empty' }, h('span', { class: 'bb-portrait' }), h('span', { class: 'bb-seat-name', text: member ? '...' : PARTY.seat }));
    const { classId, level, look } = member.card;
    const more = [`Level ${level}`, member.me ? PARTY.you : '', member.out ? PARTY.out : ''].filter(Boolean).join(' \u00b7 ');
    return h('li', { class: `bb-seat${member.me ? ' bb-is-me' : ''}`, 'data-member': classId },
      portrait(classId, look, { close: true, ready: ctx.ready }),
      h('span', { class: 'bb-seat-name', text: className(classId) }),
      h('span', { class: 'bb-seat-sub', text: more }));
  }

  /** In one. */
  function inside() {
    const { members, state, out, stranger } = party;
    const news = state === 'calling' ? PARTY.calling : state === 'down' ? PARTY.down : stranger ? PARTY.stranger : out ? PARTY.theyAreOut : members.length > 1 ? PARTY.ready : PARTY.alone;
    return [
      h('h2', { class: 'bb-dialog-title', id: 'bb-party-title', text: PARTY.inIt }),
      h('div', { class: 'bb-party-top' },
        h('strong', { class: 'bb-party-big', 'data-party-code': party.code, 'aria-label': [...party.code].join(' '), text: party.code }),
        h('div', { class: 'bb-party-ask' },
          button(PARTY.invite, { action: 'party-invite', kind: 'main', onClick: () => host.inviteToParty() }),
          h('p', { class: 'bb-note', text: PARTY.how }))),
      h('ul', { class: 'bb-seats' }, Array.from({ length: SEATS }, (_, i) => seat(members[i]))),
      h('p', { class: state === 'down' || stranger ? 'bb-reason' : 'bb-party-news', role: 'status', text: news }),
      h('div', { class: 'bb-dialog-actions' },
        button(PARTY.leave, { action: 'party-leave', onClick: () => host.leaveParty() }),
        button(PARTY.done, { action: 'party-close', onClick: () => card.close() })),
    ];
  }

  show();
  return { el: h('div', { class: 'bb-party-box' }, el), show };
}
