<!-- 审批单「关联业务信息」：申请内容之外，审批人判断所需的被审对象与上下文（附件可预览/下载）。
     招投标侧子记录交 RelatedBiddingView；费用复用费用申请表单回显；其余在此按类型回显 -->
<template>
  <div class="related-info">
    <ElEmpty v-if="!b.entity" :image-size="60" description="关联记录已删除" />

    <RelatedBiddingView
      v-else-if="BIDDING_KINDS.includes(b.kind)"
      :kind="b.kind"
      :entity="b.entity"
    />

    <!-- 所属招投标项目：与立项表单同编排完整回显（含公告信息与附件） -->
    <BiddingApplyForm v-else-if="b.kind === 'bidding'" kind="bidding" :entity="b.entity" />

    <!-- 费用与费用作废：按费用申请表单（fee_form/fee_extra）同编排只读回显，含账号清单与附件 -->
    <FeeApplyForm
      v-else-if="b.kind === 'fee' || b.kind === 'voidFee'"
      kind="feeApply"
      :entity="b.entity"
    />

    <DetailDescriptions
      v-else-if="b.kind === 'customerBrief'"
      :column="3"
      class="detail-desc-uniform"
    >
      <ElDescriptionsItem label="客户名称"
        >{{ b.entity.name || '-'
        }}<CustomerGradeTag :customer-id="b.entity.id" :grade="b.entity.customerGrade"
      /></ElDescriptionsItem>
      <ElDescriptionsItem label="客户编号">{{ b.entity.code || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="客户类别">{{ b.entity.category || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="行业线">{{ b.entity.industryLine || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="所属部门">{{ b.entity.departmentName || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="负责人">{{ b.entity.ownerName || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="上级客户">{{ b.entity.parentName || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="税号">{{ b.entity.taxNumber || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="地址">{{ b.entity.address || '-' }}</ElDescriptionsItem>
    </DetailDescriptions>

    <DetailDescriptions
      v-else-if="b.kind === 'opportunityBrief'"
      :column="3"
      class="detail-desc-uniform"
    >
      <ElDescriptionsItem label="商机编号">{{ b.entity.code || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="商机名称">{{ b.entity.name || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="商机阶段">{{ stageLabel(b.entity.stage) }}</ElDescriptionsItem>
      <ElDescriptionsItem label="所属客户"
        >{{ b.entity.customerName || '-'
        }}<CustomerGradeTag :customer-id="b.entity.customerId" :grade="b.entity.customerGrade"
      /></ElDescriptionsItem>
      <ElDescriptionsItem label="商机负责人">{{ b.entity.ownerName || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="所属部门">{{ b.entity.deptName || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="业务区域">{{ b.entity.businessRegion || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="行业线">{{ b.entity.industryLine || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="联系人">{{
        joinPair(b.entity.contactName, b.entity.contactPhone)
      }}</ElDescriptionsItem>
    </DetailDescriptions>

    <DetailDescriptions
      v-else-if="b.kind === 'borrowLicense'"
      :column="3"
      class="detail-desc-uniform"
    >
      <ElDescriptionsItem label="证照名称">{{ b.entity.licenseName || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="证照类型">{{
        b.entity.licenseTypeName || '-'
      }}</ElDescriptionsItem>
      <ElDescriptionsItem label="证照编号">{{ b.entity.licenseNo || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="归属投标主体">{{
        b.entity.subjectName || '-'
      }}</ElDescriptionsItem>
      <ElDescriptionsItem label="发证机关">{{ b.entity.issuer || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="发证日期">{{ b.entity.issueDate || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="有效期">{{
        b.entity.validStart ? `${b.entity.validStart} 至 ${b.entity.validEnd || '-'}` : '-'
      }}</ElDescriptionsItem>
      <ElDescriptionsItem label="证照状态">{{ b.entity.licenseStatus || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="上传人">{{ b.entity.uploader || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="证照扫描件" :span="3">
        <!-- 预览不受限（借阅前可先看）；下载仅申请人本人在借阅期内 -->
        <AttachmentListView
          :model-value="b.entity.licenseFile"
          :download-disabled-reason="b.entity.canDownload ? '' : LICENSE_DOWNLOAD_TIP"
        />
      </ElDescriptionsItem>
    </DetailDescriptions>
  </div>
</template>
<script setup lang="ts">
  import DetailDescriptions from '@/components/business/DetailDescriptions/index.vue'
  import CustomerGradeTag from '@/components/business/CustomerGradeTag/index.vue'
  // 关联业务信息分发：按块类型渲染，关联记录已删时提示，不报错
  import { computed } from 'vue'
  import type { ApprovalRelatedInfo, ApprovalRelatedKind } from '@/api/approvalCenter'
  import { STAGE_ADJUST_OPTIONS, STAGE_OPTIONS } from '@/api/opportunity'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import FeeApplyForm from '../apply-forms/FeeApplyForm.vue'
  import BiddingApplyForm from '../apply-forms/BiddingApplyForm.vue'
  import RelatedBiddingView from './RelatedBiddingView.vue'

  defineOptions({ name: 'RelatedInfoView' })

  const props = defineProps<{ block: ApprovalRelatedInfo }>()
  const b = computed(() => props.block)

  /** 交给招投标侧子组件的类型 */
  const BIDDING_KINDS: ApprovalRelatedKind[] = [
    'bidDocMaking',
    'bidDocRounds',
    'voidDocument',
    'voidMaking',
    'voidResult',
    'voidCompetitor',
    'voidChallenge',
    'voidReview',
    'voidImprovement'
  ]

  /** 商机阶段文案（含作废态） */
  function stageLabel(stage: unknown) {
    const opt = [...STAGE_OPTIONS, ...STAGE_ADJUST_OPTIONS].find((o) => o.value === stage)
    return opt?.label || '-'
  }

  /** 两段文本以空格拼接，均空为「-」 */
  function joinPair(a?: string, b?: string) {
    return [a, b].filter(Boolean).join(' ') || '-'
  }

  /** 证照借阅：无权下载时的提示（与借阅详情抽屉同口径） */
  const LICENSE_DOWNLOAD_TIP = '借阅审批通过后，申请人本人在借阅期内可下载'
</script>
<style scoped>
  /* 子组件内的分区小标题（子组件多根片段，样式经 :deep 下发，同 ApplyFormView） */
  .related-info :deep(.apply-sub-title) {
    margin: 16px 0 8px;
    font-size: 14px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }
</style>
