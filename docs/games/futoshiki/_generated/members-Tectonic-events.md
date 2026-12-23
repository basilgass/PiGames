::: v-pre

| Member | Description |
| --- | --- |
| `onChange(listener: PuzzleListener): () => void` | Calls a function every time the game changes, after the change is made:<br>• a `user` event when the values or the notes of the player change (the player, `undo` or `redo`): `changes` is the net change of each cell, read only;<br>• a `grid` event when the whole game is replaced (`emptyGrid`, `generate`, `parse`, `fromPuzzle`, `fromSnapshot`): read `grid` again.<br><br>The listener is called at once, while the method that changes the game is running, and one time for each call of the method. A listener that fails does not stop the others (the error is written with `console.error`). It should not change the game, nor the event. The editing of the puzzle (`setGiven`, `clearGiven`, and the signs of Futoshiki) tells nothing. |

:::
