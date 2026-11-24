<script setup lang="ts">

import {computed} from "vue";
import {Futoshiki} from "../../../src";
import FutoshikiChevron from "./FutoshikiChevron.vue";

const size = 9
const futo = new Futoshiki(size)

const gridSize = computed(() => size * 2 - 1)
const grid = futo.grid

</script>

<template>
  <div class="flex flex-col">
    <div v-for="row in gridSize" :key="`grid-row-${row}`" class="flex">
      <div v-for="col in gridSize" :key="`grid-col-${col}`">
        <div v-if="(col-1)%2===0 && (row-1)%2===0"
             class="aspect-square w-10 border grid place-items-center">
          {{ grid[(row - 1) / 2][(col - 1) / 2].value }}
        </div>
        <div v-else-if="(col-1)%2===0" class="w-10 h-5 grid place-items-center">
          <FutoshikiChevron :rotation="grid[(row / 2 - 1)][(col - 1) / 2].inequality.bottom.value ==='<' ? 90 : 270"/>
        </div>
        <div v-else-if="(row-1)%2===0" class="w-5 h-10 grid place-items-center">
          <FutoshikiChevron :rotation="grid[((row - 1) / 2)][col / 2 - 1].inequality.right.value ==='<' ? 0 : 180"/>
        </div>
        <div v-else class="w-5 h-5"></div>
      </div>
    </div>
  </div>

</template>

<style scoped>

</style>
