# Handoff: where the work stands

Written on 27 December 2026, and brought up to date on the 30th, for whoever continues, human or model. The public page is https://alexg111.github.io/game-1/,
served by GitHub Pages from `main`. Read `CLAUDE.md` first, then this file. For anything visual, read
`docs/art/README.md` (the look) and `docs/art/HOW.md` (how it is made). Private links (the plan doc, the playable
preview, the design canvas) are not in this repository: they are in the plan doc's Build briefs tab, under "Handoff".

## What exists

A slice for one player, or for up to four together, playable from title to camp and back, all of it in the look the owner chose:

- the Barrowfields: three Marches, a Vigil held until dawn, and a bell tower to climb with the Sexton at the top. They
  open in order, and the tower wants 8 stars from the others. The Sexton's holes and his two bells can be turned against him now (212 to 224);
- Deepwarren, the second realm: five more missions, opened by the clapper of the Barrowfields' bell. The Warren-folk climb the
  walls, come along the roof and drop, and bring twice the thieves; the Pit Boss keeps the bell at the top of the shaft
  (`docs/DECISIONS.md`, 108 to 120). It is on `main` at the owner's word, and only bots have played it. The roof over him can be brought down now (225 to 240);
- the Foundry, the third realm: five more, opened by Deepwarren's clapper, against a clockwork household whose guests never
  came. They start slowly and wind themselves up the longer they are about; the Great Escapement keeps the bell at the top of the clock
  tower (`docs/DECISIONS.md`, 121 to 134). It is on `main` at the owner's word, and only bots have played it. The Escapement now comes apart (197 to 211);
- the Long Siege, the fourth realm: five more, opened by the Foundry's clapper, against an army that has been outside a castle for eleven
  years and was never told to stop. Some of them carry doors, the cooks throw bread over things, and the Bellfounder himself is at the top of the keep
  (`docs/decisions-siege.md`). It is on `main` at the owner's word, and only bots have played it. He now casts the floor under whoever is fighting him (251 to 264);
- in each of the four, two enemies, a ground, a kind of Toll and a shape of layout that no other realm has: hands in fresh earth, carts and the dark, belts and presses,
  slings and stones over the wall (`docs/decisions-variety.md`);
- three difficulty tiers for every realm: breaking its bell opens the next. Enemies well above the level of whoever is going, who hit harder still, more elites with two
  modifiers each, and better odds of something rare (`docs/decisions-tiers.md`). They are on `main` at the owner's word, and only bots have played them;
- shrines that bless for 20 seconds, chests that want a key, and two more kinds of trouble: a parish clerk who has the others
  up and hurrying, and a grave robber who takes gold off the ground (`docs/DECISIONS.md`, 96 to 104);
- keyboard and mouse, touch controls for a phone, and a controller (`src/pad`; `docs/DECISIONS.md`, 105 to 107);
- sound effects, menu sounds and music made by code (`src/audio`; `docs/DECISIONS.md`, 135 to 138), with mute, a volume and one for the music alone in the camp and on the pause screen. Nobody has judged the tunes by ear yet;
- helms, armor, boots and cloaks that show on whoever wears them (`docs/decisions-render.md`, 50 and 51);
- four classes (Fletcher, Reaver, Hexer, Warden), each with a trait, an ability, three or four families of weapon and three
  branches of talents;
- 48 primary weapons that each play their own way: swung, shot, thrown and come back, whirled, sprayed, held on a string, put down
  to shoot by themselves, hidden behind, or run at people with (`docs/DECISIONS.md`, 80 to 88). Ten or twelve are for each class, and four are for anybody:
  one rolls, one lies in wait, one feeds whoever stands in it, and one is a ball to be kept in play (180 to 196);
- loot (124 item bases, each with its own painting, 40 bonuses and 42 legendaries), a merchant, a camp with loadout, talents,
  merchant and save tabs;
- saves in the browser, with export and import codes;
- playing together online, each on their own device, from a link or a five-letter code (`docs/ARCHITECTURE.md`, "Playing together";
  `docs/decisions-coop.md`). What the players say to each other goes through a relay in the owner's Cloudflare account (`relay/README.md`). Only bots have
  played it.

