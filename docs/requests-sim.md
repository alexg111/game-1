# Requests from the simulation

The nine contract changes first asked for here were decided by the lead on 25 December and are in
`src/shared/contracts.js`; the simulation uses all of them (`EnemyView.scale`, `shield`, `champion` and `aim`,
`HudView.level`, `DeathInfo.element`, `power` and `champion`, the `'hazard'` area kind, `HeroStats.slamPower`,
`SPAWN_TIME`, and the wording on `objective.targetHp`, platforms and `FxEvent.r`).

The mission's length and the four wordings asked for afterwards (the 'wave' projectile kind, where the slay champion appears, a killed burster's 'fuse', where a hazard lies) were settled the same day and are in the contract.

After the horde was thinned, pacing (`src/game/pacing.js`), the drop chances and the lead's documents were reset to the smaller run; nothing is open.

## Not the contract, but the integrator should know

- **What a first mission pays.** Sixteen bot runs of `barrowfields-1` with the game's starting Fletcher and drop
  roller, after the thinning: 375 to 533 kills (median 456), 2,556 to 3,907 gold rolled (median 2,991), 2,131
  to 3,064 gold collected (median 2,606), 2,850 to 4,241 XP (median 3,307), 6 to 17 items (median 10; about 12 since gear was raised to 1 common enemy in 80), 2 to 10
  elites (median 4), an average Fervor step of 3.9. Deaths that paid, by kind, medians: rusher 302, shooter
  65.5, flyer 45.5, burster 33, brute 14.5 (the champion is one of them), spawner 5.
- **Elites at 1 in 80.** With the thinner horde that is 2 to 10 a run, median 4, and the bot kills all of them.
- **The horde state is large.** About 285 bytes an enemy as JSON: 10 KB at the solo cap of 36, 26 KB at the
  four-hero cap of 90. Nothing is packed or rounded yet; it does not matter on the loopback link.
- **Mission tables.** `src/data/missions/index.js` exports the same table as `missions` (what `src/main.js`
  imports) and as `MISSIONS`, plus `MISSION_ORDER`.
- **`abandon()` in co-op.** A hero side that abandons publishes itself as out of the fight, so in solo the
  horde side ends the mission as failed too. With several heroes the others play on; nothing yet tells them a
  hero has left rather than fallen.
- **A stand-in for a person.** `handicapBot(botInput)` in `src/sim/testkit.js` wraps the bot so that it learns
  of anything new a quarter of a second late and holds fire for 40% of every second. `decisions-sim.md`, 2, has
  what it measures.
