<script setup lang="ts">

import {computed, onMounted, ref, useTemplateRef} from "vue"
import {type Difficulty} from "../../../src"
import TectonicGrid from "./TectonicGrid.vue"
import {TECTONIC_PRESETS} from "../../../src/games/tectonic/tectonic.generator"

const puzzle = useTemplateRef<typeof TectonicGrid>('grid')

const sizeStr = ref<string>('5x5')
const size = computed(() => {
	const [rows, cols] = sizeStr.value.split('x').map(Number)

	return {rows, cols}
})

const difficulties = Object.keys(TECTONIC_PRESETS) as Difficulty[]
const puzzleDifficulty = ref<Difficulty>('medium')

function newGame() {
	if (!puzzle.value) return

	const config = TECTONIC_PRESETS[puzzleDifficulty.value]
	puzzle.value.newGame(size.value, config)
}

onMounted(() => {
	newGame()
})
</script>

<template>
	<article>
		<tectonic-grid ref="grid" />

		<div class="mt-12 border-t flex justify-between items-end">
			<button
				class="border p-4 rounded"
				@click="newGame()"
			>
				new game
			</button>

			<div class="flex gap-12">
				<div class="flex flex-col gap-2">
					<h4>size</h4>
					<div class="flex gap-2">
						<button
							v-for="i in ['5x5','5x6','6x6','7x6', '8x10', '10x12', '12x12']"
							:key="`size-${i}`"
							class="border rounded cursor-pointer px-1"
							:class="i===sizeStr ?'bg-slate-600':''"
							@click="sizeStr=i"
						>
							{{ i }}
						</button>
					</div>
				</div>
				<div class="flex flex-col gap-2">
					<h4>difficulty</h4>
					<div class="flex gap-2">
						<button
							v-for="i in difficulties"
							:key="`level-${i}`"
							class="border rounded cursor-pointer px-1"
							:class="puzzleDifficulty===i?'bg-slate-600':''"
							@click="puzzleDifficulty=i"
						>
							{{ i }}
						</button>
					</div>
				</div>
			</div>
		</div>
	</article>
</template>

<style scoped>

</style>