All art is painted by code when a mission loads, under a light the mission chooses (`decor.light`: a low afternoon sun,
the blue hour, a night that turns into morning, lamplight underground, and the fires of the works).

## What the owner has decided most recently (their words)

1. "it's too hard as-is. Turn the number of enemies down", then "too hard especially for level 1. Reduce number of
   enemies to make it easier". Done twice: about 40% fewer, then about 45% fewer again, no weaker
   (`docs/DECISIONS.md`, 21 and 31). The owner played the second: "Difficulty better". Then: "The arrow / ranger enemies shoot too
   frequently. Especially when they pile up". Done: they shoot less often and take turns (32). And after the balance pass: "It's too easy now,
   starting from level 1". Done: enemies hit harder, from the first mission on, and are no more than they were (144), and no one blow takes half a bar (145).
   Then: "The game is still too easy. There doesn't seem to be much value in building damage since most things get one-shot", and "Earlier claims of too hard were
   due to not being able to aim or control properly on mobile". So the first two in this list are no verdict on how hard the game is. Done, with the owner's yes to each part: ordinary enemies stand half as much again at level 1 and more later,
   there are 1.4 times as many, and tiers 2 and 3 are a real step up (`docs/decisions-difficulty.md`). And then, having played it: "everything still dies in seemingly 1 hit, making high-damage builds weak compared to high-attack-speed or area-of-effect or pierce builds", with the hands in the earth
   (too weak), the Hexer's Q (it cleared the screen), pierce and extra projectiles (overpowered) and the heavies ("some having many uses"). Done, all five (`docs/decisions-damage.md`), and on `main` at the owner's word. And having played that: "Still no reason to build damage since everything is one shot", with the primaries, heavies and enemies badly balanced against each other and the Pig's Bladder, the Wheel of Cheese
   "and another one" all doing the same, and Shoot Many Robots to look at for how. Done (`docs/decisions-blows.md`): enemies that take several blows and show it, tougher ones among them, and weapons that each give something up. And having played that: "Most enemies still die too fast and difficulty comes from swarms of them. Let's turn down the number of enemies and turn up their health. Building damage still feels weak compared to attack speed AOE or pierce. This overrules the earlier rule about 1-3 shots per enemy",
   with a swarm in each biome as something to consider. Done (`docs/decisions-swarms.md`), and both on `main` at the owner's word: fewer than half as many, nearly three times as tough, one kind in each realm that comes as a swarm, and damage the strongest bonus.
   And having played that, on the 29th: nothing but what explodes is a threat, basic enemies are still too soft, pierce and area still beat damage and are to be rare, the Foundry's presses are to kill in one, starting weapons attack far too fast ("~7 attacks/second?? - that should be a fully upgraded/end game attack speed on a fast weapon"),
   swarms may be bigger, crows are a little too tough, standing above or below enemies is a cheese, experience is a little high, "playing with no talents and only a primary is about right difficulty", and "the tradeoffs should be speed/damage/# of enemies". The Bell Clapper is good design, the Great Axe was underdamaged, and the Pig's Bladder felt weak when it did not come back.
   Done, all of it (`docs/decisions-tradeoffs.md`). It is on `main` at the owner's word; measured, and only bots have played it. A mission is lost now and then with it, on purpose.
   And on the 30th: "as soon as spawning in, there are already many enemies on top of you." A mission begins with a few seconds of calm since, and a blow is followed by 0.8 s in which nothing hurts (`docs/decisions-tradeoffs.md`, 17 and 18). Both are on `main` at the owner's word, and only bots have played them.
   If it is too hard now, ask first on what: on a phone the controls may be to blame, and those are to be mended there.
2. The art must be "Not cartoony but more realistic", keeping the humour: **"Mixed: keep the cleaner interface,
   grittier edges and wear. Light can be dependent on mission"**. Done, in the game and the camp.
