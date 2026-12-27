// One room of the relay: who is in it, passing on what they say to each other, and the one thing somebody has to have the last
// word on, which is who runs the horde. It knows nothing about the game, and keeps nothing: when a room has lost its memory,
// whoever is in a run says so again. No browser, no server, no clock: relay/worker.js runs it at Cloudflare, tools/relay.js on
// this machine, and the tests by hand.
//
// A text that starts with "{" is for the relay. There is one: {"in": run}, "I am in this run", or {"in": null}, "I am in none".
// The first to name a run starts it and is its host. Anything else is passed on to everybody else, with the sender's id (eight
// letters) in front. The relay itself says one thing, whenever any of it changes, and it is always the whole of it:
//   {"all": [ids in the room], "in": [ids in the run, longest in it first], "run": what they are out on, "host": id}

/** Where a room is called: its code, and who is calling. */
export const PATH = /^\/room\/([A-Z]{5})\/([a-z0-9]{8})$/;
export const SEATS = 4;
export const QUIET_MS = 2000; // in a run everybody speaks fifteen times a second: after this long somebody's phone has gone to sleep
export const MAX_TEXT = 65536;
const MAX_RUN = 300;
const PER_MS = 0.15; // messages: 150 a second, so that somebody whose page has run wild does not take the others with it,
const BURST = 300; // and this many at once

export function createRoom() {
  const members = new Map(); // id -> { socket, heard, credit }
  let inRun = []; // ids
  let run = null;
  let host = null;

  function send(member, text) {
    try { member.socket.send(text); } catch { /* the line is down; its end is on its way */ }
  }
  function tell() {
    const word = JSON.stringify({ all: [...members.keys()], in: inRun, run, host });
    for (const member of members.values()) send(member, word);
  }
  function outOfRun(ids) {
    inRun = inRun.filter((id) => !ids.includes(id));
    if (!inRun.includes(host)) host = inRun[0] || null;
    if (host === null) run = null;
  }

  /** "I am in this run", or in none. */
  function claim(id, text) {
    let said;
    try { said = JSON.parse(text).in; } catch { return; }
    if (said === null) outOfRun([id]);
    else if (typeof said !== 'string' || said.length > MAX_RUN) return;
    else {
      if (run === null) { run = said; host = id; }
      if (run === said && !inRun.includes(id)) inRun.push(id);
    }
    tell(); // also to whoever has just set off on a run of their own while there is one already
  }

  /** Is there a seat for this one: their own, or a free one? */
  const hasSeat = (id) => members.has(id) || members.size < SEATS;

  return {
    hasSeat,
    /** The room has slept, and these [id, socket] are still on the line: they are back before anybody is told anything. */
    restore(lines, now) {
      for (const [id, socket] of lines) members.set(id, { socket, heard: now, credit: BURST });
      tell();
    },
    /** Somebody comes in, or comes back. @returns {boolean} false when the room is full */
    enter(id, socket, now) {
      const before = members.get(id);
      if (!hasSeat(id)) return false;
      members.set(id, { socket, heard: now, credit: BURST });
      if (before) before.socket.close(4000, 'on another line');
      tell();
      return true;
    },

    hear(id, text, now) {
      const member = members.get(id);
      if (!member || typeof text !== 'string' || text === '' || text.length > MAX_TEXT) return;
      member.credit = Math.min(BURST, member.credit + (now - member.heard) * PER_MS);
      member.heard = now;
      if (member.credit < 1) return;
      member.credit -= 1;
      if (text[0] === '{') claim(id, text);
      else for (const [other, to] of members) if (other !== id) send(to, id + text);
      if (!inRun.includes(id)) return;
      const quiet = inRun.filter((other) => now - members.get(other).heard > QUIET_MS);
      if (quiet.length > 0) { outOfRun(quiet); tell(); }
    },

    /** A line has ended. The end of an old line of somebody who is on a new one means nothing. */
    leave(id, socket) {
      const member = members.get(id);
      if (!member || member.socket !== socket) return;
      members.delete(id);
      outOfRun([id]);
      tell();
    },
  };
}
