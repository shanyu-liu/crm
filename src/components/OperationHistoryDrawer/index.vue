<!-- 通用操作日志抽屉：按 实体类型+记录ID 展示操作日志时间轴（操作人、操作类型、字段级变更前后、时间戳） -->
<template>
  <ElDrawer v-model="visible" title="操作日志" size="600px">
    <div v-loading="loading" class="history-wrap">
      <ElTimeline v-if="logs.length">
        <ElTimelineItem
          v-for="log in logs"
          :key="log.id"
          :timestamp="log.createTime"
          placement="top"
        >
          <div class="log-head">
            <ElTag :type="actionTagMap[log.action]" size="small" disable-transitions>
              {{ log.actionLabel }}
            </ElTag>
            <span class="log-operator">{{ log.operator }}</span>
          </div>
          <!-- 字段级差异表 -->
          <ElTable
            v-if="log.changes.length"
            :data="log.changes"
            border
            size="small"
            class="change-table"
          >
            <ElTableColumn prop="label" label="字段" width="140" show-overflow-tooltip />
            <ElTableColumn label="变更前" min-width="120">
              <template #default="{ row }">
                <span class="val-before">{{ row.before }}</span>
              </template>
            </ElTableColumn>
            <ElTableColumn label="变更后" min-width="120">
              <template #default="{ row }">
                <span class="val-after">{{ row.after }}</span>
              </template>
            </ElTableColumn>
          </ElTable>
          <!-- 无字段差异时展示摘要 -->
          <p v-else class="log-summary">{{ log.summary || log.actionLabel }}</p>
        </ElTimelineItem>
      </ElTimeline>
      <ElEmpty v-else description="暂无操作记录" :image-size="60" />
    </div>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { getAuditLogs, type AuditLog, type AuditAction } from '@/api/auditLog'

  defineOptions({ name: 'OperationHistoryDrawer' })

  const props = defineProps<{
    open: boolean
    entityType: string
    entityId: number | string | null
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean] }>()

  const visible = ref(false)
  const loading = ref(false)
  const logs = ref<AuditLog[]>([])

  // 操作类型对应标签颜色
  const actionTagMap: Record<AuditAction, 'primary' | 'success' | 'warning' | 'danger' | 'info'> = {
    create: 'success',
    update: 'primary',
    delete: 'danger',
    status: 'warning',
    assign: 'warning',
    action: 'info'
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val && props.entityId !== null) loadLogs()
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function loadLogs() {
    if (props.entityId === null) return
    loading.value = true
    try {
      const { data } = await getAuditLogs({
        entityType: props.entityType,
        entityId: props.entityId
      })
      logs.value = data || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取操作日志失败')
      logs.value = []
    } finally {
      loading.value = false
    }
  }
</script>

<style lang="scss" scoped>
  .history-wrap {
    min-height: 200px;

    .log-head {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;

      .log-operator {
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
    }

    .change-table {
      margin-bottom: 4px;

      // 变更前置灰、变更后高亮，快速定位差异
      .val-before {
        color: var(--el-text-color-secondary);
        text-decoration: line-through;
      }

      .val-after {
        color: var(--el-color-primary);
      }
    }

    .log-summary {
      margin: 0;
      color: var(--el-text-color-regular);
    }
  }
</style>
