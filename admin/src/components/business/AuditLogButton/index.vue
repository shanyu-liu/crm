<!-- 操作日志入口按钮：全系统统一文案与样式，点击打开全局操作日志抽屉 -->
<template>
  <ElButton
    :icon="toolbar ? Tickets : undefined"
    :link="!toolbar"
    :type="toolbar ? 'default' : 'primary'"
    @click="handleClick"
  >
    {{ text }}
  </ElButton>
</template>

<script setup lang="ts">
  import { Tickets } from '@element-plus/icons-vue'
  import { useAuditHistory } from '@/composables/useAuditHistory'

  defineOptions({ name: 'AuditLogButton' })

  const props = withDefaults(
    defineProps<{
      /** 实体类型，须已在 src/config/auditEntities.ts 登记；与 entityGroup 二选一 */
      entityType?: string
      /**
       * 实体组键，须已在 AUDIT_ENTITY_GROUPS 登记；与 entityType 二选一。
       * 用于一个区块下有多条同源日志流时合并成单个入口（如标书的制作/审核）。
       */
      entityGroup?: string
      /** 业务记录 ID */
      entityId: number | string | null | undefined
      /** 按钮文案，默认统一为「操作日志」；有实体组机制后正常无需覆盖 */
      text?: string
      /** 页面工具栏使用带图标的标准按钮。 */
      toolbar?: boolean
    }>(),
    { entityType: '', entityGroup: '', text: '操作日志' }
  )

  const { openHistory, openGroupHistory } = useAuditHistory()

  function handleClick() {
    // ID 缺失时不打开，避免抽屉查出全实体日志
    if (props.entityId === null || props.entityId === undefined || props.entityId === '') return
    // 组优先：两者都传属于用法错误，此时按组处理并由下方开发期断言提示
    if (props.entityGroup) openGroupHistory(props.entityGroup, props.entityId)
    else if (props.entityType) openHistory(props.entityType, props.entityId)
  }

  // 二选一约束：两者都空点了没反应、都传则有一个被忽略，两种都是静默失效，
  // 开发期直接抛出。生产不抛，避免一个入口配错拖垮整个页面渲染
  if (import.meta.env.DEV && !props.entityType === !props.entityGroup) {
    throw new Error(
      `[AuditLogButton] entityType 与 entityGroup 必须二选一，当前 entityType="${props.entityType}" entityGroup="${props.entityGroup}"`
    )
  }
</script>
