<!-- 通用审批流展示组件：按 实体类型+记录ID 展示该业务记录的审批流（状态、发起信息、节点时间轴），供全系统各详情复用，为后续接入审批流系统预留 -->
<template>
  <div v-loading="loading" class="approval-flow">
    <template v-if="activeFlow">
      <!-- 多条审批流时展示子标签切换；仅一条时隐藏，直接展示该流程 -->
      <ElRadioGroup
        v-if="flows.length > 1"
        v-model="activeId"
        class="flow-tabs"
        size="small"
      >
        <ElRadioButton v-for="item in flows" :key="item.id" :value="item.id">
          <span class="tab-dot" :class="`is-${statusTagMap[item.status]}`"></span>
          {{ item.category }}
        </ElRadioButton>
      </ElRadioGroup>
      <!-- 流程概要：流程名 + 单号 + 状态 + 发起信息 -->
      <div class="flow-head">
        <span class="flow-name">{{ activeFlow.flowName }}</span>
        <ElTag :type="statusTagMap[activeFlow.status]" size="small" disable-transitions>
          {{ activeFlow.status }}
        </ElTag>
        <span class="flow-serial">{{ activeFlow.serialNo }}</span>
        <span class="flow-meta">
          发起人：{{ activeFlow.initiator }} · {{ activeFlow.initiateTime }}
        </span>
      </div>
      <!-- 节点时间轴：节点名 + 审批人 + 结果 + 意见 + 处理时间 -->
      <ElTimeline class="flow-timeline">
        <ElTimelineItem
          v-for="node in activeFlow.nodes"
          :key="node.id"
          :type="resultTimelineType[node.result]"
          :timestamp="node.time || '待处理'"
          placement="top"
        >
          <div class="node-head">
            <span class="node-name">{{ node.nodeName }}</span>
            <ElTag :type="resultTagMap[node.result]" size="small" disable-transitions>
              {{ node.result }}
            </ElTag>
            <span class="node-approver">{{ node.approver }}</span>
          </div>
          <p v-if="node.comment" class="node-comment">{{ node.comment }}</p>
        </ElTimelineItem>
      </ElTimeline>
    </template>
    <!-- 未发起审批：空态提示，接入审批流系统后此处将展示实际流程 -->
    <ElEmpty v-else-if="!loading" description="暂无审批流程" :image-size="60" />
  </div>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getApprovalFlows,
    type ApprovalFlowInstance,
    type ApprovalStatus,
    type ApprovalResult
  } from '@/api/approvalFlow'

  defineOptions({ name: 'ApprovalFlow' })

  const props = defineProps<{
    /** 实体类型：customer / opportunity / contract / bidding / visit 等 */
    entityType: string
    /** 业务记录 ID，为空时不请求 */
    entityId: number | string | null
  }>()

  const emit = defineEmits<{
    /** 审批流条数变化：供父级详情在 Tab/区块标题展示 (N) 数字标记 */
    'count-change': [count: number]
  }>()

  const loading = ref(false)
  // 同一记录可挂多条审批流；activeId 为当前子标签选中的流程 id
  const flows = ref<ApprovalFlowInstance[]>([])
  const activeId = ref<number | undefined>(undefined)

  // 当前选中的审批流（activeId 失效时兜底取第一条）
  const activeFlow = computed<ApprovalFlowInstance | null>(
    () => flows.value.find((f) => f.id === activeId.value) ?? flows.value[0] ?? null
  )

  type TagType = 'primary' | 'success' | 'warning' | 'danger' | 'info'

  // 审批流状态对应标签颜色
  const statusTagMap: Record<ApprovalStatus, TagType> = {
    未发起: 'info',
    审批中: 'primary',
    审批通过: 'success',
    已退回: 'danger'
  }

  // 节点结果对应标签颜色
  const resultTagMap: Record<ApprovalResult, TagType> = {
    待审批: 'info',
    审批中: 'primary',
    通过: 'success',
    退回: 'danger'
  }

  // 节点结果对应时间轴节点颜色
  const resultTimelineType: Record<ApprovalResult, TagType> = {
    待审批: 'info',
    审批中: 'primary',
    通过: 'success',
    退回: 'danger'
  }

  /** 加载审批流列表（带乱序保护：仅接受最新一次请求的结果） */
  async function loadFlows(entityId: number | string) {
    loading.value = true
    // 切换记录时先归零上报，避免新请求返回前标题残留上一条记录的旧计数
    emit('count-change', 0)
    try {
      const { data } = await getApprovalFlows({ entityType: props.entityType, entityId })
      // 响应到达时记录已切换则丢弃过期数据
      if (entityId !== props.entityId) return
      const list = data || []
      flows.value = list
      emit('count-change', list.length)
      // 默认选中第一条「审批中」，无进行中则选第一条
      const ongoing = list.find((f) => f.status === '审批中')
      activeId.value = (ongoing ?? list[0])?.id ?? undefined
    } catch (error: any) {
      ElMessage.error(error.message || '获取审批流程失败')
      flows.value = []
      activeId.value = undefined
      emit('count-change', 0)
    } finally {
      loading.value = false
    }
  }

  // entityId 变化时重新加载；为空时清空展示
  watch(
    () => props.entityId,
    (id) => {
      if (id === null || id === undefined || id === '') {
        flows.value = []
        activeId.value = undefined
        emit('count-change', 0)
        return
      }
      loadFlows(id)
    },
    { immediate: true }
  )
</script>

<style lang="scss" scoped>
  .approval-flow {
    min-height: 120px;

    // 多流程子标签栏
    .flow-tabs {
      margin-bottom: 16px;

      // 标签内的状态色点
      .tab-dot {
        display: inline-block;
        width: 6px;
        height: 6px;
        margin-right: 6px;
        vertical-align: middle;
        border-radius: 50%;
        background: var(--el-color-info);

        &.is-primary {
          background: var(--el-color-primary);
        }
        &.is-success {
          background: var(--el-color-success);
        }
        &.is-warning {
          background: var(--el-color-warning);
        }
        &.is-danger {
          background: var(--el-color-danger);
        }
      }
    }

    .flow-head {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
      padding-bottom: 12px;
      margin-bottom: 16px;
      border-bottom: 1px solid var(--el-border-color-lighter);

      .flow-name {
        font-size: 14px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }

      .flow-serial {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }

      .flow-meta {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }

    .flow-timeline {
      padding-left: 2px;

      .node-head {
        display: flex;
        align-items: center;
        gap: 8px;

        .node-name {
          font-weight: 600;
          color: var(--el-text-color-primary);
        }

        .node-approver {
          font-size: 13px;
          color: var(--el-text-color-regular);
        }
      }

      .node-comment {
        margin: 6px 0 0;
        font-size: 13px;
        line-height: 1.6;
        color: var(--el-text-color-regular);
        word-break: break-all;
      }
    }
  }
</style>
