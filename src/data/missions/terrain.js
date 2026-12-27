// The pieces a mission is built of. Platforms are {x, y} at the top-left corner.

export const GROUND = 600;
export const TIER1 = GROUND - 120; // one jump up
export const TIER2 = GROUND - 240; // a second jump, or the Fletcher's air jump
export const TIER3 = GROUND - 360;

/** A plank ledge: feet land on it from above, everything else passes through. */
export const ledge = (x, y, w) => ({ x, y, w, h: 16, oneWay: true });
/** A lump of old masonry standing on the ground. Up to 130 high, any horde gets over it. */
export const block = (x, w, height) => ({ x, y: GROUND - height, w, h: height, oneWay: false });
/** Where the rock over a gallery of Deepwarren starts, px up: a gob hanging from it is still on the screen (MissionDef.roof). */
export const ROOF = 470;
/**
 * A wall too high to jump, with a ledge on either side to get over it by. Only a horde that climbs gets past one: the dead
 * would stand at the foot of it for good.
 */
export const wall = (x, w, height, steps = 180) => [ledge(x - 20 - steps, TIER1, steps), block(x, w, height), ledge(x + w + 20, TIER1, steps)];
