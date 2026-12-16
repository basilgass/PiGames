::: v-pre

| Function | Description |
| --- | --- |
| `solveTakuzu(puzzle: TakuzuPuzzle, config?: Partial<TakuzuConfig>): SolverResult<TakuzuDeductionTechnique>` | Takuzu solver, with logic and backtracking.<br><br>The search is complete unless the options say otherwise: the answer says whether the puzzle has exactly one solution, and `unique` is never true when the search stopped early (`maxGuesses` is 0, or reached). |

:::
