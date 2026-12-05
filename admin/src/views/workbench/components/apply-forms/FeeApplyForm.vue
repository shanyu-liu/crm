<!-- 投标费用类审批单的发起表单只读回显（版式与各发起抽屉 / 弹窗一致）：
     - feeApply：投标费用申请（FeeForm：基本信息 fee_form 三列 + 账号清单 + 其他信息 fee_extra），
       与 FeeDetailDrawer 信息区同一份编排与渲染口径
     - feeExtension：费用延期申请（ExtensionDialog：顶部费用信息四项 + extension_apply 编排）
     - feeRepay：还款申请（RepayDialog：仅 repay_apply 编排）
     - feeConversion：转代理费/履约保证金（FeeConvertDialog 两项）、经营费用报销（ReimburseFormDrawer 整表，
       见 ReimburseApplyView）、终止支付（仅「终止原因」）
     - feeTransfer：结转为项目成本（TransferExpenseDrawer 整表，见 TransferApplyView）
     - feeOverdue：保证金超期反馈（OverdueFeedbackDrawer：费用信息快照 + 未还原因 / 下次提醒时间 / 附件） -->
<template>
  <template v-if="kind === 'feeApply'">
    <DynamicDetail
      presentation="summary"
      menu="bidding"
      sub-page="bidding_fee"
      sub-module="fee_form"
      :entity="entity"
      :column="3"
      :hidden-codes="feeHiddenCodes"
      label-width="130px"
    >
      <template #detail:biddingId="{ entity: e }">{{ e.biddingName || '-' }}</template>
      <template #detail:applyDeptId="{ entity: e }">{{ e.applyDeptName || '-' }}</template>
      <template #detail:contractId="{ entity: e }">{{
        e.contractId ? `${e.contractCode || ''} ${e.contractName || ''}`.trim() : '-'
      }}</template>
      <template #detail:amount="{ entity: e }">{{ formatAmount(e.amount) }}</template>
    </DynamicDetail>
    <h4 class="apply-sub-title">账号清单 ({{ entity.accounts?.length || 0 }})</h4>
    <FeeAccountTable :model-value="entity.accounts || []" readonly extra-columns />
    <h4 class="apply-sub-title">其他信息</h4>
    <DynamicDetail
      presentation="summary"
      menu="bidding"
      sub-page="bidding_fee"
      sub-module="fee_extra"
      :entity="entity"
      :column="1"
      label-width="130px"
    >
      <template #detail:attachments="{ entity: e }">
        <AttachmentListView :model-value="e.attachments" />
      </template>
    </DynamicDetail>
  </template>

  <!-- 延期：ExtensionDialog 顶部费用信息（预计回款时间取申请时的原值）+ extension_apply 编排 -->
  <template v-else-if="kind === 'feeExtension'">
    <DetailDescriptions :column="3" class="detail-desc-uniform">
      <ElDescriptionsItem label="费用类型">{{ fee.feeType || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="申请金额(元)">{{ formatAmount(fee.amount) }}</ElDescriptionsItem>
      <ElDescriptionsItem label="预计回款时间">{{ entity.oldDueDate || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="可选延期区间">{{ extensionRangeText }}</ElDescriptionsItem>
    </DetailDescriptions>
    <DynamicDetail
      presentation="summary"
      class="fee-apply-gap"
      menu="bidding"
      sub-page="bidding_fee"
      sub-module="extension_apply"
      :entity="extensionEntity"
      :column="1"
      label-width="140px"
      :hidden-codes="extensionHiddenCodes"
    >
      <template #detail:extContractId="{ entity: e }">{{ e.contractName || '-' }}</template>
      <template #detail:extAttachments="{ entity: e }">
        <AttachmentListView :model-value="e.attachments" />
      </template>
    </DynamicDetail>
  </template>

  <!-- 还款：RepayDialog 只有 repay_apply 编排（未确认金额取申请时快照） -->
  <DynamicDetail
    presentation="summary"
    v-else-if="kind === 'feeRepay'"
    menu="bidding"
    sub-page="bidding_fee"
    sub-module="repay_apply"
    :entity="repayEntity"
    :column="1"
    label-width="170px"
  >
    <template #detail:repayUnconfirmedAmount="{ entity: e }">{{
      formatAmount(e.repayUnconfirmedAmount)
    }}</template>
    <template #detail:repayAmount="{ entity: e }">{{ formatAmount(e.repayAmount) }}</template>
    <template #detail:repayAttachments="{ entity: e }">
      <AttachmentListView :model-value="e.repayAttachments" />
    </template>
  </DynamicDetail>

  <!-- 超期反馈：OverdueFeedbackDrawer 顶部费用信息（取提交时快照）+ 三项表单 -->
  <template v-else-if="kind === 'feeOverdue'">
    <DetailDescriptions :column="3" class="detail-desc-uniform">
      <ElDescriptionsItem label="费用申请ID">{{ fee.code || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="费用类型">{{ fee.feeType || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="关联招投标项目">{{ fee.biddingName || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="预计回款时间">{{
        entity.dueDateSnapshot || '-'
      }}</ElDescriptionsItem>
      <ElDescriptionsItem label="超期天数"
        >{{ entity.overdueDaysSnapshot ?? 0 }} 天</ElDescriptionsItem
      >
      <ElDescriptionsItem label="未确认金额(元)">{{
        formatAmount(entity.unconfirmedSnapshot)
      }}</ElDescriptionsItem>
    </DetailDescriptions>
    <DetailDescriptions :column="1" label-width="120px" class="detail-desc-uniform fee-apply-gap">
      <ElDescriptionsItem label="未还原因">{{ entity.reason || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="下次提醒时间">{{
        entity.nextRemindTime || '-'
      }}</ElDescriptionsItem>
      <ElDescriptionsItem label="附件">
        <AttachmentListView :model-value="entity.attachments" />
      </ElDescriptionsItem>
    </DetailDescriptions>
  </template>

  <!-- 结转：TransferExpenseDrawer 整张表单 -->
  <TransferApplyView v-else-if="kind === 'feeTransfer'" :record="entity" :fee="fee" />

  <!-- 经营费用报销：ReimburseFormDrawer 整张表单 -->
  <ReimburseApplyView v-else-if="entity.kind === 'reimburse'" :record="entity" :fee="fee" />

  <!-- 终止支付：发起为单项输入框「终止原因」 -->
  <DetailDescriptions
    v-else-if="entity.kind === 'terminate'"
    :column="1"
    class="detail-desc-uniform"
  >
    <ElDescriptionsItem label="终止原因">{{ entity.reason || '-' }}</ElDescriptionsItem>
  </DetailDescriptions>

  <!-- 转招标代理费 / 转履约保证金：FeeConvertDialog 两项（未确认金额取申请时快照） -->
  <DetailDescriptions v-else :column="1" label-width="180px" class="detail-desc-uniform">
    <ElDescriptionsItem label="申请单未确认金额(元)">{{
      formatAmount(entity.unconfirmedSnapshot ?? fee.unconfirmedAmount)
    }}</ElDescriptionsItem>
    <ElDescriptionsItem :label="`转${entity.target || ''}(元)`">{{
      formatAmount(entity.amount)
    }}</ElDescriptionsItem>
  </DetailDescriptions>
</template>
<script setup lang="ts">
  import DetailDescriptions from '@/components/business/DetailDescriptions/index.vue'
  import { computed } from 'vue'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import FeeAccountTable from '@/views/bidding/fee/components/FeeAccountTable.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import { feeFormHiddenCodes } from '@/views/bidding/fee/feeFormRules'
  import ReimburseApplyView from './ReimburseApplyView.vue'
  import TransferApplyView from './TransferApplyView.vue'

  defineOptions({ name: 'FeeApplyForm' })

  const props = defineProps<{
    kind: 'feeApply' | 'feeExtension' | 'feeConversion' | 'feeRepay' | 'feeTransfer' | 'feeOverdue'
    entity: Record<string, any>
  }>()

  // 非费用申请单附带所属费用；费用申请本身即费用记录
  const fee = computed<Record<string, any>>(() => props.entity.fee || props.entity)

  // 与 FeeForm / FeeDetailDrawer 同口径：承诺开票时间只属招标代理费，预计回款时间只属保证金类
  // 与申请表单同一判据（含「关联合同只属履约保证金」）
  const feeHiddenCodes = computed(() => feeFormHiddenCodes(props.entity.feeType))

  // 延期申请：编排 dictCode（extXxx）与延期记录字段名不同，在此对齐
  const extensionEntity = computed(() => ({
    ...props.entity,
    extNoContractReason: props.entity.noContractReason
  }))
  // 与 ExtensionDialog 同口径：关联合同等审批依据只属履约保证金；已关联合同则无需原因/附件
  const extensionHiddenCodes = computed(() => {
    if (fee.value.feeType !== '履约保证金')
      return ['extContractId', 'extNoContractReason', 'extAttachments']
    return props.entity.contractName ? ['extNoContractReason', 'extAttachments'] : []
  })

  // 还款申请：编排 dictCode（repayXxx）与还款记录字段名对齐
  const repayEntity = computed(() => ({
    repayUnconfirmedAmount: props.entity.unconfirmedSnapshot,
    repayAmount: props.entity.amount,
    repayRemark: props.entity.remark,
    repayAttachments: props.entity.attachments
  }))

  /**
   * 可选延期区间：与 ExtensionDialog 同口径（晚于原预计回款时间，已过期或未填按申请日起算，至多 +6 个月），
   * 按申请时刻还原，而非审批人打开时的今天
   */
  const extensionRangeText = computed(() => {
    const applyDay = String(props.entity.applyTime || '').slice(0, 10)
    const cur = String(props.entity.oldDueDate || '')
    const base = cur && cur > applyDay ? cur : applyDay
    if (!base) return '-'
    const [y, m, d] = base.split('-').map(Number)
    const last = new Date(y, m + 6, 0).getDate()
    const end = new Date(y, m - 1 + 6, Math.min(d, last))
    const p2 = (n: number) => String(n).padStart(2, '0')
    const max = `${end.getFullYear()}-${p2(end.getMonth() + 1)}-${p2(end.getDate())}`
    return `${base} 之后 ~ ${max}（最长 6 个月）`
  })

  function formatAmount(v: unknown) {
    return Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })
  }
</script>
<style scoped>
  /* 延期：顶部费用信息与申请编排之间留白（发起抽屉两块之间同样有间距） */
  .fee-apply-gap {
    margin-top: 16px;
  }
</style>
