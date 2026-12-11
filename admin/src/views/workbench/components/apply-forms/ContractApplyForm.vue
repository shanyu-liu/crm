<!-- 合同类审批单的发起表单只读回显：
     - contract：合同起拟表单（contract/contract_detail/basic_info，与 ContractBasicForm 同编排），
       变更单回显提交的改后值；只读视图直接复用合同详情的 ContractBasicView
     - contractExtend：顺延弹窗（顺延到期日期 + 顺延原因），下附合同信息
     - contractVoid / contractTerminate：作废 / 终止抽屉（contract_list/contract_void · contract_terminate），
       下附被作废/终止的合同信息，便于审批人对照 -->
<template>
  <ContractBasicView v-if="kind === 'contract'" :detail="contract" apply-form />

  <template v-else-if="kind === 'contractArchive'">
    <DynamicDetail
      presentation="summary"
      menu="contract"
      sub-page="contract_archive"
      sub-module="archive_apply"
      :entity="entity"
      :column="1"
      label-width="110px"
    />
    <div v-if="entity.archiveType === '扫描件'" class="archive-attachments">
      <strong>扫描件附件</strong>
      <AttachmentListView
        :model-value="(entity.attachments || []).map((name: string) => ({ name }))"
      />
    </div>
    <h4 class="apply-sub-title">合同信息</h4>
    <ContractBasicView :detail="contract" />
  </template>

  <!-- 顺延：发起弹窗（ExtendDialog）为固定两项手写表单，按同字段只读回显 -->
  <template v-else-if="kind === 'contractExtend'">
    <DetailDescriptions :column="1" label-width="120px">
      <ElDescriptionsItem label="原合同">{{
        `${entity.code || ''} ${entity.name || ''}`.trim() || '-'
      }}</ElDescriptionsItem>
      <ElDescriptionsItem label="顺延到期日期">
        {{ entity.newExpiryDate || '-' }}
      </ElDescriptionsItem>
      <ElDescriptionsItem label="顺延原因">{{ entity.note || '-' }}</ElDescriptionsItem>
    </DetailDescriptions>
    <h4 class="apply-sub-title">合同信息</h4>
    <ContractBasicView :detail="contract" />
  </template>

  <template v-else>
    <DynamicDetail
      presentation="summary"
      menu="contract"
      sub-page="contract_list"
      :sub-module="kind === 'contractVoid' ? 'contract_void' : 'contract_terminate'"
      :entity="entity"
      :column="1"
      linkage
      label-width="90px"
      :value-maps="voidValueMaps"
    />
    <h4 class="apply-sub-title">合同信息</h4>
    <ContractBasicView :detail="contract" />
  </template>
</template>
<script setup lang="ts">
  import DetailDescriptions from '@/components/business/DetailDescriptions/index.vue'
  import { computed } from 'vue'
  import type { Contract } from '@/api/contract'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import ContractBasicView from '@/views/contract/list/components/ContractBasicView.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import { CONTRACT_VOID_REASON_OPTIONS } from '@/views/contract/list/constants'

  defineOptions({ name: 'ContractApplyForm' })

  const props = defineProps<{
    kind: 'contract' | 'contractVoid' | 'contractTerminate' | 'contractExtend' | 'contractArchive'
    entity: Record<string, any>
  }>()

  const contract = computed(
    () => (props.entity.contractSnapshot || props.entity) as unknown as Contract
  )

  // 作废原因为数字枚举（发起抽屉经 extraOptions 注入），只读态映射回文案
  const voidValueMaps = {
    voidReason: Object.fromEntries(CONTRACT_VOID_REASON_OPTIONS.map((o) => [o.value, o.label]))
  }
</script>
