# Requests from the simulation

Changes the simulation would like in `src/shared/contracts.js`, biggest first. Nothing here blocks the build:
each item says what is in place today. Two notes for whoever integrates follow at the end.

## Contract changes

1. **A size for enemies.** Add to `EnemyView`:
   `@property {number} scale  drawn size relative to normal; 1 for ordinary enemies`.
   The copies a splitting elite leaves are 0.7 of normal size (their hit boxes already are). The renderer asks
   for the same field to draw champions larger.
   *Today:* the horde state carries `scale` on every enemy; `view()` leaves it out because the contract does not
   list it. Adding it to the view is one line in `src/sim/hero-view.js`.

2. **Whether a shield is up.** Add to `EnemyView`:
   `@property {boolean} shield  true while a shielded elite's shield is still up`.
   A shielded elite blocks hits from the front until it is shoved or hit from behind, and nothing in the view
   says which state it is in.
   *Today:* the horde state carries `shield`; the hero side uses it to show `FX.DEFLECT` instead of `FX.HIT`
   when a shot glances off, and `view()` leaves it out. The bot guesses: shielded, unhurt and facing me.

3. **Which enemy is the champion.** Add to `EnemyView`: `@property {boolean} champion`, or to
   `HudView.objective`: `targetId:number|null`.
   *Today:* nothing marks it. The bot finds it as the enemy of type `objective.target` whose `hp` equals
   `objective.targetHp`, which is right once it has been hurt and a guess before.

4. **Say when `objective.targetHp` is null.** Replace the end of the `objective` line with:
   `target (an ENEMY value) is set for 'slay' from the start; targetHp (0..1) is null until the champion has
   appeared, then its health, then 0 once it is dead`.
   *Today:* that is what the simulation sends. It lets the HUD name the target before there is a health bar to draw.

5. **The killing blow on a death.** Add to `DeathInfo`:
   `@property {string|null} element  element of the killing blow` and `@property {boolean} champion`.
   A radiant kill leaves a healing mote, so the hero side has to know the element; the drop roller may want
   to pay more for a champion.
   *Today:* death entries carry `element` and `power` as extra fields (the drop roller receives them and can
   ignore them); `champion` is not sent.

6. **Hostile lingering areas.** Add `'hazard'` to the kinds of `ViewState.areas`, for the fire a molten elite
   leaves behind.
   *Today:* it is sent as `kind: 'telegraph'` with `element: 'fire'`, which the renderer draws as a danger circle.

7. **Where a platform is.** Add to `MissionDef.platforms`: `(x, y) is the top-left corner`.
   *Today:* `src/sim/level.js` and `src/data/missions/barrowfields-1.js` assume exactly that.

8. **What `FxEvent.r` means on `FX.HEAVY`.** Add: `for 'heavy': how far the weapon reaches (a bolt's length,
   otherwise its blast radius)`.
   *Today:* the simulation sends that; a bolt has no other way to say how long its line is, and its direction
   is the hero's `aim`.

9. **If `HeroStats.slamPower` is added** (the game task asks for it): the simulation will multiply the slam
   blast and the shockwave by it, in `slamLanding` (`src/sim/hero-side.js`) and `sendWave`
   (`src/sim/hero-attacks.js`). *Today:* both use `primary.damage` and tuning only.

## Not the contract, but the integrator should know

- **`npm test` does not run on this Node.** `node --test test/` fails on Node 22.24 ("Cannot find module
  .../test"). `node --test "test/*.test.js"` runs every unit suite and leaves `test/e2e` alone. A bare
  `node --test` would also run every `.js` file under `test/`, the Playwright ones included.
- **`botInput(view, stats)`.** The second argument is optional. `src/main.js` calls `botInput(run.view)`,
  which is right for a bow. For a thrown weapon pass the hero's stats, or the bot aims without allowing for
  the drop and falls short (a Reaver bot then loses most runs).
- **What a first mission pays.** Sixteen bot runs of `barrowfields-1` with the starting Fletcher and the
  default drop roller: 670 to 934 kills, 2,600 to 4,750 gold collected, 4,000 to 6,300 XP, in 4.4 to 6.9
  minutes. `src/game/pacing.js` assumes 1,500 gold and 1,700 XP.
- **Both mission tables.** `src/data/missions/index.js` exports the same table as `missions` (what
  `src/main.js` imports) and `MISSIONS`, plus `MISSION_ORDER`.
