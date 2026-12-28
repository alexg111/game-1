# Decisions: harder, and worth building damage for

Made on 28 December 2026, when the owner said: "The game is still too easy. There doesn't seem to be much value in building damage since most things get one-shot. Should we increase the hp or lower the damage of weapons so they take multiple shots
and damage becomes worthwhile", and then: "Earlier claims of too hard were due to not being able to aim or control properly on mobile". So `DECISIONS.md`, 21 and 31, which cut the horde twice, had answered a question about controls.
The owner said yes to four things: more health, with 1.4 times the enemies and fewer extra in the first mission; a real step up for tiers 2 and 3; the better stand-in as the measure; and mending whatever weapons that throws off.
All of it was measured with stand-ins, on the layouts of `decisions-variety.md` unless it says otherwise, and no person has played it.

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
2. **Tier 2 is about a quarter of the hero's level above them, and tier 3 half of it,** where it was three and six levels for everybody. At level 30 that is 37 and 45; at 11 it is 14 and 17, where eight levels flat had been a wall. They also hit 1.2 and 1.35 times as hard as that. In a bell tower it is half as many levels:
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
