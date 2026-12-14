<!-- 招投标列表页筛选项：放在 FilterBar 默认插槽内，页面只管表单模型 -->
<template>
  <ElFormItem label="项目编号">
    <ElInput v-model="form.code" placeholder="输入项目编号" clearable />
  </ElFormItem>
  <ElFormItem label="项目名称">
    <RemoteNameSelect
      v-model="form.name"
      :fetcher="searchBiddingNames"
      placeholder="请选择项目名称"
    />
  </ElFormItem>
  <ElFormItem label="所属客户">
    <CustomerNameSelect v-model="form.customerName" />
  </ElFormItem>
  <!-- 人员筛选：显示「姓名（工号）」，选中值为人员档案编号（D1） -->
  <ElFormItem label="投标负责人">
    <RemotePersonSelect v-model="form.ownerId" placeholder="请选择投标负责人" />
  </ElFormItem>
  <ElFormItem label="交付负责人">
    <RemotePersonSelect v-model="form.deliveryOwnerId" placeholder="请选择交付负责人" />
  </ElFormItem>
  <ElFormItem label="市场负责人">
    <RemotePersonSelect v-model="form.marketOwnerId" placeholder="请选择市场负责人" />
  </ElFormItem>
  <ElFormItem label="投标结果">
    <ElSelect fit-input-width filterable v-model="form.status" placeholder="请选择" clearable>
      <ElOption v-for="s in statusOptions" :key="s.value" :label="s.label" :value="s.value" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="项目状态">
    <ElSelect
      fit-input-width
      filterable
      v-model="form.approvalStatus"
      placeholder="请选择"
      clearable
    >
      <ElOption v-for="s in INIT_APPROVAL_STATUS_OPTIONS" :key="s" :label="s" :value="s" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="立项方式">
    <ElSelect fit-input-width filterable v-model="form.createType" placeholder="请选择" clearable>
      <ElOption label="商机转化" value="商机转化" />
      <ElOption label="独立新建" value="独立新建" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="创建方式">
    <ElSelect fit-input-width filterable v-model="form.createMode" placeholder="请选择" clearable>
      <ElOption v-for="m in CREATE_MODE_OPTIONS" :key="m" :label="m" :value="m" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="标的性质">
    <ElSelect fit-input-width filterable v-model="form.bidType" placeholder="请选择" clearable>
      <ElOption v-for="t in BID_TYPE_OPTIONS" :key="t" :label="t" :value="t" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="投标截止时间">
    <ElDatePicker
      v-model="form.deadlineRange"
      type="daterange"
      range-separator="至"
      start-placeholder="开始日期"
      end-placeholder="结束日期"
      value-format="YYYY-MM-DD"
    />
  </ElFormItem>
</template>

<script setup lang="ts">
  import CustomerNameSelect from '@/components/business/CustomerNameSelect/index.vue'
  import RemoteNameSelect from '@/components/business/RemoteNameSelect/index.vue'
  import RemotePersonSelect from '@/components/business/RemotePersonSelect/index.vue'
  import { searchBiddingNames } from '@/components/business/RemoteNameSelect/sources'
  import {
    RESULT_STATUSES,
    BID_TYPE_OPTIONS,
    CREATE_MODE_OPTIONS,
    INIT_APPROVAL_STATUS_OPTIONS
  } from '../constants'
  import type { BiddingFilterForm } from '../exportConfig'

  defineOptions({ name: 'BiddingFilterFields' })

  // 父组件 reactive 表单按属性直接修改，不整体替换
  const form = defineModel<BiddingFilterForm>('form', { required: true })
  // 投标结果筛选仅四项，作废项目专由「已作废」Tab 承载
  const statusOptions = RESULT_STATUSES.map((value) => ({ label: value, value }))
</script>