3. Art stays drawn by code. Painted part images, 3D rendered to sprites and live 3D were explained and not chosen.
4. Models: the owner asked for builders to run on the latest Opus.
5. "we may want to revisit the fervor concept. It needs careful balancing because it also blocks progression", then "It
   should be more forgiving to taking damage". Done: a hit no longer takes a step away (`docs/DECISIONS.md`, 78).
6. "On mobile there's no way to keep shooting with right thumb and also dodge with right thumb." Done: a quick sideways
   swipe of the left thumb dodges (`docs/DECISIONS.md`, 79). The owner's verdict on a real phone is open.
7. "The primary weapons aren't varied enough. They should have a major impact on the way a character plays and affect the
   build." Asked, they chose that on a phone each weapon goes its own way (holding Shoot no longer charges everything), and
   that all four classes get melee. Done: `docs/DECISIONS.md`, 80 to 88. Measured and looked at, not yet played by a person.
8. "Make even more varied weapons. Look at terraria for ideas. Short range, long range, medium range. Melee, shields. Consider
   like a flamethrower or similar sprays. Many different ways to play." Done: sixteen more, `docs/DECISIONS.md`, 89 to 95.
   Measured and looked at, not yet played by a person.
9. "By end game there should be variety enough to use any of them. We'll build the rest of the levels first and balance
   after." Done: `docs/decisions-balance.md`. It is on `main` at the owner's word, and only bots have played it.
10. "Add controller support for pc". Done: `docs/DECISIONS.md`, 105 to 107. Checked with a made-up controller in a browser, not yet with
   a real one in anybody's hands.

11. "We need to add more varied enemies and levels. Add ramps and other world interactions. Make the arenas more interesting." The second
   half is done for the ten missions there were (`docs/decisions-ground.md`) and is on `main` at the owner's word; only bots have played it.
   Asked where new levels should go, the owner chose **a fourth realm**. It is built to Brief 4a in the plan doc's Build briefs
   tab (`docs/decisions-siege.md`), and the Foundry's own five missions have ramps, barrels, chandeliers and beds as well. Both are on `main` at the owner's word.
12. More ways for a gate to open: "No gates. Keep it." So there are three, and that is settled (`docs/DECISIONS.md`, 134).
13. "Can you add multiplayer to this without interfering too much with the other ongoing sessions". So it came ahead of the rest of v1. Asked how
   players should reach each other, the owner chose **a relay at Cloudflare**. Built, the relay is up, and all of it is on `main` at the owner's word (`docs/decisions-coop.md`).
14. "Can you make it so gear you equip shows up on your character", "And there is no menu sounds / background music", then "Add slider and merge to main".
   Done: `docs/decisions-render.md`, 50 and 51, and `docs/DECISIONS.md`, 135 to 138.
15. "Levels are too similar. Add more variety. Same with enemies. Each new biome appears as a reskin of the last, enemies included. Add a lot more variety including biome
   specific enemies and biome mechanics". Done: two enemies, a ground, a kind of Toll and a shape of layout that belong to each realm, and all twenty missions laid out again
   (`docs/decisions-variety.md`). It replaces the plan's "seven behaviours, re-skinned". Measured and looked at; it is on `main` at the owner's word, and only bots have played it.
16. "Remove shove and rebalance what is affected (talents and items that boosted it)", having never used it. Done: `docs/DECISIONS.md`, 241 to 250. Shields wear out now, the hit that lights a barrel rolls it, and a dodge into the Pit Boss's cart sends it back.
17. "The 'hold out' sections can be boring because the waves are defeated relatively quickly and then player has to wait", and, asked how: "Fixed number of enemies, sent at either the usual interval or whenever the previous wave is defeated - whichever is shorter".
   Then: "Can the hold out timer show time to next wave instead", and "Can the waves pile up if player does not clear fast enough (not a bad thing)?", then "Holdouts may stack to even more than 22".
   Done: `docs/DECISIONS.md`, 266 to 271. It is on `main` at the owner's word; measured, and only bots have played it.
