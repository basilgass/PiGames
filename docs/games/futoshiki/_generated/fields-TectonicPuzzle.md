::: v-pre

| Field | Type | Description |
| --- | --- | --- |
| `regions` | `number[][]` | The region of every cell, by row then by column: a grid of `rows` rows of `cols` numbers. The numbers go from 1 to the number of regions with no gap, and the cells of a region are in one piece (they touch by a side). |
| `givens` | `(number \| null)[][]` | The displayed values, by row then by column; `null` for a hidden value. |
| `rows` | `number` | The number of rows. |
| `cols` | `number` | The number of columns. |

:::
