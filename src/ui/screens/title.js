// The title: the name, one line of pitch, Play, and the controls.

import { titleBackdrop } from '../backdrop.js';
import { h, focusFirst } from '../dom.js';
import { button, controlsList } from '../widgets.js';
import { GAME_NAME, PITCH } from '../words.js';

export function mountTitle(ctx) {
  const play = button('Play', { action: 'play', kind: 'main', size: 'huge', onClick: () => ctx.show.camp() });
  const el = h('div', { class: 'bb-screen bb-title' },
    titleBackdrop(),
    h('div', { class: 'bb-title-stack' },
      h('h1', { class: 'bb-logo', text: GAME_NAME }),
      h('p', { class: 'bb-pitch', text: PITCH }),
      h('div', { class: 'bb-title-play' }, play),
      h('section', { class: 'bb-card bb-title-controls', 'aria-label': 'Controls' },
        h('span', { class: 'bb-label', text: 'How to play' }),
        controlsList())));
  return { el, focus: () => focusFirst(play) };
}
