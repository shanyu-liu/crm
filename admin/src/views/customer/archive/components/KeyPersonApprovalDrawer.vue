<template>
  <ElDrawer
    class="crm-detail-drawer"
    v-model="visible"
    :title="`${person?.name || '关键人'}详情`"
    size="1600px"
    append-to-body
  >
    <template v-if="person">
      <DetailSection title="关键人信息">
        <DynamicDetail
          presentation="summary"
          menu="customer"
          sub-page="customer_detail"
          sub-module="key_person"
          :entity="person"
          :column="2"
        />
      </DetailSection>
      <ElDivider content-position="left">审批流程</ElDivider>
      <ApprovalFlow
        :key="`${customerId}-${person.id}`"
        entity-type="customer"
        :entity-id="customerId"
        hide-handle
        :flow-filter="filterKeyPersonFlows"
      />
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import ApprovalFlow from '@/components/business/ApprovalFlow/index.vue'
  import type { ApprovalFlowInstance } from '@/api/approvalFlow'
  import { getKeyPersonApprovalFlows } from './keyPersonApproval'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import type { KeyPersonListItem } from '@/api/customerKeyPerson'

  const props = defineProps<{
    modelValue: boolean
    customerId: number | null
    person: KeyPersonListItem | null
  }>()
  const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
  const visible = computed({
    get: () => props.modelValue,
    set: (value: boolean) => emit('update:modelValue', value)
  })
  // 按关键人编号筛审批单：重名关键人不串，改名前的审批单仍可见
  function filterKeyPersonFlows(flows: ApprovalFlowInstance[]) {
    return getKeyPersonApprovalFlows(flows, props.person?.id)
  }
</script>
