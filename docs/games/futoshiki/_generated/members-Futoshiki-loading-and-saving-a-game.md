::: v-pre

| Member | Description |
| --- | --- |
| `toPuzzle(withUserValues?: boolean): FutoshikiPuzzle` | Gets the puzzle: the displayed values, and what else defines it for the game (the signs of Futoshiki). It is a copy: changing it does not change the game. |
| `fromPuzzle(puzzle: FutoshikiPuzzle): Futoshiki` | Replaces the game by a puzzle given as data. The history is emptied. Tells the listeners with a `grid` event. Throws: Error if the puzzle is not valid (rows and columns, shape of the arrays, values, and the rules of the game); the message tells what is wrong, and the game is not changed |
| `toSnapshot(id?: string): FutoshikiSnapshot` | Saves the whole state of the game: the puzzle, and the values and the notes of the player. The snapshot is a copy, made of numbers, texts and arrays: it can be written as JSON. The history is not saved. |
| `fromSnapshot(snapshot: FutoshikiSnapshot): Futoshiki` | Replaces the game by a snapshot, as given by `toSnapshot` (and possibly saved as JSON). The history is emptied, the contradictions of the values of the player are computed, and the listeners are told once, with a `grid` event. Throws: Error if the snapshot is not valid (see `isValidSnapshot`); the message tells what is wrong, and the game is not changed |
| `share(): string` | Writes the puzzle as a text, in the format read by `parse`. The values and the notes of the player are never written. By default, one character for each cell, one line for each row (`_` for an empty cell); a game with more to write (the signs of Futoshiki) or with values of several characters writes its own format. |

:::
