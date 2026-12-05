<!-- 通用操作日志抽屉：按 实体类型+记录ID 展示操作日志时间轴（操作人、操作类型、字段级变更前后、时间戳） -->
<template>
  <ElDrawer class="crm-detail-drawer" v-model="visible" :title="drawerTitle" size="600px">
    <div v-loading="loading" class="history-wrap">
      <ElTimeline v-if="logs.length">
        <ElTimelineItem
          v-for="log in logs"
          :key="log.id"
          :timestamp="log.createTime"
          placement="top"
        >
          <div class="log-head">
            <!-- 多条日志流合流时标注来源，否则分不清这条是制作还是审核动作 -->
            <ElTag v-if="showSource" type="info" size="small" effect="plain" disable-transitions>
              {{ getAuditEntityLabel(log.entityType) }}
            </ElTag>
            <ElTag :type="actionTagMap[log.action]" size="small" disable-transitions>
              {{ log.actionLabel }}
            </ElTag>
            <span class="log-operator">{{ log.operator }}</span>
          </div>
          <!-- 摘要常显：说明这次操作做了什么，与下方字段明细互补 -->
          <p v-if="log.summary" class="log-summary">{{ log.summary }}</p>
          <!-- 字段级明细：编辑为前后对比，新增为创建内容，删除为删除前留档 -->
          <AuditChangeTable v-if="log.changes.length" :changes="log.changes" />
          <!-- 既无摘要也无明细时兜底展示操作类型，避免空白条目 -->
          <p v-else-if="!log.summary" class="log-summary">{{ log.actionLabel }}</p>
        </ElTimelineItem>
      </ElTimeline>
      <ElEmpty v-else description="暂无操作记录" :image-size="60" />
    </div>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, watch, computed } from 'vue'
  import { ElMessage } from 'element-plus'
  import { getAuditLogs, AUDIT_ACTION_TAG as actionTagMap, type AuditLog } from '@/api/auditLog'
  import AuditChangeTable from './AuditChangeTable.vue'
  import { useAuditHistory } from '@/composables/useAuditHistory'
  import { getAuditEntityLabel } from '@/config/auditEntities'
  import { mergeSortLogs } from './mergeLogs'

  defineOptions({ name: 'OperationHistoryDrawer' })

  // 本组件只由 App.vue 全局挂载一次，状态一律取自 useAuditHistory 单例，
  // 页面侧统一通过 AuditLogButton / useAuditHistory 唤起，不再逐页挂载。
  const { state, closeHistory } = useAuditHistory()
  const srcOpen = computed(() => state.open)
  const srcTypes = computed(() => state.entityTypes)
  const srcId = computed(() => state.entityId)

  const visible = ref(false)
  const loading = ref(false)
  const logs = ref<AuditLog[]>([])

  // 标题带上中文名，多实体共用抽屉时（如商机基本信息/成本测算）能分辨看的是哪一类；
  // 实体组走组名（如「标书」），成员各自的名字改由每条日志的来源标签承担
  const drawerTitle = computed(() => {
    const label = state.entityLabel
    return label ? `操作日志 · ${label}` : '操作日志'
  })

  /** 多条日志流合流时才逐条标注来源，单实体不加（标题已说明） */
  const showSource = computed(() => srcTypes.value.length > 1)

  watch(srcOpen, (val) => {
    visible.value = val
    if (val && srcId.value !== null && srcId.value !== undefined) loadLogs()
  })
  // 抽屉自身关闭（遮罩/关闭按钮）时同步回单例，避免状态不一致
  watch(visible, (val) => {
    if (!val && state.open) closeHistory()
  })

  // 请求序号：快速先后打开 A、B 两条记录时，晚返回的 A 不能覆盖 B 的日志
  let loadSeq = 0

  async function loadLogs() {
    if (srcId.value === null || srcId.value === undefined) return
    const types = srcTypes.value
    if (!types.length) return
    const seq = ++loadSeq
    // 先清空：重新打开时加载完成前不闪现上一条记录的日志
    logs.value = []
    loading.value = true
    try {
      // 并发取各实体的日志：接口按单 entityType 查询，多流合并在前端完成。
      // 用 allSettled 而非 all：合流时任一路失败若整批失败，已取到的另一路也会被丢掉，
      // 日志是只读视图，展示部分 + 提示缺失比整片空白有用
      const settled = await Promise.allSettled(
        types.map((entityType) => getAuditLogs({ entityType, entityId: srcId.value! }))
      )
      if (seq !== loadSeq) return
      const got: AuditLog[] = []
      const failed: string[] = []
      settled.forEach((r, i) => {
        if (r.status === 'fulfilled') got.push(...(r.value.data || []))
        else failed.push(getAuditEntityLabel(types[i]))
      })
      logs.value = mergeSortLogs(got)
      // 全失败按错误提示，部分失败明确说清缺了哪一路，避免用户把不全当成全部
      if (failed.length === types.length) ElMessage.error('获取操作日志失败')
      else if (failed.length)
        ElMessage.warning(`${failed.join('、')}的操作日志获取失败，展示不完整`)
    } catch (error: any) {
      if (seq !== loadSeq) return
      ElMessage.error(error.message || '获取操作日志失败')
      logs.value = []
    } finally {
      if (seq === loadSeq) loading.value = false
    }
  }
</script>

<style lang="scss" scoped>
  .history-wrap {
    min-height: 200px;

    .log-head {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-bottom: 8px;

      .log-operator {
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
    }

    .log-summary {
      margin: 0;
      color: var(--el-text-color-regular);
    }
  }
</style>
