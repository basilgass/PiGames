::: v-pre

The way the logic of the solver finds a value:
- `single`: no three equal values in a row; a pair (`00_`) or a hole (`0_0`) forces the cell next to it;
- `remaining`: a row or a column already holds all its 0 (or all its 1), so the empty cells take the other value;
- `hole`: one value is left to place, and a hole of three or four empty cells cannot hold it in the middle, so the
ends of the hole take the other value.

```ts
type TakuzuDeductionTechnique = 'single' | 'hole' | 'remaining'
```

:::
