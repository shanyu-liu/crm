<!-- 工作台右栏日程详情面板：与 TodoDetail 对称，展示单条日程并提供编辑/删除入口 -->
<template>
  <div class="schedule-detail">
    <header class="detail-head">
      <div class="detail-tags">
        <ElTag :type="typeTagType" size="small" effect="light" disable-transitions>
          {{ typeLabel }}
        </ElTag>
      </div>
      <h2>{{ event.title }}</h2>
    </header>

    <dl class="detail-meta">
      <div class="meta-row">
        <dt
          ><ElIcon><Calendar /></ElIcon>日期</dt
        >
        <dd>{{ event.date }}</dd>
      </div>
      <div class="meta-row">
        <dt
          ><ElIcon><Clock /></ElIcon>时间</dt
        >
        <dd>{{ timeText }}</dd>
      </div>
      <div v-if="event.relatedName" class="meta-row">
        <dt
          ><ElIcon><OfficeBuilding /></ElIcon>关联业务</dt
        >
        <dd>{{ event.relatedName }}</dd>
      </div>
      <div v-if="event.remark" class="meta-row">
        <dt
          ><ElIcon><Document /></ElIcon>备注</dt
        >
        <dd>{{ event.remark }}</dd>
      </div>
    </dl>

    <!-- 操作区：仅当关联业务存在时提供跳转（日程本身只读） -->
    <footer v-if="event.path" class="detail-actions">
      <ElButton type="primary" @click="emit('go', event.path)">
        查看详情<ElIcon class="go-icon"><ArrowRight /></ElIcon>
      </ElButton>
    </footer>
  </div>
</template>

<script setup lang="ts">
  // 日程详情：只读展示单条日程，仅在有关联业务时提供「查看详情」跳转
  import { computed } from 'vue'
  import { ArrowRight, Calendar, Clock, Document, OfficeBuilding } from '@element-plus/icons-vue'
  import type { ScheduleEvent, ScheduleEventType } from '@/types/workbench-widget'

  const props = defineProps<{
    /** 当前展示的日程 */
    event: ScheduleEvent
  }>()

  const emit = defineEmits<{
    /** 跳转到关联业务详情 */
    go: [path: string]
  }>()

  // 类型枚举 → 中文标签与标签色
  const TYPE_META: Record<ScheduleEventType, { label: string; tag: 'primary' | 'success' | 'info' }> =
    {
      meeting: { label: '会议', tag: 'primary' },
      visit: { label: '拜访', tag: 'success' },
      other: { label: '其他', tag: 'info' }
    }

  const typeLabel = computed(() => TYPE_META[props.event.type]?.label ?? '其他')
  const typeTagType = computed(() => TYPE_META[props.event.type]?.tag ?? 'info')

  // 时间展示：起止都填显示区间，仅起始显示单点，皆空为全天
  const timeText = computed(() => {
    const { startTime, endTime } = props.event
    if (startTime && endTime) return `${startTime} - ${endTime}`
    return startTime || '全天'
  })
</script>

<style lang="scss" scoped>
  .schedule-detail {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;

    .detail-head {
      padding-bottom: 16px;
      border-bottom: 1px solid var(--el-border-color-lighter);

      .detail-tags {
        margin-bottom: 12px;
      }

      h2 {
        margin: 0;
        font-size: 16px;
        font-weight: 600;
        line-height: 1.5;
        color: var(--el-text-color-primary);
      }
    }

    .detail-meta {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 18px 0;
      margin: 0;

      .meta-row {
        display: flex;
        gap: 12px;
        align-items: flex-start;
      }

      dt {
        display: inline-flex;
        gap: 5px;
        align-items: center;
        flex-shrink: 0;
        width: 96px;
        font-size: 13px;
        color: var(--el-text-color-secondary);

        .el-icon {
          font-size: 14px;
        }
      }

      dd {
        flex: 1;
        min-width: 0;
        margin: 0;
        font-size: 13px;
        color: var(--el-text-color-primary);
        word-break: break-all;
      }
    }

    // 操作区紧跟字段，不再撑到面板底部（避免大段留白）
    .detail-actions {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding-top: 4px;

      .el-button {
        margin: 0;
      }

      .go-icon {
        margin-left: 4px;
      }
    }
  }
</style>
