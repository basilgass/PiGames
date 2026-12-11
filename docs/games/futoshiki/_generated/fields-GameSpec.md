::: v-pre

| Field | Type | Description |
| --- | --- | --- |
| `config` | `GameConfigBase` | The options of the solver and of the generator. |
| `contradiction` | `ContradictionBase` | The contradictions of a cell. |
| `cell` | `CellTypeBase<ContradictionBase>` | A cell of the grid. |
| `puzzle` | `GamePuzzleBase` | The puzzle alone, as the solver reads it. |
| `snapshot` | `GameSnapshotBase` | The whole state of a game. |
| `technique` | `string` | The names of the techniques of the logic of the solver, used by the hints and the deductions. |

:::
