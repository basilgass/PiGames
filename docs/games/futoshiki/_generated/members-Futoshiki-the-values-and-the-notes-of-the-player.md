::: v-pre

| Member | Description |
| --- | --- |
| `setUserValue(row: number, col: number, value: number \| null): Futoshiki` | Sets the value entered by the player. The contradictions are not checked: call `validateUserValues`. The move is kept in the history and the listeners are told (`user` event, source `edit`), unless the value does not change. Throws: if the coordinates or the value are not valid, or if the cell is a given of the puzzle |
| `clearUserValue(row: number, col: number): Futoshiki` | Clears the value entered by the player (same as `setUserValue` with `null`). Throws: if the coordinates are not valid, or if the cell is a given of the puzzle |
| `toggleUserCandidate(row: number, col: number, value: number): Futoshiki` | Adds a value to the notes of a cell, or removes it when it is already noted. The move is kept in the history and the listeners are told. Throws: if the coordinates or the value are not valid, or if the cell is a given of the puzzle |
| `getUserCandidates(row: number, col: number): number[]` | Gets the notes of a cell. Throws: if the coordinates are not valid |
| `clearAllUserCandidates(): Futoshiki` | Removes the notes of every cell. It is one move of the history, and one event; nothing happens when there is no note. |
| `clearUserCandidates(row: number, col: number): Futoshiki` | Removes the notes of one cell. The value of the player is not touched. It is one move of the history, and one event; nothing happens when the cell has no note (a cell of the puzzle never has any). Throws: RangeError if the coordinates are not valid |

:::
