<script setup lang="ts">

import type {TakuzuCell as TakuzuCellType, TakuzuConfig} from "../../../src/takuzu/Takuzu.types"
import {onMounted, onUnmounted, ref, shallowRef} from "vue"
import {Takuzu} from "../../../src/takuzu/Takuzu"
import TakuzuCell from "./TakuzuCell.vue"
import {createGrid, filter2D} from "../../../src/grid"
import type {PuzzleEvent} from "../../../src"
import {bits} from "../../../src/bits"


const size = ref(8)
const takuzu = new Takuzu().emptyGrid(size.value)

const cells = shallowRef<TakuzuCellType[][]>({...takuzu.grid})
const candidatesMode = ref(false)
const solved = ref(false)
const canUndo = ref(false)
const canRedo = ref(false)

const showErrors = ref(false)

let unsubscribe: () => void

onMounted(() => {
	unsubscribe = takuzu.onChange((event: PuzzleEvent) => {
		if (event.type === 'grid') {
			// Reload a new grid
			size.value = event.size

		} else {
			// check for contradictions
			showErrors.value = false
			takuzu.validateUserValues()
		}

		// update data
		canUndo.value = takuzu.canUndo()
		canRedo.value = takuzu.canRedo()

		// Check if the puzzle is finished.
		solved.value = takuzu.isSolved()

		// Update the cells.
		cells.value = createGrid(size.value, (row, col) => {
			return {...takuzu.grid[row][col]}
		})

	})

	// Generate the puzzle
	// futo.generate(size.value, generatorConfig.value)
	newGame(size.value)
})
onUnmounted(() => {
	unsubscribe()
})

function newGame(newSize: number, difficulty?: TakuzuConfig) {
	size.value = newSize
	takuzu.generate(size.value, difficulty)
}


function nextHint() {
	// check if there are some errors.
	const hint = takuzu.hint()

	if (hint === null) {
		// Mean the puzzle needs to use guesses
		// Select a random value.
		const solution = takuzu.getSolution()
		if (solution === null) return

		const availableCells = filter2D(takuzu.grid, cell => takuzu.getCellValue(cell) === 0)
		const cell = availableCells[Math.floor(Math.random() * availableCells.length)]
		return takuzu.setUserValue(cell.row, cell.col, solution[cell.row][cell.col])
	}

	if (hint.kind === 'wrong') {
		
		showErrors.value = true

		// Highlight all wrong values.
		takuzu.checkUserValues()?.forEach(cell => {
			takuzu.grid[cell.row][cell.col].contradiction.value = true
		})

		cells.value = createGrid(size.value, (row, col) => {
			return {...takuzu.grid[row][col]}
		})
		return
	}

	takuzu.setUserValue(hint.row, hint.col, hint.value)
}

function undo() {
	takuzu.undo()
}

function redo() {
	takuzu.redo()
}

function clearCandidates() {
	takuzu.clearAllUserCandidates()
}

function onValueClick(event: { row: number, col: number }) {
	if (solved.value) return

	const {row, col} = event

	if (takuzu.grid[row][col].given !== null) return

	if (candidatesMode.value) {
		const candidates = bits.values(cells.value[row][col].userCandidates)
		if (candidates.length === 0) {
			takuzu.setUserCandidates(row, col, [0])
		} else if(candidates[0]===0){
			takuzu.setUserCandidates(row, col, [1])
		}else{
			takuzu.clearUserCandidates(row,col)
		}
	} else {
		if (cells.value[row][col].userValue === null) {
			takuzu.setUserValue(row, col, 0)
		} else if (cells.value[row][col].userValue === 0) {
			takuzu.setUserValue(row, col, 1)
		} else {
			takuzu.setUserValue(row, col, null)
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
					<TakuzuCell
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