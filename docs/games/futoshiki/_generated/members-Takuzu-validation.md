::: v-pre

| Member | Description |
| --- | --- |
| `validateUserValues(): TakuzuCell[]` | Validates the values given by the player: the contradictions of every cell are reset, then flagged again when a rule is broken: three equal values in a row, more than half of a value in a row or a column, or two identical rows (or columns). Only the cells that have a value are checked, and the solution is not used. |

:::
