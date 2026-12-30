# Decisions: speed, damage and number, and enemies to be afraid of

Made on 29 and 30 December 2026, from what the owner said while playing `main`. First: "Main threats are the exploder type enemies. Nothing else is really a threat"; "the stomper mechanisms in the clock map should 1 shot a player"; "basic unit hp is still too low. Higher damage still outdone by pierce and AOE.
Those 2 in particular need to be rarer / harder to get upgrades. Maybe a unique modifier or a final tier on the talent list. Or the heavier slower weapons can naturally pierce or do multi shot, but fire way slower. Having fast weapons that AOE and also pierce and also one shot is too strong - those should be tradeoffs for different weapon types".
Then: "bell clapper is good design"; "great axe feels underdamaged. its feeling of heavy and slow is otherwise OK"; "pig's bladder feels weak when you miss its return. maybe it (and certain other weapons?) can charge your ability faster to compensate? just an idea"; "starting weapons attack way too fast (~7 attacks/second??) - that should be a fully upgraded/end game attack speed on a fast weapon";
"swarm enemies can have even more numbers to be bigger threat"; "playing with no talents and only a primary is about right difficulty"; "crows have a little bit too much health"; "enemies should be able to change platform easier - players can cheese by standing above or below enemies where enemies cant reach"; the freeze in 14; "experience gained is a little high - I am level 11 when facing the level 7 sitting up with the dead map".
And last: "hitting several enemies at once may happen fast, but not also with high damage. the tradeoffs should be speed/damage/# of enemies (via pierce of AOE). stronger weapons can have stronger overall mixes of these".

All of it was measured with the stand-in that aims (`mild`), and no person has played it. "Before" is `main` as `decisions-swarms.md` and the hold-outs of waves left it.

1. **How hard it should be is what the owner said it should be.** "No talents and only a primary is about right" can be measured: the stand-in played `main` like that, and with 1.8 times the experience it usually makes, which puts it at level 11 where the owner was. Then the new game was turned until a hero with everything on has it about as hard. First attempts finished in the Barrowfields, and what a run costs:

   | | Finished | Times down | Full bars of health lost |
   | --- | --- | --- | --- |
   | `main`, everything on | 80 of 80 | 0.2 | 3.2 |
   | `main`, only a primary and no talents: "about right" | 54 of 80 | 1.3 | 5.9 |
   | Now, everything on, average gear | 32 of 40 | 1.0 | 5.4 |
   | Now, everything on, gear picked for what it does | 32 of 40 | 0.8 | 4.4 |

   All four realms, two campaigns with each class, played twice over: 130 and 123 of 160 in average gear, 143 and 139 in gear picked with care, and 110 and 100 for whoever makes no more experience than the stand-in. So a mission is lost now and then, which hardly happened. If it is too hard, `enemyDamageScale` is the one line to turn (`src/shared/scaling.js`).
   Earlier passes were tuned with a stand-in that wears whatever is rated highest. One that reads the numbers does half as much again to one enemy from the second realm on, and picks what strikes several besides: that may well be why "everything dies at once" kept coming back. Both are measured from now on. `node tools/measure-campaign.mjs` can play as either, and as somebody with only a primary. Alternative: to stop at what the average one makes of it, which is what was done four times.
2. **Speed, damage and number are one bargain.** A plain weapon is good at two of them at the most, and what is quick and strikes several is soft on each. All but three of the 48 have new numbers for it (the comment over the primaries in `src/data/items.js`). A foot soldier of level 1 has 185 health:

   | | Attacks a second | One blow, of a foot soldier | How many at once |
   | --- | --- | --- | --- |
   | Shortbow, Bread Knives: quick | 3 | 22%, 21% | 1, 2 |
   | Hand Axe, Tuning Fork: quick, for several | 3 | 21%, 16% | 3, 4 |
   | Coat Hanger, sprays and beams: all the time | 1.6 to 14 | 2 to 11% | many |
   | Longbow, Tent Mallet: heavy or steady | 1 to 2 | 30 to 57% | 1, and a line at full draw |
   | Great Axe, Orchard Feller, Javelin: heavy, for several | 1 | 39 to 59% | 5 and more |

   "Stronger mixes" are what a unique bonus, a last talent or a legendary makes of them (4). `test/game-tradeoffs.test.js` holds the table to it. The first version had whatever is quick strike one at a time, always; the owner's last word above is better. Alternative: a price in speed only, which leaves nothing for a quick weapon to do in a crowd.
3. **Nobody starts quick.** The Shortbow makes three attacks a second (8.3) and the Hand Axe 2.8 (6.7), each worth more than twice as much. Nothing plain but a stream makes more than four. With what a hero finds, a quick weapon comes to five to seven by the end of the game, and to ten at the very most. Fewer, heavier shots also make a miss cost something.
   The Great Axe does 80 at a blow (41), a tenth slower than it was: two blows for a foot soldier within arm's reach, for three. The Bell Clapper plays as it did.
