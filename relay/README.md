# The relay

It passes on what the players of a party say to each other, and has the last word on whose device runs the horde. It knows nothing about
the game and stores nothing. `room.js` has the rules, `worker.js` runs them at Cloudflare, and `tools/relay.js` runs the same rules on
your machine: `node tools/serve.js 8080` has one beside the game, so nothing here is needed to try it.

## Putting it at Cloudflare

A free account is enough. From this folder:

```
npx wrangler deploy
```

It asks you to log in the first time, or takes an API token in `CLOUDFLARE_API_TOKEN` (the template "Edit Cloudflare Workers"). It answers
with an address, `https://bellbreakers-relay.<your name there>.workers.dev`. Put that in `RELAY` in `src/party/line.js`, with `wss://` in
front instead of `https://`. While `RELAY` is empty the game does not mention playing together.

`PAGES` in `worker.js` lists the pages it answers. A new address for the game has to go in there.

## What it costs

Cloudflare counts 20 messages as one request, and only those that come in. Each player sends 15 a second while out on a mission and next to
nothing in the camp. The free plan has 100,000 requests a day, which is about 9 hours with four players, or 18 with two; after that it
refuses until midnight UTC, and the game plays on alone. The paid plan is $5 a month, has a million a month in it, about 92 hours with
four players, and charges $0.15 for each million after that.
