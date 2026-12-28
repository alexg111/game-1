# Decisions made in the balance pass

Calls made without asking, biggest first. Each says what was chosen and what the alternative is. The aim is the owner's: "By end game there should be variety enough to use any of them."
It was all measured with the stand-ins for a person and has not been played by one. `node tools/measure-weapons.mjs 1 all all strict 3` puts every weapon in a finished hero's hands at the hardest tier;
`node tools/measure-campaign.mjs` plays the realms in order. "Before" is the game as it was, played by the stand-in as it is now (6).
Enemies have hit harder since (`DECISIONS.md`, 144): how often anything was finished here, and how often anybody went down, is from before that.
They also have more health, and there are more of them (`decisions-difficulty.md`, 1), and most weapons have other numbers for it (3 there). The bot to measure with is `mild` now, not `strict`.

1. **A weapon is a fair choice if a finished hero gets through the hardest tier with it, in about the time the others of its class take.** Finished: level 30, an epic of everything, two whole branches of talents.
   All 44 went through all 20 missions at tier 3, twice, in other gear each time. Every one finished at least 36 of its 40 first attempts, and over graves and champions each took between 0.78 and 1.24 times as long as is usual in its class
   (0.65 to 1.35 before). They are not alike, and are not meant to be. What works close up is riskier than what works from far off. The Fletcher takes two thirds of the time the Warden does, and the Warden hardly ever goes down.
   Alternative: tune them all to one figure, which is how they came to be alike (`DECISIONS.md`, 80).

   | Class | First attempts finished, downs a run | How long each takes, where 1 is usual in its class |
   | --- | --- | --- |
   | Fletcher | 467 of 480, 0.34 | Longbow 0.83, Clatterbow 0.88, Loose Goose 0.88, Coat Hanger 0.89, Pepper Mill 0.93, Toasting Fork 0.96, Homing Pigeons 1.06, Hedge Bow 1.08, Shortbow 1.08, Tollgate Bow 1.09, Champion Conker 1.17, Bread Knives 1.24 |
   | Reaver | 393 of 400, 0.23 | Orchard Feller 0.85, Great Axe 0.88, Dinner Gong 0.89, Tent Mallet 1.01, Twin Hatchets 1.02, Gravy Pump 1.05, Anvil on a Stick 1.06, Bell Clapper 1.07, Hand Axe 1.10, Fire-Eater's Flask 1.11 |
   | Hexer | 453 of 480, 0.39 | Tuning Fork 0.83, Lamplighter's Pole 0.85, Unabridged Edition 0.88, Jar of Glow-worms 0.90, Stained Glass 1.00, Kipper Smoker 1.01, Weathervane 1.05, Hazel Wand 1.05, Bottled Draught 1.05, Chapel Censer 1.08, Burning Glass 1.18, Overdue Book 1.20 |
   | Warden | 398 of 400, 0.07 | Dustbin Lid 0.78, Curtain Pole 0.90, War Darts 0.95, Churchyard Railing 0.96, Javelin 0.98, Tavern Darts 1.04, Wheelbarrow 1.05, Boat Hook 1.11, Barn Door 1.14, Harpoon 1.15 |

2. **An extra projectile is worth 30% more damage, on every weapon.** It was a whole arrow more, so One for Luck tripled what most of the Fletcher's weapons did and hardly showed on a Pepper Mill, which has seven; a swing got 40%.
   Now a shot shares the 30% out among however many it has, and a swing is that much harder. Of what is planted, one more may stand, as before, and a shrine's two are still whole ones for their 20 seconds. The cards say so.
   Alternative: fewer whole arrows, which leaves the talent worth everything to some weapons and nothing to others.
3. (The numbers are other ones now, `DECISIONS.md`, 144, and `decisions-difficulty.md`, 1, and a harder tier is not made of levels alone: 2 there.) **A level counts for more, and a harder tier is made of levels alone.** Enemies hit 9% harder with each level, where it was 12% of what they did at level 1. In the first realm that is the same or a little less than before. At level 15 it
   is a quarter more, at 22 three quarters, at 27 more than twice. The old line fell behind what gear and talents give, so the later realms were safer than the first, and a finished hero was never in danger anywhere. The tiers had a factor
   of their own for that (`decisions-tiers.md`, 2), and it is gone: three and six levels are 1.3 and 1.7 times as hard by themselves. Alternative: more enemies, which the owner has asked not to have, or more health for them, which makes
   long fights and no danger.

   | First attempts finished, downs a run | A person, before | now | A much weaker one, before | now |
   | --- | --- | --- | --- | --- |
   | Finished heroes, all 20 missions at tier 3 | 878 of 880, 0.03 | 855 of 880, 0.26 | 873 of 880, 0.07 | 789 of 880, 0.57 |
   | New heroes, all four realms in order at tier 1 | 319 of 320, 0.02 | 319 of 320, 0.01 | 317 of 320, 0.11 | 317 of 320, 0.12 |
   | New heroes who go straight on in the Barrowfields, tier 2 | 79 of 80, 0.07 | 76 of 80, 0.23 | 75 of 80, 0.30 | 79 of 80, 0.15 |
   | and tier 3 | 78 of 80, 0.17 | 75 of 80, 0.26 | 69 of 80, 0.56 | 68 of 80, 0.70 |

   At tier 1 every weapon still sees a hero through every mission, in fine gear of the mission's own level: 878 of 880 first attempts. With half the slots empty, a Hazel Wand or a Burning Glass
   hardly ever gets anybody up the Foundry's clock tower any more.

