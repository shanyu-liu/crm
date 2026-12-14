<!-- 爬虫线索审核页筛选项：放在 FilterBar 默认插槽内；命中关键词候选在本组件内自取，页面只管表单模型 -->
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
  <!-- 命中关键词：选项为爬虫平台配置的采集关键词，按来源平台当前采集关键词派生的命中关键词筛选 -->
  <ElFormItem label="命中关键词">
    <ElSelect
      v-model="form.keywords"
      placeholder="请选择关键词"
      clearable
      filterable
      fit-input-width
    >
      <ElOption v-for="k in keywordOptions" :key="k" :label="k" :value="k" />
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
  <ElFormItem label="审核状态">
    <ElSelect
      fit-input-width
      filterable
      v-model="form.auditStatus"
      placeholder="全部状态"
      clearable
      style="width: 140px"
      @change="emit('search')"
    >
      <ElOption
        v-for="s in CLUE_AUDIT_STATUS_OPTIONS"
        :key="s.value"
        :label="s.label"
        :value="s.value"
      />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="抓取时间">
    <ElDatePicker
      v-model="form.dateRange"
      type="daterange"
      range-separator="至"
      start-placeholder="开始日期"
      end-placeholder="结束日期"
      value-format="YYYY-MM-DD"
    />
  </ElFormItem>
</template>

<script setup lang="ts">
  // 爬虫线索审核页筛选项：命中关键词候选在本组件内加载，失败只影响该下拉
  import { ref, onMounted } from 'vue'
  import { CLUE_AUDIT_STATUS_OPTIONS, getCrawlerKeywordOptions } from '@/api/clue'
  import { CHINA_REGIONS } from '@/utils/constants/chinaRegion'
  import CustomerNameSelect from '@/components/business/CustomerNameSelect/index.vue'
  import type { ClueCrawlerFilterForm } from '../filterQuery'

  defineOptions({ name: 'ClueCrawlerFilterFields' })

  // 父页面的 reactive 筛选表单，控件直接写入其字段
  const form = defineModel<ClueCrawlerFilterForm>('form', { required: true })

  // 审核状态切换即查询，与原页面行为一致
  const emit = defineEmits<{ search: [] }>()

  // 命中关键词下拉选项：爬虫平台配置的全部采集关键词
  const keywordOptions = ref<string[]>([])

  /** 加载命中关键词选项（失败静默留空） */
  async function loadKeywordOptions() {
    try {
      const { data } = await getCrawlerKeywordOptions()
      keywordOptions.value = Array.isArray(data) ? data : []
    } catch {
      keywordOptions.value = []
    }
  }

  onMounted(loadKeywordOptions)
</script>
