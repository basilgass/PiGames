::: v-pre

| Field | Type | Description |
| --- | --- | --- |
| `inequalities` | `{ right: FutoshikiInequalityType[][]; bottom: FutoshikiInequalityType[][]; }` | The signs between neighbour cells, each one stored once: on the left (or upper) cell of the pair. |
| `givens` | `(number \| null)[][]` | The displayed values, by row then by column; `null` for a hidden value. |
| `rows` | `number` | The number of rows. |
| `cols` | `number` | The number of columns. |

:::
