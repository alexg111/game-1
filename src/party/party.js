// A party: who is in the room, what they are out on, and which of their devices runs the horde. It speaks to the relay
// (relay/room.js has what is said) over a line that somebody else dials, and to the game through play(), which gives main.js a
// session like any other. No browser and no clock in here: line.js has the socket, and the tests have a line of their own.
//
// Nobody leads. Whoever sets off first runs the horde, and the relay says who does after them. Whoever cannot hear the relay
// carries on alone from where they are, with a horde to themselves, and follows the others again when the line is back.

import { BASE_BY_ID } from '../data/items.js';
import { CLASS_IDS } from '../data/classes.js';
import { createNetHub } from '../link/net.js';
import { MAX_LEVEL } from '../shared/scaling.js';
import { clamp } from '../shared/math.js';
import { createPartySession } from '../sim/party.js';
import { MUST_ARRIVE } from '../sim/rolling.js';

const PING_MS = 5000; // after this long without a word from the relay it is asked for one,
const DEAD_MS = 12000; // and after this long the line is taken to be dead;
const PING_OUT_MS = 1000; // out on a run with others, who only stop talking while they paint, it takes a good deal less
const DEAD_OUT_MS = 3000;
const CALL_MS = 10000; // how long a call may take to go through
const WAIT_MS = 10000; // how long the horde waits for whoever is on the way
const CLAIM_MS = 1000; // between one "I am in this run" and the next, until the relay has it
const REDIAL_MS = [300, 1000, 2000, 4000, 8000];
const HELD_MS = 10000; // a line that has held this long was a good one, and the next is called without a pause again
const FULL = 4001; // why the relay ends a line: relay/room.js has 4000 as well, for a seat that is taken by the same player on another
const ELSEWHERE = 4000;
const ID = 8; // letters of a member's id, in front of whatever they say
const NOBODY = Object.freeze({ all: [], in: [], run: null, host: null });
const LOOKS = ['primary', 'heavy', 'helm', 'armor', 'boots', 'cloak'];

/** What a member says of their hero, for the others' camp: nothing in it is believed that this game does not know. Null if it is none. */
function cleanCard(card) {
  if (card === null || typeof card !== 'object' || !CLASS_IDS.includes(card.classId)) return null;
  const look = Object.fromEntries(LOOKS.map((slot) => [slot, card.look && typeof card.look[slot] === 'string' && Object.hasOwn(BASE_BY_ID, card.look[slot]) ? card.look[slot] : null]));
  return { classId: card.classId, level: clamp(Math.floor(Number(card.level)) || 1, 1, MAX_LEVEL), look, version: typeof card.version === 'string' ? card.version.slice(0, 20) : '' };
}

function parse(text) {
  try { return JSON.parse(text); } catch { return null; }
}

/**
 * @param {Object} options
 * @param {string} options.me      this device's id: eight letters or digits, the same for as long as the page is open
 * @param {string} options.version what this game is made of: only the same can play together
 * @param {(code: string, me: string, on: {opened: Function, heard: (text: string) => void, ended: (why: number) => void}) => {send: (text: string) => void, hangUp: () => void}} options.dial
 * @param {() => number} options.clock  in ms
 * @param {() => string} options.word   a short word that is new every time
 * @param {() => void} [options.changed]  called whenever there is something new to show
 */