18. "whats the difference between censer and kipper smoker", then "suggest ways to push them further apart", and of the three: "Do 3". The Kipper Smoker draws a line of fire.
   Done: `docs/DECISIONS.md`, 272. It is on `main` at the owner's word; measured, and only bots have played it. The owner also asked whether the Chapel Censer could "summon the radiant ground at the cursor". It was suggested as a shaft of light, and the owner said "Yes build censer". Done: 273. It is on `main` at the owner's word; measured, and only bots have played it.
19. "Nothing weaker to sell button sometimes is grayed when it shouldn't be", then "show gold needed to the next star rating during a mission" and "a toggle button in the stash to hide things for other classes or that you can't equip".
   Done: a weapon for another class also goes by the best loose one for it (`docs/DECISIONS.md`, 143), the next star is under the gold (`docs/decisions-render.md`, 18), and "Usable only" is in the stash (`docs/decisions-ui.md`, 38). All three are on `main` at the owner's word.
20. "It crashed on android chrome". The likely cause is memory, which grew with every mission of a realm. Done: `docs/decisions-render.md`, 52. It is on `main` at the owner's word; measured in a browser shaped like a phone,
   and not yet tried on theirs. Whether the page reloaded (memory) or the picture froze (something else) was asked and is open.

## Next steps, in order

v1 is the solo game (`docs/DECISIONS.md`, 33), and playing together was built ahead of the rest of it (13 above). The briefs are in the
plan doc's Build briefs tab.

1. The first mission is settled for now (`docs/DECISIONS.md`, 34 and 35): the owner chose a closer camera (`ZOOM` in
   `src/shared/view.js`) and is content with its length; both may be revisited. The frame rate on a real laptop is
   still to be measured. It runs well on the owner's phone.
2. Sound effects (Brief 3) are built, by numbers and not by ear. The owner has found one wanting so far, a skeleton being hit (`docs/DECISIONS.md`, 265); their verdict on the rest, on a real iPhone, is open.
3. Content to v1 (Brief 4). Its first batch, the rest of the Barrowfields, is built; the owner has not played it yet.
   `docs/DECISIONS.md`, 39 to 47, lists what was decided. Its second batch, the Hexer and the Warden, is built too (48 to
   60), and nobody but a bot has played them. Its third batch, the rest of the items and the 20 legendaries, is built too
   (61 to 75), and has been measured, looked at and tested, but not played by a person. Its fourth batch, the Support and the Thief,
   keys and chests, and shrines (96 to 104), is on `main` at the owner's word, and only a bot has played it. The extra gate
   conditions were left out, and the owner does not want them (134).
   Its fifth batch is Deepwarren (108 to 120) and its sixth the Foundry (121 to 134), each with everything the brief asks for.
   Its seventh batch, the fourth realm (Brief 4a), is built too (`docs/decisions-siege.md`), and so are the difficulty tiers (`docs/decisions-tiers.md`).
   The level cap is 30, and the owner has been asked whether it stays: nothing in the tiers depends on the answer. Heroes leave the Long Siege at level 29.
   Should there be a fifth realm, it gets its tiers by itself, and `git show --stat` of the commits that added the Long Siege says what one is made of: data,
   a boss, figures, a place, a light, lines, a picture for the camp and sounds, nearly all of it rows in tables.
4. The balance pass is built (`docs/decisions-balance.md`): by end game any primary weapon should be a fair choice, and by measurement it is. With it everything
   Brief 4 asks for is there. The owner found the game too easy with it, and enemies hit harder since (`docs/DECISIONS.md`, 144).
5. Online co-op (Brief 5) wants one more thing: a mission finished by two people on different networks.
6. More items, and weapons for anybody (Brief 6), came in four batches. All four are built, measured and looked at, and nobody but a bot has played them: what you wear (`docs/DECISIONS.md`, 146 to 154), how you move and what you carry (155 to 167),
   and what you hold, with new numbers for the first twenty legendaries (168 to 179). Seven of those twenty still fall short, and a hero in the eight safest goes down once in 30 missions (171 and 172): both are for the owner to decide.
   The fourth is four primaries that anybody can hold and two legendaries on them (180 to 196). Its figures are from before the game was made harder again, if it has been since: take them again then, with the two tools below.
