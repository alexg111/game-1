// Talent trees. Each class has three branches of five talents. The first four take up to three ranks; the
// fifth is a one-rank capstone that changes how the class plays. A talent needs at least one rank in the one
// before it. A full branch costs 13 points; a level-30 character has 29.
//
// mods are modifiers on HeroStats or WeaponSpec fields (see game/modifiers.js). `value` is per rank: three
// ranks give three times as much. Capstones grant a HeroPerks behaviour with the 'perk' operation.
// The plain effect text is generated from the mods (game/progression.js describeTalent); `flavor` is the narrator.

import { CLASS } from '../shared/contracts.js';

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
};

const talent = (id, name, flavor, mods) => ({ id, name, flavor, maxRank: 3, mods });
const capstone = (id, name, flavor, mods) => ({ id, name, flavor, maxRank: 1, mods });

/**
 * @typedef {Object} Talent
 * @property {string} id
 * @property {string} name
 * @property {string} flavor
 * @property {number} maxRank
 * @property {{stat:string, op:string, value:*}[]} mods  value is per rank
 */

/**
 * Branches by class id. The table has no prototype, so only real class ids find anything in it.
 * @type {Object<string, {id:string, name:string, theme:string, talents:Talent[]}[]>}
 */
export const TALENT_TREES = deepFreeze(Object.assign(Object.create(null), {
  [CLASS.FLETCHER]: [
    {
      id: 'volley', name: 'Volley', theme: 'Extra arrows and wider spreads.',
      talents: [
        talent('restlessFingers', 'Restless Fingers',
          'Nock, loose, repeat. Thinking about it only slows things down.',
          [{ stat: 'attackSpeed', op: 'pct', value: 0.05 }]),
        talent('oneForLuck', 'One for Luck',
          'An extra arrow on the string. It takes a moment longer to find room for it.',
          [{ stat: 'primary.count', op: 'add', value: 1 }, { stat: 'primary.spread', op: 'add', value: 6 }, { stat: 'attackSpeed', op: 'pct', value: -0.08 }]),
        talent('borrowedQuivers', 'Borrowed Quivers',
          'The arrows for a Volley have to come from somewhere. Best not to say where.',
          [{ stat: 'abilityGain', op: 'add', value: 0.08 }, { stat: 'ability.duration', op: 'add', value: 0.25 }]),
        talent('nearEnough', 'Near Enough',
          'Fatter arrowheads. Aiming becomes more of a suggestion.',
          [{ stat: 'primary.size', op: 'pct', value: 0.15 }, { stat: 'primary.damage', op: 'pct', value: 0.04 }]),
        capstone('splittingHairs', 'Splitting Hairs',
          'An arrow that hits something becomes three arrows. Nobody has explained this to the arrows.',
          [{ stat: 'perks.splitOnHit', op: 'perk', value: 2 }]),
      ],
    },
    {
      id: 'deadeye', name: 'Deadeye', theme: 'Critical hits and charged shots.',
      talents: [
        talent('squint', 'Squint',
          'One eye closed. It helps more than it should.',
          [{ stat: 'critChance', op: 'add', value: 0.04 }]),
        talent('holdYourBreath', 'Hold Your Breath',
          'A steadier draw, and a quicker one for bows that need holding.',
          [{ stat: 'primary.damage', op: 'pct', value: 0.04 }, { stat: 'primary.chargeTime', op: 'rate', value: 0.1 }]),
        talent('whereItHurts', 'Where It Hurts',
          'Everything has a soft spot. Some have several.',
          [{ stat: 'critMult', op: 'add', value: 0.15 }]),
        talent('bigGame', 'Big Game',
          'The large ones are easier to hit. They are also the ones worth hitting.',
          [{ stat: 'dmgVsElite', op: 'add', value: 0.08 }, { stat: 'dmgVsSpawner', op: 'add', value: 0.08 }]),
        capstone('straightThrough', 'Straight Through the Lot',
          'A critical hit keeps going until it runs out of things to go through.',
          [{ stat: 'perks.critPierce', op: 'perk', value: true }, { stat: 'critMult', op: 'add', value: 0.5 }]),
      ],
    },
    {
      id: 'skirmisher', name: 'Skirmisher', theme: 'Dodges, air control and speed.',
      talents: [
        talent('neverStill', 'Never Still',
          'Standing about is how people get hit.',
          [{ stat: 'moveSpeed', op: 'pct', value: 0.03 }]),
        talent('hardToHitTwice', 'Hard to Hit Twice',
          'The first dodge is instinct. The second is practice.',
          [{ stat: 'dodgeCooldown', op: 'rate', value: 0.08 }]),
        talent('topOfTheBounce', 'Top of the Bounce',
          'Things look smaller from up here. They are also easier to shoot.',
          [{ stat: 'dmgAirborne', op: 'add', value: 0.08 }]),
        talent('springyKnees', 'Springy Knees',
          'Higher jumps, and longer arms for whatever is lying about on the way down.',
          [{ stat: 'jumpSpeed', op: 'pct', value: 0.03 }, { stat: 'pickupRadius', op: 'pct', value: 0.1 }]),
        capstone('partingShots', 'Parting Shots',
          'Every dodge looses eight arrows in a ring. Nobody asked which way you were facing.',
          [{ stat: 'perks.dodgeBurst', op: 'perk', value: 8 }]),
      ],
    },
  ],

  [CLASS.REAVER]: [
    {
      id: 'butcher', name: 'Butcher', theme: 'Bigger axes that pierce more.',
      talents: [
        talent('backIntoIt', 'Put Your Back Into It',
          'The same throw, with more of you behind it.',
          [{ stat: 'primary.damage', op: 'pct', value: 0.05 }]),
        talent('widerIsBetter', 'Wider Is Better',
          'A broader blade misses less. That is the whole idea.',
          [{ stat: 'primary.size', op: 'pct', value: 0.12 }, { stat: 'primary.knockback', op: 'pct', value: 0.1 }]),
        talent('andTheNextOne', 'And the Next One',
          'An axe that stops at the first thing it meets is not really trying.',
          [{ stat: 'primary.pierce', op: 'add', value: 1 }]),
        talent('longThrow', 'Long Throw',
          'Further than seems polite.',
          [{ stat: 'primary.life', op: 'pct', value: 0.1 }, { stat: 'primary.speed', op: 'pct', value: 0.05 }]),
        capstone('manyHappyReturns', 'Many Happy Returns',
          'Thrown axes come back, hitting again on the way. Catching them is your business.',
          [{ stat: 'perks.returning', op: 'perk', value: true }]),
      ],
    },
    {
      id: 'berserk', name: 'Berserk', theme: 'Faster, and self-healing at low health.',
      talents: [
        talent('thinPatience', 'Thin Patience',
          'It does not take much. It never did.',
          [{ stat: 'attackSpeed', op: 'pct', value: 0.04 }]),
        talent('workedUpAnAppetite', 'Worked Up an Appetite',
          'All this exertion. Food seems to turn up more often.',
          [{ stat: 'foodFind', op: 'add', value: 0.12 }]),
        talent('inFullCry', 'In Full Cry',
          'Once things are going well, they go a little too well.',
          [{ stat: 'dmgHighFervor', op: 'add', value: 0.06 }, { stat: 'fervorGain', op: 'add', value: 0.04 }]),
        talent('headDown', 'Head Down',
          'The shortest way to the enemy is through whatever is in front.',
          [{ stat: 'moveSpeed', op: 'pct', value: 0.03 }]),
        capstone('lastNerve', 'Last Nerve',
          'Badly hurt, the Reaver gets quicker and starts feeling better with every kill. Doctors are baffled.',
          [{ stat: 'perks.lowHealthFrenzy', op: 'perk', value: { below: 0.35, haste: 0.6, healPct: 0.03 } }]),
      ],
    },
    {
      id: 'juggernaut', name: 'Juggernaut', theme: 'A stronger shove, slam and knockback.',
      talents: [
        talent('elbowsOut', 'Elbows Out',
          'A shove with some conviction in it, and a landing to match.',
          [{ stat: 'shoveDamage', op: 'pct', value: 0.4 }, { stat: 'shoveKnockback', op: 'pct', value: 0.1 },
            { stat: 'slamPower', op: 'add', value: 0.15 }]),
        talent('builtLikeAGatehouse', 'Built Like a Gatehouse',
          'Broad, solid, and not obviously designed to move.',
          [{ stat: 'maxHealth', op: 'pct', value: 0.06 }]),
        talent('sendThemHome', 'Send Them Home',
          'What an axe hits goes a good deal further back than it came.',
          [{ stat: 'primary.knockback', op: 'pct', value: 0.2 }, { stat: 'primary.damage', op: 'pct', value: 0.03 }]),
        talent('notMoving', 'Not Moving',
          'Hits land. They just do not seem to matter as much.',
          [{ stat: 'damageReduction', op: 'add', value: 0.02 }]),
        capstone('mindTheFloor', 'Mind the Floor',
          'Shoves and slams send a wave along the ground. The ground was not consulted.',
          [{ stat: 'perks.shockwave', op: 'perk', value: true }]),
      ],
    },
  ],

  [CLASS.HEXER]: [
    {
      id: 'pyre', name: 'Pyre', theme: 'Burst damage and spreading fire.',
      talents: [
        talent('strongerWords', 'Stronger Words',
          'The same spells, pronounced properly.',
          [{ stat: 'primary.damage', op: 'pct', value: 0.05 }]),
        talent('roomForError', 'Room for Error',
          'A wider splash. The margins of the book were always generous.',
          [{ stat: 'primary.blastRadius', op: 'pct', value: 0.12 }, { stat: 'primary.grow', op: 'pct', value: 0.12 }]),
        talent('wrongPage', 'The Wrong Page',
          'Now and then the wrong spell comes out. It is usually a bigger one.',
          [{ stat: 'critChance', op: 'add', value: 0.03 }, { stat: 'critMult', op: 'add', value: 0.1 }]),
        talent('slowBurner', 'Slow Burner',
          'Things that catch fire near you stay interested in it.',
          [{ stat: 'primary.elementPower', op: 'pct', value: 0.15 }]),
        capstone('oneThingLeadsToAnother', 'One Thing Leads to Another',
          'What you kill goes up in flames, and so do its neighbours. Nobody could have foreseen it, except from the title.',
          [{ stat: 'perks.killBlast', op: 'perk', value: { radius: 90, mult: 0.6 } }]),
      ],
    },
    {
      id: 'tempest', name: 'Tempest', theme: 'Frost, thunder and room to breathe.',
      talents: [
        talent('nastyDraught', 'A Nasty Draught',
          'Everything you cast lets the cold in, even the hot ones.',
          [{ stat: 'primary.chill', op: 'add', value: 0.08 }]),
        talent('longWinter', 'A Long Winter',
          'Fires smoulder, ice lingers, mould settles in.',
          [{ stat: 'elementLast', op: 'add', value: 0.1 }]),
        talent('kickThemWhenCold', 'Kick Them When They Are Cold',
          'Or burning, or twitching. It is not a principled branch of magic.',
          [{ stat: 'dmgVsAiling', op: 'add', value: 0.07 }]),
        talent('headwind', 'Headwind',
          'The weather is against them. You have had a word with it.',
          [{ stat: 'primary.knockback', op: 'pct', value: 0.2 }, { stat: 'attackSpeed', op: 'pct', value: 0.03 }]),
        capstone('clapOfThunder', 'A Clap of Thunder',
          'Every few seconds a shove goes off like a thunderstorm in a cupboard. Everything around you stops to listen.',
          [{ stat: 'perks.thunderclap', op: 'perk', value: { radius: 190, mult: 0.5, stun: 1.5, every: 5 } }]),
      ],
    },
    {
      id: 'ruin', name: 'Ruin', theme: 'A stronger, quicker Cataclysm.',
      talents: [
        talent('impatientSkies', 'Impatient Skies',
          'The end of the world comes round a little sooner.',
          [{ stat: 'abilityGain', op: 'add', value: 0.1 }]),
        talent('heavierWeather', 'Heavier Weather',
          'More of it, and harder.',
          [{ stat: 'ability.power', op: 'pct', value: 0.12 }]),
        talent('oneMoreVerse', 'One More Verse',
          'The incantation has a second page. Most people stop at the first.',
          [{ stat: 'ability.duration', op: 'add', value: 0.4 }]),
        talent('losingTheThread', 'Losing the Thread',
          'In full flow you stop reading and start making it up.',
          [{ stat: 'dmgHighFervor', op: 'add', value: 0.05 }, { stat: 'fervorGain', op: 'add', value: 0.05 }]),
        capstone('byName', 'It Knows Them by Name',
          'The sky stops guessing. Whoever it takes counts towards the next time.',
          [{ stat: 'perks.seeking', op: 'perk', value: true }]),
      ],
    },
  ],
  [CLASS.WARDEN]: [],
}));

/**
 * Every talent by id, with where it sits: `requires` is the id of the talent before it in its branch.
 * @type {Object<string, {talent:Talent, classId:string, branch:string, index:number, requires:string|null}>}
 */
export const TALENT_BY_ID = Object.freeze(Object.assign(Object.create(null), Object.fromEntries(
  Object.entries(TALENT_TREES).flatMap(([classId, branches]) => branches.flatMap((branch) => branch.talents.map((entry, index) => [
    entry.id,
    Object.freeze({ talent: entry, classId, branch: branch.id, index, requires: index === 0 ? null : branch.talents[index - 1].id }),
  ]))),
)));
