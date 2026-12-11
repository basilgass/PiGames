::: v-pre

| Member | Description |
| --- | --- |
| `hasUniqueSolution(): boolean` | Solves the puzzle, with a complete search, and keeps the solution when it is unique. The search runs at every call: use `getSolution` to read the kept answer. |
| `getSolution(): number[][] \| null` | Gets the solution of the puzzle. It is computed on the first call, and kept until the puzzle changes (a given, a sign, or a new grid). |
| `getDifficulty(): number \| null` | Gets the level of the puzzle, from 0 to 6, as `rateDifficulty` gives it:<br>• 0: the basic logic is enough (singles, inequalities, hidden singles)<br>• 1: the logic needs the subsets<br>• 2 to 6: the search needs 1, 2, 3, 4, then 5 or more guesses<br><br>The level is the one of the puzzle (the displayed values and the signs), not of what the player entered. It comes from the same search as the solution: it is computed on the first call, with no limit of guesses (a hard 8x8 or 9x9 puzzle can take a few seconds), and kept until the puzzle changes (a given, a sign, or a new grid). Nothing is changed, and no event is emitted. |
| `isSolved(): boolean` | Tells if the grid is solved: every cell holds the value of the solution, displayed or entered by the player. The solution is computed when it is not known yet. |
| `checkUserValues(): FutoshikiCell[] \| null` | Looks for the values of the player that are not the ones of the solution. It is not the same as `validateUserValues`: a wrong value is found even when it breaks no rule yet. The empty cells and the displayed values are never reported. |
| `hint(): HintType<FutoshikiDeductionTechnique> \| null` | Gives a hint, without changing the game. The hint is, in this order:<br>• the first wrong value of the player (`kind` is `wrong`), with the right value;<br>• else the next cell that the logic finds, without any guess (`kind` is the technique: `single`, `inequality`, `hidden single` or `subset`). The logic starts from the displayed values and from the values of the player (they are right, as the wrong ones are reported first), so a right guess of the player lets it go further. It is a cell that is still empty, and the same one as long as the player does not fill it. |

:::
