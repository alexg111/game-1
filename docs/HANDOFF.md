# Handoff: where the work stands

Written on 26 December 2026 for whoever continues, human or model. The public page is https://alexg111.github.io/game-1/,
served by GitHub Pages from `main`. Read `CLAUDE.md` first, then this file. For anything visual, read
`docs/art/README.md` (the look) and `docs/art/HOW.md` (how it is made). Private links (the plan doc, the playable
preview, the design canvas) are not in this repository: they are in the plan doc's Build briefs tab, under "Handoff".

## What exists

A single-player slice, playable from title to camp and back, all of it in the look the owner chose:

- the Barrowfields: three Marches, a Vigil held until dawn, and a bell tower to climb with the Sexton at the top. They
  open in order, and the tower wants 8 stars from the others;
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

v1 is the solo game; online co-op is the first big update after it (`docs/DECISIONS.md`, 33). The briefs are in the
plan doc's Build briefs tab.

1. Finish the first mission (Brief 1, "Still open"): its length, how close the camera sits, and the frame rate on a real
   laptop. All three need the owner. Realistic figures are slimmer than the cartoon ones and read smaller; moving closer
   changes how far a player sees, so it was not changed. If it is: `VIEW_W` and `VIEW_H` in `src/shared/contracts.js`
   are the logical view, and the HUD is laid out in the same units, so a zoom belongs in `src/render/camera.js` and
   `renderer.js`, not in those constants.
2. Sound effects (Brief 3).
3. Content to v1 (Brief 4). Its first batch, the rest of the Barrowfields, is built; the owner has not played it yet.
   `docs/DECISIONS.md`, 34 to 42, lists what was decided. Batch 4 adds chests and shrines to these missions: each file in
   `src/data/missions` says at the top which spots were kept free for them.
4. After v1: the co-op connection decision, then online co-op (Brief 5).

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

- Whether taps still land in the wrong place on an iPhone after loading, turning or coming back. A likely fix is in
  `src/main.js` (`settle`); it could only be checked in Chromium, which never shows the fault.
- `CLAUDE.md` links to the private plan doc. Only the owner can open it, but the address is visible here.
- The co-op connection and the final name are still to decide (see the plan).
