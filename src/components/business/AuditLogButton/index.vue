<!-- 操作日志入口按钮：全系统统一文案与样式，点击打开全局操作日志抽屉 -->
<template>
  <ElButton link type="primary" @click="handleClick">{{ text }}</ElButton>
</template>

<script setup lang="ts">
  import { useAuditHistory } from '@/composables/useAuditHistory'

  defineOptions({ name: 'AuditLogButton' })

  const props = withDefaults(
    defineProps<{
      /** 实体类型，须已在 src/config/auditEntities.ts 登记 */
      entityType: string
      /** 业务记录 ID */
      entityId: number | string | null | undefined
      /** 按钮文案，仅同一处并列多个日志入口时才覆盖，默认统一为「操作日志」 */
      text?: string
    }>(),
    { text: '操作日志' }
  )

  const { openHistory } = useAuditHistory()

  function handleClick() {
    // ID 缺失时不打开，避免抽屉查出全实体日志
    if (props.entityId === null || props.entityId === undefined || props.entityId === '') return
    openHistory(props.entityType, props.entityId)
  }
</script>
