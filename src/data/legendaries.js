// The thirty-two legendaries. Each is one of the ordinary bases (data/items.js) with a name and a line of its own, three
// rolled bonuses like an epic, and a power nothing else has. The power is written like everything else an item does, as
// modifiers (game/modifiers.js), nearly always one HeroPerks behaviour; its plain wording comes from there too.
//
// Four of every kind of item, and two primaries for each class. No base has two.

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
};

const legendary = (id, base, name, flavor, perk, value) => ({ id, base, name, flavor, mods: [{ stat: `perks.${perk}`, op: 'perk', value }] });

/**
 * @typedef {Object} Legendary
 * @property {string} id
 * @property {string} base      the item base it is one of
 * @property {string} name      in place of the base's name and any bonus fragments
 * @property {string} flavor    in place of the base's
 * @property {{stat:string, op:string, value:*}[]} mods  its power: the same at every item level
 */

/** @type {Legendary[]} */
export const LEGENDARIES = deepFreeze([
  // ------------------------------------------------------------------ primaries
  legendary('stormcallersstring', 'shortbow', 'Stormcaller\'s String',
    'It was struck by lightning once. It has been sending the bill round ever since.',
    'callDown', { n: 5, radius: 80, mult: 1.5 }),
  legendary('secondthoughts', 'clatterbow', 'Second Thoughts',
    'The bolts leave in a hurry and come back to apologise.',
    'returning', true),
  legendary('knockknock', 'tentmallet', 'Knock Knock',
    'Nobody has ever stayed for the end of the joke.',
    'skips', { n: 2, mult: 0.6 }),
  legendary('revolvingdoor', 'greataxe', 'Revolving Door',
    'It goes round. People keep walking into it regardless.',
    'lingers', { time: 1, every: 0.25, mult: 0.35 }),
  legendary('hearsay', 'hazelwand', 'Hearsay',
    'It told one of them. One was enough.',
    'hearsay', { n: 3, radius: 240, mult: 0.7 }),
  legendary('plughole', 'weathervane', 'Plughole',
    'Somebody, somewhere, has pulled it out.',
    'drawsIn', { reach: 1.5 }),
  legendary('rightofreply', 'javelin', 'Right of Reply',
    'Every arrow deserves an answer. This one is short.',
    'riposte', { mult: 1.2 }),
  legendary('closingtime', 'taverndarts', 'Closing Time',
    'Every so often, everybody throws at once.',
    'nthShotFan', { n: 4, more: 6, spread: 50 }),

  // ------------------------------------------------------------------ heavies
  legendary('bottomlesskeg', 'powderkeg', 'Bottomless Keg',
    'It was empty a minute ago. Nobody likes to look.',
    'heavyRegrow', { every: 15 }),
  legendary('encore', 'thunderhorn', 'Encore',
    'Nobody asked for one.',
    'heavyEcho', { delay: 1.8 }),
  legendary('rainyday', 'lightningrod', 'Saving It for a Rainy Day',
    'It will be needed one day. Probably not today.',
    'rainyDay', { more: 0.08, radius: 120, mult: 3 }),
  legendary('bettermousetrap', 'largemousetrap', 'The Better Mousetrap',
    'The world has beaten a path to it, as promised.',
    'trapDraws', { radius: 240, times: 3, rest: 1 }),

  // ------------------------------------------------------------------ helms, armor, boots, cloaks
  legendary('unearnedconfidence', 'tincirclet', 'Unearned Confidence',
    'Things are going well. Nobody has told it otherwise.',
    'steadyFervor', true),
  legendary('sharpremark', 'duellistshat', 'Sharp Remark',
    'Made in passing. Felt by everybody in the room.',
    'critBlast', { radius: 75, mult: 0.5 }),
  legendary('outofseason', 'poachershood', 'Out of Season',
    'There is a season for it. Nobody has ever checked.',
    'fromBehind', { mult: 2 }),
  legendary('halfmeasures', 'beekeepersveil', 'Half Measures',
    'Nobody recommends them. They are, however, ready sooner.',
    'halfCharge', { lasts: 0.75 }),
  legendary('donotdisturb', 'dentedplate', 'Do Not Disturb',
    'There is a sign on it. The plate sees that it is read.',
    'ward', { every: 15, radius: 150, mult: 2 }),
  legendary('unfinishedbusiness', 'undertakerscoat', 'Unfinished Business',
    'You were in the middle of something.',
    'lastStand', { healPct: 0.25 }),
  legendary('chainletter', 'ringmail', 'Chain Letter',
    'Pass it on within the day, or something dreadful happens to you instead.',
    'sharesBlow', { share: 0.4 }),
  legendary('titfortat', 'pincushionvest', 'Tit for Tat',
    'Fair is fair. It has never been asked what fair means.',
    'thornsAll', { radius: 180, mult: 4 }),
  legendary('quarrymansboots', 'millstoneboots', 'Quarryman\'s Boots',
    'He only ever stamped the once. The quarry is a lake now.',
    'slamWave', { mult: 2 }),
  legendary('steppingstones', 'hobnailboots', 'Stepping Stones',
    'There is a way across. It is complaining.',
    'stompChain', { more: 0.5, max: 4 }),
  legendary('moonlightflit', 'debtorsshoes', 'Moonlight Flit',
    'Owes for the last three seconds. Has no intention of paying.',
    'owes', { time: 3, rest: 8 }),
  legendary('backinfiveminutes', 'absentslippers', 'Back in Five Minutes',
    'A card on the door where you were. They all go round to read it.',
    'leavesCard', { time: 3, every: 4, radius: 200, mult: 8 }),
  legendary('cindercloak', 'grasshoppercape', 'Cinder Cloak',
    'It was on fire when you found it. You have both got used to it.',
    'jumpFire', { radius: 110, duration: 3, mult: 0.8 }),
  legendary('longweekend', 'goosedownmantle', 'The Long Weekend',
    'Nobody can reach you until Tuesday.',
    'floatHaste', 0.6),
  legendary('ghoststory', 'bedsheetcloak', 'Ghost Story',
    'Two holes cut for the eyes. It is surprising what people will believe.',
    'ghostly', { radius: 180, time: 2 }),
  legendary('seconds', 'gannetcape', 'Seconds',
    'A gannet never stops at one.',
    'diveAgain', { mult: 3 }),

  // ------------------------------------------------------------------ trinkets
  legendary('lastloaf', 'larderkey', 'The Last Loaf',
    'Baked by somebody who knew. There is always another slice.',
    'sharedFood', { more: 0.5 }),
  legendary('misersknuckle', 'magpiering', 'Miser\'s Knuckle',
    'He was buried with his money. It would like to stay in touch.',
    'orbitGold', { time: 5, max: 8, radius: 72, mult: 0.6 }),
  legendary('camelsback', 'laststraw', 'Camel\'s Back',
    'It can carry anything. It has asked not to be told about straws.',
    'onTheEdge', { cap: 0.4, guard: 0.25, more: 0.3 }),
  legendary('drumroll', 'drummersthimble', 'Drum Roll',
    'Something is about to happen. It is usually you.',
    'fervorFrenzy', { time: 3 }),
]);

/**
 * Every legendary by id. The table has no prototype, so only real ids find anything in it.
 * @type {Object<string, Legendary>}
 */
export const LEGENDARY_BY_ID = Object.freeze(Object.assign(Object.create(null), Object.fromEntries(LEGENDARIES.map((entry) => [entry.id, entry]))));
