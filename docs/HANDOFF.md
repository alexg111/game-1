# Handoff: where the work stands

Written on 27 December 2026 for whoever continues, human or model. The public page is https://alexg111.github.io/game-1/,
served by GitHub Pages from `main`. Read `CLAUDE.md` first, then this file. For anything visual, read
`docs/art/README.md` (the look) and `docs/art/HOW.md` (how it is made). Private links (the plan doc, the playable
preview, the design canvas) are not in this repository: they are in the plan doc's Build briefs tab, under "Handoff".

## What exists

A slice for one player, or for up to four together, playable from title to camp and back, all of it in the look the owner chose:

- the Barrowfields: three Marches, a Vigil held until dawn, and a bell tower to climb with the Sexton at the top. They
  open in order, and the tower wants 8 stars from the others;
- Deepwarren, the second realm: five more missions, opened by the clapper of the Barrowfields' bell. The Warren-folk climb the
  walls, come along the roof and drop, and bring twice the thieves; the Pit Boss keeps the bell at the top of the shaft
  (`docs/DECISIONS.md`, 108 to 120). It is on `main` at the owner's word, and only bots have played it;
- the Foundry, the third realm: five more, opened by Deepwarren's clapper, against a clockwork household whose guests never
  came. They start slowly and wind themselves up the longer they are about; the Great Escapement keeps the bell at the top of the clock
  tower (`docs/DECISIONS.md`, 121 to 134). It is on `main` at the owner's word, and only bots have played it;
- the Long Siege, the fourth realm: five more, opened by the Foundry's clapper, against an army that has been outside a castle for eleven
  years and was never told to stop. Some of them carry doors, the cooks throw bread over things, and the Bellfounder himself is at the top of the keep
  (`docs/decisions-siege.md`). It is on `main` at the owner's word, and only bots have played it;
- three difficulty tiers for every realm: breaking its bell opens the next. Enemies a few levels above whoever is going, who hit harder, more elites with two
  modifiers each, and better odds of something rare (`docs/decisions-tiers.md`). They are on `main` at the owner's word, and only bots have played them;
- shrines that bless for 20 seconds, chests that want a key, and two more kinds of trouble: a parish clerk who has the others
  up and hurrying, and a grave robber who takes gold off the ground (`docs/DECISIONS.md`, 96 to 104);
- keyboard and mouse, touch controls for a phone, and a controller (`src/pad`; `docs/DECISIONS.md`, 105 to 107);
- sound effects made by code (`src/audio`), with mute and volume in the camp and on the pause screen;
- four classes (Fletcher, Reaver, Hexer, Warden), each with a trait, an ability, three or four families of weapon and three
  branches of talents;
- 44 primary weapons that each play their own way: swung, shot, thrown and come back, whirled, sprayed, held on a string, put down
  to shoot by themselves, hidden behind, or run at people with
  (`docs/DECISIONS.md`, 80 to 88);
- loot (72 item bases, each with its own painting, 40 bonuses and 20 legendaries), a merchant, a camp with loadout, talents,
  merchant and save tabs;
- saves in the browser, with export and import codes;
- playing together online, each on their own device, from a link or a five-letter code (`docs/ARCHITECTURE.md`, "Playing together";
  `docs/decisions-coop.md`). Its relay is not at Cloudflare yet. Until `RELAY` in `src/party/line.js` says where it is, the public page does
  not mention any of it, and only a copy on one's own machine has it. Only bots have played it.

All art is painted by code when a mission loads, under a light the mission chooses (`decor.light`: a low afternoon sun,
the blue hour, a night that turns into morning, lamplight underground, and the fires of the works).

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
   after." So no balance pass yet: see "For the balance pass" below.
10. "Add controller support for pc". Done: `docs/DECISIONS.md`, 105 to 107. Checked with a made-up controller in a browser, not yet with
   a real one in anybody's hands.

11. "We need to add more varied enemies and levels. Add ramps and other world interactions. Make the arenas more interesting." The second
   half is done for the ten missions there were (`docs/decisions-ground.md`) and is on `main` at the owner's word; only bots have played it.
   Asked where new levels should go, the owner chose **a fourth realm**. It is built to Brief 4a in the plan doc's Build briefs
   tab (`docs/decisions-siege.md`), and the Foundry's own five missions have ramps, barrels, chandeliers and beds as well. Both are on `main` at the owner's word.
12. More ways for a gate to open: "No gates. Keep it." So there are three, and that is settled (`docs/DECISIONS.md`, 134).
13. "Can you add multiplayer to this without interfering too much with the other ongoing sessions". So it came ahead of the rest of v1. Asked how
   players should reach each other, the owner chose **a relay at Cloudflare**. Built (`docs/decisions-coop.md`); the relay is still to be put there.

## Next steps, in order

v1 is the solo game (`docs/DECISIONS.md`, 33), and playing together was built ahead of the rest of it (13 above). The briefs are in the
plan doc's Build briefs tab.

1. The first mission is settled for now (`docs/DECISIONS.md`, 34 and 35): the owner chose a closer camera (`ZOOM` in
   `src/shared/view.js`) and is content with its length; both may be revisited. The frame rate on a real laptop is
   still to be measured. It runs well on the owner's phone.
2. Sound effects (Brief 3) are built, by numbers and not by ear. The owner's verdict on them, on a real iPhone, is open.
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
4. The balance pass, once all the missions and tiers are there: by end game any primary weapon should be a fair choice.
5. Online co-op (Brief 5) wants three more things: the relay at Cloudflare (`relay/README.md`), the delay measured over it, and a mission
   finished by two people on different networks.

## For the balance pass

- **Deepwarren is as easy as the Barrowfields for a hero who comes to it with their loot.** The stand-in for a person finished 80 of
  80 first attempts and hardly ever went down; the much weaker one 78 of 80. It lost both in the last encounter of the
  third mission, against the Landlord.
