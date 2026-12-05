<!-- 操作日志字段明细表：编辑为前后对比，新增为创建内容，删除为删除前留档；操作日志抽屉与系统操作日志页共用 -->
<template>
  <ElTable v-if="changes.length" :data="changes" border size="small" class="change-table">
    <ElTableColumn prop="label" label="字段" width="160" align="center" show-overflow-tooltip />
    <!-- 新增只有「变更后」有值，删除只有「变更前」有值，单列展示避免半张空表 -->
    <ElTableColumn
      v-if="side"
      :label="side === 'before' ? '删除前内容' : '内容'"
      min-width="200"
      align="center"
    >
      <template #default="{ row }">
        <span :class="side === 'before' ? 'val-before' : 'val-after'">
          {{ side === 'before' ? row.before : row.after }}
        </span>
      </template>
    </ElTableColumn>
    <template v-else>
      <ElTableColumn label="变更前" min-width="120" align="center">
        <template #default="{ row }">
          <span class="val-before">{{ row.before }}</span>
        </template>
      </ElTableColumn>
      <ElTableColumn label="变更后" min-width="120" align="center">
        <template #default="{ row }">
          <span class="val-after">{{ row.after }}</span>
        </template>
      </ElTableColumn>
    </template>
  </ElTable>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import type { AuditFieldChange } from '@/api/auditLog'

  defineOptions({ name: 'AuditChangeTable' })

  const props = defineProps<{ changes: AuditFieldChange[] }>()

  /**
   * 明细的「单侧快照」方向，非快照返回 null
   * 按数据形态判断而非仅看 action——上传附件等 action 类埋点同样带快照
   */
  const side = computed<'before' | 'after' | null>(() => {
    const list = props.changes
    if (!list.length) return null
    const allBeforeEmpty = list.every((c) => !c.before)
    const allAfterEmpty = list.every((c) => !c.after)
    // 两侧都空（异常数据）不算快照，仍走双列以便暴露问题
    if (allBeforeEmpty && allAfterEmpty) return null
    if (allBeforeEmpty) return 'after'
    if (allAfterEmpty) return 'before'
    return null
  })
</script>

<style lang="scss" scoped>
  .change-table {
    margin-bottom: 4px;

    // 变更前置灰划线、变更后主色，快速定位差异
    .val-before {
      color: var(--el-text-color-secondary);
      text-decoration: line-through;
    }

    .val-after {
      color: #f5222d !important;
    }
  }
</style>
