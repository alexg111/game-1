// The shared stash: every item a player owns sits in save.stash, worn or not. Only loose items count
// against the cap, so putting something on always makes room.

/** Loose (unequipped) items the stash holds. */
export const STASH_CAP = 80;

/**
 * Ids of every item worn by any of the four characters.
 * @param {import('../shared/contracts.js').Save} save
 * @returns {Set<string>}
 */
export function equippedUids(save) {
  const worn = new Set();
  for (const character of Object.values(save.characters || {})) {
    for (const uid of Object.values((character && character.equipped) || {})) {
      if (uid !== null && uid !== undefined) worn.add(uid);
    }
  }
  return worn;
}

/** How many items in the stash nobody is wearing. */
export function unequippedCount(save) {
  const worn = equippedUids(save);
  let loose = 0;
  for (const item of save.stash) if (!worn.has(item.uid)) loose += 1;
  return loose;
}

/** How many more loose items fit. */
export function stashRoom(save) {
  return Math.max(0, STASH_CAP - unequippedCount(save));
}

/** The stash item with this id, or undefined. */
export function findItem(save, uid) {
  return save.stash.find((item) => item.uid === uid);
}

/** The id the next item taken into a save gets. Ids are 'i1', 'i2', ...; the merchant's are 'm1' to 'm6'. */
export const stashUid = (n) => `i${n}`;
