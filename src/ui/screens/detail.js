// One item looked at closely: what it is, what would change for the hero who puts it on (or takes it off),
// and the buttons that do it. Shared by the loadout and the merchant.

import { BASE_BY_ID } from '../../data/items.js';
import { h } from '../dom.js';
import { whole } from '../format.js';
import { buyPlan, sellPlan, wearPlans, wearers } from '../model.js';
import { button, diffList, itemCard } from '../widgets.js';
import { className, refusal } from '../words.js';

const trinketNumber = (slot) => (typeof slot === 'string' && slot.startsWith('trinket') ? slot.slice(-1) : '');

/** Why a plan was refused, with the numbers the sentence needs. */
export function planRefusal(plan, item) {
  const base = BASE_BY_ID[item.base];
  return refusal(plan.error, { owner: base ? base.classId : null, classId: plan.classId, needsLevel: plan.needsLevel, level: plan.level });
}

function planBlock(plan, item, { shop, wearer }) {
  const who = className(plan.classId);
  const n = trinketNumber(plan.slot);
  let title;
  let sub = '';
  if (plan.kind === 'unequip') {
    title = `If the ${who} takes it off`;
  } else {
    title = shop ? `If the ${who} wore it` : plan.other ? `On the ${who} instead` : `On the ${who}`;
    if (plan.ok) {
      const where = n ? `Trinket ${n}: ` : '';
      sub = plan.replaced ? `${where}in place of ${plan.replaced.name}.` : `${where}that slot is empty.`;
      if (wearer && wearer.classId !== plan.classId) sub += ` The ${className(wearer.classId)} gives it up.`;
    }
  }
  const block = h('section', { class: 'bb-plan', 'data-plan': plan.kind, 'data-plan-class': plan.classId, 'data-plan-slot': plan.slot },
    h('h4', { class: 'bb-plan-title', text: title }),
    sub ? h('p', { class: 'bb-plan-sub', text: sub.charAt(0).toUpperCase() + sub.slice(1) }) : null);
  if (!plan.ok) block.append(h('p', { class: 'bb-reason', text: planRefusal(plan, item) }));
  else if (plan.rows.length === 0) block.append(h('p', { class: 'bb-note', text: 'Nothing you would notice changes.' }));
  else block.append(diffList(plan.rows));
  return block;
}

/**
 * @param {import('../../shared/contracts.js').Save} save
 * @param {import('../../shared/contracts.js').Item} item
 * @param {Object} options
 * @param {boolean} [options.shop]  the item is on the merchant's shelf
 * @param {{equip?:function, unequip?:function, sell?:function, keep?:function, buy?:function}} options.on  equip and unequip are called with (plan, button), sell, keep and buy with (button)
 * @returns {{body:Node[], actions:Node[]}}
 */
export function itemDetail(save, item, { shop = false, on = {} } = {}) {
  const wearer = shop ? null : wearers(save).get(item.uid) || null;
  const mine = wearer && wearer.classId === save.activeClass;
  const plans = wearPlans(save, item);
  const selling = shop ? null : sellPlan(save, item);
  const buying = shop ? buyPlan(save, item) : null;

  let worth = null;
  if (buying) worth = `Costs ${whole(buying.price)} gold`;
  else if (selling) worth = `Sells for ${whole(selling.gold)} gold`;

  const body = [itemCard(item, { worth })];
  if (wearer && !mine) body.push(h('p', { class: 'bb-note', text: `The ${className(wearer.classId)} is wearing this.` }));
  for (const plan of plans) body.push(planBlock(plan, item, { shop, wearer }));

  const actions = [];
  if (shop) {
    actions.push(button(`Buy for ${whole(buying.price)} gold`, { action: 'buy', kind: 'main', off: !buying.ok, onClick: (event) => on.buy(event.currentTarget) }));
    if (!buying.ok) actions.push(h('p', { class: 'bb-reason', text: refusal(buying.error, { doing: 'buy', price: buying.price, gold: buying.gold }) }));
    return { body, actions };
  }
  const choices = plans.filter((plan) => plan.kind === 'equip' && plan.ok && !plan.other);
  if (choices.length > 1) { // a trinket with a slot to choose: two short buttons under one caption
    actions.push(h('div', { class: 'bb-actions-group', role: 'group', 'aria-label': 'Equip as' },
      h('span', { class: 'bb-caps', text: 'Equip as' }),
      choices.map((plan) => button(`Trinket ${trinketNumber(plan.slot)}`, {
        action: 'equip', kind: 'main', data: { slot: plan.slot }, ariaLabel: `Equip as trinket ${trinketNumber(plan.slot)}`,
        onClick: (event) => on.equip(plan, event.currentTarget),
      }))));
  }
  for (const plan of plans) {
    if (choices.length > 1 && choices.includes(plan)) continue;
    if (plan.kind === 'unequip') {
      actions.push(button('Take off', { action: 'unequip', off: !plan.ok, data: { slot: plan.slot }, onClick: (event) => on.unequip(plan, event.currentTarget) }));
      if (!plan.ok) actions.push(h('p', { class: 'bb-reason', text: planRefusal(plan, item) }));
      actions.push(h('p', { class: 'bb-note', text: `Worth ${whole(selling.gold)} gold, once it is off.` }));
    } else if (plan.ok) {
      const n = trinketNumber(plan.slot);
      const label = plan.other ? `Give to the ${className(plan.classId)}` : n && plans.length > 1 ? `Equip as trinket ${n}` : 'Equip';
      actions.push(button(label, {
        action: plan.other ? 'give' : 'equip', kind: 'main', data: { slot: n ? plan.slot : null, class: plan.other ? plan.classId : null },
        onClick: (event) => on.equip(plan, event.currentTarget),
      }));
    }
  }
  if (!mine) {
    if (selling.ok) actions.push(button(`Sell for ${whole(selling.gold)} gold`, { action: 'sell', onClick: (event) => on.sell(event.currentTarget) }));
    else actions.push(h('p', { class: 'bb-note', text: refusal(selling.error, { wearer: wearer ? wearer.classId : null }) }));
  }
  if (!wearer) {
    actions.push(button(item.keep ? 'Stop keeping it' : 'Keep', {
      action: 'keep', ariaLabel: item.keep ? null : 'Keep: never sell this', onClick: (event) => on.keep(event.currentTarget),
    }));
  }
  return { body, actions };
}
