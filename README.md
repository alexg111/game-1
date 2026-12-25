# Bellbreakers (working title)

A storybook-comic side-scrolling horde shooter for the browser. Run, jump and shoot through crowds of the restless
dead, close the graves they pour out of, and collect gear between missions.

**Status:** early development. The first playable build is in progress.

## Run it

```
node tools/serve.js 8080   # then open http://localhost:8080
npm test                   # simulation and game-logic tests (Node 22, no dependencies)
```

## How it is built

- Plain JavaScript modules, no build step, no dependencies, Canvas 2D.
- `docs/ARCHITECTURE.md` explains the structure. `src/shared/contracts.js` defines the shapes the modules share.
- `docs/DECISIONS.md` lists judgment calls made along the way.

Everything in the game is original: names, characters, art, levels and text.
