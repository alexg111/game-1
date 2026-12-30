// The forty-two legendaries. Each is one of the ordinary bases (data/items.js) with a name and a line of its own, three
// rolled bonuses like an epic, and a power nothing else has. The power is written like everything else an item does, as
// modifiers (game/modifiers.js), nearly always one HeroPerks behaviour; its plain wording comes from there too.
//
// Four of every kind of item, four primaries for each class, and two that anybody can hold. No base has two.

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
    'callDown', { n: 5, radius: 120, mult: 2 }),
  legendary('secondthoughts', 'clatterbow', 'Second Thoughts',
    'The bolts leave in a hurry and come back to apologise.',
    'returning', true),
  legendary('knockknock', 'tentmallet', 'Knock Knock',
    'Nobody has ever stayed for the end of the joke.',
    'skips', { n: 2, mult: 0.6 }),
  legendary('revolvingdoor', 'greataxe', 'Revolving Door',
    'It goes round. People keep walking into it regardless.',
    'lingers', { time: 1.5, every: 0.25, mult: 0.5 }),
  legendary('hearsay', 'hazelwand', 'Hearsay',
    'It told one of them. One was enough.',
    'hearsay', { n: 4, radius: 420, mult: 0.8 }),
  legendary('plughole', 'weathervane', 'Plughole',
    'Somebody, somewhere, has pulled it out.',
    'drawsIn', { reach: 2.5 }),
  legendary('rightofreply', 'javelin', 'Right of Reply',
    'Every arrow deserves an answer. This one is short.',
    'riposte', { mult: 4 }),
  legendary('closingtime', 'taverndarts', 'Closing Time',
    'Every so often, everybody throws at once.',
    'nthShotFan', { n: 2, more: 20, spread: 60 }),
  legendary('amereformality', 'longbow', 'A Mere Formality',
    'It was decided some time ago. The arrow is only a formality.',
    'drawnAgain', { n: 2 }),
  legendary('thewholegaggle', 'loosegoose', 'The Whole Gaggle',
    'One goose is a nuisance. This is a quorum.',
    'callsMore', { time: 8, most: 3 }),
  legendary('mindyourbacks', 'orchardfeller', 'Mind Your Backs',
    'You are advised to stand to one side.',
    'fallsOn', { n: 8, reach: 250 }),
  legendary('stillgoing', 'bellclapper', 'Still Going',
    'Nobody has been able to stop it. Several have tried, briefly.',
    'whirlsHard', { share: 1 }),
  legendary('finalnotice', 'overduebook', 'Final Notice',
    'Three letters were sent. This is the fourth.',
    'finishesFrozen', { mult: 2.5 }),
  legendary('hosepipeban', 'burningglass', 'Hosepipe Ban',
    'No rain since June. None is expected.',
    'keepsHeat', true),
  legendary('flytipping', 'wheelbarrow', 'Fly-Tipping',
    'Illegal in forty parishes.',
    'tipsOut', { radius: 130, most: 6 }),
  legendary('onehundredandeighty', 'wardarts', 'One Hundred and Eighty',
    'Three in the same bed. The room goes quiet, then loud.',
    'dartBurst', { n: 3, radius: 80, mult: 1.8 }),
  legendary('agrowingconcern', 'wheelofcheese', 'A Growing Concern',
    'It started small. It has been promoted over a great many people.',
    'snowballs', { more: 0.12, wider: 0.08, most: 8 }),
  legendary('everysingletime', 'rakeinthegrass', 'Every Single Time',
    'They have trodden on it before. They will tread on it again.',
    'staysPut', { more: 0.05, most: 8, room: 1 }),

  // ------------------------------------------------------------------ heavies
  legendary('bottomlesskeg', 'powderkeg', 'Bottomless Keg',
    'It was empty a minute ago. Nobody likes to look.',
    'heavyRegrow', { every: 1 }),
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
    'critBlast', { radius: 170, mult: 3, every: 1.5 }),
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
    'lastStand', { healPct: 0.75 }),
  legendary('chainletter', 'ringmail', 'Chain Letter',
    'Pass it on within the day, or something dreadful happens to you instead.',
    'sharesBlow', { share: 0.4 }),
  legendary('titfortat', 'pincushionvest', 'Tit for Tat',
    'Fair is fair. It has never been asked what fair means.',
    'thornsAll', { radius: 180, mult: 4 }),
  legendary('quarrymansboots', 'millstoneboots', 'Quarryman\'s Boots',
    'He only ever stamped the once. The quarry is a lake now.',
    'slamWave', { mult: 8 }),
  legendary('steppingstones', 'hobnailboots', 'Stepping Stones',
    'There is a way across. It is complaining.',
    'stompChain', { more: 3, max: 4 }),
  legendary('moonlightflit', 'debtorsshoes', 'Moonlight Flit',
    'Owes for the last three seconds. Has no intention of paying.',
    'owes', { time: 3, rest: 8 }),
  legendary('backinfiveminutes', 'absentslippers', 'Back in Five Minutes',
    'A card on the door where you were. They all go round to read it.',
    'leavesCard', { time: 3, every: 4, radius: 200, mult: 8 }),
  legendary('cindercloak', 'grasshoppercape', 'Cinder Cloak',
    'It was on fire when you found it. You have both got used to it.',
    'jumpFire', { radius: 150, duration: 5, mult: 2 }),
  legendary('longweekend', 'goosedownmantle', 'The Long Weekend',
    'Nobody can reach you until Tuesday.',
    'floatHaste', 1.5),
  legendary('ghoststory', 'bedsheetcloak', 'Ghost Story',
    'Two holes cut for the eyes. It is surprising what people will believe.',
    'ghostly', { radius: 180, time: 2 }),
  legendary('seconds', 'gannetcape', 'Seconds',
    'A gannet never stops at one.',
    'diveAgain', { mult: 3 }),

  // ------------------------------------------------------------------ trinkets
  legendary('lastloaf', 'larderkey', 'The Last Loaf',
    'Baked by somebody who knew. There is always another slice.',
    'sharedFood', { more: 2 }),
  legendary('misersknuckle', 'magpiering', 'Miser\'s Knuckle',
    'He was buried with his money. It would like to stay in touch.',
    'orbitGold', { time: 12, max: 12, radius: 80, mult: 0.8 }),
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