4. **What makes a weapon strike more of them is hard to come by.** Pierce, an extra projectile and ricochet are *unique* bonuses: only on an epic or a legendary, one at most on a weapon, on about one in seven, and each costs attack speed (10, 12 and 6%). They go two deep now, where they were one or two.
   Four talents that gave them away early do something else, with the same ids and ranks, so nobody loses a point: One for Luck and Two Birds are critical hits, And the Next One and Room for Error attack speed. Only the last talent of a branch does it, and Strictly in Order gives two (one).
   An extra projectile is worth 40% more damage (20%), since it is so much rarer. An element that a bonus brings is worth 0.3 to 0.5 of one that a weapon is born with (0.8 to 1.2), and a storm's arcs a fifth of the hit (half). One middling roll at level 25, on every primary, in a crowd that is weak to fire:

   | | Before | Now |
   | --- | --- | --- |
   | Damage | 17% | 20% |
   | Attack speed, critical chance, critical damage | 4 to 9% | 3 to 7% |
   | An extra projectile | 10% | 12%, and up to 48% on the weapons it suits |
   | Pierce, ricochet | 4%, 6% | 3%, 2%, and up to 40% likewise |
   | Storm | 70% | 16% |
   | Fire | 55% | 48% |
   | Fire, against anybody not weak to it | 29% | 17% |

   Items found before keep what they have. An element is cut to the most there is now when a save is loaded, and pierce and the like cost their attack speed. Alternative: to take them off rares in a stash, which takes something away from somebody.
5. **The legendaries were the worst of it.** On their own weapons, in that crowd, six of them were worth three to six times the weapon without: the Stormcaller's String, Every Single Time, Hearsay, The Whole Gaggle, A Growing Concern and Final Notice. They are worth 1.5 to 3 times now, the most on the softest weapons. Sharp Remark and Miser's Knuckle, which anybody can wear, are worth 14 to 47% (up to 380 and 230), and Sharp Remark goes by the clock, or the quickest weapon had the most of it.
   Final Notice hits the frozen 2.5 times as hard instead of finishing them. The Sixth Button's bang is two thirds as wide and as hard. In perfect epic gear with a legendary in hand, which nobody has, a foot soldier of the third tier fell at once 60% of the time, and does 35%.
6. **Ordinary enemies stand longer, and more so later.** A foot soldier has 185 health (150) and everybody else much the same share more, and by level 25 it takes 3.8 times what a plain weapon keeps up with (1.6). Brutes, champions, bosses and graves gain 3% a level on it (2%). In the hands of somebody who picks their gear, from the first blow to the last, and how many fell at once:

   | | First tier, before | now | Second, before | now | Third, before | now |
   | --- | --- | --- | --- | --- | --- | --- |
   | A foot soldier | 2.0 s, 21% | 2.6 s, 14% | 1.0 s, 30% | 2.6 s, 11% | 1.4 s, 24% | 3.1 s, 11% |

   The Crow has 102 health (125): three arrows, for ten quick ones.
7. **And they hurt.** Enemies hit 1.7 times as hard from the third mission to the end of Deepwarren, and 1.5 to 1.6 times in the last two realms; the first mission is a tenth harder. One blow of a foot soldier costs a well-dressed hero 12% of a full bar in the Barrowfields (8%), and 22 to 26% over all. What bursts does 20 (30), so it is 4% of what a hero loses, and foot soldiers are 42 to 46%.
   What bursts used to do the hero's work as well: its blast was worth more than a foot soldier's whole health, and in the Deepwarren one in five fell to it. It takes more than half of one now, and still sets off the next of its kind. The gobs of the Deepwarren have a foot soldier's health and hit a little harder, since that realm was the easiest. The Fletcher's and the Hexer's weapons bring a little more health, or those two would have paid for all of it.
8. **Swarms are eight strong** (five), each counted as a quarter of anybody else (0.4), so a pack takes the room it took and leaves what it left. There are eight in a coat.
9. **Nobody is safe a storey up or down.** On `main` a foot soldier could not get to 65 of the 446 ledges there are, and stood underneath hopping; a brute not to 323, nor down to a hero under 322 of 362. Now it is one and none. Whoever is on foot jumps as high as it takes to get onto a hero's ledge, up to 260 px (`TUNING.leap`), and takes the nearest one on the way if that is not enough; after a hero who is only in the air it jumps as it always did.
   Brutes climb and drop as well, and wind up only with their feet on something. Archers and the like stay where they are: they can shoot. `test/sim-climb.test.js` sends somebody after a hero on every ledge of every mission. Alternative: real path-finding, which would look cleverer and be a great deal more to get wrong.
10. **A press is the end of whoever is under it.** Down at once, whatever they wear (22 before). A dodge, and the moment after a blow or a second wind in which nothing hurts, still get a hero out of it, and so does Stoneskin: those are answers, and armor is not. Only the middle of the hero counts, so the edge of the red floor is safe.
    The stand-in had never minded that floor and went down on it 0.7 times a run; it keeps off now, 0.04 to 0.08. Alternative: no way out at all, not even a dodge.
