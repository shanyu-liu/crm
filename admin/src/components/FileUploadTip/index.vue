<template>
  <div class="file-upload-tip">
    {{ text }}<template v-if="note">；{{ note }}</template>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import { formatUploadTip } from '@/utils/uploadFormat'

  const props = withDefaults(
    defineProps<{
      accept?: string
      multiple?: boolean
      maxSizeMB?: number
      maxCount?: number
      note?: string
    }>(),
    { maxSizeMB: 50, note: '' }
  )

  const text = computed(() =>
    formatUploadTip(props.accept, {
      multiple: props.multiple,
      maxSizeMB: props.maxSizeMB,
      maxCount: props.maxCount
    })
  )
</script>

<style lang="scss" scoped>
  .file-upload-tip {
    margin-top: 4px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.5;
  }
</style>
