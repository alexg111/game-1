# Handoff: where the work stands

Written on 25 December 2026 for whoever continues, human or model. Read `CLAUDE.md` first, then this file,
then `docs/art/STATUS.md`. Private links (the plan doc, the playable preview, the design canvas) are not in this
repository: they are in the plan doc's Build briefs tab, under "Handoff".

## What exists

A single-player slice, playable from title to camp and back:

- one mission, `barrowfields-1`, with three encounters (close the graves, hold out 90 seconds, bring down the
  Barrow Giant);
- two classes (Fletcher, Reaver) with talents; Hexer and Warden are stubs shown as "Later";
- loot (30 item bases, 25 bonuses), a merchant, a camp with loadout, talents, merchant and save tabs;
- saves in the browser, with export and import codes.

`main` is green: `npm test` (317 tests), `node test/e2e/play.mjs` (a bot plays the whole loop in a browser) and
`node test/e2e/ui-camp.mjs` (every camp screen). All three run on every push.

## What the owner has decided most recently (their words)

1. "it's too hard as-is. Turn the number of enemies down". Done: about 40% fewer enemies, no weaker
   (`docs/DECISIONS.md`, 21). The owner has not yet said whether it is now easy enough. If it is still hard,
   soften hits or add health or second winds before thinning further.
2. The art must be "Not cartoony but more realistic", keeping the humour. They approved a mockup ("This is real
   enough. Proceed with this styling") and then refined it:
   **"Mixed: keep the cleaner interface, grittier edges and wear. Light can be dependent on mission"**.
   Read that as:
   - interface: the clean cream cards and gold button of the first realistic level ("Illustrated");
   - edges and wear: those of the second level ("Rendered"): no contour line, light makes the edges, heavier
     rust, verdigris and fraying;
   - light: chosen per mission. The low afternoon sun for some, the blue hour with a moon and a lit belfry for
     others. `barrowfields-1` keeps the afternoon sun unless the owner says otherwise.
   `docs/art/README.md` and its pictures were written for the first level alone and need this refinement
   folded in.
3. Art stays drawn by code. Painted part images, 3D rendered to sprites and live 3D were explained and not chosen.
4. Models: the owner asked for builders to run on the latest Opus from here on.

## In progress: rebuilding the game's art

The renderer (`src/render`) is being re-skinned in place in the new style. `docs/art/STATUS.md` says exactly
what is finished, half-finished and untouched, and how the Canvas 2D prototype in `tools/art-prototype/` maps
onto the renderer's modules. If that file is missing, the rebuild had not got far: start from the prototype.

Until the new art passes every check, `main` keeps the earlier cartoon look. Unfinished art work is on the
branch `art-rebuild`, not on `main`.

## Next steps, in order

1. Finish the art rebuild in three stages, checking each in the real game:
   - A: the place, the rusher, the Fletcher, arrows, coins and gems, the HUD;
   - B: every other enemy, elites, statuses, effects, graves, gates, the Reaver, pickups, projectiles, areas;
   - C: Hexer and Warden, portraits, polish, the gallery, measured draw time and sprite memory.
   Apply the owner's mix (above). Lighting per mission needs a field in the mission data, for example
   `decor.light: 'afternoon' | 'blueHour'`, which is a change to `src/shared/contracts.js`.
2. Restyle the camp screens (`src/ui`) to match: cards, buttons, item pictures and portraits. The renderer is
   to export `drawItemIcon(canvas, baseId)` and the interface materials for this. Keep `ui-camp.mjs` passing.
3. Decide whether the camera should sit closer. Realistic figures are small at the current scale (the hero is
   about 72 px tall). Moving closer changes how far a player sees, so show the owner before changing it.
4. Update `README.md`, the `claude:search` line in `index.html` and `docs/art/README.md` to the final look,
   then refresh the playable preview.
5. Ask the owner to play again: difficulty after the thinning, and the new look in motion.

## How to work here

- Run before every push: `npm test`, `node test/e2e/play.mjs`, `node test/e2e/ui-camp.mjs`,
  `node test/e2e/render-gallery.mjs`. Commit only what passes.
- Keep to the module lanes in `docs/ARCHITECTURE.md`. `src/shared/contracts.js` changes deliberately.
- This repository is public. Nothing private goes in it: no personal details, no private links, no local paths.
- Everything a player sees is original. Another game may be a reference for how real or how gritty something
  feels, never for what is drawn.
- Judgment calls are listed in `docs/DECISIONS.md` and the `docs/decisions-*.md` files. Add to them.

## Waiting on the owner

- GitHub Pages is still off, so there is no public link. It is switched on in the repository's settings
  (Pages, deploy from a branch, `main`, root).
- `CLAUDE.md` links to the private plan doc. Only the owner can open it, but the address is visible here.
- The co-op connection and the final name are still to decide (see the plan).
