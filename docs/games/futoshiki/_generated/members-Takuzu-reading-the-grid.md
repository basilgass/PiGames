::: v-pre

| Member | Description |
| --- | --- |
| `getCellValue(cell: TakuzuCell): number \| null` | Gets the value of a cell: the displayed value if there is one, else the value of the player. |
| `getRow(row: number): TakuzuCell[]` | Gets the cells of a row, from left to right. Throws: if the row is not valid |
| `getColumn(col: number): TakuzuCell[]` | Gets the cells of a column, from top to bottom. Throws: if the column is not valid |
| `isGiven(row: number, col: number): boolean` | Tells if the value of a cell is displayed. Throws: if the coordinates are not valid |
| `hasContradiction(cell: TakuzuCell): boolean` | Tells if a cell has a contradiction, whatever its kind. |
| `getContradictionCells(): TakuzuCell[]` | Gives the cells that have a contradiction, whatever its kind: the ones that the last call of `validateUserValues` flagged. Nothing is checked again, so the answer is empty until the game was validated, and it can be late after a move of the player. |

:::
