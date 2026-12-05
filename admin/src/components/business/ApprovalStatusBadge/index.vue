<template>
  <span
    v-if="text"
    class="approval-status-badge business-status-tag"
    :class="`is-${tone}`"
    :style="getBusinessStatusTagStyle(businessStatusTagColor(text))"
  >
    {{ text }}
  </span>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import { getApprovalStatusTone } from './statusTone'
  import { businessStatusTagColor, getBusinessStatusTagStyle } from '@/utils/businessStatusTag'

  defineOptions({ name: 'ApprovalStatusBadge' })

  const props = defineProps<{
    status?: string | null
    label?: string
  }>()

  const text = computed(() => props.label ?? props.status ?? '')
  const tone = computed(() => getApprovalStatusTone(props.status ?? text.value))
</script>

<style lang="scss" scoped>
  .approval-status-badge {
    display: inline-flex;
    box-sizing: border-box;
    min-height: 24px;
    align-items: center;
    padding: 0 8px;
    border: 1px solid transparent;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 500;
    line-height: 22px;
    white-space: nowrap;
    vertical-align: middle;
  }

  .is-pending {
    border-color: var(--el-color-warning-light-7);
    background: var(--el-color-warning-light-9);
    color: var(--el-color-warning-dark-2);
  }

  .is-submitted {
    border-color: var(--el-color-primary-light-7);
    background: var(--el-color-primary-light-9);
    color: var(--el-color-primary);
  }

  .is-processing {
    border-color: var(--el-color-warning-light-7);
    background: var(--el-color-warning-light-9);
    color: var(--el-color-warning-dark-2);
  }

  .is-success {
    border-color: var(--el-color-success-light-8);
    background: var(--el-color-success-light-9);
    color: var(--el-color-success);
  }

  .is-danger {
    border-color: var(--el-color-danger-light-7);
    background: var(--el-color-danger-light-9);
    color: var(--el-color-danger);
  }

  .is-muted,
  .is-neutral {
    border-color: var(--el-border-color);
    background: var(--el-fill-color-light);
    color: var(--el-text-color-secondary);
  }
</style>