7. Bosses with moves of their own (Brief 7), in four batches, one boss each. The first (A) is built, measured and looked at, and is on `main` at the owner's word;
   only bots have played it (`docs/DECISIONS.md`, 197 to 211): what holds for all four bosses (dazed they take double, and every phase is announced in safety), and the Great Escapement, with three parts of which two can be broken off, and two presses over its floor.
   The second (B) is the Sexton: his fresh earth, which has hold of him as well, and his two ropes, each with a bell to be brought down on him (212 to 224). It is built, measured and looked at, and is on `main` at the owner's word; only bots have played it.
   The third (C) is the Pit Boss: four props under his roof, one of which he fights with. Break it and he wrenches out the next, and that quarter comes down for good; send his cart back while he is at it, by dodging into it, and it comes down on him (225 to 240).
   It is built, measured and looked at, and is on `main` at the owner's word; only bots have played it.
   The fourth (D) is the Bellfounder: his small bells can be brought down on him, and in his last third he casts the floor. Bronze comes up over it in three steps, and he goes up ahead of it on a hoist between two chains, one of which can be broken (251 to 264).
   It is built, measured and looked at, and is on `main` at the owner's word; only bots have played it. With it the brief is done.

## Balance, as it stands

The balance pass is built (`docs/decisions-balance.md` has what was decided, the numbers before and after, and what was left alone on purpose). To know before changing any of it:

