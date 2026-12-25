# Requests from the renderer

Changes the renderer needs in `src/shared/contracts.js`, or in what the simulation sends, biggest first.
Nothing here blocks the renderer: each item names the workaround that is in place today.

## Contract changes

1. **A size for champions.** Add to `EnemyView`:
   `@property {number} scale  drawn size relative to normal; 1 for ordinary enemies`.
   A champion is an ordinary enemy drawn larger and the view has no field that says so.
   *Today:* champions are drawn at normal size. Enemy poses are baked per scale, so honouring this is a few lines in `src/render/enemies.js` once the field exists.

2. **Say what a projectile looks like.** `projectiles[].kind` and `shots[].kind` are open strings. The simulation
   sends the weapon's base id (`clatterbow`, `orchardfeller`, `hedgebow`), and an id does not say what it throws.
   Either document `kind` as the weapon *family* (`shortbow`, `longbow`, `crossbow`, `handaxe`, `greataxe`,
   `hammer`, `javelin`, `wardart`, `harpoon`, `wand`, `staff`, `censer`, the heavy's base id, `volley` for the
   ability, `bonearrow` for hostile shots), or add
   `look: 'arrow'|'bolt'|'javelin'|'spear'|'axe'|'greataxe'|'hammer'|'pot'|'keg'|'orb'|'bone'` to both lists.
   The same goes for `HeroView.look.primary`, which decides what the hero holds.
   *Today:* `src/render/projectiles.js` matches on what the id contains (`axe`, `hatchet`, `bow`, `bolt`, `pot`,
   `keg`, ...) and keeps a small alias table for ids that say nothing (`clatterbow` is a bolt, `orchardfeller`
   a great axe). A new base id that fits neither is drawn as an arrow.

3. **Level, and the names the HUD prints.** Add to `HudView`:
   `@property {number} level` (the mockup's title line is "Fletcher · Level 6"),
   `@property {string|null} heavyName` and `@property {string} abilityName`.
   *Today:* the title line shows the class alone; class and ability names come from a table in
   `src/render/heroes.js`; heavy names from a four-entry table in `src/render/hud.js`, falling back to the base id
   tidied up (`thunderhorn` would read "Thunderhorn").

4. **How long an enemy takes to climb out.** Export `SPAWN_TIME` (seconds) from `contracts.js` and use it on both
   sides. The rising animation needs the length of the `'spawn'` state.
   *Today:* the renderer assumes 0.6 s, the value of `TUNING.director.spawnTime` when this was written.

5. **Where things are.** The contract says a character's `(x, y)` is the centre of its feet and says nothing
   about anything else. Please add one line each for:
   - `pickups[]`: the simulation sends the *centre* of a 12 px box. The renderer assumes exactly that and stands
     the art 6 px lower. If the box changes size, coins will float or sink.
   - `areas[]`: centre of the circle for `telegraph` and `whirl`; middle of the strip at ground height for
     `volley` (`r` is half its length); middle of the puddle at ground height for `pool`.
   - `FxEvent.x, y`, per type. The renderer assumes what the simulation does today: `hit`, `crit`, `explode`,
     `deflect`, `heroHurt`, `ability` at the middle of the body; `shove` at chest height 30 px in front of the
     hero; `heal`, `fervorUp`, `fervorDown` at the top of the hero's box; `kill`, `spawn`, `dodge`, `jump`, `land`,
     `revive`, `heroDown`, `spawnerStage`, `spawnerDead` at the feet; `gateOpen` at the foot of the gate; `toll`,
     `beat`, `missionEnd` at the hero (the renderer starts the Toll's shockwave from the bell tower itself).
   - `FxEvent.value` for `pickup`: a gold amount, except for an item, where it is the rarity. The renderer uses
     it that way (the sparkle ring takes the rarity's colour).

6. **Optional: where a shooter is aiming.** Add `aim?: number` (radians) to `EnemyView` during a shooter's
   `'windup'` and `'attack'`. *Today:* the bow always points straight ahead, even when the arrow leaves upward.

## Not the contract, but the same conversation

7. **Hit boxes against the approved art.** The art is drawn at the tone mockup's size. `data/enemies.js` has the
   brute at 54 x 78; the mockup's big lad is about 104 wide and 165 tall with his crown, so arrows fly through
   his chest and head without touching him. A box near 96 x 150 would match what the player sees. Smaller gaps:
   the burster is drawn 64 tall on a 40 box, the shooter 62 on 50, and the hero 76 to the top of the hood on a
   56 box (the usual generous hurt box; probably fine).
   *Today:* art keeps the mockup's proportions. Shrinking the brute to his box would make him one and a half
   skeletons tall.

8. **The gate's height.** The gate is drawn 230 px tall. If the wall behind it has no top, a double-jumping
   hero meets an invisible wall above the pillars. Either stop the wall at about 240 px or say so, and the
   renderer can draw something taller.

9. **The pile's clock.** The bone pile starts to rattle when its `stateT` passes 1.4 s, so the rattle leads into
   the 2.5 s reassembly. That needs `stateT` to count from the moment the pile fell.

10. **`npm test` on this machine.** `package.json` runs `node --test test/`. On Node 22.24 a directory argument is
    not searched: the run fails at once with "Cannot find module .../test" and no test is executed.
    `node --test` with no path, or `node --test "test/*.test.js"`, works. With no path the runner executes every
    file under `test/`, the e2e scripts included, so `test/e2e/render-gallery.mjs` exits straight away when it sees
    it is running under the test runner (`NODE_TEST_CONTEXT`); `test/e2e/play.mjs` has no such guard.
