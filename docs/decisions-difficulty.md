# Decisions: harder, and worth building damage for

Made on 28 December 2026, when the owner said: "The game is still too easy. There doesn't seem to be much value in building damage since most things get one-shot. Should we increase the hp or lower the damage of weapons so they take multiple shots
and damage becomes worthwhile", and then: "Earlier claims of too hard were due to not being able to aim or control properly on mobile". So `DECISIONS.md`, 21 and 31, which cut the horde twice, had answered a question about controls.
The owner said yes to four things: more health, with 1.4 times the enemies and fewer extra in the first mission; a real step up for tiers 2 and 3; the better stand-in as the measure; and mending whatever weapons that throws off.
All of it was measured with stand-ins, on the layouts of `decisions-variety.md` unless it says otherwise, and no person has played it.
The day after, ordinary enemies got more health again and other numbers moved with it: `decisions-damage.md`, 3 and 4. And then all of them did, with 15% fewer enemies: `decisions-blows.md`.

1. **Ordinary enemies stand longer, there are more of them, and later on they hit harder.** Health is 1.5 times what it was at level 1 and about 3 times from level 21 on (`enemyHealthScale`), for the eight that belong to one realm as well; brutes, champions, bosses and graves went up far less, since they took long enough.
   28 enemies at once for one hero and 14 for each more (20 and 10), with Tolls, guards, escorts and graves to match; the first mission has 0.85 of all that (`crowd`). Blows are as they were at level 1 and up to half as hard again by level 30 (`enemyDamageScale`), because the weapons of 3 came with more to stand behind and had made
   the first tier as safe as before. What an enemy leaves is less, so that a mission pays about what it did (6% more gold and XP). Four campaigns with each class, all 20 missions at each tier, by the stand-in that aims at what it sees (`mild`):

   | | First attempts finished, before | now | Downs a mission, before | now | Ordinary enemies that fell to one blow, before | now |
   | --- | --- | --- | --- | --- | --- | --- |
   | Tier 1 | 314 of 320 | 305 | 0.14 | 0.34 | 72% | 57% |
   | Tier 2 | 316 of 320 | 299 | 0.17 | 0.43 | 78% | 56% |
   | Tier 3 | 318 of 320 | 299 | 0.07 | 0.44 | 75% | 50% |

   Luck with what they find moves these by a good deal: the time before, with the same numbers but for item 7, tier 2 came to 293 with 49% to one blow, and tier 3 to 304 with 42%.

   What still falls to one blow is mostly rushers and flyers (66% and 61% of them at tier 1, from 82% and 81%; archers 47%, from 66%), to heavy weapons, abilities, barrels and one another as well. A mission takes about 20 seconds longer, and has 490 kills in it for 340.
   Alternative: weaker weapons in place of more health, which is the same sum but takes something away from everybody's favourite; or more health still, which at tier 3 made even foot soldiers a chore.
   The first mission costs a new hero 2.9 bars of health for 2.1. It is the one place that is still gentle on purpose, except for a Fletcher: 4.1 bars for 2.0, and three first attempts in 32 lost. With the whole crowd there it was one in five.
   It is balanced for a mouse. On a phone it is harder than it was, and if that is too hard the controls are the thing to mend.
2. (0.18 and 0.35 of it now: `decisions-damage.md`, 6.) **Tier 2 is about a quarter of the hero's level above them, and tier 3 half of it,** where it was three and six levels for everybody. At level 30 that is 37 and 45; at 11 it is 14 and 17, where eight levels flat had been a wall. They also hit 1.2 and 1.35 times as hard as that. In a bell tower it is half as many levels:
   five floors on the two second winds that others have for three encounters. On the old layouts, with all of it, one hero lost 307 times in a row at the Barrowfields' tower while nine first attempts in ten elsewhere went well: look at who fares worst, and not only at the average. The longest run of losses was 8 in the last campaigns.
   **It is short of what was aimed for,** which was one first attempt in ten lost at tier 2 and one in five at tier 3. It is about one in fifteen at both: whoever has been through tier 2 comes to tier 3 with what they found there. Blows twice as hard as the levels alone have them, instead of 1.35 times, make it one in twelve, and
   one hero lose 30 times in a row: no blow takes more than 45% of a bar (`hurtMost`), so somebody in good gear hardly notices and somebody in poor gear is stuck. Whoever goes straight on from the first realm finishes three first attempts in four at tier 2 and seven in ten at tier 3;
   a finished hero in nothing better than epics, a little over half at tier 3 (483 of 880, for 850). Alternative: a higher limit on one blow at tier 3 alone, which is what somebody in the best gear would feel.
