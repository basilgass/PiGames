::: v-pre

| Member | Description |
| --- | --- |
| `fromPuzzle(puzzle: FutoshikiPuzzle): Futoshiki` | Replaces the game by a puzzle given as data. The history is emptied. Tells the listeners with a `grid` event. Throws: Error if the puzzle is not valid (size, dimensions, values, signs on the last column or row); the message tells what is wrong, and the game is not changed |
| `toPuzzle(withUserValues?: boolean): FutoshikiPuzzle` | Gets the puzzle: the displayed values and the signs. It is a copy: changing it does not change the game. |
| `share(): string` | Writes the puzzle as a text, in the format read by `parse`: the displayed values and the signs. The values and the notes of the player are never written. |
| `toSnapshot(id?: string): FutoshikiSnapshot` | Saves the whole state of the game: the puzzle, and the values and the notes of the player. The snapshot is a copy, made of numbers, texts and arrays: it can be written as JSON. The history is not saved. |
| `fromSnapshot(snapshot: FutoshikiSnapshot): Futoshiki` | Replaces the game by a snapshot, as given by `toSnapshot` (and possibly saved as JSON). The history is emptied, the contradictions of the values of the player are computed, and the listeners are told once, with a `grid` event. Throws: Error if the snapshot is not valid (see `#validateSnapshot`); the message tells what is wrong, and the game is not changed |
| `validateSnapshot(snapshot: FutoshikiSnapshot): true \| string` | Checks a snapshot, without changing the game: a valid puzzle, user values and notes of the same size, values from 0 to the size, valid masks of notes, and nothing of the player on a displayed value. |

:::
