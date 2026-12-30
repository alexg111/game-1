# Bellbreakers: architecture

Design lives in the plan document (linked from `CLAUDE.md`); a local export may sit at `docs/PLAN.md`, which is not committed. This file says how the code is put together.
Shapes and constants live in `src/shared/contracts.js`. Read both before writing code.

## Hard rules

1. **Plain stack.** JavaScript ES modules, no build step, no dependencies, no game engine. Canvas 2D for drawing.
2. **Headless core.** `src/shared`, `src/sim`, `src/link`, `src/data`, `src/game` use no browser APIs and run in Node 22. Only `src/render`, `src/ui`, `src/touch/touch.js`, `src/pad/pad.js`, `src/pad/menu.js`, `src/input.js` and `src/main.js` touch the DOM, and only `src/audio/player.js` and `src/audio/band.js` the browser's audio.
3. **Deterministic.** No `Math.random`, `Date.now` or timers in the headless core. Use `src/shared/rng.js` and the tick clock. The same seed and inputs give the same run on one JavaScript engine. Engines differ in the last digit of some maths functions (`Math.atan2` in Node 22 and Chromium 159, for one), so a run in Node and the same run in a browser can drift apart: never build on them matching.
4. **Co-op-ready.** Heroes are a list, never one global player. The hero side and the horde side exchange data only through the link (below). Neither side reads the other's objects.
5. **Content is data.** Classes, talents, items, bonuses, enemies and missions are tables in `src/data`.
6. **Original and in tone.** Illustrated realism with a dry, cheeky narrator: `docs/art/README.md` has the look and the reference pictures, `docs/art/HOW.md` how it is made. Nothing from any existing game: no names, characters, art, levels or text.
7. **Test first** for simulation and game logic: write the failing `node:test` test, then the code.
8. **Stay in your lane.** Each task owns the folders listed below. Do not edit other folders or `src/shared/contracts.js`. If the contract is wrong or missing something, write the exact change you need in `docs/requests-<area>.md` and work around it locally.
9. **Stay in this folder.** Work only inside this project folder. Module tasks do not run git commands; the lead commits.

## Modules

