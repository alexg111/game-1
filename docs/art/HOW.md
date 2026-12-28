# How the art is made

`README.md` in this folder says what the game looks like. This says how the code gets there. Everything is painted
with Canvas 2D, once, into sprites; the game then only copies sprites.

## The kit: one light per mission

- `src/render/art/style.js` holds the materials' colours and a table of lights. A mission picks one with
  `decor.light` (`LIGHT` in `src/shared/contracts.js`); leaving it out means the afternoon.
- A light becomes a **kit**: `g.kit.K` paints things, `g.kit.KF` figures built of parts (each part shadows the parts
  under it), `g.kit.KBIG` the largest figures. `K.level` has the sky, the air, the hills and the vignette.
- `g.light(name)` switches kits and drops every sprite, because a sprite is baked under a light. Never keep a kit in
  a module variable.
- A new hour is a new entry in `LIGHTS` and in `LIGHT`. Nothing else should need to know.
- Underground there are two more, lamps and lamps under a hole in the roof (`lamplight`, `skylight`). They carry a `cave` (the rock,
  the lamps, what glows), and whatever is painted differently down there asks for `K.level.cave`.
- In the works there are two more, the furnaces and the furnaces until the morning finds the window (`furnace`, `embers`). They carry
  `works` (the walls, the fires, the window panes). All four indoor lights say `indoors`: no moon, no grass, no turf.
- The dawn is painted for the minute the sun comes up. Its `night` (a second sky, and a colour multiplied into the
  picture in `art/air.js`) lies over that and thins as a holdout's clock runs down: `dayOf` in `renderer.js`. So one
  set of sprites serves the whole night.

## The painter

- `art/paint.js`: `paint(ctx, K, path, {...})` fills a form with its local colour, lays texture on it, models it with
  the kit's light, darkens the turn of its edge and lights the rim. Also `strand` (string, wire), `fold` (creases),
  `spline`, `poly` and friends.
- `art/tex.js`: eleven seamless textures made from seeded noise, and `MAT`, the stack for each material.
- `art/parts.js`: joints and limb segments. `sprites.js`: baking, and `castShadow` (use it through `g.shadow`).

## What draws what

| Part of the picture | Files in `src/render` |
| --- | --- |
| Sky, clouds, moon, hills, mist | `backdrop.js`; the vignette and the light in the air: `art/air.js` |
| Ground, ledges, walls, gates, tower, scenery | `world.js` with `art/ground.js`, `art/props.js`, `art/yard.js`; the inside of a tower: `tower.js` with `art/belfry.js` |
| Deepwarren | the caves behind it: `cavern.js`; ground, roof, luggage, the shaft and the works bell: `art/cave.js`, placed by `world.js` and `tower.js` (`PLACES`, `TOWERS`) |
| The Foundry | the hall behind it, wheels and all: `workshop.js`; floor, furniture, gantries, stock, the crane and the clock tower: `art/works.js`, placed by `world.js` and `tower.js` (`PLACES`, `TOWERS`) |
| The Long Siege | tents and the castle on the hills: `backdrop.js`, where the light has `camp`; ground, earthworks, tents, engines, the palisade, the alarm and the keep's walls: `art/siege.js`, placed by `world.js` and `tower.js` (`PLACES`, `TOWERS`) |
| Graves, tunnel mouths, forges, tents | `spawners.js`, `art/tunnel.js`, `art/forge.js`, `art/siege.js` |
| Hills and gangplanks | `ramps.js` with `art/earthwork.js`: earth that touches is painted as one hill, however many pieces it is in |
| Barrels, hanging loads and their crane, beds | `traps.js` with `art/traps.js` |
| Chests, shrines, the light round a blessed hero | `fixtures.js` with `art/shrine.js` |
| The dead | `enemy-art.js` (poses), `enemies.js` (drawing), `art/skeleton.js`, `parish.js` (what the clerk and the robber wear over the same bones), `knight.js`, `crow.js`, `burster.js`, `marks.js` |
| The Warren-folk | `warren-art.js` (poses; `ARTS` in `enemy-art.js` picks by faction), `enemies.js` (drawing), `art/gob.js` (the body they share, hats, tools), `warren.js` (the boiler and the bat), `mover.js`, `pitboss.js` |
| The Clockwork Host | `clockwork-art.js` (poses), `enemies.js` (drawing, and what shows that one is wound), `art/footman.js` (the tin man most of them are, and what he carries), `clockwork.js` (the cuckoo clock and the alarm clock), `waiter.js`, `escapement.js`; its weights: `areas.js` |
| The Standing Army | `army-art.js` (poses), `enemies.js` (drawing, and the door one in five carries), `art/soldier.js` (the man most of them are, his hats and his kit), `pigeon.js`, `horse.js`, `bellfounder.js`; his falling bells: `areas.js`; his small ones: `traps.js` |
| Heroes and what they hold | `heroes.js`, `portrait.js`, `art/rig.js`, `art/poses.js` and a file per class |
| What heroes wear | `art/outfit.js`, with the painters of `art/items-worn.js`, `art/items-wardrobe.js`, `art/items-costume.js` and `art/items-outdoors.js`; `FIT` in each class's file |
| Shots | `projectiles.js`, `weapon-art.js` |
| Pickups, burning ground, effects | `pickups.js`, `areas.js`, `fx.js`, `particles.js`, `bits.js` |
| The interface in play | `hud.js` with `art/ui.js` |
| Item pictures | `item-icons.js` with `art/items*.js` |
| The camp's world | `src/ui/backdrop.js`, which uses the same painters |

