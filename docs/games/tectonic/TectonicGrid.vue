<script setup lang="ts">

import {onMounted, onUnmounted, ref, shallowRef} from "vue"
import {Tectonic} from "../../../src/games/tectonic/tectonic"
import type {GridSize, PuzzleEvent} from "../../../src"
import {createGrid, filter2D} from "../../../src/helpers/grid"
import type {TectonicCell as TectonicCellType, TectonicConfig} from "../../../src/games/tectonic/tectonic.types"
import TectonicCell from "./TectonicCell.vue"

const size = ref<GridSize>({rows: 5, cols: 5})
const tectonic = new Tectonic().emptyGrid(size.value)
const valueSize = 5
const cells = shallowRef<TectonicCellType[][]>({...tectonic.grid})
const selected = ref(0)
const candidatesMode = ref(false)
const solved = ref(false)
const canUndo = ref(false)
const canRedo = ref(false)

const showErrors = ref(false)

let unsubscribe: () => void

onMounted(() => {
	unsubscribe = tectonic.onChange((event: PuzzleEvent) => {
		if (event.type === 'grid') {
			// Reload a new grid
			size.value = event.size

		} else {
			// check for contradictions
			showErrors.value = false
			tectonic.validateUserValues()
		}

		// update data
		canUndo.value = tectonic.canUndo()
		canRedo.value = tectonic.canRedo()

		// Check if the puzzle is finished.
		solved.value = tectonic.isSolved()

		// Update the cells.
		cells.value = createGrid({rows: size.value.rows, cols: size.value.cols}, (row, col) => {
			return {...tectonic.grid[row][col]}
		})

	})

	// Generate the puzzle
	// futo.generate(size.value, generatorConfig.value)
	newGame(size.value)
})

function onSelectionChange(value: number) {
	selected.value = value
}

onUnmounted(() => {
	unsubscribe()
})

function newGame(newSize: GridSize, difficulty?: TectonicConfig) {
	size.value = newSize
// 	tectonic.parse(`_/1,2/1,_/2,_/2,1/3
// _/1,_/1,_/2,_/2,_/3
// _/4,_/4,_/5,5/3,_/3
// 2/4,_/4,_/5,_/6,_/3
// _/4,1/6,4/6,_/6,2/6`)
	tectonic.generate(size.value, difficulty)

	colorsByRegion.value = tectonic.getRegionsColor()
}

const colorsByRegion = ref<Map<number, number>>()

function nextHint() {
	// check if there are some errors.
	const hint = tectonic.hint()

	if (hint === null) {
		// Mean the puzzle needs to use guesses
		// Select a random value.
		const solution = tectonic.getSolution()
		if (solution === null) return

		const availableCells = filter2D(tectonic.grid, cell => tectonic.getCellValue(cell) === 0)
		const cell = availableCells[Math.floor(Math.random() * availableCells.length)]
		return tectonic.setUserValue(cell.row, cell.col, solution[cell.row][cell.col])
	}

	if (hint.kind === 'wrong') {

		showErrors.value = true

		// Highlight all wrong values.
		tectonic.checkUserValues()?.forEach(cell => {
			tectonic.grid[cell.row][cell.col].contradiction.value = true
		})

		cells.value = createGrid({rows: size.value.rows, cols: size.value.cols}, (row, col) => {
			return {...tectonic.grid[row][col]}
		})
		return
	}

	tectonic.setUserValue(hint.row, hint.col, hint.value)
}

function undo() {
	tectonic.undo()
}

function redo() {
	tectonic.redo()
}

function clearCandidates() {
	tectonic.clearAllUserCandidates()
}

function onValueClick(event: { row: number, col: number }) {
	if (solved.value) return

	const {row, col} = event

	if (tectonic.grid[row][col].given !== null) return

	if (candidatesMode.value) {
		if (selected.value > 0) {
			tectonic.toggleUserCandidate(row, col, selected.value)
		} else {
			tectonic.clearUserCandidates(row, col)
		}
	} else {
		const selectedValue = selected.value === 0 ? null : selected.value
		const newValue = cells.value[row][col].userValue === selectedValue ? null : selectedValue
		tectonic.setUserValue(row, col, newValue)
	}
}

defineExpose({newGame})

</script>

<template>
	<article>
		<div class="flex flex-col">
			<div
				v-for="row in size.rows"
				:key="`grid-row-${row}`"
				class="flex"
			>
				<div
					v-for="col in size.cols"
					:key="`grid-col-${col}`"
				>
					<TectonicCell
						:cell="cells[row-1][col-1]"
						:colors-by-region
						:highlight="1"
						:show-errors="showErrors"
						@on-value-click="onValueClick"
					/>
				</div>
			</div>
		</div>

		<div class="flex gap-5 mt-10">
			<div
				v-for="i in (valueSize+1)"
				:key="`select-button-${i}`"
				class="border rounded aspect-square w-10 grid place-items-center cursor-pointer"
				:class="( selected === (i % (valueSize + 1)) )? 'bg-slate-600': ''"
				@click="onSelectionChange(i % (valueSize + 1))"
			>
				{{ i <= valueSize ? i : '∅' }}
			</div>

			<div
				class="border rounded aspect-square w-10 grid place-items-center cursor-pointer"
				:class="candidatesMode ? 'bg-slate-600': ''"
				@click="candidatesMode = !candidatesMode"
			>
				N
			</div>
		</div>

		<div
			v-if="solved"
			class="mt-10 p-10 border rounded border-green-500 bg-green-700 opacity-50 grid place-items-center"
		>
			<span class="text-green-400 text-2xl">Puzzle terminé</span>
		</div>

		<div class="flex gap-3 mt-5">
			<button
				class="border border-white rounded-lg px-5 py-2"
				@click="nextHint"
			>
				Indice
			</button>

			<div class="px-10">
				<button
					v-if="canUndo"
					class="border border-white rounded-lg px-5 py-2"
					@click="undo"
				>
					Undo
				</button>

				<button
					v-if="canRedo"
					class="border border-white rounded-lg px-5 py-2"
					@click="redo"
				>
					Redo
				</button>
			</div>

			<div
				class="border rounded aspect-square w-10 grid place-items-center cursor-pointer"
				:class="candidatesMode ? 'bg-slate-600': ''"
				@click="candidatesMode = !candidatesMode"
			>
				N
			</div>

			<button
				class="border border-white rounded-lg px-5 py-2"
				@click="clearCandidates"
			>
				clear candidates
			</button>
		</div>
	</article>
</template>

<style scoped>

</style>