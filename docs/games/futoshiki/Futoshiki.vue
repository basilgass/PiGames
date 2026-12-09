<script setup lang="ts">

import {onMounted, ref, useTemplateRef} from "vue"
import FutoshikiGrid from "./FutoshikiGrid.vue"
import {FUTOSHIKI_PRESETS} from "../../../src/futoshiki/futoshiki.generator"
import type {Difficulty} from "../../../src/pigame.types"

const puzzle = useTemplateRef<typeof FutoshikiGrid>('grid')

const size = ref(7)

const difficulties = Object.keys(FUTOSHIKI_PRESETS) as Difficulty[]
const puzzleDifficulty = ref<Difficulty>('medium')

function newGame() {
  if (!puzzle.value) return

  const config = FUTOSHIKI_PRESETS[puzzleDifficulty.value]
  puzzle.value.newGame(size.value, config)
}

onMounted(() => {
  newGame()
})
</script>

<template>
	<article>
		<futoshiki-grid ref="grid" />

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
							v-for="i in 6"
							:key="`size-${i}`"
							class="border rounded cursor-pointer px-1"
							:class="size===i+3?'bg-slate-600':''"
							@click="size=i+3"
						>
							{{ i + 3 }}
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
