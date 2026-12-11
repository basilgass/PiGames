::: v-pre

| Function | Description |
| --- | --- |
| `rateDifficulty(puzzle: FutoshikiPuzzle): number \| null` | Rates a puzzle with the weakest solver that proves it unique:<br>• 0: the basic logic is enough (singles, inequalities, hidden singles)<br>• 1: the logic needs the subsets<br>• 2 to 6: the search needs 1, 2, 3, 4, then 5 or more guesses (the level never goes above 6) It is the `difficultyRating` of one search, with the default options and no limit of guesses, so a hard 8x8 or 9x9 puzzle can take a few seconds. |
| `solveFutoshiki(puzzle: FutoshikiPuzzle, config?: Partial<FutoshikiConfig>): SolverResult<FutoshikiDeductionTechnique>` | Futoshiki Solver - using bit masks and backtracking. The search is complete unless the options say otherwise: the answer says whether the puzzle has exactly one solution, and `unique` is never true when the search stopped early (`maxGuesses` is 0, or reached). Called alone, the solver has no limit of guesses by default; the game limits it to 20. |

:::
