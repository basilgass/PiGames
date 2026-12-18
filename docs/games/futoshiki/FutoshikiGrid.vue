<script setup lang="ts">

import {
	Futoshiki,
	type FutoshikiCell as FutoshikiCellType,
	type FutoshikiConfig,
	type PuzzleEvent
} from "../../../src"
import {onMounted, onUnmounted, ref, shallowRef} from "vue"
import FutoshikiCell from "./FutoshikiCell.vue"
import {createGrid, filter2D} from "../../../src/helpers/grid"

const size = ref<number>(7)
const futo = new Futoshiki().emptyGrid(size.value)

const cells = shallowRef<FutoshikiCellType[][]>({...futo.grid})
const selected = ref(0)
const candidatesMode = ref(false)
const solved = ref(false)
const canUndo = ref(false)
const canRedo = ref(false)

let unsubscribe: () => void

onMounted(() => {
  unsubscribe = futo.onChange((event: PuzzleEvent) => {
    if (event.type === 'grid') {
      // Reload a new grid
      size.value = event.size.rows
    } else {
      // check for contradictions
      futo.validateUserValues()
    }

    // update data
    canUndo.value = futo.canUndo()
    canRedo.value = futo.canRedo()

    // Check if the puzzle is finished.
    solved.value = futo.isSolved()

    // Update the cells.
    cells.value = createGrid({rows: size.value, cols: size.value}, (row, col) => {
      return {...futo.grid[row][col]}
    })

  })

  // Generate the puzzle
  // futo.generate(size.value, generatorConfi.value)
})
onUnmounted(() => {
  unsubscribe()
})

function newGame(newSize: number, difficulty: FutoshikiConfig) {
  size.value = newSize
  futo.generate(size.value, difficulty)
}

function nextHint() {
  const hint = futo.hint()

  if (hint === null) {
    // Mean the puzzle needs to use guesses
    // Select a random value.
    const solution = futo.getSolution()
    if (solution === null) return

    const availableCells = filter2D(futo.grid, cell => futo.getCellValue(cell) === null)
    const cell = availableCells[Math.floor(Math.random() * availableCells.length)]
    return futo.setUserValue(cell.row, cell.col, solution[cell.row][cell.col])
  }

  if (hint.kind === 'wrong') {
    // Highlight all wrong values.
    futo.checkUserValues()?.forEach(cell => {
      futo.grid[cell.row][cell.col].contradiction.value = true
    })

    cells.value = createGrid({rows: size.value, cols: size.value}, (row, col) => {
      return {...futo.grid[row][col]}
    })
    return
  }

  futo.setUserValue(hint.row, hint.col, hint.value)
}

function undo() {
  futo.undo()
}

function redo() {
  futo.redo()
}

function clearCandidates() {
  futo.clearAllUserCandidates()
}

function onValueClick(event: { row: number, col: number }) {
  const {row, col} = event

  if (futo.grid[row][col].given !== null) return

  if (candidatesMode.value) {
    if (selected.value > 0) {
      futo.toggleUserCandidate(row, col, selected.value)
    } else {
      futo.clearUserCandidates(row, col)
    }
  } else {
		const selectedValue = selected.value === 0 ? null : selected.value
    const newValue = cells.value[row][col].userValue === selectedValue ? null : selectedValue
    futo.setUserValue(row, col, newValue)
  }
}

function onSelectionChange(value: number) {
  selected.value = value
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
					<FutoshikiCell
						:size
						:cell="cells[row-1][col-1]"
						:highlight="selected"
						@on-value-click="onValueClick"
					/>
				</div>
			</div>
		</div>

		<div class="flex gap-5 mt-10">
			<div
				v-for="i in (size+1)"
				:key="`select-button-${i}`"
				class="border rounded aspect-square w-10 grid place-items-center cursor-pointer"
				:class="( selected === (i % (size + 1)) )? 'bg-slate-600': ''"
				@click="onSelectionChange(i % (size + 1))"
			>
				{{ i <= size ? i : '∅' }}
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
