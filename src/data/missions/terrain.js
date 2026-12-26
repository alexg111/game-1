// The pieces a mission is built of. Platforms are {x, y} at the top-left corner.

export const GROUND = 600;
export const TIER1 = GROUND - 120; // one jump up
export const TIER2 = GROUND - 240; // a second jump, or the Fletcher's air jump
export const TIER3 = GROUND - 360;

/** A plank ledge: feet land on it from above, everything else passes through. */
export const ledge = (x, y, w) => ({ x, y, w, h: 16, oneWay: true });
/** A lump of old masonry standing on the ground. Up to 130 high, the horde climbs it. */
export const block = (x, w, height) => ({ x, y: GROUND - height, w, h: height, oneWay: false });
