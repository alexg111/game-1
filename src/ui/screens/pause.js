// Pause: over the frozen game, which stays visible behind a tint. Escape also carries on, but that key is
// main.js's business; the buttons here only call the host.

import { h, focusFirst } from '../dom.js';
import { button, controlsList, soundControl } from '../widgets.js';
import { TOGETHER } from '../party-words.js';
import { PAUSE } from '../words.js';

export function mountPause(ctx) {
  const { host } = ctx;
  const together = Boolean(host.party && host.party.trip);
  const words = together ? TOGETHER : PAUSE;
  const resume = button(words.resume, { action: 'resume', kind: 'main', size: 'big', onClick: () => host.resume() });
  const el = h('div', { class: 'bb-screen bb-pause' },
    h('div', { class: 'bb-card bb-pause-card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'bb-pause-title' },
      h('div', { class: 'bb-pause-body bb-scroll' },
        h('div', { class: 'bb-pause-top' },
          h('h1', { class: 'bb-pause-title', id: 'bb-pause-title', text: words.title }),
          h('p', { class: 'bb-pause-line', text: words.line })),
        h('div', { class: 'bb-pause-actions' },
          resume,
          together ? null : h('div', { class: 'bb-pause-choice' },
            button(PAUSE.restart, { action: 'restart', onClick: () => host.restart() }),
            h('p', { class: 'bb-note', text: PAUSE.restartNote })),
          h('div', { class: 'bb-pause-choice' },
            button(words.leave, { action: 'leave', onClick: () => host.quit() }),
            h('p', { class: 'bb-note', text: words.leaveNote }))),
        soundControl(host).el,
        h('hr', { class: 'bb-rule' }),
        controlsList(ctx.signal))));
  return { el, focus: () => focusFirst(resume) };
}
