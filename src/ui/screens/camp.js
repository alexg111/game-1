// Camp: one screen between missions. A header (who is playing, level and XP, the purse), five tabs, and the
// tab's own panel. After every action that worked the camp hands the new save to the host and draws itself
// again from what the host then holds.

import { CLASSES, CLASS_IDS } from '../../data/classes.js';
import { talentPoints } from '../../game/progression.js';
import { activeCharacter, switchClass } from '../../game/save.js';
import { computeHeroStats } from '../../game/stats.js';
import { backdrop } from '../backdrop.js';
import { h, fill, focusFirst } from '../dom.js';
import { purse as purseText, whole } from '../format.js';
import { icon } from '../icons.js';
import { levelProgress } from '../model.js';
import { portrait } from '../portrait.js';
import { bar, button, shake, soundControl } from '../widgets.js';
import { TAB_NAMES, refusal, saveWarning } from '../words.js';
import { loadoutTab } from './loadout.js';
import { merchantTab } from './merchant.js';
import { missionsTab } from './missions.js';
import { saveTab } from './savetab.js';
import { talentsTab } from './talents.js';

const TABS = ['missions', 'loadout', 'talents', 'merchant', 'save'];
const MAKERS = { missions: missionsTab, loadout: loadoutTab, talents: talentsTab, merchant: merchantTab, save: saveTab };
/** The data-* attributes that say which control something is, so focus can find it again after a redraw. */
const KEY_PARTS = ['action', 'tab', 'class', 'uid', 'slot', 'talent', 'filter', 'side', 'mission'];

