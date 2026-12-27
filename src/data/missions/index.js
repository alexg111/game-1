// Every mission, by id.

import barrowfields1 from './barrowfields-1.js';
import barrowfields2 from './barrowfields-2.js';
import barrowfields3 from './barrowfields-3.js';
import barrowfields4 from './barrowfields-4.js';
import barrowfields5 from './barrowfields-5.js';
import deepwarren1 from './deepwarren-1.js';
import deepwarren2 from './deepwarren-2.js';
import deepwarren3 from './deepwarren-3.js';
import deepwarren4 from './deepwarren-4.js';
import deepwarren5 from './deepwarren-5.js';
import foundry1 from './foundry-1.js';
import foundry2 from './foundry-2.js';
import foundry3 from './foundry-3.js';
import foundry4 from './foundry-4.js';
import foundry5 from './foundry-5.js';
import siege1 from './siege-1.js';
import siege2 from './siege-2.js';
import siege3 from './siege-3.js';
import siege4 from './siege-4.js';
import siege5 from './siege-5.js';

const ALL = [
  barrowfields1, barrowfields2, barrowfields3, barrowfields4, barrowfields5,
  deepwarren1, deepwarren2, deepwarren3, deepwarren4, deepwarren5,
  foundry1, foundry2, foundry3, foundry4, foundry5,
  siege1, siege2, siege3, siege4, siege5,
];

/** @type {Object<string, import('../../shared/contracts.js').MissionDef>} */
export const MISSIONS = Object.freeze(Object.fromEntries(ALL.map((m) => [m.id, m])));

/** The same table under the name main.js imports. */
export const missions = MISSIONS;

/** Mission ids in the order they unlock. */
export const MISSION_ORDER = Object.freeze(ALL.map((m) => m.id));

/** The realms, in the order their gates open, and what each is called in a sentence. A mission says which one it is in (`realm`). */
export const REALMS = Object.freeze([{ id: 'barrowfields', name: 'the Barrowfields' }, { id: 'deepwarren', name: 'Deepwarren' }, { id: 'foundry', name: 'the Foundry' }, { id: 'siege', name: 'the Long Siege' }].map(Object.freeze));
