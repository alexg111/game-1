// Missions: the road through the realm with a stop for each mission, the card of the one picked, and who is going.

import * as enemies from '../../data/enemies.js';
import { CLASSES } from '../../data/classes.js';
import { talentPoints } from '../../game/progression.js';
import { activeCharacter } from '../../game/save.js';
import { findItem } from '../../game/stash.js';
import { computeHeroStats } from '../../game/stats.js';
import { clappers, missionBlocker } from '../../game/unlocks.js';
import { missionPicture } from '../backdrop.js';
import { h, fill } from '../dom.js';
import { count, sentenceList, titleCase, whole } from '../format.js';
import { icon } from '../icons.js';
import { missionLocks, sheetSections } from '../model.js';
import { portrait } from '../portrait.js';
import { button, stars } from '../widgets.js';
import { CLAPPER, className, encounterLine, factionLine, missionShut, refusal } from '../words.js';

export function missionsTab(camp) {
  const { host, ctx } = camp;
  const road = h('div', { class: 'bb-road', role: 'group', 'aria-label': 'The missions, in order' });
  const list = h('div', { class: 'bb-mission-list bb-scroll' });
  const going = h('aside', { class: 'bb-card bb-going bb-scroll', 'aria-label': 'Who is going' });
  const el = h('div', { class: 'bb-missions' }, road, list, going);
  let picked = null; // a mission id, once somebody has pressed one

  const shut = (save, id) => missionBlocker(save, id, host.missions, host.missionOrder);

  function start(id, node) {
    const save = camp.save();
    const cls = CLASSES[save.activeClass];
    if (cls && !cls.available) {
      camp.refuse(refusal('unavailable', { classId: save.activeClass }), node);
      return;
    }
    const blocker = shut(save, id);
    if (blocker) camp.refuse(missionShut(blocker, host.missions), node);
    else host.startMission(id);
  }

  /** One stop on the road: a bell, dull while the mission is shut, its name and its stars. */
  function stop(save, id, current) {
    const mission = host.missions[id];
    const locked = Boolean(shut(save, id));
    const record = Object.hasOwn(save.missions, id) ? save.missions[id] : null;
    return h('button', {
      type: 'button',
      class: `bb-stop${id === current ? ' bb-is-selected' : ''}${locked ? ' bb-is-shut' : ''}`,
      'data-action': 'pick-mission',
      'data-mission': id,
      'aria-pressed': id === current ? 'true' : 'false',
      onClick: () => { picked = id; camp.refresh(); },
    },
    icon('bell'),
    h('span', { class: 'bb-stop-text' },
      h('span', { class: 'bb-stop-name', text: mission.name }),
      locked ? h('span', { class: 'bb-stop-sub', text: 'Not yet' }) : stars(record ? record.stars : 0)));
  }

  function missionCard(save, id) {
    const mission = host.missions[id];
    const record = Object.hasOwn(save.missions, id) ? save.missions[id] : null;
    const cls = CLASSES[save.activeClass];
    const blocker = shut(save, id);
    const ready = (!cls || cls.available) && !blocker;
    const faction = enemies.FACTIONS ? enemies.FACTIONS[mission.faction] : null;
    const goals = Array.isArray(mission.stars) ? mission.stars.filter((n) => Number.isFinite(n)) : [];
    const facts = [
      encounterLine(missionLocks(mission), mission.type),
      faction ? `Against ${faction.name}. ${factionLine(faction)}`.trim() : '',
      goals.length > 0 ? `Stars at a score of ${sentenceList(goals.map((n) => whole(n)))}.` : '',
    ].filter(Boolean);
    return h('article', { class: 'bb-card bb-mission', 'data-mission': id },
      h('div', { class: 'bb-kicker', text: [mission.realm ? `The ${titleCase(mission.realm)}` : '', titleCase(mission.type), `Level ${mission.level}`].filter(Boolean).join(' · ') }),
      h('div', { class: 'bb-mission-title' }, icon('bell'), h('h2', { class: 'bb-card-title', text: mission.name })),
      h('p', { class: 'bb-mission-intro', text: mission.intro }),
      missionPicture(mission.decor),
      h('ul', { class: 'bb-mission-facts' }, facts.map((fact) => h('li', { text: fact }))),
      h('div', { class: 'bb-mission-foot' },
        h('div', { class: 'bb-record' },
          stars(record ? record.stars : 0),
          h('div', { class: 'bb-record-text' },
            h('span', { class: 'bb-record-best', text: record ? `Best score ${whole(record.bestScore)}` : 'Not finished yet' }),
            h('span', { class: 'bb-muted', text: record ? `${titleCase(count(record.stars, 'star'))} so far.${mission.type === 'belfry' && clappers(save, host.missions).includes(mission.realm) ? ` ${CLAPPER.held}` : ''}` : blocker ? missionShut(blocker, host.missions) : mission.type === 'vigil' ? 'Bring a cushion.' : 'The bell is still up there.' }))),
        h('div', null,
          button('Let\'s go!', { action: 'start-mission', kind: 'main', size: 'big', off: !ready, data: { mission: id }, onClick: (event) => start(id, event.currentTarget) }))));
  }

  function drawGoing(save) {
    const hero = activeCharacter(save);
    const cls = CLASSES[hero.classId];
    const stats = computeHeroStats(hero, save);
    const worn = (slot) => {
      const item = hero.equipped[slot] ? findItem(save, hero.equipped[slot]) : null;
      return item ? item.name : '';
    };
    const lines = sheetSections(stats).flatMap((section) => section.rows);
    const value = (key) => (lines.find((line) => line.key === key) || {}).value || '';
    const free = talentPoints(hero).free;
    const kit = [
      ['Primary', worn('primary') || 'Bare hands, more or less'],
      ['Heavy', worn('heavy') || 'None'],
      ['Health', value('maxHealth')],
      ['Damage per second', value('dps')],
    ];
    fill(going,
      h('span', { class: 'bb-label', text: 'Who is going' }),
      h('div', { class: 'bb-going-top' },
        portrait(hero.classId, stats.look, { ready: ctx.ready }),
        h('div', null,
          h('h3', { class: 'bb-card-title', text: cls ? cls.name : className(hero.classId) }),
          h('div', { class: 'bb-caps', text: `Level ${hero.level}${cls ? ` ${cls.archetype}` : ''}` }))),
      cls ? h('p', { class: 'bb-going-blurb', text: cls.blurb }) : null,
      cls && !cls.available ? h('p', { class: 'bb-reason', text: refusal('unavailable', { classId: hero.classId }) }) : null,
      h('dl', { class: 'bb-kit' }, kit.map(([name, text]) => h('div', { class: 'bb-kit-row' }, h('dt', { text: name }), h('dd', { text })))),
      free > 0 ? h('p', { class: 'bb-note', text: `${titleCase(count(free, 'talent point'))} unspent. The Talents tab will take ${free === 1 ? 'it' : 'them'}.` }) : null);
  }

  function update() {
    const save = camp.save();
    const order = Array.isArray(host.missionOrder) ? host.missionOrder.filter((id) => host.missions && host.missions[id]) : [];
    if (order.length === 0) {
      fill(list, h('p', { class: 'bb-card bb-more', text: 'No bells within reach. Suspicious.' }));
    } else {
      // where to next: the furthest mission that is open, unless one has been picked
      const current = order.includes(picked) ? picked : order.filter((id) => !shut(save, id)).at(-1);
      fill(road, order.map((id) => stop(save, id, current)));
      fill(list, missionCard(save, current));
    }
    drawGoing(save);
  }

  update();
  return { el, update, first: () => list.querySelector('[data-action="start-mission"]') };
}
