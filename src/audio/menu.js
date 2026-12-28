// The sounds of the camp and of everything else that is pressed, as data (sounds.js says what the numbers are), and which of
// them goes with what. A press is answered at once; what came of it is heard when it has happened, whichever way it was asked for.

export const MENU = {
  press: { level: 0.1, max: 2, vary: 0.05, layers: [ // a wooden latch
    { hz: [520, 410], decay: 0.06 }, { hz: 1340, decay: 0.03, level: 0.5 }, { hz: 1900, q: 0.9, decay: 0.018, level: 0.7 }, { hz: 700, at: 0.045, decay: 0.03, level: 0.35 },
  ] },
  page: { level: 0.1, max: 2, vary: 0.1, layers: [ // a page, turned
    { hz: [1500, 3600], q: 0.8, decay: 0.2, attack: 0.05 }, { hz: [3800, 2100], q: 1.1, decay: 0.12, attack: 0.02, at: 0.12, level: 0.6 }, { hz: 480, at: 0.2, decay: 0.05, level: 0.18 },
  ] },
  refuse: { level: 0.14, max: 1, vary: 0.03, layers: [ // knuckles, on a door nobody is going to open
    { hz: [240, 190], decay: 0.1 }, { hz: 610, decay: 0.05, level: 0.6 }, { hz: 900, q: 0.8, decay: 0.03, level: 0.5 },
    { hz: [215, 170], at: 0.12, decay: 0.12 }, { hz: 540, at: 0.12, decay: 0.06, level: 0.6 }, { hz: 850, q: 0.8, at: 0.12, decay: 0.03, level: 0.5 },
  ] },
  wear: { level: 0.15, max: 1, layers: [ // cloth, leather, and a buckle finding its hole
    { hz: [700, 1500], q: 0.7, decay: 0.2, attack: 0.05, level: 0.8 }, { hz: [330, 260], at: 0.12, decay: 0.09, level: 0.5 },
    { hz: 2650, at: 0.19, decay: 0.12, level: 0.5 }, { hz: 4180, at: 0.19, decay: 0.07, level: 0.35 }, { hz: 2300, at: 0.27, decay: 0.05, level: 0.3 },
  ] },
  coins: { level: 0.15, max: 1, layers: [ // several, from one hand to another
    { hz: 2380, decay: 0.16, strikes: 7, over: 0.24, stray: 0.16, level: 0.8 }, { hz: 3720, decay: 0.12, strikes: 7, over: 0.24, stray: 0.16, level: 0.6 },
    { hz: 5600, decay: 0.05, strikes: 7, over: 0.24, stray: 0.1, level: 0.3 }, { hz: 420, at: 0.24, decay: 0.07, level: 0.35 },
  ] },
  learn: { level: 0.14, max: 1, vary: 0, layers: [784, 988, 1175].flatMap((hz, i) => [ // three small bells, and something has gone in
    { hz, at: i * 0.085, decay: 0.7 }, { hz: hz * 2.76, at: i * 0.085, decay: 0.22, level: 0.25 },
  ]) },
  setoff: { level: 0.24, max: 1, vary: 0, layers: [ // a hand bell, a drum, and the door
    ...[0, 0.17].flatMap((at) => [{ hz: 1047, at, decay: 0.8, level: 0.6 }, { hz: 1253, at, decay: 0.5, level: 0.25 }, { hz: 2790, at, decay: 0.3, level: 0.3 }]),
    { hz: [150, 70], at: 0.36, decay: 0.32 }, { hz: [340, 210], at: 0.36, decay: 0.12, level: 0.6 }, { hz: 640, q: 0.7, at: 0.36, decay: 0.06, level: 0.5 },
  ] },
};

const SETS_OFF = ['start-mission', 'again', 'restart'];

/**
 * What a button sounds like.
 * @param {{action?:string, tab?:string, side?:string, class?:string}} data  what it says about itself (its data-* attributes)
 * @param {boolean} off  the game is going to refuse
 */
export function pressed({ action, tab, side, class: hero }, off = false) {
  if (off) return 'refuse';
  if (action === 'mute') return null; // the volume has a sound of its own
  if (SETS_OFF.includes(action)) return 'setoff';
  return tab || side || (hero && !action) || (action && action.startsWith('pick-')) ? 'page' : 'press';
}

/** What a change to the save sounds like: money, something put on or taken off, something learned; or null. */
export function changed(before, after) {
  const differs = (key) => Object.keys(after.characters).some((id) => JSON.stringify(after.characters[id][key]) !== JSON.stringify((before.characters[id] || {})[key]));
  if (after.gold !== before.gold) return 'coins';
  return differs('equipped') ? 'wear' : differs('talents') ? 'learn' : null;
}
