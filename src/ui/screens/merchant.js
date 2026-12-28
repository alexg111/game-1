// The merchant: six items for gold, the same close look and comparison as the loadout, and Buy.

import { buy } from '../../game/save.js';
import { h, fill } from '../dom.js';
import { whole } from '../format.js';
import { icon } from '../icons.js';
import { buyPlan, wearPlans } from '../model.js';
import { itemMeta, itemTile } from '../widgets.js';
import { className, madeRoom, refusal } from '../words.js';
import { itemDetail } from './detail.js';

export function merchantTab(camp) {
  const { state } = camp;
  const view = state.merchant;

  const shelf = h('div', { class: 'bb-shelf' });
  const detailBody = h('div', { class: 'bb-side-body bb-scroll' });
  const actionBar = h('div', { class: 'bb-actions' });
  const el = h('div', { class: 'bb-merchant' },
    h('section', { class: 'bb-shelf-wrap bb-scroll', 'aria-label': 'The merchant\'s shelf' },
      h('div', { class: 'bb-shelf-top' },
        h('h2', { class: 'bb-card-title', text: 'The merchant' }),
        h('p', { text: 'Six things at a time, none of them common, all of them full price. The shelf is restocked after every mission.' })),
      shelf),
    h('section', { class: 'bb-side' },
      h('div', { class: 'bb-card bb-side-card', 'aria-label': 'Picked item' }, detailBody, actionBar)));

  const wares = () => camp.save().merchant.items;

  function drawShelf() {
    const save = camp.save();
    const items = wares();
    if (items.length === 0) {
      fill(shelf, h('p', { class: 'bb-empty', text: 'Cleaned out. There will be more after the next mission.' }));
      return;
    }
    fill(shelf, items.map((item) => {
      const plan = buyPlan(save, item);
      const wear = wearPlans(save, item)[0];
      const fits = Boolean(wear && wear.ok);
      let tag = '';
      if (wear && wear.error === 'wrong-class' && item.classId) tag = `For the ${className(item.classId)}`;
      else if (wear && wear.error === 'level-too-low') tag = `Needs level ${wear.needsLevel}`;
      const rarity = Math.min(4, Math.max(0, item.rarity | 0));
      return h('button', {
        type: 'button', class: `bb-card bb-ware bb-r${rarity}${view.pick === item.uid ? ' bb-is-selected' : ''}`, 'data-uid': item.uid,
        'aria-pressed': view.pick === item.uid ? 'true' : 'false',
        'aria-label': `${item.name}, ${itemMeta(item).toLowerCase()}, ${whole(plan.price)} gold`,
        onClick: () => pick(item.uid),
      },
      itemTile(item, { press: false, off: !fits }),
      h('span', { class: 'bb-ware-text' },
        h('span', { class: 'bb-ware-name', text: item.name }),
        h('span', { class: 'bb-caps', text: itemMeta(item) })),
      h('span', { class: 'bb-ware-foot' },
        h('span', { class: `bb-price${plan.gold < plan.price ? ' bb-is-dear' : ''}` }, icon('coin'), whole(plan.price)),
        h('span', { class: 'bb-ware-tag', text: tag })));
    }));
    for (const node of shelf.querySelectorAll('.bb-ware .bb-tile')) {
      node.removeAttribute('role');
      node.removeAttribute('aria-label');
      node.setAttribute('aria-hidden', 'true');
    }
  }

  function drawDetail() {
    const save = camp.save();
    const item = view.pick ? wares().find((ware) => ware.uid === view.pick) : null;
    if (!item) {
      view.pick = null;
      fill(detailBody, h('div', { class: 'bb-rest' }, icon('coin'),
        h('p', { class: 'bb-card-title', text: 'Have a look.' }),
        h('p', { text: 'Pick something off the shelf to see what it does, and what it would do for you.' })));
      fill(actionBar);
      actionBar.hidden = true;
      return;
    }
    const detail = itemDetail(save, item, { shop: true, on: { buy: (node) => doBuy(item, node) } });
    fill(detailBody, detail.body);
    fill(actionBar, detail.actions);
    actionBar.hidden = false;
    detailBody.scrollTop = 0;
  }

  function pick(uid) {
    view.pick = uid;
    for (const node of shelf.querySelectorAll('.bb-ware')) {
      const on = node.dataset.uid === uid;
      node.classList.toggle('bb-is-selected', on);
      node.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    drawDetail();
  }

  function doBuy(item, node) {
    const save = camp.save();
    const result = buy(save, item.uid);
    if (!result.ok) {
      const plan = buyPlan(save, item);
      camp.refuse(refusal(result.error, { doing: 'buy', price: plan.price, gold: plan.gold }), node);
      return;
    }
    const left = wares().filter((ware) => ware.uid !== item.uid);
    view.pick = null;
    camp.commit(result.save, {
      say: `Bought ${item.name} for ${whole(result.price)} gold. It is in the stash.${madeRoom(result.autoSold)}`,
      focus: left.length > 0 ? `.bb-ware[data-uid="${CSS.escape(left[0].uid)}"]` : '[data-tab="merchant"]',
    });
  }

  function update() {
    if (view.pick && !wares().some((ware) => ware.uid === view.pick)) view.pick = null;
    drawShelf();
    drawDetail();
  }

  update();
  return { el, update, first: () => shelf.querySelector('.bb-ware') };
}
