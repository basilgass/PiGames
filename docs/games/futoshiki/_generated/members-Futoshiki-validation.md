::: v-pre

| Member | Description |
| --- | --- |
| `validateCoordinates(row: number, col: number): void` | Checks that a cell is inside the grid. Throws: if the row or the column is not an integer between 0 and size - 1 |
| `validateUserValues(): FutoshikiCell[]` | Validates the values given by the player: the contradictions of every cell are reset, then flagged again (same value in a row or a column, inequality sign not respected). Only the cells that have a value are checked, and the solution is not used: a value can be right for the rules and still be wrong (see `checkUserValues`).<br><br>The game does not call it by itself, not even after `undo` or `redo`: the interface decides when to show the contradictions. |

:::
