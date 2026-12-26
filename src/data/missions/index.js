// Every mission, by id.

import barrowfields1 from './barrowfields-1.js';
import barrowfields2 from './barrowfields-2.js';
import barrowfields3 from './barrowfields-3.js';
import barrowfields4 from './barrowfields-4.js';
import barrowfields5 from './barrowfields-5.js';

const ALL = [barrowfields1, barrowfields2, barrowfields3, barrowfields4, barrowfields5];

/** @type {Object<string, import('../../shared/contracts.js').MissionDef>} */
export const MISSIONS = Object.freeze(Object.fromEntries(ALL.map((m) => [m.id, m])));

/** The same table under the name main.js imports. */
export const missions = MISSIONS;

/** Mission ids in the order they unlock. */
export const MISSION_ORDER = Object.freeze(ALL.map((m) => m.id));
