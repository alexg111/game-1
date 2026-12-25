# Requests from the game task

Nothing is asked of the contract any more. The slam power field and the two wordings asked for in the first round are in `src/shared/contracts.js` and in use, `npm test` runs, and gold and XP per enemy now live in one place. Fervor's and food's numbers are read from `src/data/tuning.js`, and the pacing numbers are set to the measured mission. What is left is for whoever wires the tasks together.

## For the integrator

- **The simulation's test Reaver is not the game's starting Reaver.** `defaultHeroStats('fletcher', 1)` is field for field `testHeroStats('fletcher')` in `src/sim/test-stats.js`. The Reaver is not: the fixture has 130 health, 310 px/s, a 16-damage axe every 0.36 s and a keg of 90 damage with 2 charges; the game's has the architecture's 100 health and 330 px/s, a 10-damage axe every 0.26 s (the brute rule, 15 to 25 hits at every level, allows only 10 with 5 Might a level) and a keg of 160 damage with 1 charge.
- **The simulation's default roller does not know champions.** `src/sim/drops.js` pays a champion as an ordinary enemy and drops no gear. It only matters where a test or a tool runs without `createDropRoller`.
