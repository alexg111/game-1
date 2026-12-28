// The narrator's lines for the camp: dry, understated, short. Numbers and controls stay plain.
// Item, class and talent text comes from src/data; this file holds only what the screens themselves say.

import { CLASSES } from '../data/classes.js';
import { REALMS } from '../data/missions/index.js';
import { enemyDamageScale } from '../shared/scaling.js';
import { clock, count, sentenceList, spoken, titleCase, whole } from './format.js';

export const GAME_NAME = 'Bellbreakers';
export const PITCH = 'Cursed bells are waking the dead. Kindly break the bells.';

/** The controls, as shown on the title and pause screens. Each key is one cap; `or` separates alternatives. */
export const CONTROLS = Object.freeze([
  { action: 'Move', keys: [['A', 'D'], ['Left', 'Right']] },
  { action: 'Jump', keys: [['Space'], ['W']] },
  { action: 'Drop through a ledge', keys: [['S', '+', 'Space']] },
  { action: 'Aim and shoot', keys: [['Mouse']], note: 'hold the left button' },
  { action: 'Heavy weapon', keys: [['Right button'], ['R']] },
  { action: 'Dodge', keys: [['Shift']] },
  { action: 'Shove', note: 'enemies, arrows and barrels', keys: [['E']] },
  { action: 'Class ability', keys: [['Q']] },
  { action: 'Use a chest or a shrine', keys: [['F']] },
  { action: 'Pause', keys: [['Esc']] },
]);

/** The same while the player is using fingers (touch/touch.js). Shove is written on its button, and so is Dodge, which has one as well; the button for a chest or a shrine turns up beside one. */
export const TOUCH_CONTROLS = Object.freeze([
  { action: 'Move', keys: [['Drag left thumb']] },
  { action: 'Jump', keys: [['Tap it'], ['Push up']] },
  { action: 'Drop through a ledge', keys: [['Pull down']] },
  { action: 'Dodge', keys: [['Swipe sideways']] },
  { action: 'Heavy weapon', keys: [['Left of Dodge']] },
  { action: 'Aim yourself', keys: [['Drag from Shoot']] },
  { action: 'Shoot the nearest', keys: [['Tap Shoot']], note: 'hold for a bigger shot' },
  { action: 'Class ability', keys: [['Above Shoot']], note: 'ready at 100%' },
]);

/** The same while the player is using a controller (pad/pad.js). */
export const PAD_CONTROLS = Object.freeze([
  { action: 'Move', keys: [['Left stick']] },
  { action: 'Jump', keys: [['A'], ['LB']] },
  { action: 'Drop through a ledge', keys: [['Stick down', '+', 'A']] },
  { action: 'Aim yourself', keys: [['Right stick']] },
  { action: 'Shoot the nearest', keys: [['RT']], note: 'or wherever you aim' },
  { action: 'Heavy weapon', keys: [['LT']] },
  { action: 'Dodge', keys: [['RB']] },
  { action: 'Shove', note: 'enemies, arrows and barrels', keys: [['X']] },
  { action: 'Class ability', keys: [['Y']] },
  { action: 'Use a chest or a shrine', keys: [['B']] },
  { action: 'Pause', keys: [['Start']] },
  { action: 'Tabs in the camp', keys: [['LB', 'RB']] },
]);

export const className = (classId) => (CLASSES[classId] ? CLASSES[classId].name : titleCase(classId));
const the = (classId) => `the ${className(classId)}`;
const The = (classId) => `The ${className(classId)}`;

export const TAB_NAMES = Object.freeze({ missions: 'Missions', loadout: 'Loadout', talents: 'Talents', merchant: 'Merchant', save: 'Save' });

/** Why the game refused something, in plain words. `info` carries whatever numbers the sentence needs. */
export function refusal(error, info = {}) {
  switch (error) {
    case 'wrong-class': return info.owner ? `Only ${the(info.owner)} can use this.` : 'This belongs to another class.';
    case 'level-too-low':
      return info.needsLevel
        ? `Needs level ${info.needsLevel}. ${The(info.classId)} is level ${info.level}.`
        : 'Too grand for now. A few more levels.';
    case 'stash-full': return 'The stash is full, and every last thing in it is marked to be kept. Something has to give.';
    case 'kept': return 'Marked to be kept, so it is not for sale.';
    case 'primary-required': return 'The primary stays on. Swap it for another one instead.';
    case 'empty-slot': return 'Nothing there to take off.';
    case 'wrong-slot': return 'It does not go there.';
    case 'equipped': return info.wearer ? `${The(info.wearer)} is wearing it. It has to come off first.` : 'Somebody is wearing it. It has to come off first.';
    case 'no-item': return info.doing === 'buy' ? 'That one is no longer on the shelf.' : 'That item is gone.';
    case 'no-gold':
      if (info.doing === 'respec') return `A reset costs ${whole(info.cost)} gold. The purse holds ${whole(info.gold)}.`;
      return `Not enough gold. It costs ${whole(info.price)} and the purse holds ${whole(info.gold)}.`;
    case 'nothing-to-reset': return 'Nothing to reset. No points have been spent.';
    case 'max-rank': return 'As far as it goes.';
    case 'needs-previous': return info.before ? `Needs a rank in ${info.before} first.` : 'Needs the talent before it first.';
    case 'no-points': return 'No points to spend. Levels bring more.';
    case 'no-class': return 'Nobody by that name at camp.';
    case 'wrong-class-talent':
    case 'unknown-talent': return 'Not a talent this class can learn.';
    default: return 'That did not work.';
  }
}

