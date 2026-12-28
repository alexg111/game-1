# Decisions made while building the difficulty tiers

Calls made without asking, biggest first. Each says what was chosen and what the alternative is. What a tier changes is one table,
`src/data/tiers.js`; what it is made of is described in `docs/ARCHITECTURE.md`, under Tiers.

1. (How far above is another number now: about a quarter and a half of the hero's level, and half as much in a bell tower: `decisions-difficulty.md`, 2.) **At tiers 2 and 3 the enemies go by the hero: three and six levels above whoever is going,** or above the mission, if that is higher. The plan opens
   a realm's next tier as soon as its bell is broken, which for the Barrowfields is at about level 11, and has tiers 2 and 3 for the end of the game. A
   fixed level cannot be both a fair fight on the day it opens and worth playing at 30. It also means that a mission at a harder tier is never
   outgrown by levels, only by gear and talents, and that whoever cannot beat one yet has to come back better dressed. Alternative: a fixed level for each
   mission and tier, from about 28 up, and a tier that opens long before anybody can play it.
2. (Replaced by `decisions-balance.md`, 3, and back again in part since `decisions-difficulty.md`, 2: 1.2 and 1.35 times.) **They also hit harder than their level says: half as hard again at tier 2, twice as hard at tier 3.** The plan has only the higher level, and that alone made
   the tiers easier than tier 1. Levels are mostly health, and the better loot of a harder tier outruns them: seven and fourteen levels above the hero, the
   ordinary stand-in for a person still finished 80 of 80 first attempts in the Barrowfields. Alternative: more enemies, which the owner has asked not to have, or more health, which
   makes long fights and no danger.
3. **The level cap is still 30, and that is the owner's to decide.** With it, the harder tiers pay in rarity. Nothing here depends on the answer: enemies go on past
   the cap, items stop at it, and both read the one number, `MAX_LEVEL` in `src/shared/scaling.js`. Raising it later is easy; lowering it is not, once
   people have saves above it. At 40 a hero could buy every talent there is, so talent points would have to stop at 29. Alternative: 40, now.
4. **What drops at a harder tier can be worn by whoever finds it:** never more than two levels above the hero, however far above them the enemy was. Alternative: items of the enemy's level, to be grown into.
5. (Whatever comes up below the tier's least is left out now: `DECISIONS.md`, 139.) **The odds.** Common, fine, rare, epic, legendary: 55, 28, 12, 4.5 and 0.5 in a hundred at tier 1, as the plan has it; 40, 32, 18.5, 8.3 and 1.2 at tier 2; 25, 33, 25, 14.5 and 2.5 at tier 3. For
   enemies, elites, champions, locked chests, the mission chest and a boss's first defeat alike. The merchant's shelf stays as it is. Somebody who plays the Barrowfields at all three finds about
   four legendaries. Alternative: rarer, since there are only twenty.
6. **Elites come twice as often at tier 2 and three times at tier 3, with two different modifiers at both.** Five times the health, as before, and not twenty-five; and one elite's
   gold, not two. The mission decides how many come and what they are, and the crowd cap is the same at every tier. Alternative: a third modifier at tier 3.
7. **A champion that has a modifier gets a second one too, and that is never leeching.** Leeching gives back a quarter of all health for a blow that lands. On a foot soldier
   that is a nuisance. On the Verger, who has fifteen times the health, four blows undid the whole fight: two heroes were at him for fourteen minutes and he was where he had started. The Landlord, who
   leeches on purpose, still does. The three bosses and the champions without a modifier stay as they are. Alternative: leeching by a fixed amount, which would change tier 1.
8. **All the missions of a tier open at once, but the tower wants 8 stars earned at that tier.** Whoever is there has been down the road before. Only the first tier's bell yields the clapper that opens the next realm;
   a boss pays its epic once at every tier. Alternative: one after the other again.
9. **The stars cost as much more as the gold is worth at the enemies' level,** in round hundreds. It came out right as it is: the stand-in's median is within a tenth of the third star. The best score is
   kept, though a higher hero can beat it more easily. Alternative: the first tier's scores, which anybody would pass.
10. **Tiers have numbers, not names,** as controls and numbers are to be plain. The joke is why they are there: somebody keeps hanging the bell back up, with more nails. Alternative: "A fair fight", "Less fair" and "Not fair at all".
11. **The choice is three buttons on the mission's card, there from the day a realm has a second tier.** The stars along the road are the chosen tier's. The way to another realm says how high it goes. Until then
    nobody sees anything new. After a mission at a harder tier the camp opens there again. Alternative: a question on starting a mission.
12. **The place looks the same at every tier.** Alternative, and a suggestion: another hour for each, since every mission can be drawn under more than one light already.
