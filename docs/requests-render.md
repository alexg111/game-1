# Requests from the renderer

Everything first asked for here was decided by the lead on 25 December and is in `src/shared/contracts.js` or in
the data: `EnemyView.scale`, `shield`, `champion` and `aim`, `HudView.level`, `SPAWN_TIME`, the `'hazard'` area
kind and where it lies, written positions for pickups, areas and events, projectile kinds as base ids (the look
comes from the item's family) with `'wave'` for the shockwave perk, names from `src/data`, a target box that
matches the brute's art, the pile's clock, and `npm test`. The renderer uses all of them, and the closed gate's
missing top is now drawn (a ward).

Three small things are left: two optional additions to the contract, and a note for the mission. (The closed
gate's wall is now as thick as the gate is drawn.) None blocks anything: each says what is in place today.

## Contract changes (both optional)

1. **Say on the event that it was the champion, or an elite, that died.** `FX.KILL` carries the enemy type and
   nothing else, so the champion falls apart like any other of its kind. `champion: true` and `elite: <mod>` on
   the event (the horde side already has both in `DeathInfo`) would let its end be as loud as its entrance.
   *Today:* an ordinary death, followed by the gate opening.

2. **An event when a shield breaks.** The renderer notices `EnemyView.shield` turn false and throws the pieces
   itself, which works. Sound, when it comes, will want an event (`FX.SHIELD_BREAK`, at the shield).
   *Today:* no event; `FX.DEFLECT` already marks every hit a shield turns away.

## Not the contract, but the same conversation

3. **Low ledges and a tall champion.** A brute is drawn 166 px tall and the champion, at 1.4 times the size,
   232 px. The first mission's slay zone has ledges 120 and 240 px above the ground: every brute passes through
   the lower ones at chest height (as before), and the champion's crown now clips the 240 px ones too. The
   body the simulation moves is much shorter (78 px, 109 for the champion), so nothing is wrong there; it only
   looks odd. Either keep ledges out of a giant's path, raise them, or leave it be.
