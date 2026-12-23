::: v-pre

| Function | Description |
| --- | --- |
| `solveTectonic(puzzle: TectonicPuzzle, config?: Partial<TectonicConfig>): SolverResult<TectonicDeductionTechnique>` | Tectonic Solver - using bit masks and backtracking.<br><br>The search is complete unless the options say otherwise: the answer says whether the puzzle has exactly one solution, and `unique` is never true when the search stopped early (`maxGuesses` is 0, or reached). Called alone, the solver has no limit of guesses by default.<br><br>The solver reads the regions and the size of the biggest region from the puzzle: `maxRegionSize` and `allowSingletons` are options of the generator, and they are not used here. |

:::