3. **Most weapons have other numbers.** Longer fights cost whatever works close up, or in many small hits, the most. On the old layouts, with the health and nothing else, a Hand Axe, a Burning Glass or an Overdue Book got a hero new to tier 3 and built for something else through 4, 3 and 2 missions in 20, and a Loose Goose through all of them.
   29 of the 44 hit harder, those that work close up also add more health and guard, and the Hand Axe strikes three at once. What was already strong (the Fletcher's bows, crossbows and birds, the Dustbin Lid, both kinds of darts) is as it was, which makes it relatively weaker.
   All 44 together went from 507 of 880 first attempts to 635 by that, and on the new layouts it is 691, with 9 of 20 for the worst (the Churchyard Railing) and 19 for the best. In a finished hero's hands, in epics, it is between 4 (the Champion Conker) and 17. They are still not equal, and the worst is not the same one twice.
   The first weapons are held back at the other end: a Hand Axe or a Hazel Wand strong enough for tier 3 had made a new hero's first mission easier than it was. Alternative: lower the best instead, which is felt more.
4. **The stand-in that aims is the measure now** (`mild`, in all the tools and in `test/sim-danger.test.js`). The clumsier one stood for somebody who sees everything a quarter of a second late, which is a fair picture of a phone and not of a mouse. The test no longer has an upper limit on the health the first mission costs, only that nine
   new heroes in ten get through it. Alternative: both, one for each kind of player.
5. **What does harm to the horde does more of it,** or a barrel would have become a push: barrels, hanging loads, the basket of a balloon, carts and the stones over the wall all do half as much again. A press does what it did, which is enough for anybody but a brute.
6. **A procession comes from the other side than the last one,** whoever else has turned up in between. It did so before only because an even number of stragglers comes between two Tolls at the old pace.
7. **The Head Waiter has 8 times a brute's health for 11,** which is about what he took before. He is hasted, two of his blows are most of a bar, and with longer to do it in he had a hand in most of what was lost in the Foundry's tower. No other champion needed it.
8. **What is built up counts for more.** The Fletcher of the browser test, on arriving at the Foundry's tower in plain gear, climbs it 3 times in 16 with no talent point spent, for 14 before, and 16 times in 16 with all of them, as before. `test/e2e/play.mjs` spends them now.
9. **A host sends about 2.7 KiB fifteen times a second for a party of four,** and never much over 7. The plan said about 2.5.
10. **What changed in tests that were there,** besides numbers. Two who play a late mission in them have their talents now (`finished` in `test/fixtures/heroes.js`): a hero of level 24 without one is nobody, and lost the Foundry's tower one time in three where the others win it 40 times in 40. `test/sim-coop-foundry.test.js` has another seed for it, one in which its keeper lives to do all he can.
   `test/sim-handover.test.js` allows for a shrine that is touched, and for somebody a floor below who is forgotten, in the very tick it compares. `test/sim-danger.test.js` is in 4.
11. **A second pass over the weapons, with the four that anybody can hold.** `DECISIONS.md`, 182, tuned those four on the easier game, and on this one two of them fell behind. The owner said yes to raising what was weak and leaving what is strong. All 48 were tried at tier 3 by a finished hero in epics, 40 first attempts each and for the
   four in each pair of hands. A weapon was to come within about a quarter of the average of its class's own. What was changed, as finished of 40 before and now (60 where it says so; chance moves one by about 3):

   | Weapon | Before | Now | What was done |
   | --- | --- | --- | --- |
   | Wheel of Cheese: Fletcher, Reaver, Hexer, Warden | 22, 15, 15, 17 | 29, 22, 28, 30 | 38 damage for 30, a throw every 0.75 s for 0.8, more to stand behind |
   | Pig's Bladder: the same | 26, 10, 14, 23 | 35, 15, 22, 26 | 74 damage for 58, more to stand behind, and less speed for it |
   | Stockpot: the same | 25, 15, 23, 24 | 28, 26, 28, 26 | 25 damage for 20, more to stand behind |
   | Rake in the Grass: the same | 31, 25, 25, 28 | as it was | |
   | Shortbow | 18 | 26 | 6.5 damage for 5.5 |
   | Toasting Fork | 17 | 21 | 30 damage for 26, more to stand behind |
   | Champion Conker | 13 | 19 | 18 damage for 15, more to stand behind, and a little less speed |
   | Hand Axe | 13 | 28 of 60, and 16 of 40 | 14.5 damage for 12 |
   | Great Axe | 16 | 20 | more to stand behind |
   | Dinner Gong | 17 | 25 | 40 damage for 34 |
   | Burning Glass | 20 | 23 | more to stand behind: with more damage it is worth three of a Hazel Wand against one that stands still, which `test/game-data.test.js` does not allow |
   | Churchyard Railing | 15 | 25 | 25 damage for 20, something to stand behind, and less slow |
   | Harpoon | 15 | 24 | 32 damage for 28, one more pierced, something to stand behind |
   | Boat Hook | 14 | 23 | 42 damage for 34, more to stand behind |

   *The Pig's Bladder is still the Fletcher's more than the Reaver's.* A Reaver hits harder within arm's reach, and a ball is mostly somewhere else; what would help them there makes it the best weapon a Warden has (36 of 40 with twice the health and guard).
   *The Hand Axe could be better at tier 3 and is not,* because it is the first weapon a Reaver has: with more of everything it got through 29 of 60 and took a third off what the first mission costs. That mission now costs 3.2 bars of health for 3.5 with it, and 3.5 for 4.1 with the Shortbow, which loses one first attempt in 32 for three.
   *The classes are still not equal.* A Hexer's and a Fletcher's own weapons finish about seven in ten there, a Reaver's and a Warden's between five and six. It was seven, six, five and five.
   *The game is as hard as it was.* The campaigns of item 1 again: 307, 304 and 304 of 320 first attempts at the three tiers for 305, 299 and 299, with 60%, 51% and 45% of ordinary enemies falling to one blow for 57%, 56% and 50%, and six losses in a row at the most for eight.
   *The legendaries need nothing.* All 18 weapons among them were tried again (`measure-legendaries.mjs 16 foundry-3`): none saves more than a third of the time, and Fly-Tipping comes closest with 28%. Of the other 24 only Camel's Back was (13%).
   Alternative: lower the Loose Goose and the Dustbin Lid (37 and 32 of 40), which are the strongest of their classes by a good way.
12. **A handover may come in the very tick a balloon is popped,** and then there is a basket on its way down that nobody had heard of. `test/sim-handover.test.js` allows for it. `test/sim-coop-foundry.test.js` has another seed again, for the reason in 10: in half of them the keeper dies before it has shown everything.
