<!-- 通用审批流展示组件：按 实体类型+记录ID 展示该业务记录的审批流（状态、发起信息、节点时间轴），供全系统各详情复用，为后续接入审批流系统预留 -->
<template>
  <div v-loading="loading" class="approval-flow">
    <template v-if="flow">
      <!-- 流程概要：流程名 + 状态 + 发起信息 -->
      <div class="flow-head">
        <span class="flow-name">{{ flow.flowName }}</span>
        <ElTag :type="statusTagMap[flow.status]" size="small" disable-transitions>
          {{ flow.status }}
        </ElTag>
        <span class="flow-meta">发起人：{{ flow.initiator }} · {{ flow.initiateTime }}</span>
      </div>
      <!-- 节点时间轴：节点名 + 审批人 + 结果 + 意见 + 处理时间 -->
      <ElTimeline class="flow-timeline">
        <ElTimelineItem
          v-for="node in flow.nodes"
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
  import { ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getApprovalFlow,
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

  const loading = ref(false)
  const flow = ref<ApprovalFlowInstance | null>(null)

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

  /** 加载审批流（带乱序保护：仅接受最新一次请求的结果） */
  async function loadFlow(entityId: number | string) {
    loading.value = true
    try {
      const { data } = await getApprovalFlow({ entityType: props.entityType, entityId })
      // 响应到达时记录已切换则丢弃过期数据
      if (entityId !== props.entityId) return
      flow.value = data || null
    } catch (error: any) {
      ElMessage.error(error.message || '获取审批流程失败')
      flow.value = null
    } finally {
      loading.value = false
    }
  }

  // entityId 变化时重新加载；为空时清空展示
  watch(
    () => props.entityId,
    (id) => {
      if (id === null || id === undefined || id === '') {
        flow.value = null
        return
      }
      loadFlow(id)
    },
    { immediate: true }
  )
</script>

<style lang="scss" scoped>
  .approval-flow {
    min-height: 120px;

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
