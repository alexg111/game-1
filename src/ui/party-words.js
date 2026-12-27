// What the screens say about playing together. The rest of their words are in words.js.

import { className } from './words.js';

const The = (classId) => `The ${className(classId)}`;

export const PARTY = Object.freeze({
  open: 'Play together',
  title: 'Play together',
  pitch: 'Up to four can go, each on their own screen. Everybody keeps what they find, so there is nothing to argue about.',
  start: 'Start a party',
  or: 'or',
  code: 'A friend\'s code',
  join: 'Join',
  notACode: 'A code is five letters, and none of them is a vowel.',
  full: 'That party has four in it already, which is as many as fit.',
  elsewhere: 'You are in that party in another window. One of you is enough.',

  inIt: 'The party',
  how: 'Read them the code, or send them the link.',
  invite: 'Send the link',
  copied: 'Link copied. Send it to somebody you can rely on, or whoever is about.',
  notCopied: 'The browser would not copy it. The address of this page is the link.',
  message: 'Cursed bells are waking the dead. Bring something heavy.',
  you: 'You',
  out: 'Out there',
  seat: 'Nobody yet',
  leave: 'Leave the party',
  done: 'Done',
  calling: 'Calling...',
  alone: 'Nobody else is here yet.',
  ready: 'When one of you sets off, everybody goes.',
  theyAreOut: 'They are out. You can catch them up.',
  down: 'The line is down. Trying again.',
  stranger: 'Somebody here has another version of the game. Reload the page, all of you.',
  offAgain: 'The others are off again. Press Again, and you go with them.',
  invited: (code) => `You are in party ${code}. Press Play and meet them in the camp.`,

  joinThem: 'Join them',
  others: 'The others are out there now.',
  came: (classId) => `${The(classId)} is with you.`,
  went: (classId) => `${The(classId)} has gone.`,
  cutOff: 'The line is down. You have this lot to yourself for now.',
  back: 'The line is back, and so are they.',
  outOfTurn: (tier) => `It counts. The bell is still up at tier ${tier}, though, and tiers open in order.`,
});

/** The pause screen, when there is no pausing. */
export const TOGETHER = Object.freeze({
  title: 'Still going',
  line: 'There is no pausing with company. Do be quick.',
  resume: 'Carry on',
  leave: 'Leave',
  leaveNote: 'The others go on without you. What you picked up is yours to keep. There is no mission chest for leaving early.',
});
