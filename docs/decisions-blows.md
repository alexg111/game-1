# Decisions: how many blows, and what each weapon gives up

Made on 29 December 2026, when the owner said, of the game as `decisions-damage.md` left it: "Look at how shoot many robots handles enemies, scaling, difficult, and items. Right now there's still poor balance between primaries, heavies, and enemies.
Still no reason to build damage since everything is one shot. Also some items are very similar: the pig bladder, cheese wheel, and another one all do the same roll against the ground and since everything one shots, any damage vs attack speed differences are not noticeable.
In shoot many robots, many primaries are just guns, but they feel different due to tradeoffs between damage, fire rate, accuracy, etc".
It was the fourth time that everything fell to one blow, and each time before only the numbers had been turned up. All of it was measured with the stand-in that aims (`mild`), and no person has played it. "Before" is the game as `decisions-damage.md` left it.
The owner has played it since. What it says of healths, numbers of enemies, elites, old hands and heavies has changed: `decisions-swarms.md`. How fast a weapon is, how hard it hits and how many it strikes has changed as well, and has a rule of its own: `decisions-tradeoffs.md`.

**What that game does,** as far as its players' wiki says (<https://shootmanyrobots.fandom.com>: Primary Weapons, Secondary Weapons, Robots, Head Gear, Power Ups; the reviews could not be opened from here).
Every primary is one row of the same few columns: damage, rate of fire, accuracy, range, crits, pierce, knock-back, and for the heavy ones a loss of speed. None is good at all of them. The basic gun does about 20 times as much at level 50 as at level 1, and gear that raises *all* damage does most of the rest.
A grenade is worth a second or two of the primary, over an area, and there are few of them. Most enemies come in several versions, told apart at a glance, and a better one is a little faster and a good deal tougher. Harder settings are the same missions over again.
We took the columns, the tougher versions and damage that counts for everything. No name, look, number or text of theirs is here.

1. **A weapon is measured in blows for a foot soldier,** and no blow of an ordinary weapon is worth much more than one. The foot soldier has 55 health at level 1 (35), the others in proportion, and brutes and graves only a tenth more. The strongest blow is 81, for 132. Quick weapons lost little and slow ones a lot, so a slow one needs one or two and a quick one three to eight.
   From one level to the next they gain 2% on a plain weapon, up to level 21 (5%): the rest of what made later enemies stand longer is 2. In a crowd that keeps coming, all 48 weapons, two goes each (`tools/measure-blows.mjs`, new):

   | | Level 1, before | now | Level 12, before | now | Level 25, before | now |
   | --- | --- | --- | --- | --- | --- | --- |
   | Fell to one blow | 50% | 21% | 40% | 21% | 46% | 27% |
   | Blows it took, on average | 2.1 | 2.7 | 2.5 | 3.1 | 2.2 | 2.6 |
   | Pace gained by 30% more damage | 14% | 15% | 13% | 14% | 10% | 14% |
   | Pace gained by 30% more attack speed | 15% | 20% | 19% | 12% | 14% | 11% |
   | The third best weapon's pace, against the third worst's | 4.0 | 3.0 | 4.1 | 2.9 | 2.3 | 2.3 |

   So from the middle of the game on damage is worth more than attack speed, where it had been worth less. What still falls to one blow falls mostly to what is slow or has to be wound up: the Longbow, the Lamplighter's Pole, the Barn Door, the Orchard Feller. That is what they are slow for, and an archer, a brute or an old hand stands more.
   Alternative: twice the health again and no other change. That makes every mission twice as long, and leaves the weapons as alike as they were.
2. **Old hands.** Some of the ordinary enemies have been at it for longer: 2.2 times the health, a little larger and quicker, two gold stripes beside a health bar of their own, and worth two of anybody else in gold, XP and chances of anything. There are none in the first mission, 2% more of them a level, and 45% at most.
   So one weapon has two sorts of target in the same crowd, and a build that is strong enough for one is not for the other. Alternative: only more health with the level, which nobody can see.
3. **Whoever has been hurt has a small health bar.** Nothing used to show the difference between a blow that took a third and one that took nine tenths. Whoever is whole has none, so a fresh crowd looks as it did.
4. **A bonus to damage counts for everything:** the primary, the heavy, what the heavy leaves behind, and with the hero's blow the ability, the moves and most perks. It was for the primary alone, or for the heavy alone on a heavy. It is rolled at 10 to 18% (6 to 12%), twice what attack speed is. The damage talents are the same bonus.
   Alternative: another bonus for "all damage" beside the old one, which makes the old one a bad roll.
