# Decisions: playing together

Made on 27 December 2026, when the owner asked for multiplayer ahead of the rest of v1, "without interfering too much with the other ongoing
sessions". Biggest first; each says what else it could have been. How it works is in `docs/ARCHITECTURE.md`, "Playing together".

1. **Players reach each other through a relay at Cloudflare, the owner's choice** from three put to them, with the relay recommended. It works on any network, phones on
   mobile data included, and is free for about 9 hours of four-player play a day. Not chosen: browsers calling each other directly (no account and no bill, but the free
   servers that used to help phones through have gone), and a small server of our own (2 to 7 dollars a month).
2. **Co-op comes before the end of v1.** The plan had it last (`docs/DECISIONS.md`, 33). It is built beside the game rather than in it: solo play goes through none of the new
   code, and the same seeds play the same to the last number as before.
3. **Nobody leads.** Whoever presses "Let's go!" takes everybody in the camp along, and their device runs the horde. Alternative: a leader who picks, with the trouble of who
   it is when they are in another app sending the invitation.
4. **When one sets off, the others go at once,** without being asked if they are ready. Whoever is reading their results is only told, and catches up from there. Alternative: a "ready" for each.
5. **The horde waits for everybody who is on the way,** at most 10 seconds, because a phone paints a mission more slowly than a laptop. Alternative: it starts at once, and the slowest miss the beginning every time.
6. **In company a hero who is down is got up by another, who holds the button beside them for three seconds;** second winds are for whoever is alone, and come back when the others have left.
   When everybody is down the mission is lost. All of it as the plan has it. Alternative: both, which would leave nothing for the others to do.
7. **A mission somebody has not opened yet can be played with somebody who has,** and it counts: the stars are theirs, and so is the clapper of a bell they helped break. Alternative: only missions
   everybody has opened, or no stars for guests.
8. **There is no pausing in a party.** The menu opens and the fight goes on behind it. It says so. Alternative: a pause for all of them, which anybody could hold the others to.
9. **When the host leaves, the horde moves** to whoever has been out there longest, within a tenth of a second if they say so and in two seconds if their phone simply goes to sleep. What was burning
   goes out and whoever was winding up a blow thinks again; everything else goes on. Alternative: the mission ends.
10. **Whoever loses the line plays on alone,** with a horde of their own from where they were, and is back with the others when the line is. Alternative: a frozen picture and a spinner.
11. **No names and no chat.** The others are "the Warden" and "the Hexer". Nothing anybody types reaches anybody else, so there is nothing to moderate. Alternative: names, with all that brings.
12. **A code is five letters without vowels,** so that it is never a word. Anybody who has it can come in, and there is no list of parties. Guessing one is a chance of one in some millions. Alternative: passwords.
13. **There are no parties to look for:** a code nobody is using opens an empty room, and a mistyped one leaves you sitting in it. Alternative: the relay keeps a list, and has something to store.
14. **What a friend's hero does is seen and heard; what it does to the numbers is not.** Their shots, swings, blasts and pools show on every screen, more quietly. Their damage numbers, coins, steps and
    grunts do not: four players' worth would drown one's own.
15. **Things on a guest's screen are 100 to 150 ms behind on an ordinary line,** a few of those spent on letting them glide: without it the horde stood still one tick in six. One's own hero is never behind.
16. **Only the same game can play together.** Each page works out a short word from the missions, enemies, items and numbers it is made of; pages that differ are told to load again. Alternative: a
    version number, which somebody would forget to change.
17. **Clients are trusted,** as the plan has it: somebody could cheat in their own party, and spoil it for people who know where they live.
18. **The relay only answers the game's own page** (and one on a developer's machine). Anybody determined can pretend to be it. On the free plan the worst they can do is use up the day.
19. **At a harder tier the enemies go by whoever sets off:** three or six levels above that hero, for everybody in the party. What each of them finds goes by their own level, so that they can wear it. A
   beginner taken along by a grown hero is in for it, then, and a grown hero taken along by a beginner has an easy evening. Alternative: by the highest in the party, or by the middle.
20. **A tier somebody has not opened can be played with somebody who has,** like a mission (7), and it counts. It opens nothing out of turn: the results say which bell is still up. Alternative: none of it
   counts until its turn has come.

What was measured, by stand-ins for people in plain gear of each mission's own level (`tools/measure-party.mjs`):

- Four of them finish all twenty missions, even the much weaker ones, and hardly ever go down. More players bring more enemies and not tougher ones, as the plan says, and four of them make short work of it.
  The balance pass has left it at that: `decisions-balance.md`, 11.
- In 48 more games, players left, hid the page, fell asleep and lost the line at random, and in half of them the relay started again as well. Every game went on to its end, and in the half that could tell,
  the two who stayed all the way through had counted exactly the same dead.
- Over the relay at Cloudflare, from a data centre: from one player to another typically 32 to 51 ms, and more than 56 in the worst 5%. The plan asks for 150 and 300. A phone's own connection comes on top, at both ends.
  Four pages finished a mission over it and had counted the same 278 dead.
- With four in the party each of them receives about 4 MB a minute, which somebody on mobile data may like to know.

Not built, and suggestions only: a word from the relay about who else is awake in the camp, gifts between players, more health for bosses by the size of the party, a way to say "over here".
