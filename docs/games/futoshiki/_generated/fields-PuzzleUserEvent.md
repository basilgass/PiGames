::: v-pre

| Field | Type | Description |
| --- | --- | --- |
| `type` | `"user"` | The kind of event: `user` for the values and the notes of the player. |
| `source` | `"edit" \| "undo" \| "redo"` | What changed the game: the player (`edit`), `undo` or `redo`. |
| `changes` | `readonly Readonly<RecordItem>[]` | The net change of each cell, from before the call to after it. |

:::
