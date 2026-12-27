// The bot (bot.js) with manners: in a party it goes to whoever is down and gets them up. For automated runs.

import { sign } from '../shared/math.js';
import { botInput } from './bot.js';

const NEAR = 24; // px: close enough to somebody on the ground to stop walking

/** @param {import('../shared/contracts.js').ViewState} view @param {import('../shared/contracts.js').HeroStats} [stats] */
export function partyBot(view, stats) {
  const input = botInput(view, stats);
  const me = view.heroes.find((h) => h.id === view.me);
  if (me.down) return input;
  const [friend] = view.heroes.filter((h) => h.id !== view.me && h.down).sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x));
  if (!friend) return input;
  const dx = friend.x - me.x;
  const dy = friend.y - me.y;
  const here = view.hud.use !== null && view.hud.use.kind === 'ally';
  input.moveX = Math.abs(dx) > NEAR ? sign(dx) : 0;
  input.interact = here;
  if (here) return { ...input, jump: false, down: false, dodge: false };
  if (dy > 60) return { ...input, down: true, jump: Math.floor(view.t * 4) % 2 === 0 }; // a storey below: through the boards
  return input;
}
