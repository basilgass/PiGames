::: v-pre

| Field | Type | Description |
| --- | --- | --- |
| `puzzle` | `FutoshikiPuzzle` | The puzzle: the displayed values and the signs. |
| `id` | `string` | A name chosen by the caller (the game does not use it). It can be an empty text. |
| `userValues` | `(number \| null)[][]` | The values entered by the player (`null` when empty). |
| `userCandidates` | `number[][]` | The notes of the player, one bit mask per cell (see `CellTypeBase.userCandidates`). |

:::
