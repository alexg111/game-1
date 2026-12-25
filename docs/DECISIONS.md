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
