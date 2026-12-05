<script setup lang="ts">

import FutoshikiChevron from "./FutoshikiChevron.vue"
import {computed} from "vue"
import {bits} from "../../../src/bits"
import {type FutoshikiCell} from "../../../src"

const props = defineProps<{
  size: number,
  cell: FutoshikiCell,
  highlight: number,
}>()

const cellClass = computed(() => {
  const classes = []

  // Add cursor
  classes.push(props.cell.given > 0 ? 'cursor-not-allowed' : 'cursor-pointer')

  // Has errors
  if (props.cell.contradiction.value) {
    classes.push('text-red-600 bg-red-50 border-red-800')
  } else if (props.highlight === cellValue.value) {
    classes.push('bg-slate-500')
  } else if (props.cell.given > 0) {
    classes.push('font-bold')
  }

  return classes.join(' ')
})

const inequalityRight = computed(() => {
  return inequalityClass('right')
})
const inequalityBottom = computed(() => {
  return inequalityClass('bottom')
})

function inequalityClass(direction: 'right' | 'bottom'): { class: string, width: number } {
  if (
      (direction === 'right' && props.cell.contradiction.right)
      ||
      (direction === 'bottom' && props.cell.contradiction.bottom)
  ) return {
    class: 'font-bold text-red-600 bg-red-700/20',
    width: 3
  }

  return {class: '', width: 1.5}
}

const cellValue = computed(() => {
  const v = props.cell.given > 0 ? props.cell.given : props.cell.userValue
  return v > 0 ? v : ""
})

const candidates = computed(() => {
  if (cellValue.value !== '') return []

  return bits.values(props.cell.userCandidates)
})

const rightRotation = computed(() => {
  if (props.cell.right === null) return null

  return props.cell.right === '<' ? 0 : 180
})

const bottomRotation = computed(() => {
  if (props.cell.bottom === null) return null
  return props.cell.bottom === '<' ? 90 : 270
})

const emit = defineEmits<{
  'onValueClick': [e: { row: number, col: number }],
}>()
</script>

<template>
	<div class="FutoshikiCell">
		<div class="flex">
			<!-- Value -->
			<div
				class="w-10 aspect-square relative border grid place-items-center"
				:class="cellClass"
				@click="emit('onValueClick', {row: cell.row, col: cell.col})"
			>
				<div
					v-if="cellValue!==''"
				>
					{{ cellValue }}
				</div>
				<div
					v-else
					class="absolute inset flex flex-wrap text-[0.75rem] opacity-60 w-full h-full leading-3"
				>
					<div
						v-for="c in 9"
						:key="`${cell.row}-${cell.col}-${c}`"
						class="aspect-square text-center w-1/3"
					>
						{{ candidates.includes(c) ? c : '' }}
					</div>
				</div>
			</div>

			<!-- right inequality -->
			<div
				v-if="cell.col<size-1"
				class="w-5 h-10 grid place-items-center"
				:class="inequalityRight.class"
			>
				<FutoshikiChevron
					v-if="rightRotation !== null"
					:stroke-width="inequalityRight.width"
					:rotation="rightRotation"
				/>
			</div>
		</div>

		<div
			v-if="cell.row<size-1"
			class="flex"
		>
			<div
				class="w-10 h-5 grid place-items-center"
				:class="inequalityBottom.class"
			>
				<FutoshikiChevron
					v-if="bottomRotation !== null"
					:stroke-width="inequalityBottom.width"
					:rotation="bottomRotation"
				/>
			</div>
			<div
				v-if="cell.col<size-1"
				class="w-5 h-5"
			/>
		</div>
	</div>
</template>

<style scoped>

</style>