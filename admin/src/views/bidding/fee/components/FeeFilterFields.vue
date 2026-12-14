<!-- 投标费用管理页筛选项：放在 FilterBar 默认插槽内，页面只管表单模型 -->
<template>
  <ElFormItem label="费用申请ID">
    <ElInput v-model="form.code" placeholder="输入费用申请ID" clearable />
  </ElFormItem>
  <ElFormItem label="项目名称">
    <RemoteNameSelect
      v-model="form.biddingName"
      :fetcher="searchBiddingNames"
      placeholder="请选择项目名称"
    />
  </ElFormItem>
  <ElFormItem label="费用类型">
    <ElSelect fit-input-width filterable v-model="form.feeType" placeholder="全部" clearable>
      <ElOption v-for="t in FEE_TYPES" :key="t" :label="t" :value="t" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="费用申请状态">
    <ElSelect fit-input-width filterable v-model="form.applyStatus" placeholder="全部" clearable>
      <ElOption v-for="s in FEE_APPLY_STATUS_OPTIONS" :key="s" :label="s" :value="s" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="出款状态">
    <ElSelect fit-input-width filterable v-model="form.payoutStatus" placeholder="全部" clearable>
      <ElOption v-for="s in FEE_PAYOUT_STATUS_OPTIONS" :key="s" :label="s" :value="s" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="申请部门">
    <ElTreeSelect
      v-model="form.applyDeptId"
      :data="deptTree"
      :props="DEPT_PROPS"
      node-key="id"
      check-strictly
      filterable
      clearable
      placeholder="全部"
    />
  </ElFormItem>
  <ElFormItem label="发起人">
    <RemotePersonSelect v-model="form.applicantId" placeholder="请选择发起人" />
  </ElFormItem>
  <ElFormItem label="行业线">
    <ElSelect fit-input-width filterable v-model="form.industryLine" placeholder="全部" clearable>
      <ElOption v-for="t in OPPO_INDUSTRY_LINE_OPTIONS" :key="t" :label="t" :value="t" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="出款单位">
    <ElInput v-model="form.payerUnit" placeholder="输入出款单位" clearable />
  </ElFormItem>
  <ElFormItem label="收款账户">
    <ElInput v-model="form.payeeAccount" placeholder="输入收款帐户名" clearable />
  </ElFormItem>
  <ElFormItem label="是否作废">
    <ElSelect fit-input-width v-model="form.voidStatus" placeholder="全部" clearable>
      <ElOption label="否" value="正常" />
      <ElOption label="作废审批中" value="作废审批中" />
      <ElOption label="是" value="已作废" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="拆分类型">
    <ElSelect fit-input-width v-model="form.splitType" placeholder="全部" clearable>
      <ElOption v-for="t in FEE_SPLIT_TYPES" :key="t" :label="t" :value="t" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="申请时间">
    <ElDatePicker
      v-model="form.applyRange"
      type="daterange"
      value-format="YYYY-MM-DD"
      start-placeholder="开始日期"
      end-placeholder="结束日期"
    />
  </ElFormItem>
  <ElFormItem label="审核通过时间">
    <ElDatePicker
      v-model="form.approveRange"
      type="daterange"
      value-format="YYYY-MM-DD"
      start-placeholder="开始日期"
      end-placeholder="结束日期"
    />
  </ElFormItem>
  <ElFormItem label="预计回款时间">
    <ElDatePicker
      v-model="form.refundRange"
      type="daterange"
      value-format="YYYY-MM-DD"
      start-placeholder="开始日期"
      end-placeholder="结束日期"
    />
  </ElFormItem>
</template>

<script setup lang="ts">
  // 投标费用管理页筛选项：项目名称、发起人远程候选由选择组件自取，申请部门树在本组件加载
  import { ref, onMounted } from 'vue'
  import {
    FEE_TYPE_OPTIONS as FEE_TYPES,
    FEE_APPLY_STATUS_OPTIONS,
    FEE_PAYOUT_STATUS_OPTIONS,
    FEE_SPLIT_TYPES
  } from '@/api/biddingFee'
  import { getDepartmentTree } from '@/api/organization'
  import { OPPO_INDUSTRY_LINE_OPTIONS } from '@/api/opportunity'
  import RemoteNameSelect from '@/components/business/RemoteNameSelect/index.vue'
  import RemotePersonSelect from '@/components/business/RemotePersonSelect/index.vue'
  import { searchBiddingNames } from '@/components/business/RemoteNameSelect/sources'
  import type { FeeFilterForm } from '../exportConfig'

  defineOptions({ name: 'FeeFilterFields' })

  // 父页面的 reactive 筛选表单，控件直接写入其字段
  const form = defineModel<FeeFilterForm>('form', { required: true })

  // 申请部门筛选用部门树（与往来付款同口径）
  const DEPT_PROPS = { label: 'name', children: 'children' }
  const deptTree = ref<any[]>([])
  async function loadDeptTree() {
    try {
      const { data } = await getDepartmentTree()
      deptTree.value = (data as any[]) || []
    } catch {
      deptTree.value = []
    }
  }

  onMounted(loadDeptTree)
</script>