- **In plain gear of its own level it is a fair fight:** 34 of 40 first attempts, and only 3 of 8 at the Belfry (two of the five losses are the
  bot stuck beside the bell with a hand axe).
- **The Pit Boss hits a hero less than once a fight.** His marks are generous, as the Sexton's are.
- **Heroes run ahead of the missions:** they arrive a level or two above each, and leave the realm at 18, where the plan has 15.
- **The Foundry is much the same for a hero with loot, and harder without.** The stand-in for a person finished 79 of 80 first attempts, the much
  weaker one 75 of 80. In plain gear of its own level: 27 of 40, and 4 of 8 at the Belfry. Heroes arrive at 18, 19, 20, 22 and 22, and leave at 24.
  The Great Escapement hits a hero with its own hands about once a fight; its weights do more.
- **The Great Escapement takes anything from one minute to nine,** by weapon. Over all the measuring, both stand-ins ran out of their twenty
  minutes there now and then: with the Hazel Wand, the Weathervane, the Javelin, the Bottled Draught, a Wheelbarrow many levels out of date, and the
  Burning Glass (which is fire, and this household resists fire). They were hardly ever in danger. It is only long.
- **A hero who is quick earns fewer stars,** since the score is gold and there is less time to pick it up. One very strong Fletcher finished "Parts and
  Labour" in under five minutes and had to go back to it five times for the star that opened the Belfry.

- **Every campaign number for Deepwarren and the Foundry above was measured in gear many levels out of date:** the stand-in never sold anything, so its stash filled up and it kept nothing new. With one that sells, first attempts
  finished: Deepwarren 120 of 120, the Foundry 120, the Long Siege 120; the much weaker one 120, 119 and 120, and 115 in the Barrowfields. So for a hero with loot the first realm is the hardest of the four.
  Numbers from before and after this change of the tool do not compare.
- **The tiers are tougher than tier 1, and still not hard for a grown hero.** Sixteen campaigns through the Barrowfields at all three (`node tools/measure-campaign.mjs 4 strict all barrowfields-5 3`),
  first attempts finished of 80: the stand-in for a person 79, 79 and 75, the much weaker one 78, 70 and 78, and nobody was stuck anywhere. The step into tier 2 is the steepest: the weaker one lost 5 of 16 first missions there.
  At tiers 2 and 3 of the other two realms the weaker one finished 157 of 160 in Deepwarren (heroes of 18 to 30) and all 160 in the Foundry (23 to 30).
- **Levels are a weak lever.** Seven levels more on the enemies change next to nothing for a hero in good gear; how hard they hit does (`hits` in `src/data/tiers.js`).
- **A leeching elite beside a champion heals the champion as well,** by a quarter of all it has. It is in tier 1 too, where it hardly ever happens; at tier 3 it happened in 3 runs of 18.

What follows was measured before there was a Deepwarren, by setting the Barrowfields' Belfry and its enemies to level 30, with level-30 epic gear and every talent point spent. All 44 weapons finish it (264 of 264 runs with each of two bots,
nobody ever down). They are not equal, and all of it is too easy:

- **A finished hero outgrows the enemies.** Enemy health follows item level and a little Might (`src/shared/scaling.js`);
  rarity, bonuses and talents come on top. Against one target a built weapon does 1.5 to 14 times what it did at level 1.
- **One for Luck** (Fletcher, Volley) roughly triples the damage of most of his weapons, 2 to 4 times over a build without.
- **The Champion Conker rolls for a critical hit once, when it is thrown**, and then every hit is one or none is, for as
  long as it is held out. Each Loose Goose does the same for its 7 seconds. This one is a fault, not a matter of taste.
- **The Coat Hanger and the Dustbin Lid gain next to nothing from attack speed**, since they have to come back first, and
  the Loose Goose little. A Frenzy shrine does nothing for the first two. They grow 3% on enemy health by level 30 where the other Fletcher weapons grow about 60%.
- **The Tent Mallet, the Anvil on a Stick and the Bell Clapper get little from the Butcher branch**: reach, size, piercing and
  coming back do nothing for a burst's damage. They do about half of what the other Reaver weapons do in that build.
- The harpoon, the javelin, the Weathervane and the Bottled Draught do the least damage of their classes at 30. All but the
  javelin hold, freeze or push for it.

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
- Run `touch.mjs` with nothing beside it: on a machine with four cores its phones time out while a mission is being painted.
- `node tools/measure-campaign.mjs` also says what became of the shrines, keys, chests and thieves. To compare one mission before and
  after a change, give both the same character: over a campaign, whoever loses a mission more often comes to the next one stronger.
- A new primary has to play like no other of its class: `test/game-data.test.js` checks. `node tools/measure-weapons.mjs`
  says how it does. One that is swung is drawn in the hand by its family, or by itself if it is in `OWN_LOOK`
  (`src/render/names.js`). A new way of using one is a `path` or a field of WeaponSpec: `src/sim/arsenal.js` has those that are
  neither shot nor swung, `projectiles.js` what becomes of the things that fly.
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
- The relay for playing together, which goes into their Cloudflare account. A session can put it there once they have connected Cloudflare among their
  connectors on claude.ai, with leave to write Workers scripts; by hand it is one command (`relay/README.md`). After that, a mission with a friend on another network.
- Whose level the enemies go by when a party plays a harder tier. It is whoever sets off (`docs/decisions-coop.md`, 19).
- The final name is still to decide (see the plan).
- What a person makes of Deepwarren, of the Foundry and of the Long Siege, on a phone above all, and of the harder tiers.
- The level cap: it is 30, and heroes leave the Long Siege at about 29 (`docs/decisions-tiers.md`, 3).