5. **What everybody can hold are four different things.** The Pig's Bladder, the Wheel of Cheese and the Stockpot all came down on the ground and hurt whoever was there, for one blow:

   | | What it does now | Damage at level 1 | How often |
   | --- | --- | --- | --- |
   | Wheel of Cheese | rolls through a whole row and shoves them back; slow, and nothing until the next | 46 to each (38) | 1.15 s (0.75) |
   | Pig's Bladder | bounces, twice as high as before, off people and back to you; the first kick is soft, and each one after it half as hard again as the first, up to four times | 24 to 96 (74 to 185) | as fast as you get to it |
   | Stockpot | hardly hurts where it lands; what it leaves burns for 3 s and feeds you | 18, and 17 a second (25, and 12) | 0.6 s |
   | Rake in the Grass | lies and waits, five at once: one good smack each, and dazed | 54 (60) | when trodden on |

   The owner spoke of "another one" that rolls. That was taken to be the Stockpot, which is lobbed like the ball and works along the ground.
   Alternative: fewer of them. They are liked as jokes, and it was their numbers that were alike.
6. **The other 44 gave something up as well.** In each class there is now a quick one that spreads and needs four or five blows, a slow one that fells or nearly fells and shoves, and something between them that pierces, bursts or holds. The two of a family differ in three things or more. For the Fletcher, damage a shot, shots a second, spread and reach: Shortbow 13, 8.3, 5 degrees, 770 px;
   Hedge Bow two of 11, 5, 14 degrees, 490; Longbow 81 drawn, 1.2, dead straight, 1530; Clatterbow three of 18 in a burst, through one more; Peppermill seven of 7.7 in a cone of 32 degrees, 357 px, and a shove. A test holds what is meant by quick and slow (`test/game-blows.test.js`).
7. **Heavies are worth two or three seconds of the primary, over an area,** each of them, whatever it is that they do. Most hit a little softer than before beside enemies that stand more: Powder Keg 300 (240), Church Pew 200 (160), Firepot 65 and a pool of 18 a second, Thunder Horn 60 (45), Mousetrap 54 (60). They gain by 4.
8. **15% fewer enemies at once,** and in every Toll, guard and escort (`TUNING.crowd.share`), since each of them takes longer; what one leaves is worth 18% more, so a mission pays what it did. Champions who are foot soldiers have 0.8 of their multiple. The Great Escapement has ten times its health, for seven: at seven, two heroes had it down in 20 seconds and in half the fights never saw it reach or swing. Traps, blasts and presses do as much to a soldier as they did.
   Alternative: as many as before. With the new healths, five of eight then got through the second mission at the first attempt, where it had been all eight.
   Two campaigns with each class, all 20 missions, by the same stand-in: 150 of 160 missions finished at the first attempt (151), most in 4 to 8 minutes as before, with about the same gold, and everybody at level 30 at the end. "Late for Their Own Funeral" is the one that got clearly longer, 11 minutes for 9.
9. **What is not solved.** The stand-in chases the Pig's Bladder instead of closing graves, so with it "Late for Their Own Funeral" ran out of time in all of 8 goes. It did before, too, but what it scored on the way is about 40% less now. Against a crowd it is a little below the middle weapon. A person who boots it at a grave will do better, but nobody has tried.
   At level 1 attack speed is still worth more than damage, because there are no old hands yet. The weapons that are wound up longest still fell a foot soldier in one blow, nearly always at level 1 and more than half the time later.
   A Hexer with a Stockpot won 6 of 20 fights with the Great Escapement, for 10; the other three classes, with what they had found, won all of theirs. And a Fletcher in poor gear with the Loose Goose finishes that tower 16 times of 20, for 20.
10. **What changed in tests that were there,** besides numbers: the tests of the crowd go by `share`; a co-op run at tier 2 has another seed, 3 (of twelve seeds one is lost, as before, but another one); so has the handover of "High Time", 8 for 6, where 17 fell in the very second of a swap (in 15 other seeds the two sides are 3 apart at most); and against one target that stands still, the best weapon of a class may be worth 4.5 of the worst (3), as long as the worst is one for crowds.