export function mountCamp(ctx, { tab } = {}) {
  const { host, state } = ctx;
  if (TABS.includes(tab)) state.tab = tab;

  const headRow = h('div', { class: 'bb-head-row' });
  const tabs = h('div', { class: 'bb-tabs', role: 'tablist', 'aria-label': 'Camp' });
  const sound = soundControl(host);
  const warning = h('div', { class: 'bb-warning', role: 'status', hidden: true });
  const panel = h('div', { class: 'bb-panel', role: 'tabpanel', id: 'bb-panel' });
  const el = h('div', { class: 'bb-screen bb-camp' },
    backdrop(),
    h('header', { class: 'bb-head' }, headRow),
    h('div', { class: 'bb-camp-body' }, h('div', { class: 'bb-camp-bar' }, tabs, sound.el), warning, panel));
  let view = null;
  let shownGold = null;

  /** What the tabs are given to work with. */
  const camp = {
    ctx,
    host,
    state,
    el,
    save: () => host.getSave(),
    /** An action worked: hand the save over, say so, draw again. `focus` is a selector for where the keyboard goes next. */
    commit(save, { say = '', focus = '' } = {}) {
      host.setSave(save);
      if (say) ctx.toast(say);
      refresh(focus);
    },
    /** An action was refused: say why, and shake whatever was pressed. */
    refuse(text, node) {
      ctx.toast(text);
      shake(node);
    },
    showTab,
    drawTabs,
    refresh: () => refresh(),
  };

  function focusKey(node) {
    if (!node || !el.contains(node) || !node.dataset) return '';
    return KEY_PARTS.filter((name) => node.dataset[name] !== undefined)
      .map((name) => `[data-${name}="${CSS.escape(node.dataset[name])}"]`).join('');
  }

  function drawHead() {
    const save = host.getSave();
    const hero = activeCharacter(save);
    const classes = h('div', { class: 'bb-classes', role: 'group', 'aria-label': 'Who is playing' }, CLASS_IDS.map((classId) => {
      const cls = CLASSES[classId];
      const character = save.characters[classId];
      const active = classId === save.activeClass;
      const locked = !cls.available;
      const look = computeHeroStats(character || { classId, level: 1 }, save).look;
      return h('button', {
        type: 'button',
        class: `bb-class${active ? ' bb-is-active' : ''}${locked ? ' bb-is-locked' : ''}`,
        'data-class': classId,
        'aria-pressed': active ? 'true' : 'false',
        'aria-disabled': locked ? 'true' : null,
        title: locked ? `${cls.name}: coming later` : cls.blurb,
        onClick: (event) => pickClass(classId, event.currentTarget),
      },
      portrait(classId, look, { close: true, ready: ctx.ready }),
      h('span', { class: 'bb-class-text' },
        h('span', { class: 'bb-class-name', text: cls.name }),
        h('span', { class: 'bb-class-sub', text: locked ? 'Later' : `Level ${character ? character.level : 1}` })));
    }));

    const progress = levelProgress(hero);
    const level = h('div', { class: 'bb-level' },
      h('div', { class: 'bb-level-top' },
        h('span', { class: 'bb-level-name', text: `Level ${progress.level}` }),
        h('span', { class: 'bb-level-xp', text: progress.capped ? 'Top level' : `${whole(progress.xp)} / ${whole(progress.next)} XP` })),
      bar(progress.share, progress.capped ? 'Level cap reached' : `XP to level ${progress.level + 1}`));

    const purse = h('div', { class: 'bb-purse', role: 'group', 'aria-label': `Purse: ${whole(save.gold)} gold`, title: `${whole(save.gold)} gold`, 'data-gold': save.gold },
      icon('coin'), h('span', { class: 'bb-purse-n', text: purseText(save.gold) }), h('span', { class: 'bb-purse-w', text: 'gold' }));
    if (shownGold !== null && shownGold !== save.gold) purse.classList.add('bb-is-bumped');
    shownGold = save.gold;

    fill(headRow,
      h('h1', { class: 'bb-brand', 'aria-label': 'Camp' }, icon('bell'), h('span', { text: 'Camp' })),
      classes, h('div', { class: 'bb-head-gap' }), level, purse);
  }

  function pickClass(classId, node) {
    const save = host.getSave();
    if (classId === save.activeClass) return;
    const result = switchClass(save, classId);
    if (!result.ok) {
      camp.refuse(refusal(result.error, { classId }), node);
      return;
    }
    state.loadout.pick = null;
    state.merchant.pick = null;
    camp.commit(result.save, { focus: `[data-class="${classId}"]` });
  }

  function badges(save) {
    const loose = new Set(save.stash.map((item) => item.uid));
    let fresh = 0;
    for (const uid of state.fresh) if (loose.has(uid)) fresh += 1;
    return { loadout: fresh, talents: Math.max(0, talentPoints(activeCharacter(save)).free) };
  }

  function drawTabs() {
    const save = host.getSave();
    const counts = badges(save);
    const hints = { loadout: (n) => `${n} new`, talents: (n) => `${n} to spend` };
    fill(tabs, TABS.map((id) => {
      const n = counts[id] || 0;
      return h('button', {
        type: 'button', role: 'tab', class: 'bb-tab', id: `bb-tab-${id}`, 'data-tab': id, 'aria-controls': 'bb-panel',
        'aria-selected': id === state.tab ? 'true' : 'false', tabIndex: id === state.tab ? 0 : -1,
        onClick: () => showTab(id, { focus: true }), // (the row is drawn again: keep the keyboard on the tab that was pressed)
      }, TAB_NAMES[id], n > 0 ? h('span', { class: 'bb-badge', 'aria-label': hints[id](n), title: hints[id](n), text: n > 99 ? '99+' : n }) : null);
    }));
    panel.setAttribute('aria-labelledby', `bb-tab-${state.tab}`);
  }

  tabs.addEventListener('keydown', (event) => {
    const at = TABS.indexOf(event.target && event.target.dataset ? event.target.dataset.tab : '');
    if (at < 0) return;
    let to = -1;
    if (event.key === 'ArrowRight') to = (at + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') to = (at + TABS.length - 1) % TABS.length;
    else if (event.key === 'Home') to = 0;
    else if (event.key === 'End') to = TABS.length - 1;
    if (to < 0) return;
    event.preventDefault();
    showTab(TABS[to], { focus: true });
  });

  function drawWarning() {
    // Shown until it has been read; on the Save tab, where it matters most, it stays.
    const text = saveWarning(host.saveStatus);
    const pinned = state.tab === 'save';
    warning.hidden = !text || (state.warned && !pinned);
    if (warning.hidden) return;
    fill(warning, h('p', { text }), state.warned ? null : button('Understood', {
      action: 'dismiss-warning', size: 'small', onClick: () => { state.warned = true; drawWarning(); focusFirst(tabs.querySelector('[aria-selected="true"]')); },
    }));
  }

  function showTab(id, { focus = false } = {}) {
    if (!TABS.includes(id)) return;
    const changed = id !== state.tab || !view;
    state.tab = id;
    if (changed) {
      if (view && view.destroy) view.destroy();
      view = MAKERS[id](camp);
      fill(panel, view.el);
    }
    drawTabs();
    drawWarning();
    if (focus) focusFirst(tabs.querySelector('[aria-selected="true"]'));
  }

  function refresh(wanted = '') {
    const inside = el.contains(document.activeElement);
    const key = wanted || focusKey(document.activeElement);
    drawHead();
    drawTabs();
    sound.show();
    drawWarning();
    if (view && view.update) view.update();
    if (!wanted && !inside) return;
    const target = key ? el.querySelector(key) : null;
    if (!focusFirst(target)) focusFirst(tabs.querySelector('[aria-selected="true"]'));
  }

  drawHead();
  drawWarning();
  showTab(state.tab);

  return {
    el,
    showTab,
    /** Draw everything again from the save the host holds now. */
    refresh: () => refresh(),
    focus: () => focusFirst(view && view.first ? view.first() : null, tabs.querySelector('[aria-selected="true"]')),
    destroy: () => { if (view && view.destroy) view.destroy(); },
  };
}
