<!-- 商机分配页筛选项：放在 FilterBar 默认插槽内；负责人候选（可见人员）在本组件内自取，创建人候选由页面传入全部人员（含已停用） -->
<template>
  <ElFormItem label="商机编号">
    <ElInput v-model="form.code" placeholder="输入商机编号" clearable />
  </ElFormItem>
  <ElFormItem label="商机名称">
    <RemoteNameSelect
      v-model="form.name"
      :fetcher="searchPendingAssignOpportunityNames"
      placeholder="请选择商机名称"
    />
  </ElFormItem>
  <ElFormItem label="所属客户">
    <CustomerNameSelect v-model="form.customerName" />
  </ElFormItem>
  <ElFormItem label="所在区域">
    <!-- 按业务区域筛选，与线索、区域市场人员映射共用省市字典；可只选到省 -->
    <ElCascader
      v-model="form.regionPath"
      :options="CHINA_REGIONS"
      :props="{ checkStrictly: true }"
      placeholder="请选择省份/城市"
      clearable
      filterable
    />
  </ElFormItem>
  <ElFormItem label="商机状态">
    <ElSelect fit-input-width filterable v-model="form.stage" placeholder="请选择" clearable>
      <ElOption
        v-for="opt in STAGE_OPTIONS"
        :key="opt.value"
        :label="opt.label"
        :value="opt.value"
      />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="商机来源">
    <ElSelect fit-input-width filterable v-model="form.source" placeholder="请选择" clearable>
      <ElOption
        v-for="opt in SOURCE_FILTER_OPTIONS"
        :key="opt.value"
        :label="opt.label"
        :value="opt.value"
      />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="商机等级">
    <ElSelect fit-input-width filterable v-model="form.leadLevel" placeholder="请选择" clearable>
      <ElOption
        v-for="opt in LEAD_LEVEL_OPTIONS"
        :key="opt.value"
        :label="opt.label"
        :value="opt.value"
      />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="项目类型">
    <ElSelect fit-input-width filterable v-model="form.businessType" placeholder="请选择" clearable>
      <ElOption
        v-for="opt in BUSINESS_TYPE_OPTIONS"
        :key="opt.value"
        :label="opt.label"
        :value="opt.value"
      />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="创建人">
    <!-- 创建人可能已离职停用，候选为全部人员（含已停用），否则历史商机无法按创建人筛出 -->
    <ElSelect fit-input-width v-model="form.creatorId" placeholder="请选择" clearable filterable>
      <ElOption v-for="u in creatorOptions" :key="u.id" :label="u.name" :value="u.id" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem v-if="showOwnerFilter" label="负责人">
    <ElSelect
      fit-input-width
      v-model="form.ownerIds"
      placeholder="请选择"
      clearable
      filterable
      multiple
      collapse-tags
      collapse-tags-tooltip
    >
      <ElOption v-for="u in ownerOptions" :key="u.id" :label="u.name" :value="u.id" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="分配状态">
    <ElSelect fit-input-width filterable v-model="form.assignStatus" placeholder="请选择" clearable>
      <ElOption
        v-for="opt in ASSIGN_STATUS_OPTIONS"
        :key="opt.value"
        :label="opt.label"
        :value="opt.value"
      />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="创建时间">
    <ElDatePicker
      v-model="form.createTimeRange"
      type="daterange"
      range-separator="至"
      start-placeholder="开始日期"
      end-placeholder="结束日期"
      value-format="YYYY-MM-DD"
      clearable
    />
  </ElFormItem>
</template>

<script setup lang="ts">
  // 商机分配页筛选项：负责人候选（本人及下属，超管为全部）在本组件内加载
  import { onMounted } from 'vue'
  import {
    ASSIGN_STATUS_OPTIONS,
    BUSINESS_TYPE_OPTIONS,
    STAGE_OPTIONS,
    SOURCE_FILTER_OPTIONS,
    LEAD_LEVEL_OPTIONS
  } from '@/api/opportunity'
  import { CHINA_REGIONS } from '@/utils/constants/chinaRegion'
  import { useVisibleUserOptions } from '@/composables/useVisibleUserOptions'
  import CustomerNameSelect from '@/components/business/CustomerNameSelect/index.vue'
  import RemoteNameSelect from '@/components/business/RemoteNameSelect/index.vue'
  import { searchPendingAssignOpportunityNames } from '@/components/business/RemoteNameSelect/sources'
  import type { PendingAssignFilterForm } from '../exportConfig'

  defineOptions({ name: 'PendingAssignFilterFields' })

  defineProps<{
    /** 创建人候选：全部人员（含已停用） */
    creatorOptions: { id: number; name: string }[]
  }>()

  // 父页面的 reactive 筛选表单，控件直接写入其字段
  const form = defineModel<PendingAssignFilterForm>('form', { required: true })

  // 负责人筛选候选：超管为全部人员，其余为本人及所有层级下属；非超管且无下属时隐藏「负责人」筛选
  const {
    visibleUserOptions: ownerOptions,
    showOwnerFilter,
    loadVisibleUsers
  } = useVisibleUserOptions()

  onMounted(loadVisibleUsers)
</script>
