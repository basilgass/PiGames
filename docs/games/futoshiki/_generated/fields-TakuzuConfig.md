::: v-pre

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `bigHoles` | `boolean` | `true` | Used by the solver: allow the logic to use the holes of three or four cells where one value is the only one left. Without it, such a puzzle needs a guess. |
| `maxGuesses` | `number` | `20` | The maximum number of guesses of one search, from 0 to 20 (the limit of the game). When it is reached, the solver stops without a verdict (`unresolved`) and never claims uniqueness. 0 means no guess at all: the logic alone. Throws: RangeError when it is not a number from 0 to 20 |
| `minDifficulty?` | `number` | `0` | Used by the generator: the lowest level wanted, from 0 to 6 (see `getDifficulty`). The generator makes new puzzles until one reaches the level, with a limit of attempts (`maxAttempts`); when the limit is reached, it gives the best puzzle that it made, which can be below the level. Without it (or 0), the first puzzle is given. The level must be reachable with the other options: from 2, `maxGuesses` must be at least the level minus 1. Throws: RangeError when it is not an integer from 0 to 6 |
| `maxAttempts?` | `number` | `10` | Used by the generator: the most puzzles that it makes to reach `minDifficulty`, the first one included. From 1 to 20, 10 by default. With 1, the first puzzle is given. Every attempt is a whole generation, so the time is multiplied by the number of attempts that are made: lower it with options that make the generation slow (a high `maxGuesses` on a large grid). It has no effect without `minDifficulty`. Throws: RangeError when it is not an integer from 1 to 20 |
| `trackDeductions` | `boolean` | `false` | Used by the solver: list the cells found by the logic in `SolverResult.deductions`. Off by default, because the generator calls the solver thousands of times. |

:::