| Folder | Holds | Owner task |
| --- | --- | --- |
| `src/shared` | contracts, seeded RNG, small maths helpers, level scaling (`scaling.js`), what a hero's screen shows (`view.js`: the camera and the horde both go by it) | lead |
| `src/sim` | hero side, horde side, physics, projectiles, enemies, spawners, director, session | sim |
| `src/link` | the link: loopback transport with optional delay and loss (`loopback.js`); over a network (`net.js`), packed (`pack.js`); a line for tests (`wire.js`) | sim |
| `src/party` | playing together: who is in the room, the run they are on, whose device runs the horde (`party.js`; no DOM); the WebSocket, the relay's address and this page's id (`line.js`) | lead |
| `relay` | what the players' messages go through: the rules (`room.js`), at Cloudflare (`worker.js`); on this machine it is `tools/relay.js` | lead |
| `src/data` | `enemies.js`, `tuning.js`, `missions/*` (sim); `classes.js`, `talents.js`, `items.js`, `affixes.js`, `legendaries.js` (game) | sim / game |
| `src/game` | hero stats from class + level + talents + gear, item generator, drops, XP, merchant, save | game |
| `src/render` | Canvas 2D renderer, art, effects, HUD, camera | render |
| `src/ui` | camp screens (DOM), styles | ui |
| `src/touch` | the phone's controls: `touch.js` and `touch.css` (fingers, buttons), `aim.js`, `dodge.js`, `jump.js`, `shoot.js` (what a thumb means; no DOM) | lead |
| `src/pad` | a controller: `pad.js` (asked once a frame: the fight's input, or the menus), `menu.js` (moves the focus about and presses what has it), `read.js` (what sticks and buttons mean; no DOM), `steer.js` (where a push goes; no DOM). It aims with `src/touch/aim.js` | lead |
| `src/audio` | sound: `sounds.js` (every sound of a fight and the event that plays it, as data), `menu.js` (the same for what is pressed in the menus), `music.js` (the tunes, as data), `band.js` (the instruments; mixes a tune), `synth.js` (recipe to samples; no browser), `player.js` (Web Audio: how many at once, volume, starting and stopping) | lead |
| `src/main.js`, `index.html` | boot, loop, input, scene switching | lead |
| `test` | `sim-*.test.js`, `game-*.test.js`, `e2e/*` | each task its own files |

## The seam: hero side, horde side, link

```
 input ─▶ HeroSide (one per player)                 HordeSide (one, on the host)
          own hero: movement, attacks, health        enemies, spawners, director,
          own projectiles and hit checks              gates, mission progress
          own pickups, drops, XP, gold               status effects on enemies
          builds ViewState for the renderer
              │  publish HeroState                        │  publish HordeState
              ▼                                           ▼
          ┌──────────────────────── link ────────────────────────┐
          │ latest state wins · may be late · may be lost        │
          └───────────────────────────────────────────────────────┘
```

- **Latest-state-wins.** Each side publishes one plain JSON-able state object several times a second. A newer state replaces an older one. States can arrive late or not at all.
- **Things that must arrive ride as rolling lists.** Damage reports, deaths, enemy shots, explosions: each entry has a sequence number, and each published state repeats the recent entries (about 1 second's worth). The receiver applies every sequence number once.
- **Shooter-side hits.** A hero's projectiles are simulated hero-side against the enemies that hero currently sees. A hit becomes a damage report `{enemyId, damage, element, elementPower, knockX, cause, crit, last, chill, pin, barbs}` (and where it came from, how long it stuns, and which of a boss's parts it landed on). The horde side applies it and decides deaths.
- **Victim-side damage.** The hero side decides whether an enemy swing, shot or explosion hurt its own hero, from what it sees. The horde side decides *that* an enemy swings (an attack counter on the enemy), fires (a shot entry) or explodes (an explosion entry).
- **Per-hero loot.** When a hero side sees a death, it calls its `DropRoller` and spawns its own pickups. Every hero gets their own drops from every death.
- **Heroes help each other through their states** (`src/sim/allies.js`). A hero publishes its auras, how far it taunts and its banner while one stands. Every hero side works out what that means for its own hero (damage, haste, cover, mending), its own auras and banner included, so nothing about them is different alone. The horde side reads the banner and the taunt when an enemy picks a target. Food shared by The Last Loaf goes to the other heroes as a rolling list, `gifts`, like everything that must arrive once.
- **Gold and thieves.** Gold belongs to each hero side, thieves to the horde. While a thief is about, a hero publishes where some of
  their gold lies (`litter`). The hero side sees a thief reach a coin, takes the coin away and reports it (`robbed`); the horde side
  only counts pieces and decides when the thief runs. Each hero side remembers what it lost to whom, and pays itself back double
  when that thief dies. One that gets away goes on a rolling list, `escapes`.
- **Chests are each hero's, shrines are everybody's** (`src/sim/use.js`). A chest is rolled hero-side with that hero's key, like a drop
  (the roller is asked about a "death" of type `chest`). Asking a shrine is a report (`pray`); the horde side decides, once, and publishes
  what is left of the blessing, so every hero side finds the same one in the state it has. A blessing swaps `ctx.stats` for a changed copy.
- **Interpolation.** The hero side draws enemies and other heroes between the two most recent states it has. With the solo link settings there is no added delay.

### Link API (`src/link/loopback.js`)

```js
const hub = createLoopbackHub({ rateHz: 60, delayMs: 0, jitterMs: 0, loss: 0, seed: 1 });
const ep = hub.join('hero-1');   // or HORDE_PEER
ep.publish(state);               // may be called every tick; the endpoint sends at most rateHz states a second, always the newest
ep.peers();                      // Map<peerId, { state, seq, age }> : the newest delivered state of every other peer
ep.leave();
hub.step(dt);                    // advances delivery; deterministic, no timers
```

Published states are deep-copied (as a real network would), so no side can hold a reference into another.
In co-op the horde state will ride inside the host player's published state; the loopback keeps it as its own peer, `HORDE_PEER`.

### Side and session API (`src/sim`)

```js
createHordeSide({ mission, endpoint, seed })            // .step(dt)
createHeroSide({ heroId, stats, mission, endpoint, dropRoller, seed })
                                                        // .step(input, dt)  .view() -> ViewState  .result() -> MissionResult | null
                                                        // .abandon() -> MissionResult: leave now, as a failed mission
createSession({ mission, heroes: [{ id, stats }], link: { rateHz, delayMs, jitterMs, loss }, dropRoller, seed })
                                                        // .step(inputsById, dt)  .hero(id)  .horde  .hub
```

`createSession` is what `main.js` and the tests drive. Solo play is a session with one hero and the default link.
A default `dropRoller` (gold, XP and food only) lives in `src/sim` so the simulation runs without `src/game`.

### Playing together

```
 main.js ─▶ party.js ─▶ line.js ═══ relay ═══ the others' pages        room.js: who is there, who is host
               │ play()
               ▼
          sim/party.js: HeroSide, and HordeSide if this device is host ─▶ link/net.js: near by loopback, far by message
```

- **One hub for each device** (`createNetHub`), with the endpoints of the loopback. The host's own hero hears its horde every tick, as alone;
  everything goes out 15 times a second in one message. `pack.js` knows no field names, so **a new field in a published state needs nothing**. Messages are let out as
  evenly as they were sent. Lists of which nothing may be lost, not even when a page stalls, are named in `MUST_ARRIVE` (`src/sim/rolling.js`).
- **The relay says who is host**, and everybody hears it in the same order as everything else, so there are never two. Whoever cannot hear it runs a horde of their own.
- **A horde changes hands** by its last published state (`src/sim/handover.js`). It has a name (`by`), and hero sides read its lists afresh when that changes; `applied` says how far it got with
  each hero's reports. An enemy with something in it that is not published, and that matters for longer than one blow, needs a line there.
- **Company** (`src/sim/company.js`, `ctx.party`): being got up, and `deeds`, the FX events of a hero that the others are shown (`SHARED` in `src/sim/fx.js`). None of it applies in `createSession`.
- **What everybody has to agree on** is in the run (`party.setOff`): the mission, the seed, the tier, and the level of whoever sets off, by which `atTier` goes on every device. What a hero finds goes by that hero.
- A hero id is new every time somebody joins, because reports are numbered from one.
- `run.together` in `main.js` is the difference between the two kinds of mission there: time does not stop.

### Missions as data

A mission is one file in `src/data/missions`, built from the pieces in `terrain.js`, and listed in `index.js` in the
order it opens, a realm at a time (`REALMS`). `src/game/unlocks.js` works out what is open from the missions a save has finished,
so nothing about unlocking, or about the clapper a broken bell yields and the realm it opens, is stored in the save. The typedefs are `MissionDef`, `ZoneLock`
and `ZonePhase` in `src/shared/contracts.js`.

What the ground is made of and what stands on it is data too, and the same in every type of mission:

- `platforms`: ledges (feet only, from above) and blocks. A block marked `earth` is the top of a hill, and one that `hangs` is rock coming down from the roof.
- `ramps`: a **bank** is solid earth down to the ground; a **plank** only holds feet, so it can be passed under and dropped through. It is
  the middle of a body's feet that rests on a slope. Everything that asks where the ground is asks `src/sim/level.js`.
- `barrels`, `loads`: traps (`src/sim/traps.js`). The horde side owns them and publishes those not yet set off. To a hero side they are
  targets like a spawner (`seen.standing`), so every weapon works on them. What they do when they go off is a burster's blast that spares heroes.
- `beds`, `slings`: only a hero's jump looks at them, so nothing about them crosses the link.
- `plots`: fresh earth, with hands in it (`TUNING.grip`). Also the hero side's own business (`src/sim/hero-body.js`); a Toll of the Risen comes up out of them.
  The Sexton leaves more of it as he digs (`leaveEarth` in `src/sim/sexton.js`). That is the horde side's: it is published (`plots` in the view, which has only his), and a hero side counts it with the mission's own.
- `ropes`: his as well, and only in his tower. Each is a trap: `hang` while nobody is at it, `taut` while he pulls it, which is the only time a hit does anything, and `fall` once it is
  cut, when the bell at the top comes down as a trap of its own.
- `props`: what holds up the roof over the Pit Boss, a quarter of it each (`src/sim/roof.js`). What is published of each is one number, `left`: null while it stands, the seconds until its quarter comes down, or 0 once that has.
  What has come down is a hole in the roof and a heap on the floor for the rest of the mission. Each side has a room of its own (`ownRoom`), the mission with `ramps` and `holes` that go by those numbers (`fitRoom`), so
  whoever asks where the roof is (`ceilingOver`, `holeOver`), what one can stand on or what stops a shot is told how it is now, and nobody has to know why. A heap is two ramps with a `base`, the floor it lies on.
- `bronze`: the last floor of the siege is cast while everybody is on it (`src/sim/bronze.js`). What is published is when it began and when he was beaten (`{at, down}`, by the horde's clock); how high it stands follows from that
  (`bronzeOn`), as where a press is does, so both sides work it out for themselves and it is the same for everybody, over a bad line and after another player has taken over the horde. Each side has a room of its own here as well (`ownRoom`), with `flooded`,
  the height of it by now, and `level.flood`. Whoever asks for the floor (`surfaceBelow` in `src/sim/level.js`, `floorUnder` in `src/shared/view.js`) or for somewhere to turn up (`dryAt`) is told of a ledge that is clear of it.
  A hero side hurts its own hero and throws them clear (`stepBronze`): it always leaves them some health, and whoever is down is washed up on a ledge. The horde side sinks whoever walks and closes the tents it reaches (`runBronze`), and keeps the hoist ahead of it. Once he is beaten it
  runs off, and everything is as it was.
- `belts`: they carry whoever stands on them, on either side, at `v`.
- `rails`, `presses`: a timetable, `every` so many seconds from `at` (`src/sim/machines.js`). Where a cart or a press is follows from the clock, so both sides
  work it out for themselves and nothing is sent: the hero side hurts its own hero, the horde side its enemies.
- A zone may be `dark`, which is in the picture and nowhere else (`src/render/machines.js`), and may have a `barrage`: stones over the wall, on marks (`src/sim/barrage.js`).

Each realm has its own of these and shares them with no other: plots in the Barrowfields, rails, hanging rock and the dark in Deepwarren, belts and presses in the Foundry, slings
and barrages in the siege. `test/sim-variety.test.js` holds the missions to that.

`test/sim-missions-ground.test.js` has the rules a layout keeps: how steep, what a ramp leads to, what may hang over what.

What the types of mission use:

- **March**: zones from left to right, a gate at the end of each, a bell to walk to (`end`).
- **Vigil**: one zone with a `holdout` lock, and no `end`: it is complete when the lock is met, and whatever is still up
  lies down. `phases` change the mix, the Tolls and the `round` at set seconds, and a grave with a `phase` opens with it.
- **Belfry**: zones stacked upward. Each has a `floor` (the y it is fought on) and a `hatch` (the y of the floor above),
  which is a ceiling to heroes until the lock is met. Encounters start when a hero sets foot on the floor. An enemy a
  storey below every hero is forgotten, so that it does not take up room in the crowd; how high a storey is, the floors say. The last champion's `phases` go
  by the share of health left (`below`), and the last lock is `bell`: a spawner that hangs, sends nobody out and cracks.

Any mission may list `shrines` and `chests` ({ x, y }, standing on something). `test/sim-missions.test.js` has the rules: a chest only
after an encounter elites come to, nothing within reach of anything else.

The Sexton, the Pit Boss, the Great Escapement and the Bellfounder are enemies like the others (`src/data/enemies.js`) with their behaviour in
`src/sim/sexton.js`, `pitboss.js`, `escapement.js` and `bellfounder.js`. They are sent over the link like any enemy; their phase is not, because both
sides can read it off their health.

What the four have in common is in `src/sim/boss.js`, and `isBoss` (`src/data/enemies.js`) says who is one: a champion that is an ordinary enemy made larger is not.

- **Dazed**, whoever or whatever brought it about, a boss takes `TUNING.boss.dazed` times the damage. A hero can daze one for a fifth of the time at most (`dazeFor`).
- **Between two phases** nothing hurts or holds a boss. A blow stops at the health where the next phase begins; the boss is `safe`, which is published, until it has been
  opening the new phase for `opens` seconds (`isDue`, `openPhase`). A boss's own file only says what it opens a phase with.
- **Parts.** A boss with `breakable` in its numbers can lose what is listed there, all but the last. The hero side says in its report which parts a hit landed on (`parts`, bits): a blast has
  every part in its circle, anything else the one nearest to the height it strikes at. The horde side takes the damage off the boss once and wears each of those parts by as much
  (`wearParts`), and publishes which are `broken`. A hero side that sees another bit of it set raises `FX.PART`, so everybody sees the same one go. How far a part is worn is not published.
  `partAt` is the part a hero at a given height aims at, for a thumb (`src/touch/aim.js`) and for the stand-in. The Bellfounder's two are the chains of his hoist, so until he is up on it both count as gone (`notYet`).
- **A press** dazes a boss that has `pressed` in its numbers (`pressBoss`), as often as that says.
- **What has caught him.** The Sexton's own earth and his bells daze him for longer than anything else does. What gets hold of the Pit Boss is the roof, a cart of his own
  that is sent back (a dodge into it does that, `stepShots`), and the end of the roof when he goes along it. Which it was is published (`caught`: 'earth', 'bell', 'roof', 'cart', 'hole', or 'muster' for one of the small bells the Bellfounder hangs), for as long as it lasts:
  it is a picture of its own, and a hero side that sees it begin raises `FX.CAUGHT`.

Anything may **mark** a spot before something comes down on it (`src/sim/marks.js`): the horde side puts where, how wide and how long
from now on a rolling list, `marks`, every hero side shows it as a 'telegraph' area and counts it down by its own clock, and what
lands is an explosion like any other. What a fallen enemy had marked is called off on both sides.

### Factions

A mission names its `faction`, and `FACTIONS` in `src/data/enemies.js` says everything that is different about it: what it is weak
to, what its shooters loose (`shot`), what it comes out of (`spawners`: 'graves', 'tunnels', 'forges', 'tents'), what each trade is called, and
its twist as numbers. The behaviours read those numbers and never the faction's name: `piles` for the Risen, `climbs` for the
Warren-folk, whose going up walls and along the roof is in `src/sim/enemy-ai.js`, `winds` and `repairs` for the Clockwork Host, and `shields`,
`lobs` (`src/sim/lob.js`: a shot with gravity, `g`, and a mark where it will land) and `rides` for the Standing Army.
Each faction also has two enemies nobody else has, in every one of its missions: `hound` and `ghost`, `mole` and `coat`, `trolley` and `musicbox`, `balloon` and `ballista`, each
in `src/sim` under its own name but for the `coat`, which fights like anybody and comes apart into rushers (`parts`). The states in which there is nothing to hit are its `hides`: ask `isHidden`.
How a Toll of theirs arrives is `toll`: its `way` is 'plots', 'roof', 'column' or 'ranks' (`src/sim/director.js`).
How fast an enemy goes and gets round to the next thing is `paceOf` (hasted, cheered, wound up); how far one is wound is sent over
the link (`wound`) to be drawn. Pictures, effects, sounds and the narrator's lines go by the faction as well: `ARTS` in
`src/render/enemy-art.js`, `PLACES` in `world.js`, `HOLES` in `spawners.js`, `INSTEAD` in `src/audio/sounds.js`, `TUNES` in `src/audio/music.js`, tables in `hud.js`.

A mission may have a **roof** (`MissionDef.roof`): so many px above the ground, or above each floor of a tower. `src/shared/view.js`
(`roofOver`) says where it is, for both sides and the picture. It stops a hero's head and nothing else.

### Tiers

Every mission can be played at three tiers. Tier 1 is the mission as its file has it. What the others change is a table, `src/data/tiers.js`:
how far above the hero the enemies are, as a share of the hero's level (`above`, and about half of that in a bell tower, `inTower`: more health and harder blows), how much harder still they hit (`hits`), how often elites come and with how many modifiers, the odds of each rarity, and the least rarity that is found there at all.

- `src/game/tiers.js` makes the mission of a tier: `atTier(mission, tier, heroLevel)` is a copy with another `level`, other `stars` and a `tier`; for the first
  tier it is the mission itself. Everything that scales reads `mission.level` as before, and only what the level does not say asks `tierOf(mission.tier)`.
- A new realm has its tiers by itself: nothing about them is written in a mission's file.
- What is open is worked out in `unlocks.js`, like everything else about unlocking: a tier opens when the realm's bell has been broken at the one before.
- A save keeps stars and best score by `recordId(id, tier)`: the mission's id for the first tier, `barrowfields-1@2` for the next. No new save version: older saves and
  codes are read as they are, and an older build keeps what it does not know.
- An elite's second modifier is `elite2`, beside `elite`. Ask with `hasMod(e, mod)` (`src/sim/elites.js`), on either side, never by comparing `e.elite`.

### How the page fits together (`src/main.js`)

`main.js` owns the save and the flow: title, camp, mission, results, camp.

```js
loadSave(localStorage)                                   // src/game/save.js: { save, status }
computeHeroStats(activeCharacter(save), save)            // src/game/stats.js: HeroStats for the session
atTier(missions[id], tier, character.level)              // src/game/tiers.js: the mission as it is at a tier
createDropRoller({ missionLevel, classId, tier, itemLevel }) // src/game/drops.js: per-hero loot
applyMissionResult(save, result, rollMissionChest(...))  // banks gold, XP, items and stars; restocks the merchant
createUi(root, host)                                     // src/ui/ui.js: showTitle, showCamp, showLoading, showResults, showPause, hide
renderer.prepare(mission, onProgress, hero)              // src/render/renderer.js: paints the mission's art behind the loading card
createSound()                                            // src/audio/player.js: .react(view.events, across, faction) every frame, .music(tune, hushed) every frame, .menu(sound), .set(soundOf(save)), .tap() on every tap and key, .away(hidden)
```

The camp never changes the save itself: it calls the pure actions in `src/game/save.js` and hands the new save
to `host.setSave`, which stores it.

Mute, the volume and the music's own volume live in the save's settings (`soundOf` and `setSound` in `src/game/save.js`), so they travel with a save
code. Audio does not exist until the first tap, because a browser would refuse to start it, and is stopped while the
page is out of sight.

A tune is added up once, when it is first wanted, a little at a time between frames, and given its echo by an
`OfflineAudioContext`. What comes out goes round and round: nothing has to keep time during a fight. The last tune plays on until
the next is ready. In a pause it is hushed and keeps its place; whoever moves its slider there hears it for three seconds.

## Starting values

These are first guesses to tune against the plan's feel targets, not requirements. Keep them in `src/data/tuning.js`.

| Thing | Value |
| --- | --- |
| Gravity, hero run speed, jump speed | 2400 px/s², 330 px/s, 880 px/s |
| Hero box, level-1 health | 28 × 56 px, 100 |
| Dodge | 220 px in 0.18 s, immune for 0.25 s, 0.9 s cooldown |
| Ground moves | dash as above; slide 340 px, low; sprint 60% faster for 1.5 s, the cooldown after it; blink 240 px at once; slam 3 x primary damage over 120 px; stomp 2.5 x primary on a head, and a bounce; barge 260 px straight through, 0.8 x primary each and thrown aside; dig in for 1.2 s, on the spot, 70% off every blow |
| Air moves | an air jump at 0.92 of a jump; glide at 110 px/s; hover for 1.6 s in all; updraft at 1.25 times a jump, every 4 s, and 0.4 x primary to whoever is under it; air dash as the dodge; dive at 620 by 900 px/s, 1.5 x primary over 95 px on landing; slates, one dropped a dodge, 1.5 x primary over 60 px. Three cloaks have none, and something else in its place |
| What is left lying about | a trap waits 60 s for a foot and holds whoever it is for 4 s, an elite for 1.6; mud lies 4 s and halves the pace of whoever walks in; a card draws everybody within 320 px for 3 s, and goes off |
| A heavy's charges | 1 to 3 as it comes, and a pickup is worth one. Most are used once a charge; the Lightning Rod's are good for 4 uses each, the Mousetrap's for 5 and the Bellows' for 8 (`uses`), and those go on for as long as the button is held. A pickup stays where it is until there is room for all of it |
| Heavies that are not thrown | a drink mends 30% of full health over 3 s and hurries its drinker by a quarter for 5; a rush goes 500 px in half a second, through everybody |
| A shot sent back (Whirl, the Bottled Draught, the Warden's shield with a talent) | 1.4 times as fast as it came, 235 damage |
| A shield, a door | stops everything from in front until it has stopped a fifth of its bearer's health (an elite) or as much as all of it (a pikeman's door), or a hit from behind, a barge or a stomp; a blast breaks a door too |
| Primary weapons (level 1) | `src/data/items.js`: 48 of them, ten or twelve for each class and four that anybody can hold, from 4 damage 14 times a second to 110 in one blow, 95 px to right across the screen; a common enemy has 185 health. Speed, damage and how many it strikes at once are one bargain: a plain one is good at two of them at the most, and but for a stream makes no more than four attacks a second, or about seven once everything has gone into it. Every weapon also changes its owner's health, damage reduction or speed |
| A hero's blow | 17, 17, 20.5 and 22 for the Fletcher, Reaver, Hexer and Warden: what abilities, moves and most perks go by, whatever is in the hand (`HeroStats.blow`) |
| A swing | lands at once on whoever is in reach (speed x life + size) and inside its arc (`spread`), 1 + pierce of them; knocks hostile shots down; one that comes back is worth half |
| An extra projectile | from gear or talents: 40% more damage in all. A shot shares it out among them, a swing is that much harder, and of what is planted one more may stand. A shrine's two more are whole ones |
| Pierce from gear or talents | whoever is struck beyond the number that the weapon pierces by itself takes 40% of the damage (`TUNING.beyond`); so does everybody behind the first few of a critical hit that pierces them all. The two halves of a shot that splits do 50% each (`TUNING.splinter`) |
| Barbs, burning ground | darts stay in for 3 s, at most 6 count, each for a share of its hit a second; a Kipper Smoker's cloud leaves a line of fire all along its flight, which is one pool of several patches: nobody has it twice for standing where two meet |
| Chill | by how heavy the hit is against the hero's blow, from 0.4 to 2 times, so that a rapid weapon does not freeze everybody |
| Volley | 2 s of falling arrows over 600 px ahead, 100 kill points to charge |
| Whirl, Cataclysm | 3 s of strikes around the hero; 3 s of the weapon's element falling, or a storm if it has none, 5 strikes a second over 300 px to each side, following the hero |
| On a string (`held`) | goes where the aim is while fire is held, as far as its string, striking the same one every `again` seconds; home when it is let go |
| A flail | goes round the hero while it is wound up, stopping hostile shots, and flies out and back when it is let go |
| A shaft (`shaft`) | light at once on the spot aimed at, `speed` x `life` away at most and past anything, on everybody within `blastRadius` to each side and 280 px up; its `trail` is as tall. A pool with a `high` is one |
| A ring, a beam | everybody within `blastRadius`, whichever way the hero faces; a line that arrives at once, up to a wall or the first body, and grows by `ramp` a second on the same one for 2 s |
| Something planted | stands where it lands and shoots by itself (`sentry`), `out` at once; holding fire puts them all down, another press moves the oldest |
| Something strewn | the same, but it lies in wait: whoever treads on it is hit whatever they hold up, dazed, and has used it up |
| Something that rolls | is thrown short, and from where it comes down goes along the ground the way its owner faced: quicker down a slope than up, off a ledge and on, until a wall |
| A ball | bounces, off people too, and then back towards its owner; whoever has fire held within 90 px of it boots it on, half as hard again as the first each time, up to six times |
| A pool that feeds | mends any hero in it by `feeds` of their bar once a second, as a banner does; the best one counts |
| A lance | held out in front: 15% of its damage standing, all of it at 330 px/s, up to 2.6 times that in a dodge; with `carry` it takes along whoever it meets |
| Behind something that `braces` | that share of a blow from in front is stopped, and arrows; the hero goes at half speed, and every blow winds the charge up by a quarter |
| Bulwark | a banner for 8 s: half damage to heroes within 200 px, enemies within 620 px go for it, and a thump of 11 blows over 220 px as it lands |
| The Warden's shield | stops hostile shots coming from the side she faces, from 55 degrees above level to 55 below; up again 0.15 s after the last throw |
| Auras | reach 260 px; the strongest of each kind counts |
| Fervor | steps at 0, 3, 7, 13, 20, 30 chained kills; drains after 5 s without a kill; a hit costs the progress towards the next step; +25% gold and XP and +20% ability charge per step |
| Rusher | 185 health, 150 to 190 px/s, 12 contact damage; in the Deepwarren 185 to 225 px/s and 14 |
| Shooter | 260 health, holds 260 to 500 px away and in the hero's view, shot every 3.2 s after a 0.4 s tell, 380 px/s, 14 damage; archers take turns, 1.2 s apart at each hero |
| Flyer | 102 health, sine swoops, 8 contact damage |
| Burster | 235 health, 220 px/s, 0.5 s fuse, 120 px blast, 20 to heroes and 110 to enemies, but another of its kind goes off with it |
| Swarm | one kind in each realm that comes eight at a time wherever one of anybody else would (`swarm` in `src/data/enemies.js`, `TUNING.swarm`), each with about a quarter of a foot soldier's health and each counting for 0.25 of one: in the room there is for a crowd, for Fervor and the ability, and in what it leaves. Never an elite or an old hand. Good boys; the small gobs out of a coat (44 health, 0.8 of the size), which the Pit Boss whistles for as well; Whirligigs; Dispatch Pigeons (46 health, 6 damage, both) |
| Old hand | any of the ordinary ones but a brute and a swarm, on its feet for longer: 1.7 times the health, 1.15 times the size, a tenth quicker, and worth 1.7 in everything it leaves; nobody at level 1, 2% more of them a level, 45% at most (`TUNING.oldHand`, `oldHandShare`) |
| Support | 310 health, holds 300 to 460 px away; every 7 s, after a 0.9 s tell, 62 health and 25% more haste for 4 s to whoever is within 260 px, and bone piles get up |
| Thief | 260 health, 235 to 250 px/s, 180 with something in the bag; five coins at most, a 5 s run, 1.6 s to dig; pays back double |
| Up and down | whoever goes for a hero on foot jumps as high as it takes to get onto the hero's ledge, up to 260 px (`TUNING.leap`), or onto the nearest one on the way there, and drops through to one below; archers, clerks and the like stay where they are |
| Ramps | at most 0.6 up for 1 along; heroes and enemies keep their speed on them |
| Barrel | 30 health, 0.4 s fuse, 150 px blast, 310 to enemies and 125 to a grave; the hit that lights it sends it off at 320 px/s, it bursts on whoever it meets, and downhill it gains speed and gets to the bottom first |
| Hanging load | 8 health; where it lands, 620 to enemies within 130 px and 200 to a grave |
| Bed | a jump from it starts 1.45 times as fast, which is about twice as high |
| Fresh earth | 0.3 s with both feet on it, running or not, and somebody has hold: rooted for 0.6 s, no walking and no jumping, and then two fifths of the usual speed for as long as they stay on it and 1.5 s more. A dodge tears loose of all of it, a jump clears it, and it does not take the same hero again for 4 s |
| Cart on a rail | 560 px/s, 1.3 s after its lamps; 16 to a hero, 420 to an enemy, more at higher levels like everything else; a jump clears it |
| Press | red floor for 0.9 s, then down in 0.12 on a strip 116 px wide: a hero under it is down, whatever they wear, unless a dodge or the like has them untouched just then; 530 to an enemy |
| Belt | carries everybody at 80 to 130 px/s |
| Siege sling | a jump from it: 1.25 times as fast up and 880 px/s along |
| Barrage | stones 1.35 s after their marks, one near each hero and the others 120 to 460 px off: 16 to heroes within 64 px, 310 to enemies, 50 to a tent |
| Shrine | 20 s: 2 more projectiles; or 2x attack speed; or no damage; or 1.35x speed and 1.15x jump; or 2x gold |
| Chest | a key from 1 elite in 4; 2 or 3 items, one of them rare or better |
| Brute | 540 health, 70 px/s, 0.8 s wind-up then a 520 px/s charge, 30 damage and knockback |
| Good boy (Risen) | 40 health, 250 to 280 px/s, a swarm: eight at a time; crouches 0.4 s, then a jump of 480 px/s along, 8 damage |
| Great-aunt (Risen) | 270 health, through everything at 105 to 125 px/s; nothing hits her until she gathers herself, 0.75 s, and speaks: 20 damage over 124 px; then 2 s sulking |
| Short cut (Warren-folk) | 270 health, 270 px/s underneath, out of reach there; a mark of 0.75 s, up with 19 damage over 66 px, dazed 0.9 s, about for 3.6 s |
| Ordinary gentleman (Warren-folk) | 310 health, 92 to 104 px/s, umbrella 22 damage after 0.6 s; then he is eight small rushers |
| Sweet trolley (Clockwork) | 450 health, 230 to 245 px/s, 19 damage to whoever is in the way; turns round 620 px beyond a hero |
| Musical box (Clockwork) | 320 health; opens for 0.8 s, then four rows of five notes, 11 damage at 185 px/s, then 4.6 s of rest |
| Observation balloon (Standing Army) | 290 health, 165 to 205 px overhead; a sandbag every 2.6 s, 18 damage over 58 px on a mark; brought down, the basket falls on whoever is underneath |
| Ballista crew (Standing Army) | 490 health, 330 to 480 px away; 1.4 s along a line that no longer moves for the last 0.5; a bolt of 33 damage at 1250 px/s, every 4.4 s |
| Risen twist | 20% of rushers leave a bone pile that reassembles after 2.5 s unless hit again, burned or blasted; the second death gives no reward |
| Warren-folk twist | up any wall in the way at 260 px/s; 40% of the rushers from the sides come along the roof, hang 0.5 s over a mark, and drop; no swing for 0.4 s after |
| The Pit Boss | 1150 health before the mission's 7.5-fold; a prop, 22 damage after 0.8 s, which breaks at a tenth of his health; a cart, 14, at 430 px/s, to the wall and back, which dazes him for 1 s if it is sent back, as a dodge into it does; from two thirds a drop from the roof, 22 over 120 px after a mark of 0.85 s; from one third a whistle for 3 more. Without a prop his rests are a fifth shorter and he wrenches the next out in 1 s; 1.5 s later that quarter of the roof comes down on 200 px to either side of a mark: 24 to a hero, 1000 to him and 2.5 s dazed. Coming off the end of the roof dazes him for 1.8 s |
| The Sexton | 1150 health before the mission's 6-fold; the spade, 18 damage after 0.7 s; five clods, 7 each; from two thirds he digs, and comes up under a hero 0.85 s after his mark, 18 over 115 px, then 1.3 s of rest; 120 px of fresh earth where he went in and where he came up, 6 at most; from one third he hurries to a rope at 250 px/s and rings twice in 1.9 s, 10 a ripple. His own earth or a bell (750 damage) has him for 2.5 s |
| Clockwork twist | 85% of its pace at first; from 3 s on it winds up to 135%, over 15 s; champions and hasted elites do not wind; a Tinker mends twice as much as anybody else's |
| Any boss | dazed, twice the damage; a hero dazes it for one second in five at most; between two phases nothing hurts it for 1.1 to 1.65 s |
| The Great Escapement | 1000 health before the mission's 20-fold; the pendulum, 22 damage after 0.9 s, 150 px to both sides and 56 up; weights, 3 over 89 px after a mark of 0.95 s, one every 0.55 s, 3 / 4 / 5 by phase; from two thirds a swing along the beam, 22, up to 280 px to either side of its mark; from one third every other 178 px of the floor and 1.35 s later the rest, then 1.9 s run down. Three parts, each with 15% of its health: one that breaks dazes it for 1.5 s, and every rest is a fifth shorter from then on. A press dazes it for 1.5 s, once in 8 s |
| Standing Army twist | 20% of rushers carry a door: nothing from in front until a blast, a hit from behind or as much as the bearer's own health; loaves are 1.3 s in the air and burst over 54 px on a marked spot; the cavalry's charge gains or loses up to 90% of a slope's steepness |
| The Bellfounder | 1000 health before the mission's 11-fold; the ladle, 22 damage in front of him after 0.8 s, 138 px; bronze from it, 4 a touch, 560 px along the floor from 0.9 s, 0.6 s in any one place, then he is busy for 1.4 s; a row of bells, 7 over 74 px after a mark of 0.95 s, one every 0.2 s and 172 px, with one missing; from two thirds 3 small bells at a time, 8 health, a pikeman every 7.5 s each, and one that comes down on him does 400 and has him for 1.5 s; from one third the hoist, 105 px over the bronze, and either chain breaks at a tenth of his health, which dazes him for 3 s: from then on he rests 0.7 times as long |
| Bronze over the floor | up to 130, 250 and 370 px, 10.5 s apart, marked for 4.5 s and 6 s on the way each; 15% of a full bar to whoever is in it, thrown 230 px up; runs off at 95 px/s when he is beaten |
| Roof | 470 px above the ground; in Deepwarren's shaft, 480 above each floor; none in the Foundry or the keep, whose floors are 500 apart |
| Spawner | 500 health, three stages by thirds, one enemy every 2.1 / 3.2 / 4.6 s, never more than 17 of its own alive |
| Crowd cap | 11 alive for one hero, +6 per extra hero, a swarm counted at 0.25 each: `TUNING.crowd` says 28 and 14, and its `share` is how much of that, of every Toll, guard and escort and of how often the rest come there really is (0.4); a mission may ask for a smaller crowd, and its Tolls, guards and graves go by the same share (`crowd` in a MissionDef: 0.7 to 0.9 in the first realm) |
| Director | Build 25 s, Toll (a wave: partly out of the plots, mostly along the roof, all from one side, or in three ranks 1.9 s apart, by faction), Breather 10 s with food; each cycle's Build is 15% shorter, floor 10 s |
| Opening | a mission's first 3 s are calm: no guard comes unless it or its grave is hit, and the wave of a hold-out is still on its way; for 10 s nobody turns up within 400 px of a hero, nor does a guard stand that near the start. No grave of a first encounter is nearer than that (`test/sim-opening.test.js`) |
| Hold-out | a fixed number of waves of 1.8 Tolls each, and nobody besides them but the graves' guards. The next comes 18 s after the last (17 to 22 in a Vigil), or 1.5 s after all but a quarter of a wave are down, whichever is sooner; what that saves comes off the clock, and food comes with each. Waves pile up: there may be five times the usual crowd at once (`TUNING.holdout.crowd`), and whoever there is no room for comes as soon as there is. Where it has got to follows from the clock alone (`src/sim/rounds.js`) |
| Food | heals 25% of max health; 9.5% drop chance |
| Second winds | 2 per mission: up after 2 s at 50% health, briefly immune |
| One blow | takes 45% of a full bar at most, before a raised shield or a banner has its share of that; then immune for 0.8 s |
| Enemy and item scaling | 8% a level for what items give. Enemies' health grows by what a plain weapon keeps up with, and for ordinary ones to 3.8 times that by level 25, for brutes, champions, bosses and graves by 3% a level; enemies hit for the damage above times 1.5 at level 1, 3.3 at 5, 8.9 at 11, 24 at 20 and 49 at 30 (`src/shared/scaling.js`) |
| Levels | 1,170 experience for the second, 426,330 for all 30: whoever goes through the missions in order comes to those of the first realm at about their level, and to those of the last three to five above it (`xpToNext` in `src/game/progression.js`) |

## Tests and commands

```
npm test                          # every unit test (test/*.test.js), no browser
node test/e2e/play.mjs            # the whole game in headless Chromium, played by a bot; add --perf for frame times
node test/e2e/render-gallery.mjs  # every piece of art and the HUD, as screenshots, with a draw-time check
node test/e2e/ui-camp.mjs         # the camp screens: screenshots and click-through checks
node test/e2e/touch.mjs           # the touch controls on two sizes of phone, and handing over to keyboard and mouse
node test/e2e/pad.mjs             # a controller: title to fight and back, every control in the camp within reach, handing over to keyboard and mouse
node test/e2e/coop.mjs            # playing together: three pages by hand, from the invitation to coming back in, a beginner at a harder tier, and four bots. Takes --only people|tiers|bots
node test/e2e/sound.mjs           # sound: every effect and a whole mission by numbers, mute, volume, going out of sight
node tools/measure-campaign.mjs   # the realms played in order by a stand-in for a person: completion, length, downs, scores. Takes [seeds] [mild|strict|weak] [classes, or class:branch, with commas] [last mission] [tiers] [rated|chosen|bare: how it dresses] [times the experience]
node tools/measure-bosses.mjs     # each boss fought again and again by whoever got that far: won, how long, how much of it dazed, which part went first. Takes [seeds] [times] [bot, and what it has in mind: mild+dazed+lead] [classes] [tiers] [missions] [floor|tower] [file to keep the characters in]
node tools/measure-weapons.mjs    # every primary weapon by itself, plain, played by the stand-in. Takes [seeds] [missions: 1,3,5, ids, or all] [a class, family, base or base:class, with commas; what anybody can hold is tried by each class] [mild|strict|weak] [tier: then the heroes are finished ones]
node tools/measure-blows.mjs      # every primary weapon against a crowd that keeps coming: how many fall to one blow, how many it takes, and what more damage or more speed would bring. Takes [levels, with commas] [goes] [who]
node tools/measure-legendaries.mjs # what each legendary's power changes in one mission. Takes [seeds] [mission] [ids, with commas]
node tools/measure-party.mjs      # every mission played by a party: completion, length, downs, and whether they counted the same dead. Takes [players] [seeds] [mild|strict|weak] [missions]
node tools/serve.js 8080          # static server for the browser build and Playwright, with a relay beside it
```

- Simulation and game logic: `node:test`, no browser.
- Browser checks: Playwright is installed globally (`require('playwright')`, `chromium.launch()` with no options). Do not install anything.
- Performance budget: one simulation step with 150 enemies and 2 heroes under 2 ms in Node; a rendered frame with 150 enemies under 8 ms of script time.

## Reporting back

Each task keeps two short files and returns their content in its final report:

- `docs/requests-<area>.md`: contract changes it needs, exactly.
- `docs/decisions-<area>.md`: the judgment calls it made that the owner might want to revisit, biggest first, one line each with the alternative.
