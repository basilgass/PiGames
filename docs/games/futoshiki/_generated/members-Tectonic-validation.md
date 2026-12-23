::: v-pre

| Member | Description |
| --- | --- |
| `validateUserValues(): TectonicCell[]` | Validates the values given by the player: the contradictions of every cell are reset, then flagged again when a rule is broken:<br>• `value`: the value is above the number of cells of the region of the cell;<br>• `region`: the value is twice in the region;<br>• `neighbour`: the value is on a cell that touches the cell, by a side or by a corner.<br><br>Every cell that is part of a conflict is flagged, the displayed ones too. Only the cells that have a value are checked, and the solution is not used. |

:::
