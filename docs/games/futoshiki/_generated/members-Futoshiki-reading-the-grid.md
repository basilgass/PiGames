::: v-pre

| Member | Description |
| --- | --- |
| `getCellValue(cell: FutoshikiCell): number \| null` | Gets the value of a cell: the displayed value if there is one, else the value of the player. |
| `getAdjacentCell(row: number, col: number, direction: CellDirection): FutoshikiCell \| null` | Gets the neighbour of a cell. Throws: if the coordinates or the direction are not valid |
| `getRow(row: number): FutoshikiCell[]` | Gets the cells of a row, from left to right. Throws: if the row is not valid |
| `getColumn(col: number): FutoshikiCell[]` | Gets the cells of a column, from top to bottom. Throws: if the column is not valid |
| `getSign(row: number, col: number, direction: CellDirection): FutoshikiInequalityType` | Gets the sign on one side of a cell, whichever cell stores it: the sign on the left of a cell is stored by its left neighbour, and the sign above it by its upper neighbour. The sign is returned as stored, so `<` always means that the left (or upper) cell is the smaller one. Throws: if the coordinates are not valid, if the direction is unknown, or if there is no neighbour on that side (`top` on the first row, `left` on the first column) |
| `isGiven(row: number, col: number): boolean` | Tells if the value of a cell is displayed. Throws: if the coordinates are not valid |
| `hasContradiction(cell: FutoshikiCell): boolean` | Tells if a cell has a contradiction, whatever its kind. |

:::
