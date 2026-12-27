// Missions: the road through one realm with a stop for each mission and a way on to the next realm, the card of the mission
// picked, and who is going.

import * as enemies from '../../data/enemies.js';
import { CLASSES } from '../../data/classes.js';
import { TUNING } from '../../data/tuning.js';
import { talentPoints } from '../../game/progression.js';
import { activeCharacter } from '../../game/save.js';
import { findItem } from '../../game/stash.js';
import { computeHeroStats } from '../../game/stats.js';
import { clappers, missionBlocker } from '../../game/unlocks.js';
import { missionPicture } from '../backdrop.js';
import { h, fill, focusFirst } from '../dom.js';
import { count, sentenceList, titleCase, whole } from '../format.js';
import { icon } from '../icons.js';
import { missionLocks, sheetSections } from '../model.js';
import { portrait } from '../portrait.js';
import { button, stars } from '../widgets.js';
import { PARTY } from '../party-words.js';
import { CLAPPER, className, encounterLine, factionLine, missionShut, RealmName } from '../words.js';

export function missionsTab(camp) {
  const { host, ctx } = camp;
  const road = h('div', { class: 'bb-road', role: 'group', 'aria-label': 'The missions, in order' });
  const list = h('div', { class: 'bb-mission-list bb-scroll' });
  const going = h('aside', { class: 'bb-card bb-going bb-scroll', 'aria-label': 'Who is going' });
  const el = h('div', { class: 'bb-missions' }, road, list, going);
  let picked = null; // a mission id, once somebody has pressed one
  let out = null; // the mission the rest of the party is out on, which anybody in it can join

  const shut = (save, id) => missionBlocker(save, id, host.missions, host.missionOrder);

  function start(id, node) {
    const save = camp.save();
    const blocker = id === out ? null : shut(save, id);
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

  /** At either end of the road: the way to the realm before or after, whose `ids` these are. */
  function way(save, ids, back) {
    if (!ids) return null;
    const { realm } = host.missions[ids[0]];
    return h('button', {
      type: 'button',
      class: `bb-stop bb-way${back ? ' bb-is-back' : ''}`,
      'data-action': 'pick-realm',
      'data-realm': realm,
      onClick: () => { picked = ids.filter((id) => !shut(save, id)).at(-1) || ids[0]; camp.refresh(); focusFirst(road.querySelector('[aria-pressed="true"]')); },
    }, h('span', { class: 'bb-stop-name', text: RealmName(realm) }), icon('down'));
  }

  function missionCard(save, id) {
    const mission = host.missions[id];
    const record = Object.hasOwn(save.missions, id) ? save.missions[id] : null;
    const blocker = id === out ? null : shut(save, id);
    const ready = !blocker;
    const faction = enemies.FACTIONS ? enemies.FACTIONS[mission.faction] : null;
    const goals = Array.isArray(mission.stars) ? mission.stars.filter((n) => Number.isFinite(n)) : [];
    const facts = [
      encounterLine(missionLocks(mission), mission.type, faction),
      faction ? `Against ${faction.name}. ${factionLine(faction)}`.trim() : '',
      goals.length > 0 ? `Stars at a score of ${sentenceList(goals.map((n) => whole(n)))}. Score is the gold you pick up, less ${whole(TUNING.score.downPenalty)} each time you go down.` : '',
    ].filter(Boolean);
    return h('article', { class: 'bb-card bb-mission', 'data-mission': id },
      h('div', { class: 'bb-kicker', text: [mission.realm ? RealmName(mission.realm) : '', titleCase(mission.type), `Level ${mission.level}`].filter(Boolean).join(' · ') }),
      h('div', { class: 'bb-mission-title' }, icon('bell'), h('h2', { class: 'bb-card-title', text: mission.name })),
      h('p', { class: 'bb-mission-intro', text: mission.intro }),
      missionPicture(mission.decor),
      h('ul', { class: 'bb-mission-facts' }, facts.map((fact) => h('li', { text: fact }))),
      h('div', { class: 'bb-mission-foot' },
        h('div', { class: 'bb-record' },
          stars(record ? record.stars : 0),
          h('div', { class: 'bb-record-text' },
            h('span', { class: 'bb-record-best', text: record ? `Best score ${whole(record.bestScore)}` : 'Not finished yet' }),
            h('span', { class: 'bb-muted', text: id === out ? PARTY.others : record ? `${titleCase(count(record.stars, 'star'))} so far.${mission.type === 'belfry' && clappers(save, host.missions).includes(mission.realm) ? ` ${CLAPPER.held}` : ''}` : blocker ? missionShut(blocker, host.missions) : mission.type === 'vigil' ? 'Bring a cushion.' : 'The bell is still up there.' }))),
        h('div', null,
          button(id === out ? PARTY.joinThem : 'Let\'s go!', { action: 'start-mission', kind: 'main', size: 'big', off: !ready, data: { mission: id }, onClick: (event) => start(id, event.currentTarget) }))));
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
      h('dl', { class: 'bb-kit' }, kit.map(([name, text]) => h('div', { class: 'bb-kit-row' }, h('dt', { text: name }), h('dd', { text })))),
      free > 0 ? h('p', { class: 'bb-note', text: `${titleCase(count(free, 'talent point'))} unspent. The Talents tab will take ${free === 1 ? 'it' : 'them'}.` }) : null);
  }

  function update() {
    const save = camp.save();
    const was = out;
    out = host.party && host.party.out ? host.party.out.mission : null;
    if (out !== was) picked = out;
    const order = Array.isArray(host.missionOrder) ? host.missionOrder.filter((id) => host.missions && host.missions[id]) : [];
    if (order.length === 0) {
      fill(list, h('p', { class: 'bb-card bb-more', text: 'No bells within reach. Suspicious.' }));
    } else {
      // where to next: the furthest mission that is open, unless one has been picked
      const current = order.includes(picked) ? picked : order.filter((id) => !shut(save, id)).at(-1);
      const realms = [...new Set(order.map((id) => host.missions[id].realm))].map((realm) => order.filter((id) => host.missions[id].realm === realm));
      const at = realms.findIndex((ids) => ids.includes(current));
      fill(road, way(save, realms[at - 1], true), realms[at].map((id) => stop(save, id, current)), way(save, realms[at + 1], false));
      fill(list, missionCard(save, current));
    }
    drawGoing(save);
  }

  update();
  return { el, update, first: () => list.querySelector('[data-action="start-mission"]') };
}
