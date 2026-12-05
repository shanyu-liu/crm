<!-- 客户类审批单的发起表单只读回显：与客户档案 / 关键人 / 经营单元录入表单同一份编排
     （customer/customer_detail/basic_info · non_soe_info · key_person · business_unit_form），
     映射口径与 CustomerDetailDrawer / BusinessUnitDetailDialog 只读详情一致。
     变更单回显的是提交的改后值，改动前后对比由抽屉的「变更内容」区块承担。 -->
<template>
  <template v-if="kind === 'customer'">
    <DynamicDetail
      presentation="summary"
      menu="customer"
      sub-page="customer_detail"
      sub-module="basic_info"
      :entity="entity"
      :column="3"
      linkage
      :label-width="CUSTOMER_LABEL_WIDTH"
      :tag-maps="customerTagMaps"
      :value-maps="customerValueMaps"
    >
      <template #detail:approvalStatus><ApprovalStatusTag :record="entity" /></template>
      <template #detail:region="{ entity: e }">{{ regionText(e) || '-' }}</template>
      <template #detail:departmentId="{ entity: e }">{{ e.departmentName || '-' }}</template>
      <template #detail:ownerId="{ entity: e }">{{ e.ownerName || '-' }}</template>
      <template #detail:assignees="{ entity: e }">{{ e.assigneesText || '-' }}</template>
      <template #detail:parentId="{ entity: e }">{{ e.parentName || '-' }}</template>
    </DynamicDetail>
    <template v-if="isNonSoe">
      <h4 class="apply-sub-title">非国企补充信息</h4>
      <DynamicDetail
        presentation="summary"
        menu="customer"
        sub-page="customer_detail"
        sub-module="non_soe_info"
        :entity="entity"
        :column="3"
        :label-width="CUSTOMER_LABEL_WIDTH"
        linkage
      >
        <template #detail:taxClearanceFiles="{ entity: e }">
          <AttachmentListView :model-value="e.taxClearanceFiles" />
        </template>
      </DynamicDetail>
    </template>
    <!-- 客户需求信息：与发起表单同随 payload 提交，回显同 CustomerDetailDrawer 的 demand_info 编排 -->
    <h4 class="apply-sub-title">客户需求信息</h4>
    <DynamicDetail
      presentation="summary"
      menu="customer"
      sub-page="customer_detail"
      sub-module="demand_info"
      :entity="entity"
      :column="1"
      :label-width="CUSTOMER_LABEL_WIDTH"
    >
      <template #detail:attachments="{ entity: e }">
        <AttachmentListView :model-value="e.attachments" />
      </template>
    </DynamicDetail>
  </template>

  <DynamicDetail
    presentation="summary"
    v-else-if="kind === 'keyPerson'"
    menu="customer"
    sub-page="customer_detail"
    sub-module="key_person"
    :entity="entity"
    :column="3"
    linkage
    label-width="90px"
    :value-maps="keyPersonValueMaps"
  />

  <DynamicDetail
    presentation="summary"
    v-else-if="kind === 'businessUnit'"
    menu="customer"
    sub-page="customer_detail"
    sub-module="business_unit_form"
    :entity="entity"
    :column="3"
    linkage
    :value-maps="keyPersonValueMaps"
  >
    <template #detail:region="{ entity: e }">{{ regionText(e) || '-' }}</template>
    <template #detail:parentId="{ entity: e }">{{ e.parentName || '无（顶层单元）' }}</template>
  </DynamicDetail>
</template>
<script setup lang="ts">
  import ApprovalStatusTag from '@/views/customer/archive/components/ApprovalStatusTag.vue'
  import { computed } from 'vue'
  import { gradeTagMap } from '@/api/customer'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import {
    CUSTOMER_ENUM,
    CUSTOMER_LABEL_WIDTH,
    isNonSoeCategory,
    toStatusTagMap
  } from '@/views/customer/archive/constants'
  import { useDictOptions } from '@/composables/useDictOptions'

  defineOptions({ name: 'CustomerApplyForm' })

  const props = defineProps<{
    kind: 'customer' | 'keyPerson' | 'businessUnit'
    entity: Record<string, any>
  }>()

  // 与 CustomerDetailDrawer 只读详情同一份映射：状态/来源文案取枚举字典（含停用项）
  const { labelMap: statusLabels } = useDictOptions(CUSTOMER_ENUM.status)
  const { labelMap: sourceLabels } = useDictOptions(CUSTOMER_ENUM.source)
  const customerTagMaps = computed(() => ({
    customerStatus: toStatusTagMap(statusLabels.value),
    customerGrade: gradeTagMap
  }))
  const customerValueMaps = computed(() => ({ source: sourceLabels.value }))
  // 关键人 / 经营单元的启停状态
  const keyPersonValueMaps = { status: { 0: '停用', 1: '启用' } }

  const isNonSoe = computed(() => isNonSoeCategory(props.entity.category))

  /** 所在地：省 / 市（与发起表单的省市级联同口径；详细地址是编排里的独立字段，不拼进来） */
  function regionText(e: Record<string, any>) {
    return [e.province, e.city].filter(Boolean).join(' / ')
  }
</script>
