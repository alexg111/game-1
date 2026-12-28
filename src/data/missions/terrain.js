// The pieces a mission is built of. Platforms are {x, y} at the top-left corner.

export const GROUND = 600;
export const TIER1 = GROUND - 120; // one jump up
export const TIER2 = GROUND - 240; // a second jump, or the Fletcher's air jump
export const TIER3 = GROUND - 360;

/** A plank ledge: feet land on it from above, everything else passes through. */
export const ledge = (x, y, w) => ({ x, y, w, h: 16, oneWay: true });
/** A lump of old masonry standing on the ground. Up to 130 high, any horde gets over it. */
export const block = (x, w, height) => ({ x, y: GROUND - height, w, h: height, oneWay: false });
/** Level ground on top of a hill, `height` up: walked onto by the banks on either side of it. Up to 130 high unless it has both. */
export const mound = (x, w, height) => ({ ...block(x, w, height), earth: true });
/** A slope of solid earth, `from` px over the ground at its left end and `to` px at its right. */
export const bank = (x, w, from, to) => ({ x, w, y0: GROUND - from, y1: GROUND - to, oneWay: false });
/** A gangplank, the same way round: feet hold on it from above, everything else passes through. */
export const plank = (x, w, from, to) => ({ ...bank(x, w, from, to), oneWay: true });
/** Where the rock over a gallery of Deepwarren starts, px up: a gob hanging from it is still on the screen (MissionDef.roof). */
export const ROOF = 470;
/**
 * A wall too high to jump, with a ledge on either side to get over it by. Only a horde that climbs gets past one: the dead
 * would stand at the foot of it for good.
 */
export const wall = (x, w, height, steps = 180) => [ledge(x - 20 - steps, TIER1, steps), block(x, w, height), ledge(x + w + 20, TIER1, steps)];
/** A hill: a mound with a bank down either side, each `run` px long. `x` is where the level part of it starts. */
export const hill = (x, w, height, run = height * 2) => [bank(x - run, run, 0, height), mound(x, w, height), bank(x + w, run, height, 0)];
/** Rock that comes down from the roof of a gallery, and leaves `room` px over the ground. */
export const hang = (x, w, room) => ({ x, y: GROUND - ROOF, w, h: ROOF - room, oneWay: false, hangs: true });
/** A breastwork on top of a rampart `up` px high: it stops whatever flies flat, and can be jumped. */
export const parapet = (x, up) => ({ x, y: GROUND - up - 50, w: 40, h: 50, oneWay: false });
/** The platforms and the ramps of a mission, out of its pieces in the order they stand in. */
export const lay = (...pieces) => {
  const all = pieces.flat();
  return { platforms: all.filter((p) => p.h), ramps: all.filter((p) => !p.h) };
};
