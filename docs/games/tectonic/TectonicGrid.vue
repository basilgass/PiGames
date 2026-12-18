<script setup lang="ts">

import {onMounted, onUnmounted, ref, shallowRef} from "vue"
import {Tectonic} from "../../../src/games/tectonic/tectonic"
import type {PuzzleEvent} from "../../../src"
import {createGrid, filter2D} from "../../../src/helpers/grid"
import type {TectonicConfig, TectonicCell as TectonicCellType} from "../../../src/games/tectonic/tectonic.types"
import {bits} from "../../../src/helpers/bits"

const size = ref(8)
const tectonic = new Tectonic().emptyGrid(size.value)

const cells = shallowRef<TectonicCellType[][]>({...tectonic.grid})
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
			size.value = event.size.rows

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
		cells.value = createGrid({rows: size.value, cols: size.value}, (row, col) => {
			return {...tectonic.grid[row][col]}
		})

	})

	// Generate the puzzle
	// futo.generate(size.value, generatorConfig.value)
	newGame(size.value)
})
onUnmounted(() => {
	unsubscribe()
})

function newGame(newSize: number, difficulty?: TectonicConfig) {
	size.value = newSize
	tectonic.generate(size.value, difficulty)
}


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

		cells.value = createGrid({rows: size.value, cols: size.value}, (row, col) => {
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
		const candidates = bits.values(cells.value[row][col].userCandidates)
		if (candidates.length === 0) {
			tectonic.setUserCandidates(row, col, [0])
		} else if(candidates[0]===0){
			tectonic.setUserCandidates(row, col, [1])
		}else{
			tectonic.clearUserCandidates(row,col)
		}
	} else {
		if (cells.value[row][col].userValue === null) {
			tectonic.setUserValue(row, col, 0)
		} else if (cells.value[row][col].userValue === 0) {
			tectonic.setUserValue(row, col, 1)
		} else {
			tectonic.setUserValue(row, col, null)
		}
	}
}

defineExpose({newGame})

</script>

<template>
	<article>
		<div class="flex flex-col">
			<div
				v-for="row in size"
				:key="`grid-row-${row}`"
				class="flex"
			>
				<div
					v-for="col in size"
					:key="`grid-col-${col}`"
				>
					<TectonicCell
						:size
						:cell="cells[row-1][col-1]"
						:highlight="1"
						:show-errors="showErrors"
						@on-value-click="onValueClick"
					/>
				</div>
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