/** What a full stash sold to take something in, to follow whatever was done. Nothing, usually. */
export const madeRoom = (autoSold) => autoSold.map(({ item, gold }) => ` The stash was full, so ${item.name} went for ${whole(gold)} gold.`).join('');

/** Why a pasted code was refused. */
export function importRefusal(error) {
  switch (error) {
    case 'empty': return 'There is no code in the box.';
    case 'not-a-code': return 'That is not a Bellbreakers code. They start with BB and have no spaces in the middle of a word.';
    case 'unknown-format': return 'That code was made by a newer version of the game. Update this one first.';
    case 'checksum': return 'The code is damaged: a character is wrong or missing. Copy the whole thing and try again.';
    case 'unreadable': return 'It has the shape of a code, but there is no save inside it.';
    case 'newer-version': return 'That save comes from a newer version of the game. Update this one first.';
    case 'no-migration':
    case 'migration-failed': return 'That save is too old for this version to read.';
    default: return 'That code could not be read.';
  }
}

/** A gentle warning about where the save came from, or null when all is well. */
export function saveWarning(status) {
  if (status === 'unreadable') {
    return 'The save in this browser could not be read, so this is a fresh one. The old one has been set aside, not thrown away.';
  }
  if (status === 'no-storage') {
    return 'This browser will not let the game keep anything. Progress lasts until the tab closes, so copy a save code before you go.';
  }
  return null;
}

/** "the Barrowfields": what a realm is called in a sentence. */
export const realmName = (id) => (REALMS.find((realm) => realm.id === id) || { name: 'the next realm' }).name;
/** "The Barrowfields", standing by itself. */
export const RealmName = (id) => { const name = realmName(id); return name[0].toUpperCase() + name.slice(1); };

/** Why a mission cannot be played yet: `blocker` is what game/unlocks.js says about it at `tier`. */
export function missionShut(blocker, missions, tier = 1) {
  if (blocker.reason === 'tier') return `Opens once the bell of ${realmName(blocker.realm)} is broken at tier ${blocker.tier}.`;
  if (blocker.reason === 'finish') return `Opens once "${missions[blocker.mission].name}" is done.`;
  if (blocker.reason === 'clapper') return `Opens with the clapper from ${realmName(blocker.realm)}. There is a bell attached.`;
  if (blocker.reason === 'stars') return `Opens at ${blocker.need} of the realm's other ${blocker.of} stars${tier > 1 ? ' at this tier' : ''}. You have ${blocker.have}.`;
  return 'Not on any map.';
}

const LOCK_WORDS = {
  graves: (lock, faction) => `close the ${faction ? faction.spawners : 'graves'}`,
  holdout: (lock) => (lock.seconds ? `hold out for ${whole(lock.seconds)} seconds` : 'hold out'),
  slay: (lock) => (lock.name ? `bring down ${/^(the|a|an)\s/i.test(lock.name) ? lock.name : `the ${lock.name}`}` : 'bring down a champion'),
};

/** "Three encounters: close the graves, hold out for 75 seconds and bring down a champion." */
export function encounterLine(locks, type, faction) {
  if (locks.length === 0) return '';
  if (type === 'belfry') {
    const boss = locks.filter((lock) => lock.type === 'slay').at(-1);
    return `${titleCase(spoken(locks.length - 1))} fights on the way up, the last of them with ${boss.name}. Then the bell.`;
  }
  if (type === 'vigil') return `One arena, held until dawn. The night is ${clock(locks[0].seconds)} long.`;
  const parts = locks.map((lock) => (LOCK_WORDS[lock.type] || (() => 'get through'))(lock, faction));
  const n = locks.length;
  return `${titleCase(spoken(n))} ${n === 1 ? 'encounter' : 'encounters'}: ${sentenceList(parts)}.`;
}

