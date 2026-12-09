<script setup lang="ts">

import type {TakuzuCell} from "../../../src/takuzu/Takuzu.types"
import {computed} from "vue"

const props = defineProps<{
  size: number,
  cell: TakuzuCell,
  highlight: number,
}>()


const cellValue = computed(() => {
  const v = props.cell.given !== null  ? props.cell.given : props.cell.userValue
  return v === null ? "" : v
})


const emit = defineEmits<{
  'onValueClick': [e: { row: number, col: number }],
}>()
</script>

<template>
	<div
		class="TakuzuCell border aspect-square w-10"
		@click="emit('onValueClick', {row: cell.row, col: cell.col})"
	>
		<div class="w-full h-full grid place-items-center">
			{{ cellValue }}
		</div>
	</div>
</template>

<style scoped>

</style>