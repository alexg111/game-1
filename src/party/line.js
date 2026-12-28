// The line from this page to the relay: a WebSocket, and where to call. Browser only.

import { BASES } from '../data/items.js';
import { ENEMIES, FACTIONS, SPAWNER } from '../data/enemies.js';
import { MISSIONS } from '../data/missions/index.js';
import { TIERS } from '../data/tiers.js';
import { TUNING } from '../data/tuning.js';
import { hash32 } from '../shared/rng.js';
import { enemyDamageScale, MAX_LEVEL } from '../shared/scaling.js';

/** The relay at Cloudflare (relay/worker.js). */
const RELAY = 'wss://bellbreakers-relay.bellbreakers.workers.dev';
/** A page served from this machine has a relay beside it (tools/serve.js). */
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const ADDRESS = LOCAL ? location.origin.replace(/^http/, 'ws') : RELAY;

/** Can anybody be reached at all? */
export const reachable = ADDRESS !== '' && typeof WebSocket === 'function';

/** What this game is made of, as a short word: two pages that differ in it cannot play together. Nobody has to remember to change it. */
export const version = hash32(JSON.stringify([MISSIONS, ENEMIES, FACTIONS, SPAWNER, TIERS, TUNING, BASES, enemyDamageScale(MAX_LEVEL)])).toString(36);

const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, so that no room is ever a word
/** `n` letters or digits out of `from`, that nobody could have guessed. */
function draw(n, from) {
  return Array.from(crypto.getRandomValues(new Uint32Array(n)), (r) => from[r % from.length]).join('');
}
export const newCode = () => draw(5, LETTERS);
export const newWord = (n = 4) => draw(n, 'abcdefghijklmnopqrstuvwxyz0123456789');
/** A code as somebody typed it, or found it in a link. Null if it is none. */
export function readCode(text) {
  const code = String(text || '').toUpperCase().replace(/[^A-Z]/g, '');
  return new RegExp(`^[${LETTERS}]{5}$`).test(code) ? code : null;
}

const MEMBER = 'bellbreakers.member';
/** Who this page is to the others: the same after it has been loaded again, so that it finds its seat free. */
export function memberId() {
  try { return (sessionStorage[MEMBER] ||= newWord(8)); } catch { return newWord(8); }
}

/** Call a room: see createParty in party.js. */
export function dial(code, me, { opened, heard, ended }) {
  const socket = new WebSocket(`${ADDRESS}/room/${code}/${me}`);
  socket.addEventListener('open', () => opened());
  socket.addEventListener('message', (event) => { if (typeof event.data === 'string') heard(event.data); });
  socket.addEventListener('close', (event) => ended(event.code)); // (comes after an error as well)
  return {
    send(text) { if (socket.readyState === WebSocket.OPEN) socket.send(text); },
    hangUp() { socket.close(); },
  };
}
