<!-- 商机列表页筛选项：放在 FilterBar 默认插槽内；负责人/创建人候选在本组件内自取，页面只管表单模型 -->
<template>
  <ElFormItem label="商机编号">
    <ElInput v-model="form.code" placeholder="输入商机编号" clearable />
  </ElFormItem>
  <ElFormItem label="商机名称">
    <RemoteNameSelect
      v-model="form.name"
      :fetcher="searchOpportunityNames"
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
      <ElOption v-for="s in STAGE_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="商机来源">
    <ElSelect fit-input-width filterable v-model="form.source" placeholder="请选择" clearable>
      <ElOption
        v-for="s in SOURCE_FILTER_OPTIONS"
        :key="s.value"
        :label="s.label"
        :value="s.value"
      />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="转化状态">
    <ElSelect v-model="form.convertStatus" placeholder="请选择" clearable>
      <ElOption
        v-for="(label, value) in convertStatusMap"
        :key="value"
        :label="label"
        :value="value"
      />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="商机等级">
    <ElSelect fit-input-width filterable v-model="form.leadLevel" placeholder="请选择" clearable>
      <ElOption v-for="l in LEAD_LEVEL_OPTIONS" :key="l.value" :label="l.label" :value="l.value" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem v-if="showOwnerFilter" label="负责人">
    <ElSelect
      fit-input-width
      v-model="form.ownerIds"
      placeholder="请选择"
      filterable
      clearable
      multiple
      collapse-tags
      collapse-tags-tooltip
    >
      <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="创建人">
    <ElSelect fit-input-width v-model="form.creatorId" placeholder="请选择" filterable clearable>
      <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="创建时间">
    <ElDatePicker
      v-model="form.dateRange"
      type="daterange"
      range-separator="至"
      start-placeholder="开始日期"
      end-placeholder="结束日期"
      value-format="YYYY-MM-DD"
    />
  </ElFormItem>
  <ElFormItem label="最近跟进时间">
    <ElDatePicker
      v-model="form.recentFollowDateRange"
      type="daterange"
      range-separator="至"
      start-placeholder="开始日期"
      end-placeholder="结束日期"
      value-format="YYYY-MM-DD"
    />
  </ElFormItem>
</template>

<script setup lang="ts">
  // 商机列表页筛选项：负责人/创建人候选（可见人员）在本组件内加载
  import { onMounted } from 'vue'
  import {
    STAGE_OPTIONS,
    SOURCE_FILTER_OPTIONS,
    convertStatusMap,
    LEAD_LEVEL_OPTIONS
  } from '@/api/opportunity'
  import { CHINA_REGIONS } from '@/utils/constants/chinaRegion'
  import { useVisibleUserOptions } from '@/composables/useVisibleUserOptions'
  import CustomerNameSelect from '@/components/business/CustomerNameSelect/index.vue'
  import RemoteNameSelect from '@/components/business/RemoteNameSelect/index.vue'
  import { searchOpportunityNames } from '@/components/business/RemoteNameSelect/sources'
  import type { OpportunityFilterForm } from '../listHelpers'

  defineOptions({ name: 'OpportunityFilterFields' })

  // 父页面的 reactive 筛选表单，控件直接写入其字段
  const form = defineModel<OpportunityFilterForm>('form', { required: true })

  // 负责人/创建人筛选下拉的人员选项：超管为全部人员，其余为本人及所有层级下属；非超管且无下属时隐藏「负责人」筛选
  const {
    visibleUserOptions: userOptions,
    showOwnerFilter,
    loadVisibleUsers
  } = useVisibleUserOptions()

  onMounted(() => {
    loadVisibleUsers()
  })
</script>
