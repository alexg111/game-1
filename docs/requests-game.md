# Requests from the game task

No contract change is needed to integrate this slice. One change would let a talent branch do what the plan says it does, two are wording, and four notes are for whoever wires the tasks together. Everything here was checked against the other tasks' files at the end of 25 December; they were still changing.

## Contract changes (exact text for `src/shared/contracts.js`)

1. **A number for the slam, in `HeroStats`.** The plan's Juggernaut branch is "stronger shove, slam and knockback", but nothing in HeroStats reaches the slam: the simulation works slam and shockwave damage out from `primary.damage` and its own tuning. Add after `shoveKnockback`:

   ```
    * @property {number} slamPower       multiplier on slam and shockwave damage, 1 is base
   ```

   Until then the Juggernaut talents raise `shoveDamage`, `shoveKnockback` and `primary.knockback` only. With the field, `game/stats.js` fills it (1, plus what the talent "Elbows Out" adds) and `STAT_LIMITS` caps it; the simulation multiplies by it in two places.

2. **Say when an item's id becomes final.** Replace

   ```
    * @property {string} uid       unique within a save
   ```

   with

   ```
    * @property {string} uid       unique within a save once the save has taken the item in ('i1', 'i2', ...); a drop, a chest item or a merchant item carries a temporary id until then
   ```

   Drops are `d<seed>`, chest items `c<seed>-<n>`, merchant stock `m1` to `m6`. `applyMissionResult` and `buy` hand out the final ids.

3. **Say that legendaries are not generated yet.** Replace

   ```
    * @property {number} rarity    index into RARITY
   ```

   with

   ```
    * @property {number} rarity    index into RARITY; 4 (legendary) is not generated yet, and a save that holds one reads it as 3
   ```

## Not contract, but the integrator should know

- **`npm test` does not run.** `package.json` has `node --test test/`, which fails on this Node (22.24) with "Cannot find module .../test". `node --test "test/*.test.js"` runs every suite and leaves `test/e2e` alone.
- **Gold and XP per enemy are written down twice.** `src/data/enemies.js` has `gold` and `xp` on every enemy, for the simulation's default roller, and `src/game/drops.js` has the brief's table for the real one. As of the end of 25 December they say the same thing (rusher 1 to 2 gold and 2 XP, shooter 3, flyer 2, burster 3, brute 20, spawner 60); earlier in the day they did not. Once `createDropRoller` is wired in only `drops.js` counts, so either delete `gold` and `xp` from `enemies.js` or tell the game task to read them from there.
- **The simulation's test heroes are not quite the game's starting heroes.** `defaultHeroStats('fletcher', 1)` is the same as `testHeroStats('fletcher')` in `src/sim/test-stats.js` in every field but one: the fixture carries a Firepot and a new character carries no heavy (the brief gives a new save a starter primary only; the game's Firepot base has the fixture's numbers). The Reaver differs more: the fixture has 130 health, 310 px/s, a 16-damage axe every 0.36 s and a keg of 90 damage with 2 charges; the game's has the architecture's 100 health and 330 px/s, a 10-damage axe every 0.26 s (the brief's brute rule, 15 to 25 hits at every level, allows only 10 with 5 Might a level), and its Powder Keg base is 160 damage with 1 charge. The simulation's bot finished `barrowfields-1` as a Reaver about one time in three with either set of numbers.
- **Missions pay two to five times what the brief assumed.** The brief sizes a first mission at ten minutes and about 300 kills: roughly 1,700 XP and 1,500 gold. Bot runs of `barrowfields-1` with the game's own stats and drop roller, repeated through 25 December while the mission was being tuned, made 630 to 1,430 kills in 3 to 11 minutes at an average Fervor step of about 3.3: 3,900 to 8,400 XP, 2,900 to 6,100 gold collected, 20 to 60 pieces of gear and 30 to 50 heavy charges. With the pacing as briefed that is level 1 to level 4, 5 or 7 in one mission, and enough gold to empty the merchant. Two numbers in `src/game/pacing.js` retune it; see the first line of `docs/decisions-game.md`.
