::: v-pre

| Member | Description |
| --- | --- |
| `getCellValue(cell: TectonicCell): number \| null` | Gets the value of a cell: the displayed value if there is one, else the value of the player. |
| `getRow(row: number): TectonicCell[]` | Gets the cells of a row, from left to right. Throws: if the row is not valid |
| `getColumn(col: number): TectonicCell[]` | Gets the cells of a column, from top to bottom. Throws: if the column is not valid |
| `isGiven(row: number, col: number): boolean` | Tells if the value of a cell is displayed. Throws: if the coordinates are not valid |
| `hasContradiction(cell: TectonicCell): boolean` | Tells if a cell has a contradiction, whatever its kind. |
| `getContradictionCells(): TectonicCell[]` | Gives the cells that have a contradiction, whatever its kind: the ones that the last call of `validateUserValues` flagged. Nothing is checked again, so the answer is empty until the game was validated, and it can be late after a move of the player. |
| `getRegions(): number[][]` | Gives the region of every cell. |
| `getRegionsColor(): Map<number, number>` | Gives a color to every region, so that two regions that touch by a side never have the same color: a number from 0 to 3. Four colors are always enough for a flat map, and three are not (a region that is surrounded by five regions that touch one after the other needs a fourth one). It is meant for an interface that draws the regions apart.<br><br>The regions are colored by a search with backtracking: the region that has the fewest colors still free comes first, and the search goes back when a region has no color left. The answer is always the same for the same regions. |

:::