export function createParty({ me, version, dial, clock, word: newWord, changed = () => {} }) {
  let code = null;
  let state = 'off'; // 'calling' | 'up' | 'down' (and calling again) | 'full' | 'elsewhere'
  let line = null;
  let calls = 0; // that have come to nothing, one after another
  let upAt = 0;
  let calledAt = 0;
  let heardAt = 0;
  let askedAt = 0;
  let claimedAt = 0;
  let word = NOBODY; // the relay's last
  let mine = null; // my card, as it is sent
  const cards = new Map(); // id -> card
  let trip = null; // the run this device is on: { text, info, hub, ready, known }
  let awake = true;
  const coming = new Map(); // id -> the tag of the run they have said they are on the way to

  const up = () => state === 'up';
  const say = (text) => { if (up() && line) line.send(text); };
  const showCard = () => { if (mine) say(`:${mine}`); };
  /** What the relay says the party is out on, if this device can go there: { mission, tier, level, seed, tag }, or null. */
  function readRun() {
    const info = word.run === null ? null : parse(word.run);
    return info && info.version === version && typeof info.mission === 'string' && Number.isInteger(info.seed) && typeof info.tag === 'string' ? info : null;
  }

  function call() {
    calledAt = clock();
    let mineStill = true; // an old line may have a last word yet
    const on = (fn) => (value) => { if (mineStill) fn(value); };
    const now = dial(code, me, {
      opened: on(() => { state = 'up'; upAt = heardAt = clock(); showCard(); say('?'); changed(); }),
      heard: on(hear),
      ended: on((why) => { mineStill = false; line = null; lost(why); }),
    });
    if (mineStill) line = { send: now.send, hangUp() { mineStill = false; now.hangUp(); } };
  }

  /** The line is gone. Why, if the relay ended it. */
  function lost(why = 0) {
    if (line) line.hangUp();
    line = null;
    calledAt = clock();
    calls = up() && clock() - upAt > HELD_MS ? 1 : calls + 1;
    if (why === FULL || why === ELSEWHERE) {
      state = why === FULL ? 'full' : 'elsewhere';
      word = NOBODY;
      cards.clear();
    } else if (state !== 'calling' || calls > 2) state = 'down';
    changed();
  }

  function hear(text) {
    heardAt = clock();
    if (text[0] === '{') { hearWord(parse(text)); return; }
    const from = text.slice(0, ID);
    if (text[ID] === '=') { if (trip && text.startsWith(trip.info.tag, ID + 1)) trip.hub.receive(from, text.slice(ID + 1 + trip.info.tag.length)); return; }
    if (text[ID] === '?') { showCard(); return; } // somebody has just come in, and would like to know who we are
    if (text[ID] === '!') { coming.set(from, text.slice(ID + 1)); return; }
    if (text[ID] !== ':') return;
    cards.set(from, cleanCard(parse(text.slice(ID + 1))));
    changed();
  }

  function hearWord(next) {
    if (!next || !Array.isArray(next.all) || !Array.isArray(next.in)) return;
    const was = word;
    if (trip && next.host !== was.host) trip.hub.flush(); // the last of the old host's: everybody has the same of it
    word = next;
    for (const id of cards.keys()) if (!word.all.includes(id)) cards.delete(id);
    if (trip) {
      for (const id of was.in) if (id !== me && !word.in.includes(id)) trip.hub.drop(id);
      if (word.run === trip.text) trip.known = true;
      else if (readRun() && !trip.known) { // somebody else has set off a moment before: theirs it is
        trip = null;
        setOff();
      }
    }
    changed();
  }

  function claim() {
    claimedAt = clock();
    say(JSON.stringify({ in: trip.text }));
  }

  /**
   * Be off: with the others if they are out already, or else somewhere new, and then they come along. The mission is not there yet:
   * the caller paints it, and then calls play().
   * @param {{mission:string, tier:number, level:number, seed:number}} [where]  level: whoever sets off; a harder tier goes by it, for everybody
   */
  function setOff(where) {
    const theirs = readRun();
    if (!theirs && !where) return null;
    const info = theirs || { ...where, tag: newWord(), version };
    const text = theirs ? word.run : JSON.stringify(info);
    trip = {
      text, info, known: theirs !== null,
      ready: theirs === null, // to run the horde, should it come to that: not before it has been heard of
      hub: createNetHub({ mustArrive: MUST_ARRIVE, send: (states) => { if (word.all.length > 1) say(`=${info.tag}${states}`); }, runsHorde: (from) => word.host === from }),
    };
    if (theirs) say(`!${info.tag}`);
    else claim();
    return trip;
  }

  /** Is anybody still on the way? Their device is painting; the first sign of them is their hero. */
  const waitedFor = (here) => word.all.some((id) => id !== me && coming.get(id) === here.info.tag && !here.hub.hears(id));

  /** Does the horde run on this device? As the relay says; and whoever cannot hear it, or is out on a run of their own, has their own. */
  const runsHorde = () => !up() || word.run !== trip.text || word.host === me;

  return {
    get code() { return code; },
    /** 'off' | 'calling' | 'up' | 'down' | 'full' | 'elsewhere' */
    get state() { return state; },
    /** Everybody in the room, longest there first: { id, me, card, out }. A card is null until it has arrived. */
    get members() {
      return word.all.map((id) => ({ id, me: id === me, card: id === me ? cleanCard(parse(mine)) : cards.get(id) || null, out: word.in.includes(id) }));
    },
    /** What the others are out on, for whoever could join them: { mission, tier, level, seed, tag }, or null. */
    get out() { return readRun(); },
    /** Is there somebody here with another version of the game? */
    get stranger() { return [...cards.values()].some((card) => card && card.version !== version); },
    /** The run this device is on, or null. */
    get trip() { return trip; },

    /** Go to a room, or start one: they are the same thing. */
    join(to) {
      if (to === code && line) return;
      this.leave();
      code = to;
      state = 'calling';
      call();
      changed();
    },
    leave() {
      if (line) line.hangUp();
      line = null;
      calls = 0;
      code = null;
      state = 'off';
      word = NOBODY;
      cards.clear();
      changed();
    },
    /** What the others are to see of this device's hero in their camp: { classId, level, look }. */
    show(card) {
      const text = JSON.stringify(card !== null && typeof card === 'object' ? { ...card, version } : card);
      if (text === mine) return;
      mine = text;
      showCard();
    },
    setOff,
    /** The run, once it is painted: a session (sim/session.js) for one hero, with the others in it. */
    play({ mission, stats, dropRoller }) {
      const here = trip;
      here.known = true; // from here on it is not swapped for anybody else's
      const since = clock();
      let begun = false;
      const session = createPartySession({ mission, hero: { id: `${me}${newWord()}`, stats }, hub: here.hub, dropRoller, seed: here.info.seed });
      const side = session.hero(session.heroIds[0]);
      return {
        step(inputs, dt) {
          const mine = trip === here ? runsHorde() : true;
          begun ||= !mine || clock() - since > WAIT_MS || !waitedFor(here); // the first of them does not start without the others
          session.runHorde(mine && begun);
          session.step(inputs, dt);
          here.ready ||= side.horde() !== null;
        },
        hero: session.hero,
        get horde() { return session.horde; },
        heroIds: session.heroIds,
      };
    },
    /** This device's part in the run is over, whatever the others do. */
    comeBack() {
      if (!trip) return;
      trip = null;
      say('{"in":null}');
    },
    /** The page is hidden, and will not get to do anything for a while; or it is back. */
    awake(on) {
      awake = on;
      if (!on) { if (trip) say('{"in":null}'); return; }
      if (line && clock() - heardAt > DEAD_OUT_MS) { lost(); calledAt = -Infinity; } // whatever the line says, it has slept through this
    },
    /** Once a frame. */
    tick() {
      if (state === 'off' || state === 'full' || state === 'elsewhere') return;
      const now = clock();
      if (!line) { if (now - calledAt >= REDIAL_MS[Math.min(calls, REDIAL_MS.length) - 1]) call(); return; }
      if (!up()) { if (now - calledAt > CALL_MS) lost(); return; }
      const silent = now - heardAt;
      const out = trip !== null && word.in.some((id) => id !== me);
      if (silent > (out ? DEAD_OUT_MS : DEAD_MS)) { lost(); return; }
      const patience = out ? PING_OUT_MS : PING_MS;
      if (silent > patience && now - askedAt > patience) { askedAt = now; say('ping'); }
      if (trip && awake && !word.in.includes(me) && (word.run === null || (word.run === trip.text && trip.ready)) && now - claimedAt > CLAIM_MS) claim();
    },
  };
}
