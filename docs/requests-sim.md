# Requests from the simulation

The nine contract changes first asked for here were decided by the lead on 25 December and are in
`src/shared/contracts.js`; the simulation uses all of them (`EnemyView.scale`, `shield`, `champion` and `aim`,
`HudView.level`, `DeathInfo.element`, `power` and `champion`, the `'hazard'` area kind, `HeroStats.slamPower`,
`SPAWN_TIME`, and the wording on `objective.targetHp`, platforms and `FxEvent.r`).

The mission's length and the four wordings asked for afterwards (the 'wave' projectile kind, where the slay champion appears, a killed burster's 'fuse', where a hazard lies) were settled the same day and are in the contract.

After the horde was thinned, pacing (`src/game/pacing.js`), the drop chances and the lead's documents were reset to the smaller run; nothing is open.

## Not the contract, but the integrator should know

- **What a first mission pays.** Thirty-two bot runs of `barrowfields-1` with the game's starting Fletcher and drop
  roller, after the second thinning: 219 to 280 kills (median 243), 1,360 to 2,216 gold rolled (median 1,857), 1,036
  to 1,947 gold collected (median 1,503), 1,497 to 2,374 XP (median 2,014), 5 to 17 items (median 11), 0 to 7
  elites (median 2), an average Fervor step of 3.5. Deaths that paid, by kind, medians: rusher 155, shooter
  36.5, flyer 24, burster 16.5, brute 7 (the champion is one of them), spawner 5.
- **Elites at 1 in 80.** With the thinner horde that is 0 to 7 a run, median 2, and the bot kills all of them.
- **The horde state is large.** About 285 bytes an enemy as JSON: 6 KB at the solo cap of 20, 14 KB at the
  four-hero cap of 50. Nothing is packed or rounded yet; it does not matter on the loopback link.
- **Mission tables.** `src/data/missions/index.js` exports the same table as `missions` (what `src/main.js`
  imports) and as `MISSIONS`, plus `MISSION_ORDER`.
- **`abandon()` in co-op.** A hero side that abandons publishes itself as out of the fight, so in solo the
  horde side ends the mission as failed too. With several heroes the others play on; nothing yet tells them a
  hero has left rather than fallen.
- **A stand-in for a person.** `handicapBot(botInput)` in `src/sim/testkit.js` wraps the bot so that it learns
  of anything new a quarter of a second late and holds fire for 40% of every second. `decisions-sim.md`, 2, has
  what it measures.
