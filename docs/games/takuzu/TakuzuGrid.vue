<script setup lang="ts">

import type {TakuzuConfig, TakuzuCell as TakuzuCellType} from "../../../src/takuzu/Takuzu.types"
import {onMounted, onUnmounted, ref, shallowRef} from "vue"
import {Takuzu} from "../../../src/takuzu/Takuzu"
import TakuzuCell from "./TakuzuCell.vue"
import {createGrid} from "../../../src/grid"
import type {PuzzleEvent} from "../../../src"


const size = ref(12)
const takuzu = new Takuzu().emptyGrid(size.value)

const cells = shallowRef<TakuzuCellType[][]>({...takuzu.grid})
const selected = ref(0)
const candidatesMode = ref(false)
const solved = ref(false)
const canUndo = ref(false)
const canRedo = ref(false)

let unsubscribe: () => void

onMounted(() => {
  unsubscribe = takuzu.onChange((event: PuzzleEvent) => {
    if (event.type === 'grid') {
      // Reload a new grid
      size.value = event.size

    } else {
      // check for contradictions
      // takuzu.validateUserValues()
    }

    // update data
    // canUndo.value = futo.canUndo()
    // canRedo.value = futo.canRedo()

    // Check if the puzzle is finished.
    // solved.value = futo.isSolved()

    // Update the cells.
    cells.value = createGrid(size.value, (row, col) => {
      return {...takuzu.grid[row][col]}
    })

  })

  // Generate the puzzle
  // futo.generate(size.value, generatorConfig.value)
  newGame(12)
})
onUnmounted(() => {
  unsubscribe()
})

function newGame(newSize: number, difficulty?: TakuzuConfig) {
  size.value = newSize
  takuzu.generate(size.value, difficulty)

  // takuzu.parse('01 0\n' +
  //     '00 1\n' +
  //     '1   \n' +
  //     '00  ')

}

defineExpose({newGame})

function onValueClick(event: { row: number, col: number }) {
  const {row, col} = event

  if (takuzu.grid[row][col].given !== null) return

  if (candidatesMode.value) {
    if (selected.value > 0) {
      // takuzu.toggleUserCandidate(row, col, selected.value)
    } else {
      // takuzu.clearUserCandidates(row, col)
    }
  } else {
    if(cells.value[row][col].userValue === null){
      takuzu.setUserValue(row, col, 0)
    }else if(cells.value[row][col].userValue === 0){
      takuzu.setUserValue(row, col, 1)
    }else{
      takuzu.setUserValue(row, col, null)
    }
  }
}
</script>

<template>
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
					@on-value-click="onValueClick"
				/>
			</div>
		</div>
	</div>
</template>

<style scoped>

</style>