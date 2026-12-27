// Between the camp and a mission: a second or two while the mission is painted. The mission's name, a dry line, and
// a thin gold bar that the caller moves along.

import { backdrop } from '../backdrop.js';
import { h } from '../dom.js';
import { icon } from '../icons.js';
import { bar } from '../widgets.js';
import { loadingLine } from '../words.js';

export function mountLoading(ctx, { mission }) {
  const name = (mission && mission.name) || '';
  const gauge = bar(0, 'Getting the mission ready');
  const el = h('div', { class: 'bb-screen bb-loading' },
    backdrop(),
    h('div', { class: 'bb-card bb-loading-card', role: 'status' },
      icon('bell'),
      mission && mission.tier > 1 ? h('div', { class: 'bb-kicker', text: `Tier ${mission.tier}` }) : null,
      h('h1', { class: 'bb-card-title', text: name }),
      h('p', { class: 'bb-loading-line', text: loadingLine(mission && mission.realm) }),
      gauge));
  return {
    el,
    /** @param {number} share  0 to 1 */
    progress(share) {
      const pct = Math.round(Math.min(1, Math.max(0, Number(share) || 0)) * 100);
      gauge.setAttribute('aria-valuenow', pct);
      gauge.firstChild.style.width = `${pct}%`;
    },
  };
}
