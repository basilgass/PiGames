::: v-pre

| Field | Type | Description |
| --- | --- | --- |
| `row` | `number` | Row id. |
| `col` | `number` | Column id. |
| `given` | `number \| null` | The value displayed for the puzzle (`null` when hidden). |
| `userValue` | `number \| null` | The value given by the user (`null` when empty). |
| `userCandidates` | `number` | The notes of the player: a bit mask where the bit `v` is set when the value `v` is noted. Use `getUserCandidates` to read it as a list of values. |
| `right` | `FutoshikiInequalityType` | The sign between this cell and the cell on its right. |
| `bottom` | `FutoshikiInequalityType` | The sign between this cell and the cell below it. |
| `contradiction` | `{ value: boolean; right: boolean; left: boolean; bottom: boolean; top: boolean; }` | The contradictions found by the validation of the user values (`validateUserValues`). |

:::
