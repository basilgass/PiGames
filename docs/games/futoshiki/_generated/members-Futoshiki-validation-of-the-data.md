::: v-pre

| Member | Description |
| --- | --- |
| `isValidPuzzle(puzzle: FutoshikiPuzzle): boolean` | Tells if a puzzle is valid, without changing the game: the rows and the columns, the shape of the arrays, the values and the rules of the game. A puzzle with no solution, or with several, is a valid puzzle. |
| `isValidSnapshot(snapshot: FutoshikiSnapshot): boolean` | Tells if a snapshot is valid, without changing the game: a valid puzzle, values and notes of the player of the same rows and columns and in the values of the game, and nothing of the player on a displayed value. |

:::
