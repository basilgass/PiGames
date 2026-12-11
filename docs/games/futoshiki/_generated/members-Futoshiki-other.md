::: v-pre

| Member | Description |
| --- | --- |
| `grid: FutoshikiCell[][] (read-only)` | The cells of the game, by row then by column. It is the array of the game itself, not a copy: the cells change when the game changes, and the array is a new one when the whole game is replaced. |
| `size: number (read-only)` | The number of rows (and of columns) of the grid; 0 while the game is empty. |
| `_minSize: number` | The smallest size of a grid. |
| `_maxSize: number` | The greatest size of a grid. |
| `emptyGrid(size: number): Futoshiki` | Replaces the game by an empty grid: no value, no sign. The history is emptied. Tells the listeners with a `grid` event. Throws: RangeError if the size is not valid; the game is not changed |
| `getSign(row: number, col: number, direction: CellDirection): FutoshikiInequalityType` | Gets the sign on one side of a cell, whichever cell stores it: the sign on the left of a cell is stored by its left neighbour, and the sign above it by its upper neighbour. The sign is returned as stored, so `<` always means that the left (or upper) cell is the smaller one. Throws: if the coordinates are not valid, if the direction is unknown, or if there is no neighbour on that side (`top` on the first row, `left` on the first column) |
| `clearGiven(row: number, col: number): Futoshiki` | Hides the displayed value of a cell. The solution is forgotten; the history is not changed and no event is emitted. Throws: if the coordinates are not valid |
| `setSign(row: number, col: number, sign: FutoshikiInequalityType, direction: "right" \| "bottom"): Futoshiki` | Sets the inequality sign between a cell and its right or bottom neighbour. The sign is always stored on the left or top cell. The solution is forgotten; the history is not changed and no event is emitted. Throws: if the coordinates or the sign are not valid, or if the neighbour is outside the grid |

:::
