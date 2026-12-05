<!-- 审批单「申请内容」：按 form.kind 套用对应发起表单的只读回显（审批人看到的就是申请人提交的那张表） -->
<template>
  <div class="apply-form-view">
    <CustomerApplyForm v-if="group === 'customer'" :kind="kindAs()" :entity="form.entity" />
    <ContractApplyForm v-else-if="group === 'contract'" :kind="kindAs()" :entity="form.entity" />
    <FeeApplyForm v-else-if="group === 'fee'" :kind="kindAs()" :entity="form.entity" />
    <ClueApplyForm
      v-else-if="form.kind === 'clueConvert'"
      :entity="form.entity"
      @go="(link) => emit('go', link)"
    />
    <OpportunityCreateApplyForm
      v-else-if="form.kind === 'opportunityCreate'"
      :entity="form.entity"
      @go="(link) => emit('go', link)"
    />
    <OpportunityConvertApplyForm
      v-else-if="form.kind === 'opportunityConvert'"
      :entity="form.entity"
    />
    <BiddingApplyForm v-else :kind="kindAs()" :entity="form.entity" />
  </div>
</template>
<script setup lang="ts">
  import { computed } from 'vue'
  import type { ApprovalApplyForm, ApprovalFormKind } from '@/api/approvalCenter'
  import CustomerApplyForm from './CustomerApplyForm.vue'
  import ContractApplyForm from './ContractApplyForm.vue'
  import FeeApplyForm from './FeeApplyForm.vue'
  import BiddingApplyForm from './BiddingApplyForm.vue'
  import ClueApplyForm from './ClueApplyForm.vue'
  import OpportunityConvertApplyForm from './OpportunityConvertApplyForm.vue'
  import OpportunityCreateApplyForm from './OpportunityCreateApplyForm.vue'

  defineOptions({ name: 'ApplyFormView' })

  const props = defineProps<{ form: ApprovalApplyForm }>()
  const emit = defineEmits<{ go: [{ target: { type: 'opportunity'; id: number } }] }>()

  /** 发起表单分组：同组的表单由同一个子组件按 kind 渲染（其余归招投标/材料/报备组） */
  const GROUP_OF: Partial<Record<ApprovalFormKind, 'customer' | 'contract' | 'fee'>> = {
    customer: 'customer',
    keyPerson: 'customer',
    businessUnit: 'customer',
    contract: 'contract',
    contractArchive: 'contract',
    contractVoid: 'contract',
    contractTerminate: 'contract',
    contractExtend: 'contract',
    feeApply: 'fee',
    feeExtension: 'fee',
    feeConversion: 'fee',
    feeRepay: 'fee',
    feeTransfer: 'fee',
    feeOverdue: 'fee'
  }
  const group = computed(() => GROUP_OF[props.form.kind] ?? 'bidding')

  /** 模板 v-if 分支已按 group 收窄 kind，这里把联合类型交给各分组组件（分组组件 props 各自收窄） */
  function kindAs<K>() {
    return props.form.kind as K
  }
</script>
<style scoped>
  /* 子表单内的分区小标题与段间距（子组件为多根片段，样式经 :deep 下发） */
  .apply-form-view :deep(.apply-sub-title) {
    margin: 16px 0 8px;
    font-size: 14px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }
</style>
