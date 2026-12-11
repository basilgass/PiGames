::: v-pre

| Field | Type | Description |
| --- | --- | --- |
| `size` | `number` | The number of rows (and of columns), from 3 to 9. |
| `givens` | `(number \| null)[][]` | The displayed values, `null` for a hidden value. |
| `inequalities` | `{ right: FutoshikiInequalityType[][]; bottom: FutoshikiInequalityType[][]; }` | The signs between neighbour cells, each one stored once: on the left (or upper) cell of the pair. |

:::
