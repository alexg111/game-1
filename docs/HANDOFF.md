# Handoff: where the work stands

Written on 26 December 2026 for whoever continues, human or model. Read `CLAUDE.md` first, then this file. For
anything visual, read `docs/art/README.md` (the look) and `docs/art/HOW.md` (how it is made). Private links (the plan
doc, the playable preview, the design canvas) are not in this repository: they are in the plan doc's Build briefs tab,
under "Handoff".

## What exists

A single-player slice, playable from title to camp and back, all of it in the look the owner chose:

- one mission, `barrowfields-1`, with three encounters (close the graves, hold out 90 seconds, bring down the
  Barrow Giant);
- two classes (Fletcher, Reaver) with talents; Hexer and Warden stand in the camp, painted, marked "Later";
- loot (30 item bases, each with its own painting, and 25 bonuses), a merchant, a camp with loadout, talents,
  merchant and save tabs;
- saves in the browser, with export and import codes.

All art is painted by code when a mission loads, under a light the mission chooses (`decor.light`: a low afternoon sun
or the blue hour).

## What the owner has decided most recently (their words)

1. "it's too hard as-is. Turn the number of enemies down", then "too hard especially for level 1. Reduce number of
   enemies to make it easier". Done twice: about 40% fewer, then about 45% fewer again, no weaker
   (`docs/DECISIONS.md`, 21 and 31). The owner played the second: "Difficulty better". If it is ever too hard again,
   lower the champion's health or soften hits before thinning further. Then: "The arrow / ranger enemies shoot too
   frequently. Especially when they pile up". Done: they shoot less often and take turns (32).
2. The art must be "Not cartoony but more realistic", keeping the humour: **"Mixed: keep the cleaner interface,
   grittier edges and wear. Light can be dependent on mission"**. Done, in the game and the camp.
3. Art stays drawn by code. Painted part images, 3D rendered to sprites and live 3D were explained and not chosen.
4. Models: the owner asked for builders to run on the latest Opus.

## Next steps, in order

1. The owner's view of the new look in motion. The difficulty is settled for now.
2. The owner chooses how close the camera sits. Realistic figures are slimmer than the cartoon ones and read smaller.
   Moving closer changes how far a player sees, so it was not changed. If it is: `VIEW_W` and `VIEW_H` in
   `src/shared/contracts.js` are the logical view, and the HUD is laid out in the same units, so a zoom belongs in
   `src/render/camera.js` and `renderer.js`, not in those constants.
3. The rest of the plan: the co-op connection decision, then online co-op, then content to v1.

## Known rough edges in the art

- Throwing a heavy weapon has no arm movement of its own.
- A hero knocked flat has slightly tangled limbs up close.
- The champion's walk is about seven poses a second.
- The first mission of a visit takes a few seconds to paint (about 3 on a slow machine without a graphics card).
- On a very dense screen without a graphics card the game draws slowly; at ordinary density it holds 60 frames a second.

## How to work here

- Run before every push: `npm test`, `node test/e2e/play.mjs`, `node test/e2e/ui-camp.mjs`,
  `node test/e2e/render-gallery.mjs`. Commit only what passes. Run the gallery on its own: it measures draw time.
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
