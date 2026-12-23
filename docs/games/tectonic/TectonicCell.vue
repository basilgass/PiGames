<script setup lang="ts">

import {computed} from "vue"
import {bits} from "../../../src/helpers/bits"
import type {TectonicCell as TectonicCellType} from "../../../src/games/tectonic/tectonic.types"

const props = defineProps<{
	cell: TectonicCellType,
	highlight: number,
	showErrors: boolean,
	colorsByRegion: Map<number,number> | undefined
}>()

const color = computed(()=>{
	return colors[props.colorsByRegion?.get(props.cell.region)??0]
})

const colors = [
	'bg-sky-400/25',
	'bg-amber-500/25',
	'bg-teak-500/25',
	'bg-pink-400/25'
]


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
		class="TectonicCell border aspect-square w-10"
		@click="emit('onValueClick', {row: cell.row, col: cell.col})"
	>
		<div
			class="w-full h-full grid place-items-center"
			:style="`background-color: ${color}`"
			:class="[
				{
					'font-bold': isGiven,
					'opacity-50': isCandidate,
					'bg-red-600': showErrors && cell.contradiction.value
				},
				color
			]"
		>
			{{ cellValue }}
		</div>
	</div>
</template>

<style scoped>

</style>