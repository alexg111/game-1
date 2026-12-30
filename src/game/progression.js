// Characters: XP and levels, talent points and ranks, and the price of a talent reset.
// Every function is pure: it returns a new Character and leaves the one passed in alone.

import { SLOT } from '../shared/contracts.js';
import { MAX_LEVEL, rewardScale } from '../shared/scaling.js';
import { TALENT_BY_ID } from '../data/talents.js';
import { clampLevel, describeMod } from './modifiers.js';
import { FIRST_MISSION_XP, RESPEC_GOLD_PER_POINT } from './pacing.js';

/** The level cap at v1. */
export const LEVEL_CAP = MAX_LEVEL;

/**
 * A fresh level-1 character with nothing learned and nothing worn.
 * @param {string} classId
 * @returns {import('../shared/contracts.js').Character}
 */
export function newCharacter(classId) {
  return { classId, level: 1, xp: 0, talents: {}, equipped: Object.fromEntries(Object.values(SLOT).map((slot) => [slot, null])) };
}

/**
 * XP needed to go from `level` to the next: 1170, 1530, 1970 ... in tens. The curve is a multiple of
 * FIRST_MISSION_XP (game/pacing.js): the first two levels cost 135% of it; missions pay more as they rise
 * (rewardScale) and levels cost more still, so by the cap a level takes three or four missions of the
 * character's own level. About 426,000 XP in all: whoever plays the missions in order comes to the first realm's at about their level, and to
 * the last one's three to five above it.
 * @param {number} level
 * @returns {number} Infinity at the level cap
 */
export function xpToNext(level) {
  const l = clampLevel(level);
  if (l >= LEVEL_CAP) return Infinity;
  const k = l - 1;
  return Math.round((FIRST_MISSION_XP * (7 + 2 * k + 0.2 * k * k)) / 120) * 10;
}

/**
 * Give a character XP, levelling up as often as it pays for. XP past the cap is not kept.
 * @param {import('../shared/contracts.js').Character} character
 * @param {number} xp
 * @returns {import('../shared/contracts.js').Character} compare `level` with the one passed in to find level-ups
 */
export function addXp(character, xp) {
  const gained = Math.round(Number(xp));
  if (!Number.isFinite(gained) || gained <= 0) return character;
  let level = clampLevel(character.level);
  let total = (Number.isFinite(character.xp) ? character.xp : 0) + gained;
  while (level < LEVEL_CAP && total >= xpToNext(level)) {
    total -= xpToNext(level);
    level += 1;
  }
  if (level >= LEVEL_CAP) total = 0;
  return { ...character, level, xp: total };
}

const ownTalent = (character, id) => {
  const entry = Object.hasOwn(TALENT_BY_ID, id) ? TALENT_BY_ID[id] : undefined;
  return entry && entry.classId === character.classId ? entry : undefined;
};
const rankOf = (character, id) => {
  const rank = character.talents ? Math.floor(Number(character.talents[id])) : 0;
  return rank >= 1 ? rank : 0;
};

/**
 * Talent points of a character: one per level after the first.
 * @param {import('../shared/contracts.js').Character} character
 * @returns {{total:number, spent:number, free:number}}
 */
export function talentPoints(character) {
  const total = clampLevel(character.level) - 1;
  let spent = 0;
  for (const id of Object.keys(character.talents || {})) {
    if (ownTalent(character, id)) spent += rankOf(character, id);
  }
  return { total, spent, free: total - spent };
}

/**
 * Why a talent cannot take another rank, or null when it can.
 * @param {import('../shared/contracts.js').Character} character
 * @param {string} talentId
 * @returns {null|'unknown-talent'|'wrong-class'|'max-rank'|'needs-previous'|'no-points'}
 */
export function rankUpBlocker(character, talentId) {
  if (typeof talentId !== 'string' || !Object.hasOwn(TALENT_BY_ID, talentId)) return 'unknown-talent';
  const entry = TALENT_BY_ID[talentId];
  if (entry.classId !== character.classId) return 'wrong-class';
  if (rankOf(character, talentId) >= entry.talent.maxRank) return 'max-rank';
  if (entry.requires && rankOf(character, entry.requires) < 1) return 'needs-previous';
  if (talentPoints(character).free < 1) return 'no-points';
  return null;
}

/** Whether a talent can take another rank right now. */
export function canRankUp(character, talentId) {
  return rankUpBlocker(character, talentId) === null;
}

/**
 * Spend one point on a talent.
 * @returns {import('../shared/contracts.js').Character} a new character, or the same one if the rank is not allowed
 */
export function rankUp(character, talentId) {
  if (rankUpBlocker(character, talentId) !== null) return character;
  return { ...character, talents: { ...character.talents, [talentId]: rankOf(character, talentId) + 1 } };
}

/**
 * Gold a talent reset costs: RESPEC_GOLD_PER_POINT (40) a point, growing with level like enemy rewards.
 * Nothing spent, nothing owed.
 * @param {import('../shared/contracts.js').Character} character
 */
export function respecCost(character) {
  return Math.round(RESPEC_GOLD_PER_POINT * talentPoints(character).spent * rewardScale(clampLevel(character.level)));
}

/**
 * Clear every talent rank. Paying for it is the save's business (game/save.js respecTalents).
 * @returns {import('../shared/contracts.js').Character}
 */
export function respec(character) {
  return { ...character, talents: {} };
}

/**
 * A talent in plain words at a rank, for the talent screen. An unlearned talent (rank 0) shows its first rank.
 * @param {string} talentId
 * @param {number} rank
 * @returns {null|{name:string, lines:string[], flavor:string, maxRank:number}}
 */
export function describeTalent(talentId, rank) {
  if (typeof talentId !== 'string' || !Object.hasOwn(TALENT_BY_ID, talentId)) return null;
  const { talent } = TALENT_BY_ID[talentId];
  const shown = Math.min(talent.maxRank, Math.max(1, Math.floor(Number(rank)) || 1));
  const lines = [];
  for (const mod of talent.mods) {
    const scaled = typeof mod.value === 'number' && mod.op !== 'perk' ? mod.value * shown : mod.value;
    const line = describeMod({ stat: mod.stat, op: mod.op, value: scaled });
    if (line) lines.push(line);
  }
  return { name: talent.name, lines, flavor: talent.flavor, maxRank: talent.maxRank };
}
