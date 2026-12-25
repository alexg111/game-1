# Requests from the simulation

The nine contract changes first asked for here were decided by the lead on 25 December and are in
`src/shared/contracts.js`; the simulation uses all of them (`EnemyView.scale`, `shield`, `champion` and `aim`,
`HudView.level`, `DeathInfo.element`, `power` and `champion`, the `'hazard'` area kind, `HeroStats.slamPower`,
`SPAWN_TIME`, and the wording on `objective.targetHp`, platforms and `FxEvent.r`).

The mission's length and the four wordings asked for afterwards (the 'wave' projectile kind, where the slay champion appears, a killed burster's 'fuse', where a hazard lies) were settled the same day and are in the contract.

## Not the contract, but the integrator should know

- **What a first mission pays.** Sixteen bot runs of `barrowfields-1` with the game's starting Fletcher and drop roller: 675 to 914 kills (median 774), 2,618 to 4,810 gold collected (median 3,788), 3,789 to 6,050 XP (median 4,896), 10 to 22 items (median 18), 3 to 12 elites (median 8 or 9). `src/game/pacing.js` is set from these.
- **Elites at 1 in 80.** That is 4 to 16 a run, median 8 or 9 (the first zone has none), and the bot kills
  nearly all of them. One in 160 would give about half that.
- **The horde state is large.** About 285 bytes an enemy as JSON (43 KB at 150 enemies). Nothing is packed or
  rounded yet; it does not matter on the loopback link.
- **Mission tables.** `src/data/missions/index.js` exports the same table as `missions` (what `src/main.js`
  imports) and as `MISSIONS`, plus `MISSION_ORDER`.
- **`abandon()` in co-op.** A hero side that abandons publishes itself as out of the fight, so in solo the
  horde side ends the mission as failed too. With several heroes the others play on; nothing yet tells them a
  hero has left rather than fallen.
