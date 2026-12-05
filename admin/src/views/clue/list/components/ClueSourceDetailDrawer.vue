<template>
  <ClueDetailDrawer v-model:open="open" :clue-id="clueId" />
</template>

<script setup lang="ts">
  import ClueDetailDrawer from './ClueDetailDrawer.vue'

  defineProps<{ clueId: number | null }>()
  const open = defineModel<boolean>('open', { default: false })
</script>
