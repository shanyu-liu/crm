<!-- 招投标 / 材料 / 报备类审批单的发起表单只读回显：
     - bidding：立项提交的项目基本信息（bidding/bidding_detail/basic_info，与 BiddingInfoEdit 同编排）
     - blankDraft：无合同报备申请（contract/contract_blank_draft_approval/apply_form）
     - bidDocReview / biddingVoid / 开标结果 / material / materialBorrow：发起表单为固定字段
       （SubmitReviewDrawer / VoidApprovalDialog / UploadDialog / BorrowApplyDialog），按其字段与顺序回显 -->
<template>
  <DynamicDetail
    presentation="summary"
    v-if="kind === 'bidding'"
    menu="bidding"
    sub-page="bidding_detail"
    sub-module="basic_info"
    :entity="entity"
    :column="3"
    :tail-codes="['announcementInfo', 'attachments']"
    :hidden-codes="BASIC_FORM_HIDDEN_CODES"
    linkage
  >
    <template #detail:ownerId="{ entity: e }">{{ e.ownerName || '-' }}</template>
    <template #detail:deliveryOwnerId="{ entity: e }">{{ e.deliveryOwnerName || '-' }}</template>
    <template #detail:customerId="{ entity: e }">{{ e.customerName || '-' }}</template>
    <!-- 所属地区：省市数组显示为「省/市」，改造前提交的快照是文本，原样显示 -->
    <template #detail:region="{ entity: e }">{{ formatRegionText(e.region) }}</template>
    <template #detail:contractId="{ entity: e }">{{
      e.contractId ? e.contractName || `合同#${e.contractId}` : '-'
    }}</template>
    <template #detail:originalContractId="{ entity: e }">{{
      e.originalContractName || '-'
    }}</template>
    <template #detail:attachments="{ entity: e }">
      <AttachmentListView :model-value="e.attachments" />
    </template>
  </DynamicDetail>

  <DynamicDetail
    presentation="summary"
    v-else-if="kind === 'blankDraft'"
    menu="contract"
    sub-page="contract_blank_draft_approval"
    sub-module="apply_form"
    :entity="entity"
    :column="1"
    label-width="120px"
  >
    <template #detail:images="{ entity: e }">
      <AttachmentListView :model-value="e.images" />
    </template>
    <template #detail:attachments="{ entity: e }">
      <AttachmentListView :model-value="e.attachments" />
    </template>
  </DynamicDetail>

  <DetailDescriptions v-else-if="kind === 'biddingCost'" :column="2" class="detail-desc-uniform">
    <ElDescriptionsItem label="招投标项目">{{ entity.biddingName || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="项目编号">{{ entity.biddingCode || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="测算版本">V{{ entity.version }}</ElDescriptionsItem>
    <ElDescriptionsItem label="审批状态">{{ entity.approvalStatus || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="文件大小（KB）" :span="2">{{
      entity.fileSize ?? '-'
    }}</ElDescriptionsItem>
    <ElDescriptionsItem label="测算文件" :span="2">
      <AttachmentListView :model-value="[{ name: entity.fileName, size: entity.fileSize }]" />
    </ElDescriptionsItem>
    <ElDescriptionsItem label="上传人">{{ entity.uploader || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="上传时间">{{ entity.uploadTime || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="版本说明" :span="2">{{ entity.remark || '-' }}</ElDescriptionsItem>
  </DetailDescriptions>

  <template v-else-if="kind === 'bidDocReview'">
    <DetailDescriptions :column="3" class="detail-desc-uniform">
      <ElDescriptionsItem label="标书名称">{{ entity.docName || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="关联招投标项目">{{
        entity.biddingName || '-'
      }}</ElDescriptionsItem>
      <ElDescriptionsItem label="审核类型">{{ entity.reviewType || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="计划完成">{{ entity.planDate || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="提交说明" :span="3">{{ entity.remark || '-' }}</ElDescriptionsItem>
    </DetailDescriptions>
    <h4 class="apply-sub-title">审核节点（{{ reviewNodes.length }}）</h4>
    <ElTable :data="reviewNodes" border size="small" empty-text="暂无节点">
      <ElTableColumn label="序号" width="70" align="center">
        <template #default="{ $index }">{{ $index + 1 }}</template>
      </ElTableColumn>
      <ElTableColumn label="审核节点" prop="node" min-width="140" align="center" />
      <ElTableColumn label="审核角色" prop="role" min-width="120" align="center" />
      <ElTableColumn label="审核人" prop="reviewer" min-width="120" align="center" />
    </ElTable>
  </template>

  <DetailDescriptions v-else-if="kind === 'biddingVoid'" :column="1" class="detail-desc-uniform">
    <ElDescriptionsItem label="作废对象">{{ entity.targetLabel || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="作废原因">{{ entity.reason || '-' }}</ElDescriptionsItem>
  </DetailDescriptions>

  <DetailDescriptions
    v-else-if="kind === 'biddingResultSubmit'"
    :column="2"
    class="detail-desc-uniform"
  >
    <ElDescriptionsItem label="招投标项目" :span="2">{{
      entity.biddingName || '-'
    }}</ElDescriptionsItem>
    <ElDescriptionsItem label="操作类型">{{
      entity.resultId == null ? '新增结果' : '修改结果'
    }}</ElDescriptionsItem>
    <ElDescriptionsItem label="结果状态">{{ entity.resultStatus || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="中标标段">{{ entity.winSection || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="中标单位">{{ entity.winnerUnit || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="中标金额（万元）">{{ entity.winAmount ?? '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="实际中标金额（万元）">{{
      entity.actualWinAmount ?? '-'
    }}</ElDescriptionsItem>
    <ElDescriptionsItem label="我司排名">{{ entity.winRank || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="评标得分">{{ entity.score || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="结果说明" :span="2">{{
      entity.resultRemark || '-'
    }}</ElDescriptionsItem>
    <ElDescriptionsItem label="开标一览表" :span="2">
      <AttachmentListView :model-value="entity.openSummaryAttachments" />
    </ElDescriptionsItem>
    <ElDescriptionsItem label="公示链接" :span="2">{{
      (entity.publishLinks || []).join('、') || '-'
    }}</ElDescriptionsItem>
    <ElDescriptionsItem label="公示附件" :span="2">
      <AttachmentListView :model-value="entity.publishAttachments" />
    </ElDescriptionsItem>
    <ElDescriptionsItem label="结果附件" :span="2">
      <AttachmentListView :model-value="entity.resultAttachments" />
    </ElDescriptionsItem>
    <ElDescriptionsItem label="备注" :span="2">{{ entity.remark || '-' }}</ElDescriptionsItem>
  </DetailDescriptions>

  <DetailDescriptions v-else-if="kind === 'material'" :column="1" class="detail-desc-uniform">
    <ElDescriptionsItem label="材料名称">{{ entity.materialName || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="所属分类">{{ entity.categoryName || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="文件">
      <AttachmentListView :model-value="materialFiles" />
    </ElDescriptionsItem>
    <ElDescriptionsItem label="材料说明">{{ entity.description || '-' }}</ElDescriptionsItem>
  </DetailDescriptions>

  <DetailDescriptions v-else-if="kind === 'materialBorrow'" :column="1" class="detail-desc-uniform">
    <!-- 与 BorrowApplyDialog 同（仅证照可借阅） -->
    <ElDescriptionsItem label="借阅证照">{{ entity.licenseName || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="使用时间">{{
      entity.startDate ? `${entity.startDate} 至 ${entity.endDate || '-'}` : '-'
    }}</ElDescriptionsItem>
    <ElDescriptionsItem label="借阅用途">{{ entity.purpose || '-' }}</ElDescriptionsItem>
  </DetailDescriptions>
</template>
<script setup lang="ts">
  import DetailDescriptions from '@/components/business/DetailDescriptions/index.vue'
  import { computed } from 'vue'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import { BASIC_FORM_HIDDEN_CODES } from '@/views/bidding/list/constants'
  import { formatRegionText } from '@/utils/constants/chinaRegion'

  defineOptions({ name: 'BiddingApplyForm' })

  const props = defineProps<{
    kind:
      | 'bidding'
      | 'biddingCost'
      | 'blankDraft'
      | 'bidDocReview'
      | 'biddingVoid'
      | 'biddingResultSubmit'
      | 'material'
      | 'materialBorrow'
    entity: Record<string, any>
  }>()

  const reviewNodes = computed(() =>
    Array.isArray(props.entity.reviewFlow) ? props.entity.reviewFlow : []
  )

  // 材料附件存 fileName/fileSize，转成附件列表组件的 name/size
  const materialFiles = computed(() =>
    (Array.isArray(props.entity.attachments) ? props.entity.attachments : []).map((a: any) => ({
      name: a.fileName || a.name || '',
      size: Number(a.fileSize ?? a.size) || 0
    }))
  )
</script>
