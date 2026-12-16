::: v-pre

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `maxGuesses` | `number` | `Infinity` | The maximum number of guesses of one search. When it is reached, the solver stops without a verdict (`unresolved`) and never claims uniqueness. 0 means no guess at all: the logic alone.<br><br>The solver of a game, called alone, has no limit by default (`Infinity`); the game itself limits it to 20 (see `GameConfigBase`). |
| `trackDeductions` | `boolean` | `false` | Used by the solver: list the cells found by the logic in `SolverResult.deductions`. Off by default, because the generator calls the solver thousands of times. |

:::