## What a hero does with his hands

The simulation lets a shot go at once, so nothing may wait for a wind-up. The figure catches up with it instead
(`stand` in `heroes.js`): the weapon is up in the same frame, follows through, and is drawn back for the next one. While a
shot is held, `charge` alone draws it back.

Something that is **swung** never leaves the hand. The shot's event says how wide and how far it went (`arc`, `r`):
`swingArm` and `jab` in `heroes.js` move the arm, and `slash` in `particles.js` draws the air it went through. The Fletcher's
two knives take turns. What is in the hand is painted by family, and by itself for the bases in `OWN_LOOK` (`names.js`).

The things in `art/arsenal.js` (a goose, a gong, a wheelbarrow) are painted once for the hand and for the air, and again, larger
and with company, for the stash in `art/items-arsenal.js`. The families in `ALL_SORTS` have a use in common and not a shape, so each
base in them is drawn as itself. The four that anybody can hold are told once, in `ANYBODYS`, and all four classes put them in their
hands with `inHand`. Whether something thrown is still out comes from the view (`out` in `scene.js`): the hand is empty
until it is back, and its string or chain is drawn from there (`tether` in `projectiles.js`). A beam is an event ten times a second;
`drawBeams` in `fx.js` keeps it shining in between, out of the glass. Small hits that come that fast are added up into one number
four times a second, and no enemy flashes white more than about three times a second.

Everything else done with the hands is a **deed**: a heavy (by its kind), the shove, an ability. `fx.js` remembers the last
one from its event. `DEEDS` in `art/poses.js` says what the body does with it and where the free hand goes, and `own` in
`heroes.js` which deeds a class does with its weapon. The next shot takes the hands back at once; the body sees the deed
through. A new deed needs a row in `DEEDS`.

## What a hero has on

The helm, armor, boots and cloak in `look` are drawn on him, in play and in the camp, by the same painters that make their pictures
for the stash. A class draws itself as if it had nothing on, through the pen `dressed` gives it (`art/outfit.js`), which draws
each thing with the part it goes on or in its place; `FIT` in the class's file says where things sit on that body. A new helm,
coat, pair of boots or cloak needs its painter to take `worn` and a row in `HELMS`, `COATS`, `BOOTS` or `CLOAKS`; until it has
one it is simply not seen, and `test/render-heroes.test.js` fails.

## Baking ahead

Painting is slow and copying is fast, so nothing should be painted for the first time in the middle of a fight. Each
layer offers `warm(g, mission, hero)`, a list of small jobs that bake what the mission will show, and
`renderer.prepare(mission, onProgress, hero)` runs them behind the loading card. Whatever was missed is baked when it
is first drawn. Sprites are kept until the pixel scale or the light changes, so a second run starts at once.

## Looking at it

```
node tools/art-prototype/render.mjs m1 play        # the boards the game was built to match: m1 afternoon, m2 blue hour; play or close
node tools/art-prototype/shots.mjs play look --at 6,14 [--light blueHour] [--class reaver] [--scale 2]   # the bot plays the real game
node tools/art-prototype/shots.mjs gallery look "scene=closeups&page=0&frame=20&light=blueHour" --scale 2
node test/e2e/render-gallery.mjs                   # every picture, and the draw-time budget
```

Pictures go to `test/e2e/out-art/` and `test/e2e/out/`, which are not committed. In the browser, `?light=blueHour`
on the game's address draws any mission at the blue hour.

## Traps

1. **Mirroring flips the light, and any lettering.** `paint()` turns the light into each part's own frame, so a bake
   that starts with `c.scale(-1, 1)` is lit correctly. A finished sprite drawn mirrored is not.
2. **`shadowBlur` and `shadowOffset` are device pixels**, untouched by the transform. Use `unitScale(ctx)`. Soft
   shadows are made by drawing the shape 30,000 px off the canvas, so that only its shadow lands.
3. **Rim light is drawn per part**, so it also appears on edges inside a figure. Turn it down there (`rim: false`,
   `rimK`).
4. **The browser dithers its gradients.** Stretched, the pattern shows. Anything baked small and enlarged is worked
   out pixel by pixel instead (`backdrop.js`, `art/air.js`).
5. **Stretching a picture every frame is slow without a graphics card.** Bake at the size drawn, or enlarge once
   (`enlarge` in `sprites.js`).
6. **Pieces that fade into each other are baked one by one.** The ground and the roof are laid in tiles whose left edge is rubbed
   out over the last one (`art/ground.js`). Painted straight onto a picture, that rubs out what is behind them too.
7. **Reading the live canvas back, or drawing it onto itself, is very slow.** Two effects tried it and were rebuilt.
8. **The gallery test fails on any request off localhost**, so it runs without the web fonts.
9. **`Math.random` and the clock have no place in a painter**: the same scene must give the same pixels.
10. **The pictures of one frame add up.** Somewhere above 35 MB of them the browser stops in the middle of a frame to copy what it has,
    which shows as a slow frame with nothing new painted in it. The caves' backdrop is laid in narrow tiles, and starts below the
    roof that hides it, for that reason. The hall of the Foundry is three layers of tiles, each no taller than what is in it. The gallery check times a crowd in
    each of the three realms.
