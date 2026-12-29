# Decisions: a realm of its own, four times

Made on 28 December 2026, when the owner said: "Levels are too similar. Add more variety. Same with enemies. Each new biome appears as a reskin of the last, enemies
included. Add a lot more variety including biome specific enemies and biome mechanics". None of it is set in stone: each says what else it could have been.

1. **The plan's "seven enemy behaviours, re-skinned for each faction" no longer holds.** The seven are still there and still re-skinned, and each faction has two more that
   nobody else has, a ground of its own, a way of its own to turn up, and layouts shaped by all three. The plan doc still says the old thing: whoever owns it may want to change it.
   Alternative: redo all seven for every realm, which is 28 behaviours to learn and to balance, for something a player would mostly notice in the first two minutes.
2. **What each realm is now about, in one line,** which every choice below was held against: in the Barrowfields, what is under your feet; in Deepwarren, what is over your head and what you
   cannot see; in the Foundry, a timetable; in the siege, height, and what falls from it.

   | | Barrowfields | Deepwarren | Foundry | Long Siege |
   | --- | --- | --- | --- | --- |
   | Its own two | Good boy (a skeleton hound: they come in threes, crouch and jump past you); Great-aunt (a ghost, through walls, who cannot be hit until she speaks) | Short cut (digs, and comes up where you stand); Ordinary gentleman (a tall one in a coat, until it is three small ones) | Sweet trolley (up and down the room, after nobody); Musical box (sits down and plays rows of slow notes) | Observation balloon (sandbags, straight down, and then the basket); Ballista crew (a long aim, a line, and a very fast bolt) |
   | Its ground | Fresh earth, with hands in it: 0.3 s on it and they hold you, then let you go at two fifths of your speed (`decisions-damage.md`, 1) | Carts on rails, after a red lamp; rock that hangs low; stretches with no light but what people carry | Belts that carry everybody; presses, to a beat | Siege slings that throw you, and stones that come over the wall |
   | A Toll of theirs | Partly out of the fresh earth, all round you | Mostly along the roof | A procession, all from one side | Three ranks, from alternate sides, doors in front |
   | Its shape | Hills, and fields with fresh earth in them | Walls to get over, and long low tunnels | Decks and gantries, no earth anywhere, with something running on most of them | Ramparts as long as a street with a trench between, and roofs to be under |

   Alternative: fewer of these, deeper. If one has to go, the belts change play least.
3. **Everything that hurts a hero says so first,** as everywhere else in the game: a mark, a lamp, a red floor, a line to look along. The machines do not take sides: a cart, a press or a stone over the wall is harder on the
   horde than on a hero, and somebody who learns the timetable can use it. Alternative: machines that only hurt heroes, which is a tax on walking.
4. **The hands do not hurt, they hold.** Whoever keeps moving in jumps is never held. Alternative: a slow burn, which is one more thing eating the health bar and not one more thing to do.
5. **The dark is only in the picture.** The horde sees no worse in it and nor do shots; everybody about to strike is lit, so are marks, shots, carts, lamps and pickups, and eyes show in the
   rest. It covers one or two encounters of a mission, and all of Deepwarren's Vigil. Alternative: a dark the horde uses, which would be unfair before it was interesting.
6. **Great-aunt cannot be hit most of the time,** and the HUD says so the first time she is seen. Nothing locks on to what cannot be hit: neither a thumb on a phone nor what flies after people by itself.
   Alternative: half damage while she fades, which a player would take for a fault.
7. **The new ones replace some of the old in every mix, they are not on top.** How many there are at once is what it was. (More of all of them now, and they stand longer: `decisions-difficulty.md`, 1.)
   This set out to make the realms different and not harder. Alternative: more of them, which is a question of how hard the game should be, and belongs with that.
8. **All twenty missions were laid out again,** with their names, locks, champions, levels and lengths as they were, and star scores by the same rule. Anybody's stars are kept, by what they were given for.
   Alternative: new missions beside the old ones, which leaves the old ones as they were complained of.
9. **It is as hard as it was, by measurement.** Four campaigns a class through all twenty, the stand-in for a person, first attempts finished of 320: 305 before and 308 after, going down 0.30 and 0.31 times a run. One at a time:
   "Down Tools" 13 of 16 (14 before), "High Time" 12 (13), "The Bellfounder Is In" 16 (14), and nothing else by more than one. The first mission is held where it was by `test/sim-danger.test.js`.
   The 44 primary weapons at tier 3, one attempt each at all twenty: 816 of 880 finished, 794 on the old layouts, and none more than 14% slower against the rest of its class than it was. The champion conker and
   the hand axe looked worse and were tried a hundred times each: 91 and 87, for 77 and 85 before. Four clumsy ones in plain gear, in the five missions they had just lost, four times each: 8 of 20, for 7 before.
   Only bots have played any of it. Alternative: harder, or easier: that is still one line, `enemyDamageScale`.
10. **Two rules for layouts were loosened** (`test/sim-missions.test.js`): rock that hangs from a roof may hang over anything, and a solid block may be as high as it likes if there is a way up it.
    Two tests that depended on the luck of a seed have another seed (`test/sim-coop-foundry.test.js`, `test/sim-onscreen.test.js`). What they check is the same.
11. **The stand-in learnt hills, marks and holes in the ground,** so it no longer turns round for ever at the foot of a hill (`climbTo` in `src/sim/bot.js`). It still never uses a sling or a press on purpose.
12. **Seven new sounds, and four more at once at the very most** (34, for 30). The Clockwork trolley makes the noise of anything else of theirs coming undone.
13. **The narrator explains a realm's own things the first time in a mission,** one line each, and the first Toll says how that faction turns up. Alternative: only the first time ever, which wants
    something new in the save.

14. **The camp's words about each realm, the bosses, the legendaries and the three ways a gate opens are as they were.** Alternative: a boss each who uses his own ground, which is the first of the suggestions below.

Not built, and suggestions only: a boss who uses his realm's ground (the Sexton has his fresh earth and the Escapement its presses now: `docs/DECISIONS.md`, 205 and 212); a second light for the dark, to carry or to set down; levers that stop a belt or a press;
and a weather for the Barrowfields.
