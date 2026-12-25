# Art direction: illustrated realism

The owner approved this look on 25 December 2026, after playing the first build and asking for the art to be
less cartoony and more realistic while keeping the humour. It replaces the flat storybook-comic look the game
was first built in. The dry, cheeky narrator has not changed.

The pictures in this folder are the reference. When in doubt, match them.

**The owner's refinement, the same day:** "Mixed: keep the cleaner interface, grittier edges and wear. Light can
be dependent on mission". So the look to build is a mix of the two levels pictured here:

- the interface of "Illustrated": clean cream cards and a gold button;
- the edges and wear of "Rendered": no contour line, light makes the edges, heavier rust, verdigris and fraying;
- light chosen per mission: the low afternoon sun of "Illustrated" for some, the blue hour of "Rendered" for others.

**Status:** the game's art is being rebuilt in this style. Until that lands, the build still draws the earlier
storybook-comic look.

- `illustrated-gameplay.jpg`: a moment of play.
- `illustrated-up-close.jpg`: the hero, the dead, the champion, a grave, loot and the interface, large.
- `rendered-gameplay.jpg` and `rendered-up-close.jpg`: the second level, for its edges, wear and night light.
- `STATUS.md`: how far the rebuild has got.

## What makes the look

- **Proportion.** People are about five and three quarter heads tall. The dead are plausibly anatomical: rib
  cages, hips, long limbs, skulls with real sockets and hinged jaws.
- **Light.** One low sun from the upper left. Forms turn into shade and cast soft shadows on the ground.
- **Material.** Bone, rusted iron, leather, wool, timber and mossy stone all read apart.
- **Wear.** Patches, dents, soot and muddy hems, lightly.
- **Line.** A thin dark contour holds shapes together. No chunky cartoon outline.
- **Depth.** Haze between the hill layers; weather in the sky.

## What keeps it funny

The jokes are in what is shown, played with a straight face: a saucepan or a colander for a helmet, a skeleton
swinging its own arm, a headstone that reads BRB, a sign that reads MIND THE GRAVE, a bloated knight in armour
two sizes too small with a tiny crown and a MUM tattoo, a crow in a kettle hat. The narrator's lines do the rest.
No blood, no gore, nothing frightening.

## Rules

- Everything is drawn by code with Canvas 2D: paths, gradients, clipping, compositing, soft shadows and noise
  textures generated at run time. No image files, no `ctx.filter`.
- Figures are built from parts posed by a small rig, then baked into sprites.
- Every design is original. Other games may be a reference for how real or how gritty something feels, never
  for what is drawn.
