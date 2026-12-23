::: v-pre

| Field | Type | Description |
| --- | --- | --- |
| `region` | `number` | The region of the cell, a number from 1: the cells with the same number are one region. |
| `row` | `number` | Row id, starting at 0. |
| `col` | `number` | Column id, starting at 0. |
| `given` | `number \| null` | The value displayed for the puzzle (`null` when hidden). |
| `userValue` | `number \| null` | The value given by the user (`null` when empty). |
| `userCandidates` | `number` | The notes of the player: a bit mask where the bit `v` is set when the value `v` is noted, and 0 means no note (it is never `null`). Use `getUserCandidates` to read it as a list of values. |
| `contradiction` | `TectonicContradiction` | The contradictions found by the validation of the user values (`validateUserValues`). |

:::
