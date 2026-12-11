# Takuzu

Takuzu (binary puzzle) is a grid of 0 and 1: every row and column holds as many 0 as 1, no three equal values follow each other, and no two rows (or columns) are the same. The demo below is played with `Takuzu`; the [API](./api) describes the class, the generator and the solver.

<script setup>
import Takuzu from "./Takuzu.vue"
</script>

<ClientOnly>
  <Takuzu />
</ClientOnly>

