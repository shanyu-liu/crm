<template>
  <div ref="container" class="detail-fields" :class="{ 'is-summary': presentation === 'summary' }">
    <ElDescriptions
      v-bind="$attrs"
      :column="effectiveColumn"
      :direction="presentation === 'summary' ? 'vertical' : 'horizontal'"
      :border="presentation === 'table'"
      :label-width="presentation === 'summary' ? undefined : labelWidth"
    >
      <slot :column="effectiveColumn" />
      <template v-if="$slots.title" #title><slot name="title" /></template>
      <template v-if="$slots.extra" #extra><slot name="extra" /></template>
    </ElDescriptions>
  </div>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import { useResizeObserver } from '@vueuse/core'

  defineOptions({ name: 'DetailDescriptions', inheritAttrs: false })

  const props = withDefaults(
    defineProps<{
      column?: number
      presentation?: 'summary' | 'table'
      labelWidth?: string | number
    }>(),
    { column: 3, presentation: 'summary', labelWidth: undefined }
  )

  const container = ref<HTMLElement>()
  const width = ref(0)
  const effectiveColumn = computed(() => {
    const maxColumn = Math.max(1, props.column)
    if (props.presentation === 'table' || !width.value) return maxColumn
    return Math.min(maxColumn, Math.max(1, Math.floor((width.value + 24) / 260)))
  })

  useResizeObserver(container, ([entry]) => {
    if (entry) width.value = entry.contentRect.width
  })
</script>

<style lang="scss" scoped>
  .detail-fields {
    width: 100%;
    min-width: 0;
  }

  .is-summary {
    :deep(.el-descriptions__body) {
      background: transparent;
    }

    :deep(.el-descriptions__table) {
      width: 100%;
      table-layout: fixed;
    }

    :deep(.el-descriptions__body .el-descriptions__table .el-descriptions__cell) {
      padding-right: 24px;
      text-align: left;
      overflow-wrap: anywhere;
      vertical-align: top;
    }

    :deep(.el-descriptions__body .el-descriptions__table .el-descriptions__label) {
      padding-bottom: 8px;
      font-size: 13px;
      font-weight: 400;
      line-height: 20px;
      color: var(--el-text-color-secondary);
    }

    :deep(.el-descriptions__body .el-descriptions__table .el-descriptions__content) {
      padding-bottom: 24px;
      font-size: 14px;
      line-height: 24px;
      color: var(--el-text-color-primary);
    }

    :deep(.el-descriptions__body .el-descriptions__table .el-descriptions__cell:last-child) {
      padding-right: 0;
    }

    :deep(.el-descriptions__body .el-descriptions__table tr:last-child .el-descriptions__content) {
      padding-bottom: 0;
    }

    :deep(.el-button.is-link),
    :deep(.el-link) {
      max-width: 100%;
      text-align: left;
      overflow-wrap: anywhere;
      white-space: normal;
    }
  }
</style>
