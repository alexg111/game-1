# Bellbreakers (working title)

A side-scrolling horde shooter for the browser, painted like an illustration and narrated by somebody who has seen
worse. Somebody rang a bell over the Barrowfields and the residents took it personally. Run, jump and shoot through
the crowd, open each gate its own way, and take whatever they drop back to camp.

**Status:** a slice, for one player or up to four together. Three realms of five missions each, four classes (Fletcher, Reaver, Hexer and Warden), loot
with twenty legendaries at the top of it, talents, a merchant, and saves that stay in your browser with a code to move
them. More content comes later.

## Play

```
node tools/serve.js 8080   # then open http://localhost:8080
```

Any static file server works: there is no build step.

| Do | With |
| --- | --- |
| Move | A and D, or the arrow keys |
| Jump | Space or W |
| Drop through a ledge | S + Space |
| Aim, and shoot or swing | Mouse, hold the left button. Slow weapons are drawn back while it is held and go off when it is let go; the item says if it does anything else |
| Heavy weapon | Right button, or R |
| Dodge | Shift |
| Shove | E |
| Class ability | Q |
| Pause | Escape |

With a controller, on a computer:

| Do | With |
| --- | --- |
| Move | Left stick |
| Jump | A or LB |
| Drop through a ledge | Left stick down + A |
| Shoot or swing at the nearest enemy | RT, and let go to loose a slow weapon |
| Aim yourself | Right stick |
| Heavy weapon | LT |
| Dodge | RB |
| Shove | X |
| Class ability | Y |
| Use a chest or a shrine | B |
| Pause | Start |
| In the camp | Left stick or the cross to move about, A to press, B to go back, LB and RB for the tabs, right stick to scroll |

These are the names on an Xbox controller; on any other the buttons in the same places do the same. It has to be one the
browser knows the layout of, and it wakes at the first press. If there is no sound, press a key or click once: some
browsers do not take a controller's word for it.

On a phone, hold it sideways. For the whole screen on an iPhone, open the game in Safari, tap Share, then Add to Home
Screen, and start it from there.

| Do | With |
| --- | --- |
| Move | Drag the left thumb |
| Jump | Tap on the left, or push the stick up |
| Drop through a ledge | Pull the stick down |
| Shoot or swing at the nearest enemy | Tap Shoot, or hold it to keep going |
| Slow weapons, such as a longbow | Hold Shoot, then let go |
| Aim yourself | Drag from Shoot |
| Everything else | Its own button |

Boots change what Dodge does, and a cloak what a hero can do in the air: the item says which button it is on. On a phone
they are the same buttons: hold the stick up to glide or hover, tap in the air to go up again, and press Dodge in the air
to dash or dive.

What is in your hand decides how you play. There are fast weapons and slow ones, for near and for far, for one enemy or
for a crowd, and most of them make their owner quicker or tougher, usually at a price. The card says which.

The Warden's shield is up whenever she is not attacking. With a mouse it
faces the side you aim at; on a phone it turns to meet an arrow by itself.

Keyboard and mouse come first: press a key or move the mouse and the touch controls or the controller step aside. The
game follows whatever was used last.

Mute and volume are in the camp, beside the tabs, and on the pause screen. An iPhone switched to silent may keep the game
silent too.

### Together

Press **Play together** in the camp and start a party, then send somebody the link or read them the code. Up to four can be in it, each on
their own computer or phone. When one of you sets off, everybody goes. Everybody has their own loot, and their own save.

Whoever goes down stays down until another holds F beside them for three seconds (B on a controller, Help on a phone). When all of you are
down, that was that. There is no pausing. If somebody leaves, or their line does, the others carry on; and anybody can come back in.

If the camp has no such button, nobody has put the relay up yet, which carries what the players say to each other: `relay/README.md`.

## Develop

Node 22 or newer. Nothing to install for the game or its unit tests.

```
npm test                   # unit tests for the simulation and the game logic
node test/e2e/play.mjs     # the whole game in headless Chromium, played by a bot (needs Playwright)
node test/e2e/ui-camp.mjs  # every camp screen: layout and click-through checks
node test/e2e/touch.mjs    # the touch controls, on two sizes of phone
node test/e2e/pad.mjs      # a controller, from the title to a fight and back
node test/e2e/coop.mjs     # playing together: three pages from the invitation on, and a mission with four bots
node test/e2e/sound.mjs    # every sound and a whole mission, judged by numbers, and mute and volume
node test/e2e/render-gallery.mjs  # every piece of art, as pictures, with a draw-time check
```

- Plain JavaScript modules, no build step, no dependencies, Canvas 2D.
- Every picture is painted by code when the game starts: there are no image files. `docs/art/README.md` has the look.
- Every sound is made by code too, from the recipes in `src/audio/sounds.js`: there are no audio files.
- `node tools/serve.js` has a relay beside the game, so two windows on one machine can play together. `relay/README.md` is about the real one.
- `docs/ARCHITECTURE.md` explains the structure. `src/shared/contracts.js` defines the shapes the modules share.
- `docs/DECISIONS.md` and the `docs/decisions-*.md` files list judgment calls made along the way.

Everything in the game is original: names, characters, art, sounds, levels and text.
