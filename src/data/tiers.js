// The three difficulty tiers. Tier 1 is every mission as its file has it, and this table says what the other two change.
// A harder tier is tougher and pays better. It is never more crowded: how many come, and what they are, is the mission's.
//   above:  how many levels its enemies are above the hero (or above the mission, if that is higher)
//   elites: how many times as often an elite turns up
//   mods:   how many modifiers each elite has
//   odds:   the share of gear drops by rarity index, as RARITY_ODDS in game/items.js has them for tier 1
//   least:  nothing below this rarity index is found there: an enemy that would have left it leaves no gear, and a chest has this instead

/** @type {ReadonlyArray<{tier:number, above:number, elites:number, mods:number, least:number, odds?:ReadonlyArray<number>}>} */
export const TIERS = Object.freeze([
  { tier: 1, above: 0, elites: 1, mods: 1, least: 1 },
  { tier: 2, above: 3, elites: 2, mods: 2, least: 2, odds: Object.freeze([0.4, 0.32, 0.185, 0.083, 0.012]) },
  { tier: 3, above: 6, elites: 3, mods: 2, least: 2, odds: Object.freeze([0.25, 0.33, 0.25, 0.145, 0.025]) },
].map(Object.freeze));

/** The row of tier `tier`; whatever is not one of them is the first. */
export const tierOf = (tier) => TIERS[tier - 1] || TIERS[0];
