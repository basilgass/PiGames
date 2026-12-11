::: v-pre

| Field | Type | Description |
| --- | --- | --- |
| `config` | `FutoshikiConfig` | The options of the solver and of the generator. |
| `contradiction` | `{ value: boolean; right: boolean; bottom: boolean; left: boolean; top: boolean; }` | The contradictions of a cell: the same value in the line, and the four signs. |
| `cell` | `FutoshikiCell` | A cell of the grid. |
| `puzzle` | `FutoshikiPuzzle` | The puzzle: the displayed values and the signs. |
| `snapshot` | `FutoshikiSnapshot` | The whole state of a game. |
| `technique` | `FutoshikiDeductionTechnique` | The techniques of the logic of the solver. |

:::
