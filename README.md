# PiGames

Logic of puzzle games in TypeScript, without any framework: a generator, a solver and a facade that holds the state of a game (grid, player input, notes, hints, undo). The library draws nothing, so any interface can sit on top of it. Made for my website.

**Documentation: https://basilgass.github.io/PiGames/**

```ts
import {Takuzu} from "pigames"

const game = new Takuzu().generate(8)   // an 8x8 puzzle with one solution

game.setUserValue(1, 2, 1)              // the player writes 1
game.hint()                             // the next cell to find
game.isSolved()                         // true when the whole grid is right
```

## Games

- **Futoshiki**: generator, solver, difficulty rating and presets;
- **Takuzu** (binary puzzle): generator, solver and presets.

Both extend the same `GameFacade`, so the history, the events, the snapshots, the validation and the hints work the same way.

## What the site has

- a playable demo of each game;
- the API of each game, whose tables are generated from the types and the JSDoc of the code.

## Development

```bash
npm install
npm run test          # tests
npm run dev           # the site, in your browser
npm run docs:sync     # regenerates the API tables from the code
npm run docs:build    # checks the generated tables, then builds the site
npm run build         # the library (dist/, types/)
```

The site is published on GitHub Pages by `.github/workflows/docs.yml` on every push to `main`.

## License

MIT. Basil Gass.
