::: v-pre

| Field | Type | Description |
| --- | --- | --- |
| `solution` | `number[][] \| null` | A solution (the first one found), or `null` when there is none or when the search stopped early. |
| `unique` | `boolean` | True only when the puzzle has exactly one solution, proven by the whole search. |
| `ambiguousCells` | `RowColValue[]` | - several solutions: the ambiguous cells of the first grid that needed a guess<br>• no solution: the cell where the contradiction was found (its `value` is a mask of 0: no value is possible)<br>• otherwise: empty |
| `unresolved` | `boolean` | True when no solution was found: the puzzle is contradictory (`ambiguousCells` holds one cell where the contradiction was found), or the search stopped early because `maxGuesses` is 0 or reached (`ambiguousCells` is empty). |
| `deductions` | `SolverDeduction<DeductionsNamesType>[]` | With the option `trackDeductions`: the cells found by the logic before the first guess, in the order they are found, each one once. They are the same with or without guesses, and the cells that are given are never listed. Empty without the option. |
| `guesses` | `number` | The number of guesses of the whole search: every time the solver was stuck and had to try the values of a cell, it counts one, in any branch. It is the same as the number of guesses needed when `unique` is true (the search then goes through the whole tree), and it stops at `maxGuesses` when the search is interrupted. 0 means that the logic alone solved the puzzle. |
| `difficultyRating` | `number \| null` | The level of the puzzle, given by the same search, with the default options and no limit of guesses:<br>• Futoshiki, from 0 to 6: 0 when the basic logic is enough (singles, inequalities, hidden singles), 1 when the logic needs the subsets, then 2 to 6 for 1, 2, 3, 4, then 5 or more guesses<br>• Takuzu, from 0 to 5: 0 without a guess, then 1 to 5 for 1, 2, 3, 4, then 5 or more guesses<br><br>`null` when the puzzle is not proven unique (several solutions, none, or a search stopped early). The level is the one of the search that was made: it follows the options. Without `subsets`, a puzzle that needs them is rated by its guesses, so the level is the one of the default options only with them. |

:::
