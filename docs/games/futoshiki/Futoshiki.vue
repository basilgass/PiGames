<script setup lang="ts">

import {Futoshiki} from "../../../src";
import FutoshikiChevron from "./FutoshikiChevron.vue";

// const size = 9
// const futo = new Futoshiki(size)
// const gridSize = computed(() => size * 2 - 1)
// const grid = futo.grid

// const futo = new Futoshiki()
//     .emptyGrid(4)
//     .setConstraint(0, 0, '<', "right")
//     .setConstraint(1, 1, '>', 'bottom')
//     .setConstraint(2, 2, '<', 'right')
//     .setConstraint(3, 2, '>', 'right')
//     .setConstraint(2, 3, '<', 'bottom')

const futo = new Futoshiki()
    .parse(
`_<2 _
^
2 3>_
v v
_<_>_`)

const grid = futo.grid
const gridSize = 2*futo.size - 1

</script>

<template>
  <div class="flex flex-col">
    <div v-for="row in gridSize" :key="`grid-row-${row}`" class="flex">
      <div v-for="col in gridSize" :key="`grid-col-${col}`">
        <div v-if="(col-1)%2===0 && (row-1)%2===0"
             class="aspect-square w-10 border grid place-items-center">
          {{ grid[(row - 1) / 2][(col - 1) / 2].value > 0 ? grid[(row - 1) / 2][(col - 1) / 2].value : '' }}
        </div>
        <div v-else-if="(col-1)%2===0" class="w-10 h-5 grid place-items-center">
          <FutoshikiChevron
              v-if="grid[(row / 2 - 1)][(col - 1) / 2].bottom!==null"
              :rotation="grid[(row / 2 - 1)][(col - 1) / 2].bottom ==='<' ? 90 : 270"/>
        </div>
        <div v-else-if="(row-1)%2===0" class="w-5 h-10 grid place-items-center">
          <FutoshikiChevron
              v-if="grid[((row - 1) / 2)][col / 2 - 1].right !== null"
              :rotation="grid[((row - 1) / 2)][col / 2 - 1].right ==='<' ? 0 : 180"
          />
        </div>
        <div v-else class="w-5 h-5"></div>
      </div>
    </div>
  </div>

</template>

<style scoped>

</style>
