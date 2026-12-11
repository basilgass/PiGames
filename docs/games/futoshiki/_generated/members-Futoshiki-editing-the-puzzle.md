::: v-pre

| Member | Description |
| --- | --- |
| `setGiven(row: number, col: number, value: number \| null): Futoshiki` | Sets the displayed value of a cell. The solution is forgotten. It is meant for building a puzzle by hand: the history is not changed and no event is emitted. Throws: RangeError if the coordinates or the value are not valid |
| `clearGiven(row: number, col: number): Futoshiki` | Hides the displayed value of a cell. The solution is forgotten; the history is not changed and no event is emitted. Throws: if the coordinates are not valid |
| `setSign(row: number, col: number, sign: FutoshikiInequalityType, direction: "right" \| "bottom"): Futoshiki` | Sets the inequality sign between a cell and its right or bottom neighbour. The sign is always stored on the left or top cell. The solution is forgotten; the history is not changed and no event is emitted. Throws: if the coordinates or the sign are not valid, or if the neighbour is outside the grid |

:::
