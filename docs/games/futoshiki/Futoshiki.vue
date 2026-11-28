<script setup lang="ts">

import {Futoshiki} from "../../../src"
import FutoshikiChevron from "./FutoshikiChevron.vue"
import {computed, reactive, ref} from "vue"
import {solveFutoshiki} from "../../../src/futoshiki/futoshiki.solver"
import {every2D} from "../../../src/grid"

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
        `_ _ _<_ _
        ^
3 _ 4 2 _

1 _ _ _ 4
      v
_>_ 1 _ _
  v
_ _ _ _ _`)

const grid = reactive(futo.grid)
const solution = solveFutoshiki(futo.toPuzzle())

const gridSize = 2 * futo.size - 1
const size = futo.size

const selected = ref(0)

function setCandidate(row: number, col: number) {
  if (grid[row][col].given !== 0) return

  grid[row][col].candidate = selected.value

  // Check for contradiction
  futo.validateCandidates()
}


function showValue(row: number, col: number) {
  const value = futo.getCellValue(grid[row][col])

  return value > 0 ? value : ''
}

function highlight(row: number, col: number) {
  if (selected.value === 0) return false

  const value = futo.getCellValue(grid[row][col])

  return value === selected.value
}

const solved = computed(() => {
  return every2D(grid, (cell) => futo.getCellValue(cell) > 0)
})

function cellClass(row: number, col: number): string {
  const classes = []

  // Add cursor
  classes.push(grid[row][col].given > 0 ? 'cursor-not-allowed' : 'cursor-pointer')

  // Has errors
  if (futo.hasContradiction(grid[row][col])) {
    classes.push('text-red-600 bg-red-50 border-red-800')
  } else if (highlight(row, col)) {
    classes.push('bg-slate-500')
  } else if (grid[row][col].given > 0) {
    classes.push('font-bold')
  }

  return classes.join(' ')
}

function inequalityClass(row: number, col: number, direction: 'right' | 'bottom'): string {
  const inequClass = 'font-bold text-red-600 bg-red-700/20'

  if (
      (direction === 'right' && grid[row][col].contradiction.right)
      ||
      (direction === 'bottom' && grid[row][col].contradiction.bottom)
  ) return inequClass
  
  return ''
}

</script>

<template>
	<article>
		<div class="flex flex-col">
			<div
				v-for="row in gridSize"
				:key="`grid-row-${row}`"
				class="flex"
			>
				<div
					v-for="col in gridSize"
					:key="`grid-col-${col}`"
				>
					<div
						v-if="(col-1)%2===0 && (row-1)%2===0"
						class="aspect-square w-10 border grid place-items-center"
						:class="cellClass((row-1)/2, (col-1)/2)"
						@click="setCandidate((row - 1) / 2, (col - 1) / 2)"
					>
						{{ showValue((row - 1) / 2, (col - 1) / 2) }}
					</div>
					<div
						v-else-if="(col-1)%2===0"
						class="w-10 h-5 grid place-items-center"
						:class="inequalityClass(row / 2 - 1, (col - 1) / 2, 'bottom')"
					>
						<FutoshikiChevron
							v-if="grid[(row / 2 - 1)][(col - 1) / 2].bottom!==null"
							:stroke-width="inequalityClass(row / 2 - 1, (col - 1) / 2, 'bottom') === '' ? 1.5 : 3"
							:rotation="grid[(row / 2 - 1)][(col - 1) / 2].bottom ==='<' ? 90 : 270"
						/>
					</div>
					<div
						v-else-if="(row-1)%2===0"
						class="w-5 h-10 grid place-items-center"
						:class="inequalityClass(((row - 1) / 2), col / 2 - 1, 'right')"
					>
						<FutoshikiChevron
							v-if="grid[((row - 1) / 2)][col / 2 - 1].right !== null"
							:stroke-width="inequalityClass(((row - 1) / 2), col / 2 - 1, 'right') === '' ? 1.5 : 3"
							:rotation="grid[((row - 1) / 2)][col / 2 - 1].right ==='<' ? 0 : 180"
						/>
					</div>
					<div
						v-else
						class="w-5 h-5"
					/>
				</div>
			</div>
		</div>


		<div class="flex gap-5 mt-10">
			<div
				v-for="i in (size+1)"
				:key="`select-button-${i}`"
				class="border rounded aspect-square w-10 grid place-items-center cursor-pointer"
				:class="(selected===i) ? 'bg-slate-600': ''"
				@click="selected = i % (size+1)"
			>
				{{ i <= size ? i : '∅' }}
			</div>
		</div>

		<div
			v-if="solved"
			class="mt-10 p-10 border rounded border-green-500 bg-green-700 opacity-50 grid place-items-center"
		>
			<span class="text-green-400 text-2xl">Puzzle terminé</span>
		</div>
	</article>
</template>

<style scoped>

</style>
