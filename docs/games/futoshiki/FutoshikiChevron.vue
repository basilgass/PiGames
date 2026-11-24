<script setup lang="ts">

defineProps<{
  rotation: 0 | 90 | 180 | 270
}>()
</script>

<template>
  <svg xmlns="http://www.w3.org/2000/svg"
       width="16" height="16"
       fill="currentColor"
       class="bi bi-chevron-left block"
       :class="{
        'rotate-0': rotation===0,
        'rotate-90': rotation===90,
        'rotate-180': rotation===180,
        'rotate-270': rotation===270,
       }"
       viewBox="0 0 16 16">
    <path fill-rule="evenodd"
          d="M11.354 1.646a.5.5 0 0 1 0 .708L5.707 8l5.647 5.646a.5.5 0 0 1-.708.708l-6-6a.5.5 0 0 1 0-.708l6-6a.5.5 0 0 1 .708 0"/>
  </svg>
</template>

<style scoped>

</style>