/** "Weak to fire and radiant. Shrugs off blight." */
export function factionLine(faction) {
  if (!faction) return '';
  const weak = Array.isArray(faction.weak) && faction.weak.length ? `Weak to ${sentenceList(faction.weak)}.` : '';
  const resist = Array.isArray(faction.resist) && faction.resist.length ? `Shrugs off ${sentenceList(faction.resist)}.` : '';
  return [weak, resist].filter(Boolean).join(' ');
}

/** What the results screen says first. `type` is the mission's: march, vigil or belfry. */
export function outcome(view, type) {
  if (!view.won) {
    return {
      title: 'That could have gone better.',
      line: `${type === 'vigil' ? 'The night went on without you.' : 'The bell rings on.'} What you picked up is yours to keep. The mission chest stays shut.`,
    };
  }
  const lines = [
    type === 'vigil' ? 'No stars, but the sun came up regardless.' : 'No stars, but the bell is just as broken.',
    'One star. It counts.',
    'Two stars. Respectable.',
    'Three stars. Try not to let it go to your head.',
  ];
  return { title: type === 'vigil' ? 'Sun up. Everyone back to bed.' : 'Bell broken. Everyone back to bed.', line: lines[view.stars] || lines[0] };
}

/** The clapper of a broken bell: what it is worth, said when it is won and afterwards. */
export const CLAPPER = Object.freeze({
  won: (realm) => {
    const next = REALMS[REALMS.findIndex((r) => r.id === realm) + 1];
    return next ? `The clapper is yours. It opens ${next.name}.` : 'The clapper is yours. It will open the next realm, as soon as anybody finds one.';
  },
  held: 'You have its clapper.',
});

/** What a harder tier (a row of data/tiers.js) comes to, plainly, for a mission that is at `level` there, `above` more than whoever is going. How hard they hit is against enemies without those levels. */
export const tierLine = ({ tier, hits, elites, mods }, level, above) => `Tier ${tier}: enemies ${spoken(above)} ${above === 1 ? 'level' : 'levels'} above whoever is going, who hit ${((hits * enemyDamageScale(level)) / enemyDamageScale(level - above)).toFixed(1)} times as hard. ${elites === 2 ? 'Twice' : titleCase(`${spoken(elites)} times`)} as many elites, with ${spoken(mods)} modifiers each. Whatever they drop is rare or better.`;
/** Said when a realm's bell is broken for the first time at a tier: what that opens. */
export const tierWon = (realm, tier) => [
  `Somebody has already hung the bell back up. Tier 2 of ${realmName(realm)} is open.`,
  `They have hung it up again, with more nails this time. Tier 3 of ${realmName(realm)} is open.`,
  'They are out of nails. There is no tier 4.',
][tier - 1];

/** "Level 7. You are now slightly harder to kill." */
export function levelUpLine(up) {
  const points = up.points > 0 ? ` ${titleCase(count(up.points, 'talent point'))} to spend.` : '';
  return `${up.name} is level ${up.to}. Slightly harder to kill.${points}`;
}

/** What is said while a mission is being got ready, by realm. A different one each time. */
const LOADING = {
  barrowfields: [
    'Raking the graves. Somebody has to.',
    'Asking the dead to wait their turn.',
    'Oiling the bell. It rings either way.',
    'Straightening the headstones, for now.',
    'Leaving the turnip wine where it is. It has gone off.',
    'Making the beds. Nobody sleeps in them, but they do bounce.',
  ],
  deepwarren: [
    'Pairing the socks. There are none.',
    'Lighting the lamps. Somebody keeps taking them.',
    'Counting the spoons. It is worse than anybody thought.',
    'Propping up the roof. It was fine until somebody looked at it.',
    'Putting the pickled eggs somewhere safe. There is nowhere safe.',
  ],
  foundry: [
    'Winding the staff. All of them, one at a time.',
    'Laying the table for sixty. Nobody has said yes.',
    'Polishing the silver. It bites.',
    'Setting the clocks. They have been told.',
  ],
  siege: [
    'Pitching the tents. This is only for a fortnight.',
    'Slicing the bread. That is the third saw this week.',
    'Pointing the stakes at the castle. Roughly.',
    'Calling the roll. Everybody is here. Everybody is always here.',
    'Watering the vegetables. Somebody ought to win.',
  ],
};
let said = 0;
export const loadingLine = (realm) => { const lines = LOADING[realm] || LOADING.barrowfields; return lines[said++ % lines.length]; };

export const PAUSE = Object.freeze({
  title: 'Paused',
  line: 'They will wait. They were not doing anything else.',
  resume: 'Carry on',
  restart: 'Start again',
  restartNote: 'From the top, with nothing from this attempt.',
  leave: 'Leave',
  leaveNote: 'What you picked up is yours to keep. There is no mission chest for leaving early.',
});
