::: v-pre

| Member | Description |
| --- | --- |
| `grid: FutoshikiCell[][] (read-only)` | The cells of the game, by row then by column. It is the array of the game itself, not a copy: the cells change when the game changes, and the array is a new one when the whole game is replaced. |
| `rows: number (read-only)` | The number of rows of the grid; 0 while the game is empty. |
| `cols: number (read-only)` | The number of columns of the grid; 0 while the game is empty. |
| `getSize(): GridSize` | The size of the grid. The object is frozen and is the same one until the whole game is replaced: it is safe to keep, and to compare with `===` only to know that the grid was not replaced. |

:::
