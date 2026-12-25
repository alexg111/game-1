# Bellbreakers (working title)

A storybook-comic side-scrolling horde shooter for the browser. Somebody rang a bell over the Barrowfields and
the residents took it personally. Run, jump and shoot through the crowd, open each gate its own way, and take
whatever they drop back to camp.

**Status:** a single-player slice. One mission, two classes (Fletcher and Reaver), loot, talents, a merchant,
and saves that stay in your browser with a code to move them. Online co-op and more content come later.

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
| Aim and shoot | Mouse, hold the left button |
| Heavy weapon | Right button, or R |
| Dodge | Shift |
| Shove | E |
| Class ability | Q |
| Pause | Escape |

## Develop

Node 22 or newer. Nothing to install for the game or its unit tests.

```
npm test                   # unit tests for the simulation and the game logic
node test/e2e/play.mjs     # the whole game in headless Chromium, played by a bot (needs Playwright)
```

- Plain JavaScript modules, no build step, no dependencies, Canvas 2D.
- `docs/ARCHITECTURE.md` explains the structure. `src/shared/contracts.js` defines the shapes the modules share.
- `docs/DECISIONS.md` and the `docs/decisions-*.md` files list judgment calls made along the way.

Everything in the game is original: names, characters, art, levels and text.
