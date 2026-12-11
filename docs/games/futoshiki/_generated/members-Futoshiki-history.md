::: v-pre

| Member | Description |
| --- | --- |
| `undo(steps?: number): Futoshiki` | Cancels the last moves of the player (values and notes). The cancelled moves can be redone, until the player makes a new move. Tells the listeners once (`user` event, source `undo`), with the net change. The contradictions are not computed again. Throws: RangeError if there is nothing to cancel, or not so many moves |
| `redo(steps?: number): Futoshiki` | Does again the moves that `undo` has cancelled. Tells the listeners once (`user` event, source `redo`), with the net change. The contradictions are not computed again. Throws: RangeError if there is nothing to do again, or not so many moves |
| `canUndo(): boolean` | Tells if there is a move to cancel. |
| `canRedo(): boolean` | Tells if there is a cancelled move to do again. |

:::
