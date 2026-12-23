::: v-pre

| Member | Description |
| --- | --- |
| `setGiven(row: number, col: number, value: number \| null): Tectonic` | Sets the displayed value of a cell. The solution is forgotten. It is meant for building a puzzle by hand: the history is not changed and no event is emitted. Throws: RangeError if the coordinates or the value are not valid |
| `clearGiven(row: number, col: number): Tectonic` | Hides the displayed value of a cell. The solution is forgotten; the history is not changed and no event is emitted. Throws: if the coordinates are not valid |

:::
