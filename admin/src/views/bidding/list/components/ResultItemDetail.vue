<!-- 单条开标结果展示：区块头（标段 + 是否作废 + 操作插槽）+ 配置驱动的结果明细 -->
<template>
  <section class="result-item">
    <div class="result-item__header">
      <span class="result-item__title">{{ title }}</span>
      <div class="result-item__ops">
        <!-- 是否作废：作废通过即移除该条，故列表里只会是「正常」或「作废审批中」 -->
        <VoidStatusTag :status="item.voidStatus" with-label />
        <ApprovalStatusBadge
          v-if="item.resultSubmitStatus"
          :status="item.resultSubmitStatus"
          :label="`审核：${resultSubmitStatusLabel}`"
        />
        <slot name="ops" />
      </div>
    </div>
    <!-- 配置驱动：字段与顺序由「招投标详情/开标结果」编排决定；值取自本条结果，走插槽照原样取 -->
    <DynamicDetail
      presentation="table"
      menu="bidding"
      sub-page="bidding_detail"
      sub-module="result"
      :entity="entity"
      :column="3"
      size="small"
    >
      <template #detail:status="{ entity: e }">
        <ElTag :type="statusTagMap[e.status]?.tagType" size="small" disable-transitions>
          {{ statusTagMap[e.status]?.label || e.status }}
        </ElTag>
      </template>
      <template #label:resultRemark>{{ resultRemarkLabel }}</template>
      <template #detail:winSection>{{ item.winSection || '-' }}</template>
      <!-- 开标时间只读展示项目本身的值（只在基本信息里完善） -->
      <template #detail:openTime="{ entity: e }">{{ e.openTime || '-' }}</template>
      <template #detail:projectStartTime>{{ item.projectStartTime || '-' }}</template>
      <template #detail:projectEndTime>{{ item.projectEndTime || '-' }}</template>
      <template #detail:ourQuote>{{ wan(item.ourQuote) }}</template>
      <template #detail:winRank>{{ item.winRank ?? '-' }}</template>
      <template #detail:score>{{ item.score ?? '-' }}</template>
      <template #detail:winnerUnit>{{ item.winnerUnit || '-' }}</template>
      <template #detail:winAmount>{{ wan(item.winAmount) }}</template>
      <template #detail:actualWinAmount>{{ wan(item.actualWinAmount) }}</template>
      <template #detail:openSummaryAttachments>
        <AttachmentListView
          v-if="item.openSummaryAttachments?.length"
          :model-value="item.openSummaryAttachments"
        />
        <template v-else>-</template>
      </template>
      <template #detail:resultAttachments>
        <AttachmentListView
          v-if="item.resultAttachments?.length"
          :model-value="item.resultAttachments"
        />
        <template v-else>-</template>
      </template>
      <!-- 公示链接/附件：填写值与附件独立且都可多条，有值的逐条展示；两者皆空才显示 '-' -->
      <template #detail:publishLinks>
        <div
          v-if="item.publishLinks?.length || item.publishAttachments?.length"
          class="publish-cell"
        >
          <span v-for="(link, i) in item.publishLinks || []" :key="`l${i}`">{{ link }}</span>
          <AttachmentListView
            v-if="item.publishAttachments?.length"
            :model-value="item.publishAttachments"
          />
        </div>
        <template v-else>-</template>
      </template>
      <template #detail:creatorName>{{ item.creatorName || '-' }}</template>
      <template #detail:recordTime>{{ item.recordTime || '-' }}</template>
      <template #detail:updateTime>{{ item.updateTime || '-' }}</template>
      <template #detail:resultRemark>{{ resultRemarkValue || '-' }}</template>
    </DynamicDetail>
    <ElAlert
      v-if="item.resultSubmitStatus === '已驳回' && item.resultSubmitReason"
      class="result-item__approval-comment"
      type="warning"
      :closable="false"
      :title="`提交审批意见：${item.resultSubmitReason}`"
    />
  </section>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import type { Bidding, OpenResult } from '@/api/bidding'
  import { statusTagMap } from '../constants'
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'
  import VoidStatusTag from './VoidStatusTag.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'

  defineOptions({ name: 'BiddingResultItemDetail' })

  const props = defineProps<{
    /** 所属项目详情（开标时间等项目级字段取自这里） */
    bidding: Bidding
    /** 本条开标结果 */
    item: OpenResult
    /** 序号（从 1 起），未填标段时作标题 */
    index: number
  }>()

  // 区块标题：有标段显示标段，否则按序号
  const title = computed(() => props.item.winSection || `开标结果 ${props.index}`)
  // 引擎按项目实体取值，状态取本条结果，其余项目级字段沿用项目详情
  const entity = computed(() => ({
    ...props.bidding,
    status: props.item.resultStatus,
    creatorName: props.item.creatorName,
    recordTime: props.item.recordTime
  }))
  type ResultSubmitStatus = NonNullable<OpenResult['resultSubmitStatus']>
  const resultSubmitStatusLabels: Record<ResultSubmitStatus, string> = {
    审批中: '审核中',
    已通过: '已通过',
    已驳回: '已驳回',
    已撤回: '已撤回'
  }
  const resultSubmitStatusLabel = computed(() => {
    const status = props.item.resultSubmitStatus
    return status ? resultSubmitStatusLabels[status] : ''
  })
  const resultRemarkLabel = computed(() => {
    if (props.item.resultStatus === '未中标') return '未中标原因'
    if (['已流标', '已废标'].includes(props.item.resultStatus)) return '流标/废标原因'
    return '结果说明'
  })
  const resultRemarkValue = computed(() =>
    ['已流标', '已废标'].includes(props.item.resultStatus)
      ? props.item.failReason || props.item.remark
      : props.item.remark
  )

  /** 万元金额展示，空值显示 '-' */
  function wan(v: number | null | undefined) {
    return v != null ? `${v} 万元` : '-'
  }
</script>

<style lang="scss" scoped>
  .result-item {
    padding: 12px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 6px;

    & + & {
      margin-top: 16px;
    }

    // 条目头：标题 + 右侧作废标签与操作按钮
    .result-item__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 8px;
    }

    .result-item__title {
      font-size: 15px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }

    .result-item__approval-comment {
      margin-top: 8px;
    }

    .result-item__ops {
      display: inline-flex;
      gap: 8px;
      align-items: center;
    }

    :deep(.detail-fields) {
      margin-bottom: 0;
    }

    :deep(.el-descriptions__cell) {
      padding: 6px 10px !important;
      line-height: 20px;
    }

    :deep(.el-descriptions__label) {
      color: var(--el-text-color-secondary);
      white-space: nowrap;
    }

    :deep(.el-descriptions__content) {
      overflow-wrap: anywhere;
    }
  }

  // 公示链接/附件：填写值与附件可同时存在，纵向排列避免长链接与附件标签挤在一行
  .publish-cell {
    display: flex;
    flex-direction: column;
    gap: 4px;
    align-items: flex-start;
  }
</style>
