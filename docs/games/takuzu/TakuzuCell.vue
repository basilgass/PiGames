<script setup lang="ts">

import type {TakuzuCell} from "../../../src/takuzu/Takuzu.types"
import {computed} from "vue"
import {bits} from "../../../src/bits"

const props = defineProps<{
	size: number,
	cell: TakuzuCell,
	highlight: number,
	showErrors: boolean
}>()


const cellValue = computed(() => {
	if (props.cell.given !== null) return props.cell.given

	if (props.cell.userValue !== null) return props.cell.userValue

	if (props.cell.userCandidates > 0) return bits.lowest(props.cell.userCandidates)

	return ""
})

const isGiven = computed(() => props.cell.given !== null)
const isCandidate = computed(() => {
	return !isGiven.value &&
			props.cell.userValue === null &&
			props.cell.userCandidates > 0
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
		<div
			class="w-full h-full grid place-items-center"
			:class="{
				'bg-green-900/50': isGiven,
				'opacity-50': isCandidate,
				'bg-red-600': showErrors && cell.contradiction.value
			}"
		>
			{{ cellValue }}
		</div>
	</div>
</template>

<style scoped>

</style>