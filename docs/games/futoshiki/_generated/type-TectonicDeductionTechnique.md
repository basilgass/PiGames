::: v-pre

The techniques of the logic of the solver, by level:
- `single` (level 1): the values of the cells that are solved are removed from the cells of their region and from the
cells that touch them, and a cell is reduced to the values of its own region;
- `hidden single` (level 1): a value that only one cell of a region can hold goes to that cell;
- `neighbour` (level 2, option `neighbours`): when every place of a value in a region touches the same cell outside
the region, that cell cannot hold the value;
- `subset` (level 3, option `subsets`): `n` cells of a region that share the same `n` candidates keep them, and the
other cells of the region lose them.

```ts
type TectonicDeductionTechnique = 'single' | 'hidden single' | 'subset' | 'neighbour'
```

:::
