::: v-pre

| Function | Description |
| --- | --- |
| `solveFutoshiki(puzzle: FutoshikiPuzzle, config?: Partial<FutoshikiConfig>): SolverResult<FutoshikiDeductionTechnique>` | Futoshiki Solver - using bit masks and backtracking.<br><br>The search is complete unless the options say otherwise: the answer says whether the puzzle has exactly one solution, and `unique` is never true when the search stopped early (`maxGuesses` is 0, or reached). Called alone, the solver has no limit of guesses by default; the game limits it to 20. |

:::
