# Working on this repository

The design plan and the build briefs live in a private doc:
https://claude.ai/artifact/MHc1ktkDCVPt6vXqYQnbxz
Read its Plan tab before changing design or architecture, and the brief for the milestone you are building.
If you cannot open it, ask the owner.

## Rules

- **Build only the brief.** Ideas outside it are suggestions for the owner, not code.
- **Stay original.** Nothing a player sees or reads may come from any existing game.
- **Match the tone.** Illustrated realism, with the jokes played straight and a dry, cheeky narrator: `docs/art/README.md` has the reference pictures.
- **Keep the stack plain.** JavaScript modules, no build step, no dependencies, no game engine, Canvas 2D.
- **Keep the simulation headless.** No browser APIs in `src/shared`, `src/sim`, `src/link`, `src/data`, `src/game`.
- **Keep it co-op-ready.** Heroes are a list. The hero side and the horde side exchange data only through the link.
- **Keep content as data**, and randomness seeded.
- **Test first** for simulation and game logic.

## Where things are

- `docs/ARCHITECTURE.md`: structure, the hero/horde/link seam, starting values, test commands.
- `src/shared/contracts.js`: constants and shared shapes. Change it deliberately; every module depends on it.
- `docs/DECISIONS.md`: judgment calls the owner may want to revisit.

## Commands

```
npm test                   # every unit test (node:test), no browser
node test/e2e/play.mjs      # the whole game in headless Chromium, played by a bot
node tools/serve.js 8080   # static server for the browser build
```
