# Decisions made while building (lead)

Calls made without asking, biggest first. Each line says what was chosen and what the alternative is.
The builders keep their own lists in `docs/decisions-sim.md`, `docs/decisions-render.md` and `docs/decisions-game.md`.

1. **Solo play runs through the co-op seam.** Even with one player, the hero side and the horde side only talk through the link (an in-memory loopback at 60 updates a second). Alternative: a simpler direct solo game, at the cost of a rewrite for co-op.
2. **Hits are decided on the shooter's side, damage to a hero on that hero's side.** This is the plan's model. It trusts clients. Alternative: the horde side decides everything, which needs prediction code and a server for fairness.
3. **A hero's numbers are fixed for the length of a mission.** XP is banked during the mission and levels are applied at the end screen. Alternative: live level-ups mid-mission.
4. **Attribute sizes.** Might +1% weapon damage, Guard +4 health and +0.1% damage reduction, Haste +0.4% attack speed and +0.15% move speed, Arcana +1% ability and element power, per point. Attributes start at zero at level 1 and grow by the class's numbers each level. The plan left the sizes open.
5. **Enemy scaling.** Health grows 8% a level times (1 + 2.8% x levels), tuned so a common weapon of the enemy's level still kills a common enemy in one hit at every level. Enemy damage grows 12% of base a level.
6. **Score and stars.** Score is gold collected minus 150 for each time the hero goes down. The plan said "gold minus a penalty" without a number.
7. **Fervor steps** at 8, 20, 36, 56 and 80 chained kills. The plan gave five steps without thresholds.
8. **The Risen twist is in the first build.** One rusher in five leaves a bone pile that reassembles unless it is hit, burned or blasted. The second death pays nothing.
9. **Slice weapons.** Fletcher: two shortbows, a longbow (charge shot), a crossbow (three-shot burst). Reaver: two hand axes, two great axes. Heavies: firepot, ballista bolt, thunder horn, powder keg. The plan fixed the counts, not the picks.
10. **No legendaries in the slice.** A legendary roll becomes an epic until the 20 legendaries exist (the content milestone).
11. **Commits follow tests.** Work is committed to the repository as each milestone passes its tests, not while a piece is half built.
12. **No sound.** The plan lists sound after v1.
13. **R is the keyboard alternative for the heavy attack** (right mouse is the main one), since potions no longer use it.
14. **Each encounter opens its own way.** Close the graves, hold out, or bring down a champion; spawners are optional unless they are the condition. The first mission uses one of each. Alternative: every gate opens by destroying spawners, as the plan first said.
15. **The first mission takes a bot 3 to 5 minutes** (a 90-second holdout, a champion with six times a brute's health). A deliberately clumsy bot, the nearest stand-in for a person, takes 6 to 7. The plan asks for 8 to 10. Alternative: a longer holdout, a tougher champion or a fourth encounter, once people have played it.
16. **A run is about 460 kills.** Gear drops from 1 common enemy in 80 (the plan said 1 in 40), elites are 1 enemy in 80 and always drop gear, and a run leaves about 12 items on the ground, up to 3 more in the chest, and about 14 heavy charges. Alternative: richer or poorer kills.
17. **New characters start with a heavy weapon** (Firepot for the Fletcher, Powder Keg for the Reaver), so the heavy button works in the first mission. Alternative: a primary only, as the brief said.
18. **Levelling and prices are set from a bot's first mission**: two levels from the first run, 500 gold to start. Alternative: set them from people's runs.
19. **Leaving a mission from the pause screen counts as failing it**: what was picked up is kept, there is no mission chest. Alternative: lose everything, or no way to leave.
20. **The champion is a larger brute with a name** (1.4 times the size). Alternative: a distinct boss enemy, which belongs with the content milestone.
21. **The horde was thinned by 40% after the owner's first play ("too hard, turn the number of enemies down").** At most 36 enemies alive for one hero (was 60) and 18 more per extra hero; graves send one enemy every 2, 3 and 4.5 seconds and keep a guard of 10; bell waves are 14 to 20; the champion's escort is 10. Enemies are as tough as before. A clumsy bot now finishes 5 runs in 6 where it finished about half, and still goes down about once a run. Alternative, if it is still hard: soften hits, add health or second winds, or stop a hit from knocking Fervor down, before thinning further, because a good player's screen is already quiet between waves.
22. **The art direction changed to illustrated realism at the owner's request.** After the first play they asked for less cartoony, more realistic sprites with the humour kept, and approved a mockup of realistic proportions, lit and textured forms and a thin contour (`docs/art/`). It is still drawn by code. Alternatives the owner was told about and did not choose: painted part images posed as puppets, 3D models rendered to sprite sheets, or live 3D, all of which need art made outside and a rebuilt drawing layer.
