<!-- 商机基本信息只读展示：待分配详情、公海池详情共用，保证字段与样式一致 -->
<template>
  <DynamicDetail
    presentation="summary"
    menu="opportunity"
    sub-page="opportunity_detail"
    sub-module="basic_info"
    :entity="detail || {}"
    :column="3"
    :value-maps="detailValueMaps"
  >
    <!-- 派生/格式化/不规则渲染字段(顺序由编排决定，插槽仅提供渲染) -->
    <template #detail:customerId="{ entity }">{{ entity.customerName || '-' }}</template>
    <template #detail:budget="{ entity }">{{
      entity.budget != null ? entity.budget.toLocaleString() : '-'
    }}</template>
    <template #detail:businessTypes="{ entity }">{{
      mapMultiLabels(BUSINESS_TYPE_OPTIONS, entity.businessTypes)
    }}</template>
    <template #detail:relatedTenderUrl>
      <ElButton
        v-if="relatedBiddingLink && hasAuth('bidding:list:detail')"
        link
        type="primary"
        @click="viewRelatedBidding(relatedBiddingLink.id)"
        >{{ relatedBiddingLink.label }}</ElButton
      >
      <!-- 无招投标详情权限时降级为纯文本 -->
      <span v-else-if="relatedBiddingLink">{{ relatedBiddingLink.label }}</span>
      <span v-else>{{ detail.relatedTenderUrl || '-' }}</span>
    </template>
    <template #detail:leadLevel="{ entity }">
      <ElTag
        v-if="entity.leadLevel && leadLevelTagMap[entity.leadLevel]"
        :type="leadLevelTagMap[entity.leadLevel].tagType"
        size="small"
        disable-transitions
      >
        {{ leadLevelTagMap[entity.leadLevel].label }}
      </ElTag>
      <span v-else>-</span>
    </template>
    <!-- 尾部固定：来源关系与系统字段，不参与编排 -->
    <template #append>
      <ElDescriptionsItem v-if="hasOpportunitySourceClue(detail)" label="来源线索">
        {{ sourceClueDisplay(detail) }}
      </ElDescriptionsItem>
      <ElDescriptionsItem v-if="hasOpportunitySourceClue(detail)" label="来源线索编号">
        {{ detail.sourceClueCode || '-' }}
      </ElDescriptionsItem>
      <ElDescriptionsItem
        v-if="hasOpportunitySourceRef(detail) && detail.sourceRefType === 3"
        label="关联合同"
      >
        {{ detail.sourceRefName || detail.sourceRefCode || `合同 #${detail.sourceRefId}` }}
      </ElDescriptionsItem>
      <ElDescriptionsItem
        v-if="hasOpportunitySourceRef(detail) && detail.sourceRefType === 4"
        label="关联招投标项目"
      >
        {{ detail.sourceRefName || detail.sourceRefCode || `项目 #${detail.sourceRefId}` }}
      </ElDescriptionsItem>
      <ElDescriptionsItem label="商机编号">{{ detail.code ?? '-' }}</ElDescriptionsItem>
      <!-- 客户编号：与编排区的客户名称成对，按 customerId 反查客户档案 code 派生 -->
      <ElDescriptionsItem label="客户编号">{{ detail.customerCode || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="负责人">{{ detail.ownerName || '公海池' }}</ElDescriptionsItem>
      <!-- 负责人工号：与上一项成对，按 ownerId 反查用户档案 code 派生（公海池商机为空） -->
      <ElDescriptionsItem label="负责人工号">{{ detail.ownerCode || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="创建人">{{ detail.creatorName || '-' }}</ElDescriptionsItem>
      <!-- 创建人工号：与上一项成对，按 creatorId 反查用户档案 code 派生 -->
      <ElDescriptionsItem label="创建人工号">{{ detail.creatorCode || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="商机状态">
        <ElTag
          class="business-status-tag"
          :type="stageTagMap[detail.stage]?.tagType"
          :style="getBusinessStatusTagStyle(stageTagMap[detail.stage]?.color)"
          size="small"
          disable-transitions
        >
          {{ stageTagMap[detail.stage]?.label }}
        </ElTag>
      </ElDescriptionsItem>
      <ElDescriptionsItem label="下次跟进">
        <span :class="{ 'overdue-text': isOverdue(detail.nextFollowTime) }">
          {{ detail.nextFollowTime || '-' }}
        </span>
      </ElDescriptionsItem>
      <ElDescriptionsItem label="创建时间">{{ detail.createTime || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="更新时间">{{ detail.updateTime || '-' }}</ElDescriptionsItem>
      <!-- 项目类型联动字段组：与录入组件同字段/顺序/标签（见 projectFieldRows） -->
      <ElDescriptionsItem
        v-for="r in projectFieldRows(detail)"
        :key="r.label"
        :label="r.label"
        :span="r.wide ? 2 : 1"
      >
        {{ r.value }}
        <AttachmentListView v-if="r.file" :model-value="r.file" />
      </ElDescriptionsItem>
    </template>
  </DynamicDetail>
  <BiddingDetail v-model:open="biddingDetailVisible" :bidding-id="biddingDetailId" />
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import { getBusinessStatusTagStyle } from '@/utils/businessStatusTag'
  import {
    sourceMap,
    leadLevelTagMap,
    stageTagMap,
    mapMultiLabels,
    BUSINESS_TYPE_OPTIONS,
    type Opportunity
  } from '@/api/opportunity'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import { projectFieldRows } from './projectFieldRows'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import BiddingDetail from '@/views/bidding/list/components/BiddingDetail.vue'
  import { getOpportunityBiddingLink } from './opportunityBiddingLink'
  import { useAuth } from '@/composables/useAuth'
  import {
    hasOpportunitySourceClue,
    sourceClueDisplay,
    hasOpportunitySourceRef
  } from './opportunityTrace'

  defineOptions({ name: 'OpportunityBasicInfo' })

  const props = defineProps<{ detail: Opportunity }>()

  // 跨模块打开招投标详情按招投标列表的 detail 权限判定
  const { hasAuth } = useAuth()

  // 配置驱动详情：编码→文案映射(商机来源)，与详情页取值口径一致
  const detailValueMaps = computed(() => ({ source: sourceMap }))

  const biddingDetailVisible = ref(false)
  const biddingDetailId = ref<number | null>(null)
  const relatedBiddingLink = computed(() => getOpportunityBiddingLink(props.detail))

  function viewRelatedBidding(biddingId: number) {
    // 无招投标详情权限时兜底不打开
    if (!hasAuth('bidding:list:detail')) return
    biddingDetailId.value = biddingId
    biddingDetailVisible.value = true
  }

  /** 判断下次跟进时间是否逾期 */
  function isOverdue(time: string | null) {
    return !!time && new Date(time).getTime() < Date.now()
  }
</script>

<style lang="scss" scoped>
  .overdue-text {
    color: var(--el-color-danger);
  }
</style>
