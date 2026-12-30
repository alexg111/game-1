// Loadout and stash. Left: what the hero being played has on, slot by slot. Middle: the stash, filtered and
// sorted. Right: the character sheet, or the item that has been picked with what it would change.
//
// Picking an item touches two tiles and the right-hand panel, nothing else: the grid of up to eighty-odd
// tiles is only rebuilt when the save, the filter or the order changes.

import { SLOT } from '../../shared/contracts.js';
import { CLASSES } from '../../data/classes.js';
import { ITEM_SLOTS, SLOT_NAMES } from '../../data/items.js';
import { RARITY_NAMES } from '../../game/items.js';
import { activeCharacter, equip, sell, setKeep, unequip } from '../../game/save.js';
import { findItem } from '../../game/stash.js';
import { computeHeroStats } from '../../game/stats.js';
import { padMode } from '../../pad/pad.js';
import { h, fill, focusFirst } from '../dom.js';
import { count, sentenceList, whole } from '../format.js';
import { icon, kindIcon } from '../icons.js';
import { SORTS, looseWeaker, sellMany, stashView, wearPlans, wearable } from '../model.js';
import { portrait } from '../portrait.js';
import { button, itemTile } from '../widgets.js';
import { className, madeRoom, refusal } from '../words.js';
import { itemDetail, planRefusal } from './detail.js';
import { characterSheet } from './sheet.js';

const SLOT_ORDER = [SLOT.PRIMARY, SLOT.HEAVY, SLOT.TRINKET1, SLOT.TRINKET2, SLOT.HELM, SLOT.ARMOR, SLOT.BOOTS, SLOT.CLOAK];
const kindOf = (slot) => (slot === SLOT.TRINKET1 || slot === SLOT.TRINKET2 ? 'trinket' : slot);
const slotLabel = (slot) => (kindOf(slot) === 'trinket' ? `${SLOT_NAMES.trinket} ${slot.slice(-1)}` : SLOT_NAMES[slot] || slot);
const byUid = (uid) => `button[data-uid="${CSS.escape(uid)}"]`;

