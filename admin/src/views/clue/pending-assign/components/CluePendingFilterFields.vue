<!-- 线索分配页筛选项：放在 FilterBar 默认插槽内；负责人/创建人候选在本组件内自取，页面只管表单模型 -->
<template>
  <ElFormItem label="线索编号">
    <ElInput v-model="form.code" placeholder="输入线索编号" clearable />
  </ElFormItem>
  <ElFormItem label="所属客户">
    <CustomerNameSelect v-model="form.customerUnitName" />
  </ElFormItem>
  <ElFormItem label="联系人姓名">
    <ElInput v-model="form.contactName" placeholder="输入联系人姓名" clearable />
  </ElFormItem>
  <ElFormItem label="联系人电话">
    <ElInput v-model="form.contactPhone" placeholder="输入联系人电话" clearable />
  </ElFormItem>
  <ElFormItem label="联系人地址">
    <ElInput v-model="form.contactAddress" placeholder="输入联系人地址" clearable />
  </ElFormItem>
  <ElFormItem label="线索来源">
    <ElSelect fit-input-width filterable v-model="form.sourceType" placeholder="请选择" clearable>
      <ElOption
        v-for="opt in CLUE_SOURCE_TYPE_OPTIONS"
        :key="opt.value"
        :label="opt.label"
        :value="opt.value"
      />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="所在区域">
    <!-- 与线索列表、公海池共用省市字典；可只选到省，只选省命中全省 -->
    <ElCascader
      v-model="form.regionPath"
      :options="CHINA_REGIONS"
      :props="{ checkStrictly: true }"
      placeholder="请选择省份/城市"
      clearable
      filterable
    />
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
      <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="创建人">
    <ElSelect fit-input-width v-model="form.creatorName" placeholder="请选择" clearable filterable>
      <ElOption v-for="n in creatorOptions" :key="n" :label="n" :value="n" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="分配状态">
    <ElSelect fit-input-width filterable v-model="form.assignStatus" placeholder="请选择" clearable>
      <ElOption
        v-for="opt in CLUE_ASSIGN_STATUS_OPTIONS"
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
  // 线索分配页筛选项：可见人员、创建人候选在本组件内加载，任一失败只影响对应下拉
  import { ref, computed, onMounted } from 'vue'
  import {
    getClueCreatorOptions,
    CLUE_SOURCE_TYPE_OPTIONS,
    CLUE_ASSIGN_STATUS_OPTIONS
  } from '@/api/clue'
  import { CHINA_REGIONS } from '@/utils/constants/chinaRegion'
  import { useVisibleUserOptions } from '@/composables/useVisibleUserOptions'
  import CustomerNameSelect from '@/components/business/CustomerNameSelect/index.vue'
  import type { CluePendingFilterForm } from '../filterQuery'

  defineOptions({ name: 'CluePendingFilterFields' })

  // 父页面的 reactive 筛选表单，控件直接写入其字段
  const form = defineModel<CluePendingFilterForm>('form', { required: true })

  // 负责人筛选：超管为全部人员，其余为本人及所有层级下属；非超管且无下属时隐藏「负责人」筛选
  const {
    visibleUserOptions: userOptions,
    showOwnerFilter,
    loadVisibleUsers,
    filterVisibleNames
  } = useVisibleUserOptions()
  // 创建人筛选原始选项（含「系统爬虫」「系统」等非人员账户）
  const allCreatorOptions = ref<string[]>([])
  // 创建人筛选可选项：按可见人员范围过滤（超管不过滤）
  const creatorOptions = computed(() => filterVisibleNames(allCreatorOptions.value))

  /** 加载创建人筛选下拉选项（去重，含「系统爬虫」「系统」等非人员账户；失败静默留空） */
  async function loadCreatorOptions() {
    try {
      // 取分配页口径：含待分配线索的创建人，默认口径只算已分配会漏掉这部分
      const { data } = await getClueCreatorOptions('pending')
      allCreatorOptions.value = Array.isArray(data) ? data : []
    } catch {
      allCreatorOptions.value = []
    }
  }

  onMounted(() => {
    loadVisibleUsers()
    loadCreatorOptions()
  })
</script>
