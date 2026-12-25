# Art re-skin: where it stands

The owner approved a painted, semi-realistic look ("Illustrated", called r1 in the prototype). The renderer is
being re-skinned in place. This work stopped early in stage A. **The game runs and the gallery test passes**, but
the picture is mixed: new sky, hills and bone rabble; everything else is still the old cartoon.

## The owner's final decision on the look (NOT implemented yet)

> "Mixed: keep the cleaner interface, grittier edges and wear. Light can be dependent on mission"

- **Interface:** r1's clean cream cards, ink text, gold button.
- **Edges and wear:** r2's. No contour line, light makes the edges; heavier rust, verdigris and fraying.
- **Light:** chosen per mission. r1's low afternoon sun for some, r2's blue hour for others.

Switches that already produce each part:

| Wanted | Prototype (`tools/art-prototype/web`) | Game (`src/render/art`) |
| --- | --- | --- |
| Clean interface | `LEVELS.r1.ui = 'painted'`; in `ui.js`, the branches where `K.forged` is false | port only those branches of `art/ui.js` |
| No contour | `contour: null` (r2) | `K.contour` in `style.js` |
| Light makes edges | `light.rim = { dir, col, amt, w, px }` (r2) | `LIGHT.rim` in `style.js`; `paint()` already draws it |
| Heavier wear | `wear: 1`, `texK: 1.3` (r2) | `K.wear`, `K.texK` in `style.js` |
| Light per mission | `LEVELS.r1` / `LEVELS.r2`: `light`, `sky`, `air`, `hills`, `grade` | `LIGHT` and `AIR` in `style.js`: one fixed set today |

To see the mix quickly: in `tools/art-prototype/web/levels.js` give r1 `contour: null`, `wear: 1`, `texK: 1.3` and a
`light.rim`, then render `r1 play`. Without a contour the afternoon light needs some rim or figures lose their edge.
In the game, a light per mission means: a table of lights in `style.js`, a kit `K` built per mission, `AIR` per
light in `backdrop.js`, and sprite cache keys that include the light (or flush `g.cache` when the mission changes),
because every sprite is baked under a light. Which mission gets which light needs a field in the mission data:
ask for it in `docs/requests-render.md`.

## Files under `src/render`

**New, finished**
- `art/style.js`: the kit. `PAL` (material colours), `LIGHT`, `AIR`, and `K` / `KF` (figures) / `KBIG`. r1 values only.
- `art/paint.js`: the painter. `paint()` (fill, textures, form shading, edge darkening, rim, contour), `strand`, `fold`,
  `spline`, `poly`, `ellipse`, `rrect`, `glow`, `localDir`, `unitScale`.
- `art/tex.js`: 11 texture tiles made with ImageData on first use, and `MAT` (texture stacks per material).
- `art/rand.js`, `art/color.js`: seeded noise and colour helpers.
- `art/skeleton.js`: the cut-out skeleton rig. `skeleton(ctx, K, pose, kit)`, `POSES`, `jitter`; hats (pan, colander,
  cap), weapons (club, own arm, bow), rags.

**New, copied from the prototype, load but are not used yet**
- `art/props.js`: `ground`, `headstone`, `tower` (bell still drawn inside it), `ledge`, `signpost`, `heap`, `pit`,
  `coin`, `gem`, `beam`, `kettleHelm`, `blades`, `carve`.
- `art/cast.js`: `fletcher` (one piece, full draw only), `knight`, `crow`, `arrow`.
- `art/ui.js`: `bar`, `stud`, `tag`, `banner`, `damage`, `gravePips`, `bossBar`, `button`, `itemCard`, `label`, and a
  static mock `hud`. Still holds both the 'painted' and the 'forged' branches.

**Changed**
- `enemy-art.js`: the rusher is the new art, in four looks (plain, saucepan, colander, swinging its own arm), every
  frame (run 8, idle, windup, swing, hit, stun). Entries may carry `lit: true`. `ART` gained `RUSHER_COLANDER` (7),
  `RUSHER_ARM` (8); `RUSHER_ARTS` lists the four. Shooter, flyer, burster, brute, pile, shield: old art.
- `enemies.js`: `sprite()` paints `lit` art again for the pose that faces right instead of mirroring it; tints and
  elite rims derive from the plain pose of the same facing; `artOf` picks among the four rushers; prewarm stops
  after 2.5 ms a frame. Overlays, bars, badges, crown, sunburst: old art.
- `backdrop.js`: rewritten. Gradient sky and sun glow, pale moon (the bell still startles it), cloud banks as
  sprites, four hill layers with haze, trees, hedges, far stones. Ignores `decor.theme`.

**Untouched (old cartoon):** `world.js`, `spawners.js`, `heroes.js`, `weapon-art.js`, `projectiles.js`, `pickups.js`,
`areas.js`, `bits.js`, `particles.js`, `fx.js`, `hud.js`, `portrait.js`, `palette.js`, `shapes.js`, and the plumbing
(`renderer.js`, `gfx.js`, `sprites.js`, `scene.js`, `camera.js`, `names.js`, `util.js`).
`tools/gallery.html`, `tools/gallery-data.js`, `test/e2e/render-gallery.mjs`: untouched.

**Not started:** `drawItemIcon(canvas, baseId)`, interface material helpers for the camp, `prepare(mission)`,
updates to `docs/decisions-render.md` and `docs/requests-render.md` (see Traps 8 and 12).