4. **Thirteen weapons have other numbers.** The first four are the Fletcher's, who had the least to stand behind up close. A test now says how much a weapon that is swung must add to whoever swings it, in every class. The Dinner Gong and
   the Dustbin Lid were too quick for how safe they are, and less damage hardly slowed them, so they take longer between blows; the Lid's card says how often it can be thrown. The rest were slow for their class. Alternative: leave out
   whatever is only just out of line.

   | Weapon | Was | Is |
   | --- | --- | --- |
   | Bread Knives | 7 damage, 0.35 health a kill, 4% damage reduction, 12% speed | 8.5, 0.8, 18%, 9%, and 15% health |
   | Toasting Fork | 7% damage reduction | 18%, and 25% health |
   | Champion Conker | 10 damage, 3% damage reduction | 12, 10%, and 12% health |
   | Hedge Bow | 10% less health | 10% more |
   | Dinner Gong | 30 damage every 0.7 s | 26 every 0.9 s |
   | Tent Mallet | 24 damage over 85 px | 28 over 92 px |
   | Gravy Pump | 4.4 damage | 5 |
   | Bottled Draught | 4 damage | 4.7 |
   | Dustbin Lid | as soon as it is back | 0.8 s after the last throw at the earliest |
   | Harpoon | 18 damage | 22 |
   | Boat Hook | 20 damage | 25 |
   | Barn Door | 21 damage, reaches 150 px | 24, 180 px |
   | Wheelbarrow | 12 damage, reaches 94 px | 13, 136 px |

5. **Four faults are mended.** What strikes again and again (the Champion Conker, a Loose Goose, the Bell Clapper on its way round) rolled for a critical hit once, when it left the hand; it rolls every time round. Attack speed did next to
   nothing for what has to come home before it can go again, or fends for itself; those fly faster by it now, and a Frenzy shrine counts for them too. A leeching elite no longer heals the champion beside it, who has far too much health to
   be given a quarter of it. Wider Is Better widens bursts as well, which is most of what the Reaver's hammers do. Alternative: none for the first three.
6. **The stand-in was unfair to whatever works close up, and that is mended too.** It stood about on a charge for the heavy that it had no room for, and at a closed gate for the gold on the far side, with nobody in reach. One mission took
   two and a half minutes for what is done in half of one. A test holds each. Numbers from before this and after it do not compare. Alternative: none.
7. **What is as it was, on purpose.** (Not any more, the first two: `decisions-difficulty.md`, 1.) How many enemies there are, and how much they stand: the first is the owner's, the second only makes fights longer. The Pit Boss's own hands, which land less than once a fight: whoever he has called up
   does the rest, and a person will not read his marks as well as a bot. The Great Escapement, which takes a finished hero anything from twenty seconds to seven minutes, by weapon: nobody ran out of time there. Heroes are a level or two
   ahead of the missions, and whoever is very quick earns fewer stars, since the score is gold: neither has kept anybody from anything. The level cap is the owner's to decide. Alternative: more health for the bosses, or a clock in the
   score.
8. **The two-hero test of the harder tiers is played in rare gear of the heroes' level.** They had a starter weapon and nothing else on at level 30, which no longer gets anybody through the third tier. The missions, the link and everything
   the test asks are the same. Alternative: an easier tier 3.
9. **The tier's card says how much harder they hit in all,** against enemies of the hero's own level: by now 1.8 and 2.8 times at level 12, and 1.8 and 3 at 30, less in a bell tower. It used to say only what the tier added to the levels. Alternative: leave the figure out.
10. **Whoever has played all four realms first is still ahead of the harder tiers.** By the third, about half of what they wear is legendary, where item 1 goes by epics. The much weaker player, once with each class, finished 80 of 80 first
   attempts at tier 2 and 80 at tier 3 before, 0.03 and 0.00 downs a run, and 77 and 79 now, 0.20 and 0.09. A third tier nine levels above instead of six hardly showed on them (79, 0.21) and cost a finished hero in epics one attempt in
   eight, and the much weaker player with that hero more than one in four. Alternative: those nine levels.
11. **Parties are as they were.** More players mean more enemies and not tougher ones: that is the plan's rule. Four much weaker players finish all twenty missions in plain gear with half their slots empty, as they did, and go down now and
   then where they hardly ever did (0.55 times a mission, from 0.05). Two of them, dressed like that, finish 14 of 20, from 20; in fine gear of each mission's level, 40 of 40. Alternative: more health for the bosses by the size of the
   party, which is one of the suggestions in `decisions-coop.md`.
