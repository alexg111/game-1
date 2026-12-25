// Every mission, by id.

import barrowfields1 from './barrowfields-1.js';

/** @type {Object<string, import('../../shared/contracts.js').MissionDef>} */
export const MISSIONS = Object.freeze({
  [barrowfields1.id]: barrowfields1,
});

/** The same table under the name main.js imports. */
export const missions = MISSIONS;

/** Mission ids in the order they unlock. */
export const MISSION_ORDER = Object.freeze([barrowfields1.id]);
