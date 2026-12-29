# Decisions: few and tough, and swarms on purpose

Made on 29 December 2026, when the owner had played the game as `decisions-blows.md` left it: "Most enemies still die too fast and difficulty comes from swarms of them. Let's turn down the number of enemies and turn up their health. Building damage still feels weak compared to attack speed AOE or pierce.
This overrules the earlier rule about 1-3 shots per enemy. We may consider adding a swarm enemy type per biome that has current HP and numbers. The rest of the enemies should get the aforementioned treatment though".
The rule it overrules is a pillar of the plan doc ("Most enemies die in 1 to 3 hits… never from bullet sponges"), which still says so. Measured with the stand-in that aims (`mild`), and no person has played it. "Before" is `decisions-blows.md` with the Bellfounder's climb merged in.

1. **Fewer than half as many, for nearly three times the health.** `TUNING.crowd.share` is 0.4 (0.85): 11 at once for one hero (24), 17 for two (36), and every Toll, guard and escort and the pace of the graves with it. A foot soldier has 150 health (55), and everybody else 1.7 to 2.7 times theirs. From one level to the next they gain 3% on a plain weapon (2%), up to level 21.
   What each does to a hero is up by a fifth to a half, since there are fewer to do it, and what each leaves by the same measure as they are fewer: gold, XP, gear, food, heavy charges, points for the ability and for Fervor. Traps, carts, presses and blasts do 2.2 times as much to them.
   In a crowd that keeps coming, all 48 weapons, two goes each (`tools/measure-blows.mjs`, which no longer counts what comes as a swarm):

   | | Level 1, before | now | Level 12, before | now | Level 25, before | now |
   | --- | --- | --- | --- | --- | --- | --- |
   | Fell to one blow | 17% | 0% | 20% | 1% | 25% | 5% |
   | Blows it took, on average | 2.8 | 5.9 | 3.2 | 6.4 | 2.7 | 5.0 |
   | Pace gained by 30% more damage | 15% | 25% | 14% | 21% | 14% | 18% |
   | Pace gained by 30% more attack speed | 20% | 23% | 12% | 15% | 11% | 15% |
   | The third best weapon's pace, against the third worst's | 3.6 | 2.8 | 3.1 | 2.6 | 2.5 | 2.1 |

   Alternative: the same healths and as many as before, which is three times the work and makes every mission a siege.
2. **A swarm in each realm, and it is somebody who was there already.** The owner thought of a new kind each. These four take the part instead, with the health and the numbers everybody had until now: the good boys of the Risen; small gobs in the Deepwarren, five to a coat and what the Pit Boss whistles for; the Whirligigs of the Foundry; and the Dispatch Pigeons of the Long Siege.
   They come five at a time wherever one of anybody else would, and each counts for 0.4 of one: in the room there is for a crowd, for Fervor, the ability, healing by kills, and in what it leaves (`TUNING.swarm`). None of them is ever an elite or an old hand. So area and pierce still have something to be for, and a build on damage alone has something to fear.
   The Crow and the Bat rider were light as well, and are tough and come alone now. Alternative, and a bigger job: a creature drawn for it in each realm, which would show from afar that this is a swarm.
3. **Damage is the strongest bonus there is.** A roll of it is 13 to 22% (10 to 18%), and the damage talents give 5 to 8% a rank (3 to 5%). One middling roll at level 12, on every primary (a few goes each, so a point or two either way):

   | | Before | Now |
   | --- | --- | --- |
   | Damage | 10% | 17% |
   | Attack speed | 4% | 7% |
   | Critical chance | 1% | 5% |
   | Pierce | 6% | 5% |
   | An extra projectile | 8% | 11% |
   | Damage in every slot | 30% | 51% |
   | Attack speed in every slot | 12% | 15% |
   | Extra projectile, pierce and ricochet on one weapon | 32% | 40% |

   Pierce and extra projectiles were left as they are: fewer enemies in a row is already less for them to do. Alternative: turn those down as well, which takes something away from whoever likes them.
4. **Heavies hit for 1.6 times as much, and abilities for 1.8 times.** A blast that used to catch five now catches two, so against tougher and fewer enemies both were worth half of what they had been. A throw is still worth two or three seconds of the primary. An ability is ready about two times a mission early on, for three.
5. **Elites are more often, and less each.** One spawn in 48 (112), with 2.5 times the health (4) and three times the pay (7), since there are so many fewer spawns to be one of. Old hands have 1.7 times the health (2.2).
6. **Champions and bosses have about a quarter more health than before,** or the crowd around them would outlast them. Two finished heroes had the Great Escapement down before it ever swung in half of 12 fights at thirteen times its health, so it has seventeen (ten).
7. **Fervor is counted in fewer kills:** its steps are at 3, 7, 13, 20 and 30 (8, 20, 36, 56, 80), and it waits 5 s before it drains (3). The stand-in holds the same step on average, 1.7. Healing by kills, and whatever counts kills, went the same way.
8. **What a mission costs and pays is what it was.** Two campaigns with each class, all 20 missions: 153 of 160 finished at the first attempt (151), in about the same minutes, with 113 kills in the first mission for 234 and about 190 in each of the last realm's for 355. As much XP, gold and gear to a few per cent; everybody is level 30 at the end.
   One campaign with each class through all three tiers, 80 missions a tier: 78, 78 and 80 finished at the first attempt (77, 76 and 79), a tenth sooner than before at tiers 2 and 3. So late heroes in good gear find it as easy as it was.
   The start was harder: "A Grave Shortage" went from 27 of 28 first attempts to 23. It has a crowd of 0.85 now, as the first mission has 0.75.
9. **What is not solved.** At level 1, with nothing found yet, an enemy in a crowd stands 7 seconds from the first blow to the last on average, and 15 against the slowest weapons, one of which is the Shortbow that a Fletcher starts with (8 before): that is where "bullet sponge" would be felt first. The Wheelbarrow is up by a fifth and still the weakest of the Warden's.
   The four bosses' healths were set once more after their fights had been measured one by one, and since then they have only been fought as part of a campaign.
   A bonus that is already in somebody's stash keeps the number it was rolled with.
10. **A fault that was there before.** Whoever broke the Great Escapement's pendulum while it hung low in its swing sent it through its own floor to the storey below, where nobody could reach it, and the mission could not be finished. It lands on its floor now, and a test holds it there.
11. **Tests changed on purpose.** Every test that had a health, a crowd or a number of kills in it has the new one. The crowd is counted with `crowdNow`, in which a swarm counts for less. `test/sim-swarm.test.js` is new.
