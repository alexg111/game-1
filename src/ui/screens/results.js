// After a mission, won or lost: the outcome in the narrator's voice, stars, the tally, level-ups, the
// mission chest, what was picked up on the way, and what a full stash sold to take it in.

import { RARITY_NAMES } from '../../game/items.js';
import { topTier } from '../../game/unlocks.js';
import { h, focusFirst } from '../dom.js';
import { clock, count, sentenceList, whole } from '../format.js';
import { backdrop } from '../backdrop.js';
import { icon } from '../icons.js';
import { resultsView } from '../model.js';
import { button, itemCard, itemTile, stars } from '../widgets.js';
import { PARTY } from '../party-words.js';
import { CLAPPER, levelUpLine, outcome, tierWon } from '../words.js';

export function mountResults(ctx, { summary }) {
  const { host, state } = ctx;
  const view = resultsView(summary);
  const mission = (summary && summary.mission) || (host.missions && host.missions[view.missionId]) || null;
  const tier = (mission && mission.tier) || 1;
  const words = outcome(view, mission ? mission.type : '');
  const opening = words.title.split(' ', view.won ? 2 : 1).join(' '); // set in red

  const back = button('Back to camp', {
    action: 'back-to-camp', kind: 'main', size: 'big',
    onClick: () => ctx.show.camp({ tab: state.fresh.size > 0 ? 'loadout' : 'missions' }),
  });
  const again = button('Again', {
    action: 'again', size: 'big',
    onClick: () => { const id = mission ? mission.id : view.missionId; if (id) host.startMission(id, tier); },
  });

  const cell = (glyph, name, value, extra = '') => h('div', { class: 'bb-tally-cell', 'data-tally': name.toLowerCase().replace(/\s+/g, '-') },
    icon(glyph), h('dt', { text: name }), h('dd', null, value, extra ? h('small', { text: extra }) : null));
  const tally = h('dl', { class: 'bb-tally', 'aria-label': 'The tally' },
    cell('cup', 'Score', whole(view.score)),
    cell('clock', 'Time', clock(view.time)),
    cell('skull', 'Bonked', whole(view.kills)),
    cell('coin', 'Gold', whole(view.gold)),
    cell('spark', 'XP', whole(view.xp)),
    cell('flame', 'Peak Fervor', view.fervorPeak > 0 ? `+${view.fervorPeak * 25}%` : 'None'),
    cell('broken', 'Downed', view.downs === 1 ? 'Once' : view.downs > 0 ? `${whole(view.downs)} times` : 'Never'));
  const clapper = Boolean(summary && summary.clapper);
  const open = clapper ? topTier(host.getSave(), mission.realm, host.missions) : 0; // less than this one for somebody who came along with a friend
  const levelUps = view.levelUps.length > 0 || clapper
    ? h('div', { class: 'bb-levelups' },
      clapper ? h('div', { class: 'bb-levelup', 'data-clapper': mission.realm }, icon('bell'), h('span', { text: [tier === 1 ? CLAPPER.won(mission.realm) : '', open < tier ? PARTY.outOfTurn(open) : tierWon(mission.realm, tier)].filter(Boolean).join(' ') })) : null,
      view.levelUps.map((up) => h('div', { class: 'bb-levelup', 'data-levelup': up.to }, icon('star'), h('span', { text: levelUpLine(up) }))))
    : null;

  const chest = view.won ? h('section', { class: 'bb-card bb-loot', 'data-loot': 'chest' },
    h('div', { class: 'bb-loot-head' },
      h('h2', { class: 'bb-card-title', text: 'The mission chest' }),
      h('span', { class: 'bb-muted', text: clapper ? 'One item for every star, and one the keeper no longer needs.' : 'One item for every star.' })),
    h('div', { class: 'bb-loot-body bb-scroll' },
      view.chest.length > 0
        ? h('div', { class: 'bb-chest' }, view.chest.map((entry) => h('div', { class: `bb-chest-card${entry.sold ? ' bb-is-sold' : ''}` },
          itemCard(entry.item, { worth: entry.sold ? 'Sold on the way in: the stash was full' : null }))))
        : h('p', { class: 'bb-note', text: 'No stars, so the chest is empty. It was a nice chest, too.' }))) : null;

  const tiers = RARITY_NAMES.map((name, rarity) => ({ name: name.toLowerCase(), n: view.found.filter((entry) => entry.item.rarity === rarity).length }))
    .filter((tier) => tier.n > 0).reverse();
  const order = [...view.found].sort((a, b) => b.item.rarity - a.item.rarity || b.item.ilvl - a.item.ilvl);
  const found = h('section', { class: 'bb-card bb-loot', 'data-loot': 'found' },
    h('div', { class: 'bb-loot-head' },
      h('h2', { class: 'bb-card-title', text: 'Picked up on the way' }),
      h('span', { class: 'bb-muted', text: view.found.length > 0 ? `${count(view.found.length, 'item')}: ${sentenceList(tiers.map((tier) => `${tier.n} ${tier.name}`))}.` : '' })),
    h('div', { class: 'bb-loot-body bb-scroll' },
      view.autoSold.count > 0
        ? h('p', { class: 'bb-sold-note', 'data-autosold': view.autoSold.count }, icon('coin'),
          h('span', { text: `The stash was full, so the weakest ${view.autoSold.count === 1 ? 'item was' : `${whole(view.autoSold.count)} items were`} sold for ${whole(view.autoSold.gold)} gold${view.autoSold.old > 0 ? `, ${view.autoSold.old === view.autoSold.count ? 'out of what was there already' : `${whole(view.autoSold.old)} of them out of what was there already`}` : ''}.` }))
        : null,
      view.found.length > 0
        ? h('div', { class: 'bb-found' }, order.map((entry) => itemTile(entry.item, { press: false, sold: entry.sold })))
        : h('p', { class: 'bb-note', text: 'Nothing but gold this time.' }),
      view.kept.length > 0 ? h('p', { class: 'bb-note', text: `${count(view.kept.length, 'item')} went into the stash, marked as new.` }) : null));

  const el = h('div', { class: `bb-screen bb-results ${view.won ? 'bb-is-won' : 'bb-is-lost'}`, 'data-outcome': view.won ? 'complete' : 'failed' },
    backdrop(),
    h('header', { class: 'bb-results-head' },
      h('div', { class: 'bb-results-head-row' },
        h('div', { class: 'bb-results-words' },
          mission ? h('div', { class: 'bb-kicker', text: tier > 1 ? `${mission.name} · Tier ${tier}` : mission.name }) : null,
          h('div', { class: 'bb-ribbon' }, h('h1', { class: 'bb-banner' }, h('em', { text: opening }), words.title.slice(opening.length))),
          h('p', { class: 'bb-results-line', text: words.line })),
        h('div', { class: 'bb-results-stars' },
          stars(view.stars),
          view.newStars > 0 ? h('span', { class: 'bb-label', text: view.newStars === view.stars ? 'First time' : 'A new best' }) : null))),
    h('div', { class: 'bb-results-body' },
      tally, levelUps,
      h('div', { class: `bb-results-loot${chest ? '' : ' bb-is-single'}` }, chest, found)),
    h('footer', { class: 'bb-results-foot' }, back, again));

  return { el, focus: () => focusFirst(back) };
}
