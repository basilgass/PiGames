::: v-pre

| Member | Description |
| --- | --- |
| `clearUserValue(row: number, col: number): Futoshiki` | Clears the value entered by the player (same as `setUserValue` with `null`). Throws: if the coordinates are not valid, or if the cell is a given of the puzzle |
| `isGiven(row: number, col: number): boolean` | Tells if the value of a cell is displayed. Throws: if the coordinates are not valid |
| `getRow(row: number): FutoshikiCell[]` | Gets the cells of a row, from left to right. Throws: if the row is not valid |
| `getColumn(col: number): FutoshikiCell[]` | Gets the cells of a column, from top to bottom. Throws: if the column is not valid |

:::