- **Two tools.** `node tools/measure-weapons.mjs 1 all all mild 3` (about ten minutes on four cores) puts every weapon in a finished hero's hands at tier 3 and says how often it got through and its pace
  (1 is the class's usual weapon in the same encounter, 2 takes twice as long). What anybody can hold is tried in all four classes; `stockpot:hexer` is one of them, and `hexer` is all that a Hexer can hold. Without a tier its heroes go with half their slots empty, which nobody does in the later realms: it is for comparing weapons, not for saying whether a mission can be won.
  `node tools/measure-campaign.mjs` plays the realms in order. Both take `mild` unless told otherwise: it aims at what it sees and fires 60% of the time, and is the measure of how hard the game should be with a mouse. `strict` and `weak` are clumsier, and nearer to somebody on a phone. Compare a weapon with the others of its class,
  within about a quarter either way, and not with everybody's.
- **What a hero wears decides more than the mission does.** At tier 3 "Kindly Stop Ringing" was finished 31 times of 44 in one set of epics and 44 of 44 in the next. One seed says nothing about a mission.
- **How hard it should be was said by the owner, and can be measured** (`docs/decisions-tradeoffs.md`, 1): a hero with only a primary and no talents, at the owner's level, on `main` as it was on 29 December, which they called about right, finished 68% of the first realm's first attempts. Somebody with everything on should have it about as hard now.
  `node tools/measure-campaign.mjs 2 mild all siege-5 1 chosen 1.8` plays that: `chosen` picks its gear for what it does, `rated` wears whatever is rated highest, and `bare` has only a primary; 1.8 is the owner's experience against the stand-in's. From the second realm on `chosen` does half as much again to one enemy as `rated`, and picks what strikes several besides. Look at both: for four passes only `rated` was looked at, and the game was too easy each time.
- **How dangerous the game is comes from one line,** `enemyDamageScale` in `src/shared/scaling.js`: a number for the first missions, one for the first two realms and one for everything after them. The harder tiers are made of it. No blow takes more than `hurtMost` (`src/data/tuning.js`) of a full bar, and from the Foundry on the big ones are all at that limit: raising the line
  makes only the small ones harder there. How many enemies there are is `TUNING.crowd` and what goes with it (`docs/decisions-difficulty.md`, 1), and a mission can ask for a smaller share (`crowd`, which the first two do).
- **What a weapon may be is one table,** in the comment over the primaries in `src/data/items.js` and in `test/game-tradeoffs.test.js`: quick, heavy, for several, and no more than two of the three; soft on each if it is quick and for several. What makes a weapon strike more of them is a unique bonus, the last talent of a branch or a legendary, and nothing else.
- **How long ordinary enemies stand is `enemyHealthScale`,** in the same file. It is there so that building damage is worth something: raise what weapons do across the board, and it has to go up as well, or everything falls to one blow again.
- **What a weapon does to a crowd has a tool of its own.** `node tools/measure-blows.mjs 1,12,25 2 all` (under a minute) puts each in the hands of a hero of that level with a crowd that keeps coming, and says how many fall to one blow, how many blows the others take, and what 30% more damage or attack speed would bring.
  How many enemies there really are is what a mission and `TUNING.crowd` say times its `share`, 0.4, and a swarm counts for less than its heads (`TUNING.swarm`). How many of them are old hands is `oldHandShare` in `src/shared/scaling.js`, and what one is, `TUNING.oldHand`.
- **A boss fight has a tool of its own.** `node tools/measure-bosses.mjs 5 6 mild all 3 foundry-5 floor <file>` fights one boss again and again with whoever got that far in a campaign, and keeps them in the file, so that before and after are the same people.
  A name like `mild+dazed+lead` or `mild+key` says what the stand-in has in mind: to save its best for a dazed boss and lead it under a press, or which part to leave. For the Sexton `mild+dazed+earth+bells` waits for him on his own earth and brings his bells down on him, and the tool says how often either came off.
  For the Pit Boss `mild+dazed+himself+roof` goes for his prop and waits for the cart that he sends from the next one, `passes` lets his carts go by, and the tool says how much of the roof came down, how often it was on him, and whether anybody got stuck in what had fallen.
  For the Bellfounder `mild+dazed+under` leads him under one of his small bells, `ladle` and `belfry` say which chain it leaves him, and the tool says how many bells came down on him, how high the bronze got and how often anybody was in it.
- **`test/sim-danger.test.js` holds the first mission** above what the owner found too easy, and makes sure that a new hero still gets through it. Anything that makes it fail has changed how hard the game is, whatever it was meant to do.
- **Damage slows or speeds a weapon less than expected** once one blow fells a foot soldier. In a crowd hardly any fall to one now, even late in the game (`docs/decisions-swarms.md`, 1). How often it strikes, how far it reaches and how many it strikes at once move it more.
- **Hardest, for the stand-in:** tier 3 in nothing better than epics (55% of first attempts), and there the Pig's Bladder in a Hexer's hands and the Rake in the Grass in the same (5 and 6 times in 20), and the Hand Axe, the War Darts and the Peppermill (7 in 20).
  The first weapons are held back by the first mission: whatever makes a Hand Axe better at tier 3 makes that one easier as well (`docs/decisions-difficulty.md`, 11).
  A hero who goes straight on from the Barrowfields finishes 61 of 80 first attempts at tier 2 and 56 at tier 3.
- **Averages hide walls.** A tier in which nine first attempts in ten went well had one hero lose the same tower 307 times. Look at the longest run of losses as well; that is why towers have a smaller step (`inTower` in `src/data/tiers.js`).
- **The numbers in `docs/decisions-balance.md` are from before the missions were laid out again** and before the stand-in learnt hills (it used to turn round for ever at the foot of one).
  All four realms, and the 44 weapons at tier 3, were played through again since (`docs/decisions-variety.md`, 9), and again with more enemies that stand longer (`docs/decisions-difficulty.md`, and `docs/decisions-damage.md`).
- **The stand-in in a party has a fault left:** it goes to a friend who is down but does not climb to one on a ledge above it (`src/sim/party-bot.js`), so now and then a party stands under somebody
  until the time runs out ("Dinner Was at Eight", `measure-party.mjs 4 1 weak`). The mission can be finished; the stand-in cannot jump to it.

## Known rough edges in the art

- A heavy weapon is thrown, but it is not seen in the hand first; and the Fletcher's drawing arm is too long at a steep aim.
- A hero knocked flat has slightly tangled limbs up close.
- The champion's walk is about seven poses a second.
- The first mission of a visit takes a few seconds to paint (about 3 on a slow machine without a graphics card).
- The results screen is cramped on a phone held sideways: "Downed" breaks in two, and the buttons cover the line about a new level.
- On a very dense screen without a graphics card the game draws slowly; at ordinary density it holds 60 frames a second.

## How to work here

- Run before every push: `npm test`, `node test/e2e/play.mjs`, `node test/e2e/ui-camp.mjs`, `node test/e2e/touch.mjs`,
  `node test/e2e/pad.mjs`, `node test/e2e/sound.mjs`, `node test/e2e/coop.mjs`, `node test/e2e/render-gallery.mjs`. Commit only what passes. Run the gallery on its own: it measures draw time.
  `ui-camp.mjs` takes `--only shots` and `--only flows`, which can run side by side.
- Keep to the module lanes in `docs/ARCHITECTURE.md`. `src/shared/contracts.js` changes deliberately.
- This repository is public. Nothing private goes in it: no personal details, no private links, no local paths.
- Everything a player sees is original. Another game may be a reference for how real or how gritty something
  feels, or for how a kind of weapon works, never for what is drawn or written.
- A new layout uses the pieces in `src/data/missions/terrain.js`; `test/sim-missions-ground.test.js` says what they may do. Look at it in the game before
  believing it.
- Run `touch.mjs` with nothing beside it: on a machine with four cores its phones time out while a mission is being painted. So can the pages of `coop.mjs`: its four bots play after the people and not beside them, or nobody else gets a mission painted in time. The gallery's draw time depends on the day as well: before looking for what made it slower, measure an older commit beside it. `pad.mjs` can fail beside others too, where it presses
  a button twice in quick succession.
- `node tools/measure-campaign.mjs` also says what became of the shrines, keys, chests and thieves. To compare one mission before and
  after a change, give both the same character: over a campaign, whoever loses a mission more often comes to the next one stronger.
- A new primary has to play like no other of its class, and one for anybody like no other at all: `test/game-data.test.js` checks. One for anybody is held in every class's hands
  by a row in `ANYBODYS` (`src/render/art/arsenal.js`), and has to be a fair choice in all four. `node tools/measure-weapons.mjs`
  says how it does. One that is swung is drawn in the hand by its family, or by itself if it is in `OWN_LOOK`
  (`src/render/names.js`). A new way of using one is a `path` or a field of WeaponSpec: `src/sim/arsenal.js` has those that are
  neither shot nor swung, `projectiles.js` what becomes of the things that fly.
- Scenery that only one mission can use is kept under a key that starts with "~" and the mission's seed (`g.scenery` in `src/render/gfx.js`), or it stays for the whole realm and a phone runs out of memory. Whatever is baked and kept goes through `finish` (`src/render/sprites.js`).
- A new enemy needs a picture for every state it can be in, or the game stops when it gets there: `test/render-enemies.test.js` asks for each. It can have 32 at most, and the Sexton uses them all. A new sound needs a row in `test/audio.test.js` and one in `test/e2e/sound.mjs`.
  Whatever aims by itself has to ask `isHidden` first.
- The room on the last floor of Deepwarren changes while it is fought in. Ask `view.mission` or `H.mission`, never the mission from the data, where the roof or the ground is (`src/sim/roof.js`), and do not keep the answer.
  The last floor of the siege is under bronze for a while: whatever turns up in it, walks or lies about there asks for a dry ledge (`dryAt` in `src/sim/bronze.js`), and `mission.flooded` says how high it is by now.
- What every boss has in common is in `src/sim/boss.js`; a new one needs `opens` in its numbers and a call of `openPhase` where it says what a phase brings. Parts to break are a list in its numbers (`breakable`), a look without each, and a line and a sound for `FX.PART`.
- A new item base needs a row in `src/data/items.js`, a painter named after its id in one of `src/render/art/items-*.js`,
  and a line in `PLACED` in `art/items.js`. In play it looks and sounds like its family, unless `projectiles.js` and
  `sounds.js` say otherwise.
- A new legendary needs a row in `src/data/legendaries.js`; its power as a field of `HeroPerks` (and of `NO_PERKS`) in
  `contracts.js`, a branch where it happens in `src/sim`, and its wording in `src/game/modifiers.js`; and a painter named
  after its id in `src/render/art/items-legends.js`. `node tools/measure-legendaries.mjs` says what it is worth.
- What playing together asks of something new: a rolling list the horde publishes is read in `createReaders` (`src/sim/hero-side.js`), and named in
  `MUST_ARRIVE` (`src/sim/rolling.js`) if losing one of it would matter; what an enemy or an encounter remembers and does not publish is gone when
  the horde moves to another device, unless `src/sim/handover.js` can work it out; and what everybody has to agree on before a mission starts goes
  into what `main.js` gives `party.setOff`. `node tools/measure-party.mjs 4 1 weak <missions>` plays new missions with four.
- Judgment calls are listed in `docs/DECISIONS.md` and the `docs/decisions-*.md` files. Add to them.

## Waiting on the owner

- `CLAUDE.md` links to the private plan doc. Only the owner can open it, but the address is visible here.
- Playing together: a mission with a friend on another network.
- Whose level the enemies go by when a party plays a harder tier. It is whoever sets off (`docs/decisions-coop.md`, 19).
- The final name is still to decide (see the plan).
- What a person makes of Deepwarren, of the Foundry and of the Long Siege, on a phone above all, and of the harder tiers.
- Whether it is hard enough now, with mouse and keyboard: the first mission above all, and whether the later realms and the harder tiers keep up with it (`docs/decisions-difficulty.md`). And how it is on a phone, for which nothing was made easier.
- The balance of `docs/decisions-tradeoffs.md`, once played: whether losing a mission now and then is right, whether three attacks a second feels like a quick weapon to begin with, whether the leaps up to a ledge look right, and which other weapons are to charge the ability faster (12 there).
- Whether the three heavies for using often are fun to hold down, and whether Cataclysm still feels like one (`docs/decisions-damage.md`).
- The plan doc still has the old numbers: hits to kill, 20 enemies at once, the spawners' pace, and what a harder tier is (`docs/decisions-tradeoffs.md`, `docs/decisions-swarms.md` and the table in `docs/ARCHITECTURE.md` have the new ones).
- What a person makes of the new enemies and of what the ground does (`docs/decisions-variety.md`): the dark stretches of Deepwarren on a phone out of doors, whether being held by the ankles is funny or a nuisance (it holds harder since, `docs/decisions-damage.md`, 1),
  and whether the carts and presses can be read in time.
- The plan doc still says that censers work close and leave the ground burning: one of them drops light a long way off now (`docs/DECISIONS.md`, 273).
- The plan doc still says the enemies are seven behaviours re-skinned for each faction, which is no longer so.
- Three of the four newest cloaks give up the air move, as the item list has them (`docs/DECISIONS.md`, 157): whether that is a price or a punishment is for the owner's own hands to say.
- The Sexton, once played: whether anybody thinks of standing on his earth to bring him up there, and dares to; whether a bell is worth the fifth of his health it takes; the look of the ropes on a small phone; and his three lines (`docs/DECISIONS.md`, 221).
- The Bellfounder, once played: whether the climb is too much for a phone; whether anybody thinks of bringing his own bell down on him; whether a broken chain is worth going for; the look of the bronze coming up; and his five lines (`docs/DECISIONS.md`, 261).
- The Pit Boss, once played: whether anybody finds out that his cart is worth sending back when he is at a prop; whether what has fallen is in the way or gives cover, on a phone above all; the look of a quarter of the roof coming down; and his five lines (`docs/DECISIONS.md`, 237).
- The Great Escapement, once played: whether double damage is enough to be noticed; whether the last part should break as well; and the three lines the narrator has for its parts (`docs/DECISIONS.md`, 208).
- The level cap: it is 30, and heroes leave the Long Siege at about 29 (`docs/decisions-tiers.md`, 3).
