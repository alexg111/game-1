# Requests from the camp screens (ui)

Nothing here blocks the camp: each item says what is in place today.

## For main.js (the lead)

1. **Use `ui.hide()`, never `uiRoot.replaceChildren()`.** Emptying `#ui` by hand leaves the camp's window listeners and timers alive. `hide()` removes everything.
2. **`host.setSave(save)` must make `host.getSave()` return that save at once.** The camp draws itself again from `getSave()` straight after every `setSave`.
3. **Say what Start again keeps.** The pause screen says under that button: "From the top, with nothing from this attempt." If `host.restart()` banks what was collected, tell me and the line changes (`PAUSE.restartNote` in `src/ui/words.js`).
4. **Hand `showResults` the same objects the game made:** `{ mission, result, chest, banked }` with `banked` exactly as `applyMissionResult` returned it. Items sold on the way in are matched to the ones shown by the id they carried out of the mission.
5. **Keys.** While the keyboard focus is on something of the camp's, key presses do not reach listeners on `window` (so `src/input.js` cannot cancel Space or the letters it uses for the hero). Escape is the exception: it always reaches you, unless one of the camp's confirmations is open, which takes it for itself.
6. **Ignore the pictures the check makes.** Please add `test/e2e/out-ui/` to `.gitignore`, next to `test/e2e/out/`.

## For the game logic

7. **A rule for which missions are open.** The plan says missions open in order. Please export, for example, `missionOpen(save, missionId) -> { ok, error }` from `src/game`. *Today:* every mission in `missionOrder` has a working Start button.
8. **A place in the save for "has been looked at".** For example `markSeen(save, uids)` and a list in the save that `applyMissionResult` fills. *Today:* "new" marks live in memory and are lost on reload.
9. **Names for weapon families and realms.** `family: 'shortbow'` and `realm: 'barrowfields'` are ids. The tone mockup's item line reads "RARE · SHORTBOW · LEVEL 6". *Today:* the line reads "Rare · Fletcher primary · Level 6", and the realm is its id with a capital and "The" in front.
10. **Optional: say which incoming items were kept.** `applyMissionResult` returns `added` (with new ids) and `autoSold` (with the old ones). An `incoming: [{ item, kept, uid }]` in arrival order would spare the results screen its matching by temporary id.
11. **Optional: `sellMany(save, uids)`.** *Today:* "Sell every Common" folds `sell` over the list and hands the host one save.

## For the renderer

12. **Where the feet are in a portrait.** `drawPortrait` centres the figure; the camp cannot know where the feet land, so it cannot stand the hero on a line. An option such as `{ ground: 0.9 }` (feet at that share of the canvas height), or a returned `{ feetY }`, would let the loadout draw a strip of grass under the hero. *Today:* the hero stands in front of a pale disc.

## For the contract

13. Nothing.
