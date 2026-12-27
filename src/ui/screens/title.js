// The title: the name, one line of pitch, Play, and the controls.

import { warmItemIcons } from '../../render/item-icons.js';
import { backdrop, missionPicture } from '../backdrop.js';
import { h, focusFirst } from '../dom.js';
import { letters, wordmark } from '../lettering.js';
import { button, controlsList } from '../widgets.js';
import { GAME_NAME, PITCH } from '../words.js';

export function mountTitle(ctx) {
  const play = button('Play', { action: 'play', kind: 'main', size: 'huge', onClick: () => ctx.show.camp() });
  const el = h('div', { class: 'bb-screen bb-title' },
    backdrop(),
    h('div', { class: 'bb-title-stack' },
      wordmark(GAME_NAME),
      h('p', { class: 'bb-pitch', text: PITCH }),
      h('div', { class: 'bb-title-play' }, play),
      h('section', { class: 'bb-card bb-title-controls', 'aria-label': 'Controls' },
        h('span', { class: 'bb-label', text: 'How to play' }),
        controlsList(ctx.signal))));
  // While the title is up, and behind its own picture in the queue: what the camp will show first.
  letters().then(warmItemIcons);
  const { missions, missionOrder } = ctx.host;
  if (missionOrder && missions[missionOrder[0]]) missionPicture(missions[missionOrder[0]].decor);
  return { el, focus: () => focusFirst(play) };
}
