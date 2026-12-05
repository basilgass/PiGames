::: v-pre

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `subsets` | `boolean` | `true` | Search for the naked subsets (cells of a row or a column sharing the same candidates). |
| `guesses` | `boolean` | `true` | Allow the solver to make a guess when the logic alone is not enough. |
| `maxGuesses` | `number` | `Infinity` | The maximum number of guesses of one search. When it is reached, the solver stops without a verdict (`unresolved`) and never claims uniqueness. 0 means no guess at all, like `guesses: false`. |
| `clueWeight` | `{ values: number; signs: number; }` | `{values: 3, signs: 1}` | Used by the generator: the weight of each kind of clue when they are shuffled before being hidden. The higher the weight, the earlier the clue is tried, so the more likely it is hidden in the final puzzle. Values at 3 and signs at 1 (default) give few displayed values and many signs. A weight must be a finite number above 0; a weight that is not given keeps its default. |
| `trackDeductions` | `boolean` | `false` | Used by the solver: list the cells found by the logic in `SolverResult.deductions`. Off by default, because the generator calls the solver thousands of times. |
| `minDifficulty?` | `number` | `0` | Used by the generator: the lowest level wanted, from 0 to 6 (see `rateDifficulty`). The generator makes new puzzles until one reaches the level, with a limit of attempts (`maxAttempts`); when the limit is reached, it gives the best puzzle that it made, which can be below the level. Without it (or 0), the first puzzle is given. The level must be reachable with the other options: from 2, `guesses` must be on and `maxGuesses` at least the level minus 1. Throws: RangeError when it is not an integer from 0 to 6 |
| `maxAttempts?` | `number` | `10` | Used by the generator: the most puzzles that it makes to reach `minDifficulty`, the first one included. From 1 to 20, 10 by default. With 1, the first puzzle is given. Every attempt is a whole generation, so the time is multiplied by the number of attempts that are made: lower it with options that make the generation slow (no `maxGuesses` on a 8x8 or a 9x9). It has no effect without `minDifficulty`. Throws: RangeError when it is not an integer from 1 to 20 |

:::
