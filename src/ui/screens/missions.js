// Missions: the road through one realm with a stop for each mission and a way on to the next realm, the card of the mission
// picked, and who is going.

import * as enemies from '../../data/enemies.js';
import { CLASSES } from '../../data/classes.js';
import { TIERS, tierOf } from '../../data/tiers.js';
import { TUNING } from '../../data/tuning.js';
import { talentPoints } from '../../game/progression.js';
import { activeCharacter } from '../../game/save.js';
import { findItem } from '../../game/stash.js';
import { computeHeroStats } from '../../game/stats.js';
import { atTier } from '../../game/tiers.js';
import { clappers, missionBlocker, recordOf, topTier } from '../../game/unlocks.js';
import { missionPicture } from '../backdrop.js';
import { h, fill, focusFirst } from '../dom.js';
import { count, sentenceList, titleCase, whole } from '../format.js';
import { icon } from '../icons.js';
import { missionLocks, sheetSections } from '../model.js';
import { portrait } from '../portrait.js';
import { button, stars } from '../widgets.js';
import { PARTY } from '../party-words.js';
import { CLAPPER, className, encounterLine, factionLine, missionShut, RealmName, tierLine } from '../words.js';

export function missionsTab(camp) {
  const { host, ctx, state } = camp;
  const road = h('div', { class: 'bb-road', role: 'group', 'aria-label': 'The missions, in order' });
  const list = h('div', { class: 'bb-mission-list bb-scroll' });
  const going = h('aside', { class: 'bb-card bb-going bb-scroll', 'aria-label': 'Who is going' });
  const el = h('div', { class: 'bb-missions' }, road, list, going);
  let picked = null; // a mission id, once somebody has pressed one
  let out = null; // where the rest of the party is, which anybody in it can join: { mission, tier, level }
  let tier = 1; // the one the road is being looked at

  const shut = (save, id) => missionBlocker(save, id, host.missions, host.missionOrder, tier);
  const theirs = (id) => out !== null && id === out.mission;
  /** Look at a realm at the tier asked for, or the highest it has. */
  const lookAt = (save, realm, wanted) => { tier = Math.min(wanted, topTier(save, realm, host.missions)); };

  function start(id, node) {
    const save = camp.save();
    const blocker = theirs(id) ? null : shut(save, id);
    if (blocker) camp.refuse(missionShut(blocker, host.missions, tier), node);
    else {
      state.harder = tier > 1 ? { realm: host.missions[id].realm, tier } : null;
      host.startMission(id, tier);
    }
  }

  /** One stop on the road: a bell, dull while the mission is shut, its name and its stars. */
  function stop(save, id, current) {
    const mission = host.missions[id];
    const locked = Boolean(shut(save, id));
    const record = recordOf(save, id, tier);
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
    const top = topTier(save, realm, host.missions);
    return h('button', {
      type: 'button',
      class: `bb-stop bb-way${back ? ' bb-is-back' : ''}`,
      'data-action': 'pick-realm',
      'data-realm': realm,
      onClick: () => { lookAt(save, realm, tier); picked = ids.filter((id) => !shut(save, id)).at(-1) || ids[0]; camp.refresh(); focusFirst(road.querySelector('[aria-pressed="true"]')); },
    }, h('span', { class: 'bb-stop-text' }, h('span', { class: 'bb-stop-name', text: RealmName(realm) }), top > 1 ? h('span', { class: 'bb-stop-sub', text: `Tier ${top}` }) : null), icon('down'));
  }

  /** The tiers of a realm, once there is more than one to choose from: the whole road goes by it. */
  function tierPicker(save, id) {
    const { realm } = host.missions[id];
    const top = topTier(save, realm, host.missions);
    if (top === 1) return null;
    return h('div', { class: 'bb-tiers', role: 'group', 'aria-label': `Tier of ${RealmName(realm)}` },
      h('span', { class: 'bb-tiers-name', text: 'Tier' }),
      TIERS.map((row) => h('button', {
        type: 'button',
        class: `bb-tier${row.tier > top ? ' bb-is-shut' : ''}`,
        'data-action': 'pick-tier',
        'data-tier': row.tier,
        'aria-pressed': row.tier === tier ? 'true' : 'false',
        'aria-label': `Tier ${row.tier}`,
        onClick: (event) => {
          if (row.tier > top) camp.refuse(missionShut({ reason: 'tier', realm, tier: row.tier - 1 }, host.missions), event.currentTarget);
          else { picked = id; tier = row.tier; camp.refresh(); }
        },
      }, String(row.tier))));
  }

  function missionCard(save, id) {
    const { level } = theirs(id) ? out : activeCharacter(save);
    const mission = atTier(host.missions[id], tier, level);
    const record = recordOf(save, id, tier);
    const blocker = theirs(id) ? null : shut(save, id);
    const ready = !blocker;
    const faction = enemies.FACTIONS ? enemies.FACTIONS[mission.faction] : null;
    const goals = Array.isArray(mission.stars) ? mission.stars.filter((n) => Number.isFinite(n)) : [];
    const facts = [
      tier > 1 ? tierLine(tierOf(tier), mission.level, mission.level - Math.max(host.missions[id].level, level)) : '',
      encounterLine(missionLocks(mission), mission.type, faction),
      faction ? `Against ${faction.name}. ${factionLine(faction)}`.trim() : '',
      goals.length > 0 ? `Stars at a score of ${sentenceList(goals.map((n) => whole(n)))}. Score is the gold you pick up, less ${whole(TUNING.score.downPenalty)} each time you go down.` : '',
    ].filter(Boolean);
    return h('article', { class: 'bb-card bb-mission', 'data-mission': id },
      h('div', { class: 'bb-kicker', text: [mission.realm ? RealmName(mission.realm) : '', titleCase(mission.type), tier > 1 ? `Tier ${tier}` : '', `Level ${mission.level}`].filter(Boolean).join(' · ') }),
      h('div', { class: 'bb-mission-title' }, icon('bell'), h('h2', { class: 'bb-card-title', text: mission.name })),
      h('p', { class: 'bb-mission-intro', text: mission.intro }),
      missionPicture(mission.decor),
      h('ul', { class: 'bb-mission-facts' }, facts.map((fact) => h('li', { text: fact }))),
      h('div', { class: 'bb-mission-foot' },
        h('div', { class: 'bb-record' },
          stars(record ? record.stars : 0),
          h('div', { class: 'bb-record-text' },
            h('span', { class: 'bb-record-best', text: record ? `Best score ${whole(record.bestScore)}` : 'Not finished yet' }),
            h('span', { class: 'bb-muted', text: theirs(id) ? PARTY.others : record ? `${titleCase(count(record.stars, 'star'))} so far.${mission.type === 'belfry' && tier === 1 && clappers(save, host.missions).includes(mission.realm) ? ` ${CLAPPER.held}` : ''}` : blocker ? missionShut(blocker, host.missions, tier) : mission.type === 'vigil' ? 'Bring a cushion.' : 'The bell is still up there.' }))),
        theirs(id) ? null : tierPicker(save, id),
        h('div', null,
          button(theirs(id) ? PARTY.joinThem : 'Let\'s go!', { action: 'start-mission', kind: 'main', size: 'big', off: !ready, data: { mission: id }, onClick: (event) => start(id, event.currentTarget) }))));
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
    out = host.party ? host.party.out : null;
    if ((out && out.tag) !== (was && was.tag)) { picked = out && out.mission; tier = 1; } // theirs may not be open here
    const order = Array.isArray(host.missionOrder) ? host.missionOrder.filter((id) => host.missions && host.missions[id]) : [];
    if (order.length === 0) {
      fill(list, h('p', { class: 'bb-card bb-more', text: 'No bells within reach. Suspicious.' }));
    } else {
      const realms = [...new Set(order.map((id) => host.missions[id].realm))].map((realm) => order.filter((id) => host.missions[id].realm === realm));
      // where to next: the furthest mission that is open, unless one has been picked; or after one at a harder tier, whatever is still to do there
      let current = order.includes(picked) ? picked : null;
      if (current) lookAt(save, host.missions[current].realm, tier);
      else if (state.harder) {
        lookAt(save, state.harder.realm, state.harder.tier);
        const open = order.filter((id) => host.missions[id].realm === state.harder.realm && !shut(save, id));
        current = open.find((id) => !recordOf(save, id, tier)) || open.at(-1);
      }
      current ||= order.filter((id) => !shut(save, id)).at(-1);
      if (theirs(current)) tier = out.tier; // whether it is open here or not
      const at = realms.findIndex((ids) => ids.includes(current));
      fill(road, way(save, realms[at - 1], true), realms[at].map((id) => stop(save, id, current)), way(save, realms[at + 1], false));
      fill(list, missionCard(save, current));
    }
    drawGoing(save);
  }

  update();
  return { el, update, first: () => list.querySelector('[data-action="start-mission"]') };
}
