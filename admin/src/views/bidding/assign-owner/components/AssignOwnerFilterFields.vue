<!-- 招投标立项分配页筛选项：放在 FilterBar 默认插槽内，页面只管表单模型 -->
<template>
  <ElFormItem label="商机编号">
    <ElInput v-model="form.code" placeholder="输入商机编号" clearable />
  </ElFormItem>
  <ElFormItem label="商机名称">
    <RemoteNameSelect
      v-model="form.name"
      :fetcher="searchAssignOwnerOpportunityNames"
      placeholder="请选择商机名称"
    />
  </ElFormItem>
  <ElFormItem label="所属客户">
    <CustomerNameSelect v-model="form.customerName" />
  </ElFormItem>
  <ElFormItem label="立项分配状态">
    <ElSelect
      fit-input-width
      filterable
      v-model="form.biddingAssignStatus"
      placeholder="全部"
      clearable
      style="width: 140px"
    >
      <ElOption label="待分配" value="待分配" />
      <ElOption label="已分配" value="已分配" />
      <ElOption label="已立项" value="已立项" />
    </ElSelect>
  </ElFormItem>
</template>

<script setup lang="ts">
  // 招投标立项分配页筛选项：商机名称远程候选、所属客户候选由各选择组件自取
  import CustomerNameSelect from '@/components/business/CustomerNameSelect/index.vue'
  import RemoteNameSelect from '@/components/business/RemoteNameSelect/index.vue'
  import { searchAssignOwnerOpportunityNames } from '@/components/business/RemoteNameSelect/sources'
  import type { AssignOwnerFilterForm } from '../filterQuery'

  defineOptions({ name: 'AssignOwnerFilterFields' })

  // 父页面的 reactive 筛选表单，控件直接写入其字段
  const form = defineModel<AssignOwnerFilterForm>('form', { required: true })
</script>