export function loadoutTab(camp) {
  const { ctx, state } = camp;
  const view = state.loadout;

  // ---- the frame: built once, filled again whenever something changes
  const hero = h('section', { class: 'bb-card bb-hero' });
  const countBox = h('span', { class: 'bb-count' });
  const usableOnly = h('button', { type: 'button', class: 'bb-filter bb-filter-usable', 'data-action': 'usable-only', text: 'Usable only', onClick: () => {
    view.usable = !view.usable;
    drawGrid();
    gridWrap.scrollTop = 0;
  } });
  const sortBox = h('select', { class: 'bb-select', 'data-action': 'sort', 'aria-label': 'Sort the stash by' },
    SORTS.map((sort) => h('option', { value: sort.id, text: sort.name })));
  const filters = h('div', { class: 'bb-filters', role: 'radiogroup', 'aria-label': 'Show which kind of item' });
  const gridWrap = h('div', { class: 'bb-grid-wrap bb-scroll' });
  const foot = h('div', { class: 'bb-stash-foot' });
  const stash = h('section', { class: 'bb-card bb-stash', 'aria-label': 'Stash' },
    h('div', { class: 'bb-stash-top' },
      h('h2', { class: 'bb-card-title', text: 'Stash' }), countBox, usableOnly,
      h('label', { class: 'bb-sort' }, h('span', { text: 'Sort by' }), sortBox)),
    filters, gridWrap, foot);
  const sideTabs = {
    hero: h('button', { type: 'button', class: 'bb-side-tab', 'data-side': 'hero', onClick: () => setSide('hero') }),
    item: h('button', { type: 'button', class: 'bb-side-tab', 'data-side': 'item', text: 'Picked item', onClick: () => setSide('item') }),
  };
  const sheetBody = h('div', { class: 'bb-side-body bb-scroll' });
  const detailBody = h('div', { class: 'bb-side-body bb-scroll' });
  const actionBar = h('div', { class: 'bb-actions' });
  const side = h('section', { class: 'bb-side' },
    h('div', { class: 'bb-side-switch', role: 'group', 'aria-label': 'What the panel shows' }, sideTabs.hero, sideTabs.item),
    h('div', { class: 'bb-card bb-side-card bb-sheet-card', 'aria-label': 'Character sheet' }, sheetBody),
    h('div', { class: 'bb-card bb-side-card bb-detail-card', 'aria-label': 'Picked item' }, detailBody, actionBar));
  const el = h('div', { class: 'bb-loadout', 'data-side': view.side }, hero, stash, side);

  let sheetShown = null; // what the sheet last showed, and for whom: changed lines flash
  let sheetOwner = '';
  let popSlot = ''; // a slot that has just been filled or emptied

  // ---- what the hero has on

  function drawHero() {
    const save = camp.save();
    const character = activeCharacter(save);
    const cls = CLASSES[character.classId];
    const stats = computeHeroStats(character, save);
    const slot = (id) => {
      const uid = character.equipped[id];
      const item = uid ? findItem(save, uid) : null;
      let picture;
      let label = `${slotLabel(id)}: empty. Show what could go here.`;
      if (item) {
        picture = itemTile(item, { press: false });
        label = `${slotLabel(id)}: ${picture.getAttribute('aria-label')}`;
        picture.removeAttribute('role');
        picture.removeAttribute('aria-label');
      } else {
        picture = h('span', { class: 'bb-tile' }, kindIcon(id));
      }
      picture.setAttribute('aria-hidden', 'true');
      return h('button', {
        type: 'button',
        class: `bb-slot${item ? '' : ' bb-is-empty'}${item && view.pick === item.uid ? ' bb-is-selected' : ''}${popSlot === id ? ' bb-is-fresh' : ''}`,
        'data-slot': id, 'data-uid': item ? item.uid : null, 'aria-label': label, title: item ? item.name : `${slotLabel(id)}: empty`,
        onClick: () => (item ? pick(item.uid) : showKind(kindOf(id))),
      }, picture, h('span', { class: 'bb-slot-name', text: slotLabel(id) }));
    };
    popSlot = '';
    fill(hero,
      h('div', { class: 'bb-hero-top' },
        h('h2', { class: 'bb-card-title', text: cls ? cls.name : className(character.classId) }),
        h('span', { class: 'bb-caps', text: `Level ${character.level}${cls ? ` ${cls.archetype}` : ''}` })),
      h('div', { class: 'bb-hero-figure' }, portrait(character.classId, stats.look, { ready: ctx.ready })),
      h('div', { class: 'bb-slots' }, SLOT_ORDER.map(slot)),
      h('div', { class: 'bb-hero-notes bb-scroll' },
        cls ? h('p', { text: cls.traits.text }) : null,
        cls && cls.ability ? h('p', null, h('strong', { text: `${cls.ability.name} (${padMode.on ? 'Y' : 'Q'}). ` }), cls.ability.text) : null));
  }

  // ---- the stash

  function drawFilters() {
    const kinds = ['all', ...ITEM_SLOTS];
    fill(filters, kinds.map((kind) => {
      const on = view.filter === kind;
      const name = kind === 'all' ? 'Every kind' : SLOT_NAMES[kind];
      return h('button', {
        type: 'button', role: 'radio', class: `bb-filter${kind === 'all' ? ' bb-filter-all' : ''}`, 'data-filter': kind,
        'aria-checked': on ? 'true' : 'false', 'aria-label': name, title: name, tabIndex: on ? 0 : -1,
        onClick: () => showKind(kind),
      }, kind === 'all' ? 'All' : kindIcon(kind));
    }));
  }

  filters.addEventListener('keydown', (event) => {
    const kinds = ['all', ...ITEM_SLOTS];
    const at = kinds.indexOf(event.target && event.target.dataset ? event.target.dataset.filter : '');
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (at < 0 || step === 0) return;
    event.preventDefault();
    showKind(kinds[(at + step + kinds.length) % kinds.length]);
  });

  function showKind(kind) {
    const held = filters.contains(document.activeElement); // the chips are drawn again: keep the keyboard where it was
    view.filter = kind;
    drawFilters();
    drawGrid();
    gridWrap.scrollTop = 0;
    if (held) focusFirst(filters.querySelector('[aria-checked="true"]'));
  }

  function tile(save, item, who = '') {
    return itemTile(item, { fresh: state.fresh.has(item.uid), off: !wearable(save, item), who });
  }

  function drawGrid() {
    const save = camp.save();
    const list = stashView(save, view);
    countBox.textContent = `${list.count} / ${list.cap}`;
    countBox.classList.toggle('bb-is-full', list.count >= list.cap);
    countBox.title = list.count >= list.cap ? 'The stash is full.' : 'Loose items in the stash, and how many fit.';
    usableOnly.setAttribute('aria-pressed', view.usable ? 'true' : 'false');
    usableOnly.title = `Hide what the ${className(save.activeClass)} cannot equip`;
    sortBox.value = view.sort;
    const parts = [];
    if (list.loose.length > 0) {
      parts.push(h('div', { class: 'bb-grid', 'data-group': 'loose' }, list.loose.map((item) => tile(save, item))));
    } else {
      const kind = view.filter === 'all' ? '' : SLOT_NAMES[view.filter].toLowerCase();
      parts.push(h('p', { class: 'bb-empty', text: view.usable ? `Nothing the ${className(save.activeClass)} can equip${kind ? ` in the ${kind} slot` : ''}.` : kind ? `Nothing for the ${kind} slot lying about.` : 'The stash is empty. A mission or two will see to that.' }));
    }
    const owners = [...new Set(list.elsewhere.map((entry) => entry.classId))];
    for (const classId of owners) {
      parts.push(h('h3', { class: 'bb-caps bb-grid-head', text: `Worn by the ${className(classId)}` }));
      parts.push(h('div', { class: 'bb-grid', 'data-group': classId }, list.elsewhere.filter((entry) => entry.classId === classId).map((entry) => tile(save, entry.item, classId))));
    }
    fill(gridWrap, parts);
    rove();
    mark();
  }

  /** One tile in the grid takes Tab; the arrow keys move between the rest. */
  function rove(wanted) {
    const tiles = [...gridWrap.querySelectorAll('button.bb-tile')];
    const at = wanted || tiles.find((node) => node.dataset.uid === view.pick) || tiles[0];
    for (const node of tiles) node.tabIndex = node === at ? 0 : -1;
    return tiles;
  }

  gridWrap.addEventListener('click', (event) => {
    const node = event.target.closest ? event.target.closest('button.bb-tile') : null;
    if (node && gridWrap.contains(node)) pick(node.dataset.uid);
  });
  gridWrap.addEventListener('dblclick', (event) => {
    const node = event.target.closest ? event.target.closest('button.bb-tile') : null;
    const item = node ? findItem(camp.save(), node.dataset.uid) : null;
    if (!item) return;
    const plans = wearPlans(camp.save(), item).filter((plan) => plan.kind === 'equip' && plan.ok && !plan.other);
    if (plans.length === 1) doEquip(item, plans[0], node); // two ways to wear it (a trinket with both slots taken): the buttons decide
  });
  gridWrap.addEventListener('keydown', (event) => {
    const moves = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 'down', ArrowUp: 'up', Home: 'first', End: 'last' };
    const move = moves[event.key];
    const here = event.target.closest ? event.target.closest('button.bb-tile') : null;
    if (!move || !here) return;
    const tiles = [...gridWrap.querySelectorAll('button.bb-tile')];
    const at = tiles.indexOf(here);
    let to = at;
    if (move === 'first') to = 0;
    else if (move === 'last') to = tiles.length - 1;
    else if (move === 1 || move === -1) to = at + move;
    else {
      // the nearest tile in the row below or above, by where it sits on screen
      const box = here.getBoundingClientRect();
      const mid = box.left + box.width / 2;
      let best = Infinity;
      tiles.forEach((node, index) => {
        const other = node.getBoundingClientRect();
        const gap = move === 'down' ? other.top - box.top : box.top - other.top;
        if (gap < 4) return;
        const score = gap * 1000 + Math.abs(other.left + other.width / 2 - mid);
        if (score < best) { best = score; to = index; }
      });
    }
    event.preventDefault();
    if (to < 0 || to >= tiles.length || to === at) return;
    rove(tiles[to]);
    tiles[to].focus();
  });

  sortBox.addEventListener('change', () => {
    view.sort = sortBox.value;
    drawGrid();
    gridWrap.scrollTop = 0;
  });

  function drawFoot() {
    const save = camp.save();
    const weaker = looseWeaker(save);
    const n = weaker.items.length;
    fill(foot,
      button(n > 0 ? `Sell everything weaker: ${count(n, 'item')}, ${whole(weaker.gold)} gold` : 'Nothing weaker to sell', {
        action: 'sell-weaker', size: 'small', off: n === 0, onClick: (event) => sellWeaker(event.currentTarget),
      }),
      h('p', { class: 'bb-note', text: 'Double-click equips.' }));
  }

  async function sellWeaker(node) {
    const save = camp.save();
    const before = looseWeaker(save);
    const nothing = () => camp.refuse(`Nothing to sell. What is left is no weaker than what the ${className(save.activeClass)} has on, or the best there is for another class, or not for sale.`, node);
    if (before.items.length === 0) {
      nothing();
      return;
    }
    const rarities = RARITY_NAMES.map((name, rarity) => ({ name: name.toLowerCase(), n: before.items.filter((item) => item.rarity === rarity).length })).filter((tier) => tier.n > 0);
    const yes = await ctx.confirm({
      title: 'Sell everything weaker?',
      lines: [
        `${count(before.items.length, 'loose item')} weaker than what the ${className(save.activeClass)} has on: ${sentenceList(rarities.map((tier) => `${tier.n} ${tier.name}`))}. ${whole(before.gold)} gold for the lot.`,
        'A weapon for another class goes if there is a better one for that class, worn or in the stash. Legendaries stay, and so does anything marked to be kept. There is no buying them back.',
      ],
      yes: `Sell for ${whole(before.gold)} gold`,
      no: 'Keep them',
    });
    if (!yes) return;
    const now = looseWeaker(camp.save());
    const result = sellMany(camp.save(), now.items.map((item) => item.uid));
    if (!result.ok) {
      nothing();
      return;
    }
    if (view.pick && now.items.some((item) => item.uid === view.pick)) view.pick = null;
    camp.commit(result.save, { say: `Sold ${count(result.sold, 'item')} for ${whole(result.gold)} gold.`, focus: '[data-action="sell-weaker"]' });
  }

  // ---- the right-hand panel

  function setSide(which) {
    view.side = which === 'item' ? 'item' : 'hero';
    el.dataset.side = view.side;
    for (const [id, node] of Object.entries(sideTabs)) {
      node.setAttribute('aria-pressed', id === view.side ? 'true' : 'false');
    }
  }

  function drawSheet() {
    const save = camp.save();
    const character = activeCharacter(save);
    const stats = computeHeroStats(character, save);
    sideTabs.hero.textContent = `${className(character.classId)}'s sheet`;
    const sheet = characterSheet(character, stats, sheetOwner === character.classId ? sheetShown : null);
    sheetShown = sheet.shown;
    sheetOwner = character.classId;
    fill(sheetBody, sheet.nodes);
  }

  function drawDetail() {
    const save = camp.save();
    const item = view.pick ? findItem(save, view.pick) : null;
    if (!item) {
      view.pick = null;
      fill(detailBody, h('div', { class: 'bb-rest' }, icon('chest'),
        h('p', { class: 'bb-card-title', text: 'Nothing picked.' }),
        h('p', { text: `Pick something from the stash, or something the ${className(save.activeClass)} has on, to see what it does.` })));
      fill(actionBar);
      actionBar.hidden = true;
      return;
    }
    const detail = itemDetail(save, item, {
      on: {
        equip: (plan, node) => doEquip(item, plan, node),
        unequip: (plan, node) => doUnequip(item, plan, node),
        sell: (node) => doSell(item, node),
        keep: (node) => doKeep(item, node),
      },
    });
    fill(detailBody, detail.body);
    fill(actionBar, detail.actions);
    actionBar.hidden = detail.actions.length === 0;
    detailBody.scrollTop = 0;
  }

  /** Show which item is picked: on its tile in the grid, and on its slot if it is worn. */
  function mark() {
    for (const node of el.querySelectorAll('.bb-is-selected')) node.classList.remove('bb-is-selected');
    if (!view.pick) return;
    for (const node of el.querySelectorAll(byUid(view.pick))) {
      node.classList.add('bb-is-selected');
      if (node.classList.contains('bb-tile')) node.setAttribute('aria-pressed', 'true');
    }
  }

  function pick(uid) {
    view.pick = uid;
    if (state.fresh.delete(uid)) {
      for (const flag of gridWrap.querySelectorAll(`${byUid(uid)} .bb-tile-flag`)) flag.remove();
      camp.drawTabs();
    }
    for (const node of gridWrap.querySelectorAll('button.bb-tile[aria-pressed]')) node.removeAttribute('aria-pressed');
    mark();
    const here = gridWrap.querySelector(byUid(uid));
    if (here) rove(here);
    drawDetail();
    setSide('item');
  }

  // ---- doing things

  function doEquip(item, plan, node) {
    const save = camp.save();
    const result = equip(save, item.uid, plan.slot ? { classId: plan.classId, slot: plan.slot } : { classId: plan.classId });
    if (!result.ok) {
      camp.refuse(planRefusal({ ...plan, error: result.error }, item), node);
      return;
    }
    const mine = plan.classId === save.activeClass;
    state.fresh.delete(item.uid);
    view.pick = null;
    view.side = 'hero';
    popSlot = mine ? result.slot : '';
    camp.commit(result.save, {
      say: `${mine ? `Equipped: ${item.name}.` : `${item.name} is with the ${className(plan.classId)} now.`}${madeRoom(result.autoSold)}`,
      focus: mine ? `[data-slot="${result.slot}"]` : '.bb-grid-wrap button.bb-tile[tabindex="0"]',
    });
  }

  function doUnequip(item, plan, node) {
    const result = unequip(camp.save(), plan.slot);
    if (!result.ok) {
      camp.refuse(planRefusal({ ...plan, error: result.error }, item), node);
      return;
    }
    view.pick = null;
    view.side = 'hero';
    popSlot = plan.slot;
    camp.commit(result.save, { say: `${item.name} is back in the stash.${madeRoom(result.autoSold)}`, focus: `[data-slot="${plan.slot}"]` });
  }

  function doSell(item, node) {
    const tiles = [...gridWrap.querySelectorAll('button.bb-tile')];
    const at = tiles.findIndex((other) => other.dataset.uid === item.uid);
    const next = tiles[at + 1] || tiles[at - 1];
    const result = sell(camp.save(), item.uid);
    if (!result.ok) {
      camp.refuse(refusal(result.error), node);
      return;
    }
    state.fresh.delete(item.uid);
    view.pick = null;
    view.side = 'hero';
    camp.commit(result.save, {
      say: `Sold ${item.name} for ${whole(result.gold)} gold.`,
      focus: next ? `.bb-grid-wrap ${byUid(next.dataset.uid)}` : '[data-filter="all"]',
    });
    const landed = gridWrap.querySelector('button.bb-tile:focus');
    if (landed) rove(landed);
  }

  /** The item stays picked: nothing has gone anywhere. */
  function doKeep(item, node) {
    const result = setKeep(camp.save(), item.uid, !item.keep);
    if (!result.ok) {
      camp.refuse(refusal(result.error), node);
      return;
    }
    camp.commit(result.save, { say: item.keep ? `${item.name} can be sold again.` : `${item.name} is not for sale.`, focus: '[data-action="keep"]' });
  }

  function update() {
    const keep = gridWrap.scrollTop;
    if (view.pick && !findItem(camp.save(), view.pick)) view.pick = null;
    drawHero();
    drawFilters();
    drawGrid();
    drawFoot();
    drawSheet();
    drawDetail();
    setSide(view.pick ? view.side : 'hero');
    gridWrap.scrollTop = keep;
  }

  update();
  return { el, update, first: () => gridWrap.querySelector('button.bb-tile[tabindex="0"]') };
}
