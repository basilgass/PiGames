::: v-pre

| Member | Description |
| --- | --- |
| `toggleUserCandidate(row: number, col: number, value: number): Futoshiki` | Adds a value to the notes of a cell, or removes it when it is already noted. The move is kept in the history and the listeners are told. Throws: if the coordinates or the value are not valid, or if the cell is a given of the puzzle |
| `getUserCandidates(row: number, col: number): number[]` | Gets the notes of a cell. Throws: if the coordinates are not valid |
| `redo(steps?: number): Futoshiki` | Does again the moves that `undo` has cancelled. Tells the listeners once (`user` event, source `redo`), with the net change. The contradictions are not computed again. Throws: RangeError if there is nothing to do again, or not so many moves |
| `clearAllUserCandidates(): Futoshiki` | Removes the notes of every cell. It is one move of the history, and one event; nothing happens when there is no note. |
| `clearUserCandidates(row: number, col: number): Futoshiki` | Removes the notes of one cell. The value of the player is not touched. It is one move of the history, and one event; nothing happens when the cell has no note (a cell of the puzzle never has any). Throws: RangeError if the coordinates are not valid |
| `canUndo(): boolean` | Tells if there is a move to cancel. |
| `canRedo(): boolean` | Tells if there is a cancelled move to do again. |

:::
