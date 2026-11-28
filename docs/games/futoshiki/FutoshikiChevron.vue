<script setup lang="ts">

withDefaults(defineProps<{
  rotation: 0 | 90 | 180 | 270,
  strokeWidth?: number
}>(), {
  strokeWidth: 1.5
})
</script>

<template>
	<svg
		xmlns="http://www.w3.org/2000/svg"
		width="16"
		height="16"
		fill="none"
		class="bi bi-chevron-left block"
		:class="{
			'rotate-0': rotation===0,
			'rotate-90': rotation===90,
			'rotate-180': rotation===180,
			'rotate-270': rotation===270,
		}"
		viewBox="0 0 16 16"
	>
		<path
			d="M11 2 L5 8 L11 14"
			stroke="currentColor"
			:stroke-width="strokeWidth"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	</svg>
</template>

<style scoped>

</style>