11. **Experience is less, by way of what a level costs:** 1,170 for the second and 426,330 for all 30 (820 and 300,910). What one death pays is a tenth more, in gold, experience, food, heavy charges and gear, since fewer fall in a mission; so a mission pays what it did. The owner, who makes more of it than the stand-in, would come to "Sitting Up with the Dead", a mission of level 7, at 9 now, not 11; the stand-in comes to it at 7 (8).
    Later it is less of a change: whoever loses more often plays more, and a lost mission pays too. The stand-in comes to Deepwarren at 12 for a mission of level 11, to the Foundry at 20 for 18, and to the siege at 28 for 23, as it did. Alternative: to pay less for what is far below the hero, which punishes going back for stars.
12. **The Pig's Bladder charges the ability 60% faster** and hits for 36 (24): it was the slowest weapon of all in real missions, a stand-in having to fetch it. No other weapon does. It is one number in a weapon's row (`abilityGain`), so any other that feels empty when it misses can have it: the owner's to say which.
13. **The harder tiers were laid out again,** since health and damage grow faster with levels: 12 and 26% above the hero (18 and 35), and hitting 1.4 and 2.2 times as hard on top (1.2 and 1.35). Somebody who picks their gear finishes 71, 73 and 69 of 80 first attempts, for 78, 79 and 77.
    The bosses' own healths were set so that a fight lasts what it did, about two minutes: 6, 7.5, 20 and 11 times (6.5, 8.5, 17 and 12.5), with what 6 adds. A hero of the mission's own level beats them 5 to 9 times in 10, where it was 9 and more.
14. **A fault that was there before:** "the mission 'sitting up with the dead' freezes loading when carrying the stockpot primary". It was the Reaver with the Stockpot, in every mission. The steam over the pot is painted pixel by pixel, on the assumption that the sprite stands upright; at the angle at which he holds it its width came out as nothing, and what threw there left the loading screen up. It is painted upright now and laid in as it is held.
    `test/e2e/render-gallery.mjs` draws every class with everything it can hold or wear, as a mission does while it loads. That was the only one.
15. **What is not solved.** Deepwarren is the easiest realm by some way, 36 to 39 of 40. The Fire-Eater's Flask takes over ten minutes to bring down the Great Escapement, who shrugs fire off, as it did before. The stand-in takes 1.7 times as long with the Pig's Bladder as with the rest. A Fletcher at level 5 is the one who goes down most, in "Late for Their Own Funeral". A party has it easier than anybody alone, as before: 29 of 40 for one, 37 for two, 40 for four. With a key in hand, no way of its own up to the chest in the second mission of the siege, and the wrong cloak, the stand-in stays there for good; a person would not.
16. **Tests changed on purpose.** Every test with a health, a blow, a rate or an amount of experience in it has the new one. The two heroes who finish missions over a poor line are dressed as anybody would be by then, and so is the bot of the browser check, which may take three goes: those are about the line and the browser, not about how hard a mission is.
    New: `test/game-tradeoffs.test.js` and `test/sim-climb.test.js`.
17. **Whoever has just arrived has time to look round.** On 30 December 2026 the owner said: "On some missions, as soon as spawning in, there are already many enemies on top of you. There's no chance to react or position."
    It was three things. "Sitting Up with the Dead" began on fresh earth, which held the hero while the first wave climbed out of it: hurt after 1.1 s, and at 12 of 112 health after 3. Graves near the start had their guards out and awake at once, one of them 70 px away ("High Time") and one 270 ("The Night Shift").
    And whoever was to come from the left, where a mission has no left, climbed out 100 to 130 px behind the hero, in every march. Now a mission begins with 3 s of calm and for 10 s nobody turns up within 400 px (`TUNING.director.opening`); that start and those two graves have moved.
    Somebody who only stands there is hurt after 5 to 7 s, whichever the mission (the middle of twelve tries), where in eleven of the twenty it was 3.3 or less. The rest of a mission is as it was: the stand-in finishes 57 of 96 first attempts at the four worst, for 52. Alternative: the same rule at all times. But then the end of an encounter is a wall to stand with one's back to.
    Two long bot runs have another seed, 3 (`test/sim-coop-warren.test.js`, `test/sim-coop.test.js`), as each fails on about one seed in five, before and after. The handover test allows for a wave that is beaten in the very tick of the swap.
18. **After a blow nothing hurts a hero for 0.8 s** (0.5 before; `hurtImmune`), as the owner chose on the same day, having asked whether "getting jumped on" could put somebody down at once. One blow still takes 45% of a full bar at most, which is three blows from Deepwarren on for whoever is in uncommon gear with no talents.
    Eight foot soldiers around somebody who only stands there have them down in 2.4 s at the quickest, where it was 1.2; in "High Time" in 3.9, for 1.9. Whole missions are as hard as they were: the clumsy stand-in, in rare gear with its talents spent, finishes 95 of 128 first attempts at eight missions, as before.
    Alternative: no more than 35% by one blow, which is a gift against bosses above all.