## How the prototype maps onto the renderer, and the order to do it in

1. **`world.js` from `art/props.js`.** `ground`: bake a few tiles about 520 px wide with a feathered left edge, not
   the whole width. `ledge`: split into a post sprite per height and a deck sprite per width (the walking surface
   is 5 px above the `y` passed in). `tower`: take the bell out and swing it as its own sprite (pivot (-4, -334)
   in the tower's frame; `bellPosition` becomes about `end.x - 20, groundY - 303`). Decor: `headstone` kinds; the
   bare tree is in the prototype's `backdrop.js`. Stone blocks, fence, lantern, bush: not drawn yet.
2. **`heroes.js` from `fletcher` in `art/cast.js`.** Painting him live costs 7 to 13 ms, so he must be baked in
   layers: legs per run frame; torso; upper arms and cape; head; forearms, bow, string and arrow per pull state,
   baked every 30 degrees of aim and turned by the remainder at draw time. Paint both facings. Flash and halos from
   a composite on a scratch canvas. The prototype only draws full draw: it needs a `pull` (0..1) and `loaded`.
   `portrait.js` draws through `heroes.js`.
3. **`projectiles.js`, `weapon-art.js`, `pickups.js`:** `arrow` (cast), `boneArrow` (skeleton), `coin`, `gem`, `beam`.
4. **`hud.js` from `art/ui.js`**, painted branches only.
5. **Rest of `enemy-art.js`:** shooter = skeleton pose `draw` with `hat: 'cap'`, `weapon: 'bow'` (its nine aim steps
   are the bow's `aim`); flyer = `crow`; brute = `knight`. Burster and pile have no design yet.
6. **`spawners.js`:** `pit`, `headstone({ text })`, `heap`, `signpost`. Gates have no design yet.
7. **Effects** (`fx`, `particles`, `bits`, `areas`): only `burst` and `flight` exist, in the prototype's `play.js`.
8. **Camp helpers:** item icons (`kettleHelm` is the one example) and `tag` / `button` / `itemCard`.
9. **`prepare(mission)`** to bake textures, ground, tower, clouds and poses behind a loading card.

## Running things

```
node tools/art-prototype/render.mjs                 # the four boards -> test/e2e/out-art/ (r1 = the approved pictures, byte for byte)
node tools/art-prototype/render.mjs r1 rig          # one skeleton, six poses; also: cast, bench, close, play; --scale 1; --crop x y w h
node tools/art-prototype/shots.mjs play look --at 8,20            # the bot plays the real page; pictures and draw times
node tools/art-prototype/shots.mjs gallery g "scene=closeups&page=0&frame=20"
node test/e2e/render-gallery.mjs                    # must stay "all good"
```

**Last measurements.** Gallery crowd scene (150 enemies, 203 projectiles): average 3.06 ms a frame, budget 8 (it was
3.11 before this work). Real play with the bot at 1x: 1.2 to 2.4 ms average, but one frame of 139 ms at the start,
which is textures and first sprites being baked: that is what `prepare` is for. Prototype bench (headless, software
canvas): textures 135 to 200 ms once; a skeleton pose 2.3 to 2.8 ms and 28 KiB at 1x (108 KiB at 2x); hero 6 ms;
knight 9 to 11 ms and 188 KiB (745 KiB at 2x); a frame of backdrop plus a shadow and a body blit per enemy: 0.8 ms
for 36, 1.3 for 90, 1.9 for 150 at 1x (2.4, 4.0, 5.6 at 2x).

## Traps

1. **Mirroring flips the light.** `paint()` turns the light into each part's own frame with `ctx.getTransform()`, so a
   bake that starts with `c.scale(-1, 1)` is lit correctly. `mirror()` of a finished sprite is not.
2. **`shadowBlur` and `shadowOffset` are device pixels**, untouched by the transform. Use `unitScale(ctx)`. Soft
   shadows are made by drawing the shape 30,000 px off the canvas so that only its shadow lands.
3. **`ao` in `paint()` is a stroke inside the edge.** On a large flat shape it shows as a hard inner rectangle: pass
   `ao: 0` for panels.
4. **Rim light is drawn per part**, so it also appears on edges inside a figure. Turn it down there (`rim: false`,
   `rimK`).
5. **Ground shadows** fall away from the light and toward the viewer: transform `(1, 0, -shear, -flat)`.
6. **The per-pixel sky of the prototype takes about a second.** Never at run time; the game's backdrop uses
   gradients and cloud sprites instead.
7. **The gallery test fails on any request off localhost**, so it runs without web fonts.
8. **The rusher's sprite box grew** from 68 x 70 to 76 x 95 units (a raised club), about 55% more memory a pose.
   Trimming poses to what they paint would win it back. Memory for a full mission is not measured yet.
9. **Lettering baked into a sprite is mirrored with it** (the knight's tattoo).
10. **Canvas features relied on:** `roundRect`, `getTransform`, patterns with `setTransform(DOMMatrix)`, and the
    modes multiply, screen, overlay, soft-light, source-atop, destination-out. No `ctx.filter` anywhere.
11. **`backdrop.js` was overwritten** without keeping the old file; the cartoon version is in git if it is wanted.
12. **The rusher now stands 61 px tall (67 with the pan) on a 26 x 46 body.** Not yet written into
    `docs/requests-render.md`.
