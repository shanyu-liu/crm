<!-- 通用操作日志抽屉：按 实体类型+记录ID 展示操作日志时间轴（操作人、操作类型、字段级变更前后、时间戳） -->
<template>
  <ElDrawer v-model="visible" :title="drawerTitle" size="600px">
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
            <ElTableColumn prop="label" label="字段" width="140" align="center" show-overflow-tooltip />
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
  import { ref, watch, computed } from 'vue'
  import { ElMessage } from 'element-plus'
  import { getAuditLogs, type AuditLog, type AuditAction } from '@/api/auditLog'
  import { useAuditHistory } from '@/composables/useAuditHistory'
  import { getAuditEntityLabel } from '@/config/auditEntities'

  defineOptions({ name: 'OperationHistoryDrawer' })

  // 本组件只由 App.vue 全局挂载一次，状态一律取自 useAuditHistory 单例，
  // 页面侧统一通过 AuditLogButton / useAuditHistory 唤起，不再逐页挂载。
  const { state, closeHistory } = useAuditHistory()
  const srcOpen = computed(() => state.open)
  const srcType = computed(() => state.entityType)
  const srcId = computed(() => state.entityId)

  const visible = ref(false)
  const loading = ref(false)
  const logs = ref<AuditLog[]>([])

  // 标题带上实体中文名，多实体共用抽屉时（如商机基本信息/成本测算）能分辨看的是哪一类
  const drawerTitle = computed(() => {
    const label = srcType.value ? getAuditEntityLabel(srcType.value) : ''
    return label ? `操作日志 · ${label}` : '操作日志'
  })

  // 操作类型对应标签颜色
  const actionTagMap: Record<AuditAction, 'primary' | 'success' | 'warning' | 'danger' | 'info'> = {
    create: 'success',
    update: 'primary',
    delete: 'danger',
    status: 'warning',
    assign: 'warning',
    action: 'info'
  }

  watch(srcOpen, (val) => {
    visible.value = val
    if (val && srcId.value !== null && srcId.value !== undefined) loadLogs()
  })
  // 抽屉自身关闭（遮罩/关闭按钮）时同步回单例，避免状态不一致
  watch(visible, (val) => {
    if (!val && state.open) closeHistory()
  })

  async function loadLogs() {
    if (srcId.value === null || srcId.value === undefined) return
    loading.value = true
    try {
      const { data } = await getAuditLogs({
        entityType: srcType.value,
        entityId: srcId.value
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
