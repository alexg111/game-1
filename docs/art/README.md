# Art direction: illustrated realism

The owner approved this look on 25 December 2026, after playing the first build and asking for the art to be
less cartoony and more realistic while keeping the humour, and refined it the same day: "Mixed: keep the cleaner
interface, grittier edges and wear. Light can be dependent on mission". It replaces the flat storybook-comic look
the game was first built in. The dry, cheeky narrator has not changed.

The pictures in this folder are the reference. When in doubt, match them.

- `afternoon-in-play.jpg` and `blue-hour-in-play.jpg`: the game itself, at the two hours it can be lit by.
- `deepwarren-in-play.jpg`: the second realm, by lamplight, and `foundry-in-play.jpg`: the third, by the light of its furnaces, and
  `siege-in-play.jpg`: the fourth, at noon. All three were built to match the others, and the owner has not seen any of them yet.
- `afternoon-target.jpg`, `blue-hour-target.jpg` and `up-close-target.jpg`: the painted boards the game was built to
  match (`node tools/art-prototype/render.mjs m1 play`, `m2 play`, `m1 close`).

## What makes the look

- **Proportion.** People are about five and three quarter heads tall. The dead are plausibly anatomical: rib
  cages, hips, long limbs, skulls with real sockets and hinged jaws.
- **Edges.** No contour line round anything in the world. Light makes the edges: warm along the side that faces the
  afternoon sun, cold along the side that faces the moon.
- **Light.** One light for the whole picture, chosen by the mission: a low afternoon sun from the upper left, or the
  blue hour, with a moon, stars, mist and lit windows. Underground it is lamps, and a cold glow from whatever grows there; in the works it is fire from one side and dirty daylight from the other. Forms turn into shade and throw soft shadows on each other and
  on the ground.
- **Material.** Bone, rusted iron, leather, wool, timber and mossy stone all read apart.
- **Wear.** Heavy: rust, verdigris, moss, fraying, patches, dents, soot and mud.
- **Depth.** Haze between the hill layers; weather in the sky.
- **Interface.** The clean exception: cream cards with a fine inner rule, thin ink edges, ink lettering, dark troughs
  with a pale rim, and one gold button. Headings in Grandstander, text in Nunito.

## What keeps it funny

The jokes are in what is shown, played with a straight face: a saucepan or a colander for a helmet, a skeleton
swinging its own arm, headstones that read BRB and NOT NOW, a goose on a battered shield, a knight in armour two
sizes too small with a tiny crown and a MUM tattoo, a teapot buried in the soil. The narrator's lines do the rest.
No blood, no gore, nothing frightening.

## Rules

- Everything is drawn by code with Canvas 2D: paths, gradients, clipping, compositing, soft shadows and noise
  textures generated at run time. No image files, no `ctx.filter`.
- Figures are built from parts posed by a small rig, then baked into sprites. `HOW.md` says how.
- Everything must look right at every hour a mission can choose.
- Every design is original. Other games may be a reference for how real or how gritty something feels, never
  for what is drawn.
