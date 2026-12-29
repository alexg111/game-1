// What things are called and what family they belong to, read from the game's data tables (src/data) so the
// renderer keeps no copy of its own. Every lookup has a plain fallback for an id the data does not know.

import { CLASSES } from '../data/classes.js';
import { BLESSING } from '../shared/contracts.js';
import { FACTIONS } from '../data/enemies.js';
import { BASE_BY_ID } from '../data/items.js';
import { titleFromId } from './util.js';
import { roundAt } from '../sim/rounds.js';

const has = Object.prototype.hasOwnProperty;
/** table[key] when `key` is a string the table really holds, else null. */
const own = (table, key) => (table && typeof key === 'string' && has.call(table, key) ? table[key] : null);

/**
 * The family of an item base id: 'shortbow', 'longbow', 'crossbow', 'handaxe', 'greataxe' for primaries, and the
 * heavy's kind ('lob', 'bolt', 'cone', 'placed', 'drink', 'rush') for heavies. An id the data does not know is its own family.
 */
export function familyOf(id) {
  const base = own(BASE_BY_ID, id);
  return base && typeof base.family === 'string' ? base.family : typeof id === 'string' ? id : '';
}

/** What a shrine gives: what it is called, and what it does, in plain words. */
export const BLESSING_WORDS = Object.freeze({
  [BLESSING.SPLITSHOT]: { name: 'Splitshot', does: 'Three projectiles, or a harder blow' },
  [BLESSING.FRENZY]: { name: 'Frenzy', does: 'Double attack speed' },
  [BLESSING.STONESKIN]: { name: 'Stoneskin', does: 'Nothing hurts you' },
  [BLESSING.GALE]: { name: 'Gale', does: 'Faster, and higher jumps' },
  [BLESSING.MIDAS]: { name: 'Midas', does: 'Double gold' },
});

/** Bases that look like nothing else in their family in the hand, and swing: the rest are held as their family is. */
const OWN_LOOK = new Set(['boathook', 'toastingfork', 'overduebook']);
/** Families that have a use in common and not a shape: each of them is a thing of its own. */
const ALL_SORTS = new Set(['string', 'bird', 'peal', 'spray', 'glass', 'jar', 'door', 'charge', 'anybody']);
/** What a weapon is drawn as in the hand: a family, or the base itself. */
export const heldAs = (id) => (OWN_LOOK.has(id) || ALL_SORTS.has(familyOf(id)) ? id : familyOf(id));

/** Display name of an item base id ("Thunder Horn"); an unknown id is tidied up ("Thunderhorn"). */
export function itemName(id) {
  const base = own(BASE_BY_ID, id);
  return base && typeof base.name === 'string' ? base.name : titleFromId(typeof id === 'string' ? id : '');
}

/** Display name of a class id; an unknown id is tidied up. */
export function className(id) {
  const cls = own(CLASSES, id);
  return cls && typeof cls.name === 'string' ? cls.name : titleFromId(typeof id === 'string' ? id : '');
}

/** Display name of a class's ability; "Ability" for a class that has none yet. */
export function abilityName(classId) {
  const cls = own(CLASSES, classId);
  return cls && cls.ability && typeof cls.ability.name === 'string' ? cls.ability.name : 'Ability';
}

/**
 * What the HUD calls the champion of a 'slay' encounter, as it reads after "Bring down": the mission's own name for
 * it, word for word ("the Barrow Giant"), else "the" and the faction's name for that kind of enemy ("the Barrow
 * knight"), else "the" and the enemy type.
 * @param {object} mission MissionDef
 * @param {object} objective HudView.objective
 */
export function championName(mission, objective) {
  const zones = mission && Array.isArray(mission.zones) ? mission.zones : null;
  const zone = zones && objective && typeof objective.zone === 'number' ? zones[objective.zone] : null;
  const lock = zone && typeof zone === 'object' ? zone.lock : null;
  const named = lock && typeof lock.name === 'string' ? lock.name.trim() : '';
  if (named) return named;
  const faction = mission ? own(FACTIONS, mission.faction) : null;
  const target = objective ? objective.target : null;
  const skin = faction ? own(faction.skins, target) : null;
  return `the ${typeof skin === 'string' && skin ? skin : titleFromId(typeof target === 'string' ? target : '') || 'champion'}`;
}

/** What the signs say in a hold-out with `left` seconds on its clock: which wave it is, and what is due next, in how long. No clock before it has begun. */
export function holdoutSigns(zone, left, vigil) {
  const { wave, waves, left: next } = roundAt(zone, left);
  const until = vigil ? 'Until dawn' : 'Hold out';
  if (left >= zone.lock.seconds) return { text: `${until}: ${waves} waves`, what: null, next: null };
  if (wave < waves) return { text: `${until}: wave ${wave} of ${waves}`, what: 'Next wave in', next };
  return { text: `${until}: last wave`, what: vigil ? 'Dawn in' : 'Over in', next };
}
