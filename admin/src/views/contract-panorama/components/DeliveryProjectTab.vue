<!-- 合同全景「交付项目」页签：关联组内全部合同的交付项目，支持按合同/状态/关键字筛选与前端分页 -->
<template>
  <section class="delivery-tab">
    <!-- 筛选：合同、项目状态、项目名称/负责人关键字 -->
    <div class="delivery-filter">
      <ElSelect
        v-model="filter.contractId"
        class="filter-contract"
        placeholder="全部合同"
        clearable
        filterable
      >
        <ElOption v-for="c in contracts" :key="c.id" :label="`${c.code} ${c.name}`" :value="c.id" />
      </ElSelect>
      <ElSelect v-model="filter.status" class="filter-status" placeholder="全部状态" clearable>
        <ElOption v-for="s in STATUS_OPTIONS" :key="s" :label="s" :value="s" />
      </ElSelect>
      <ElInput
        v-model="filter.keyword"
        class="filter-keyword"
        placeholder="搜索项目名称/交付负责人"
        clearable
      />
      <span class="filter-result">共 {{ filtered.length }} 个项目</span>
    </div>

    <!-- 配置驱动：列由「合同全景/交付项目列」编排 -->
    <DynamicTable
      menu="contract"
      sub-page="contract_panorama"
      sub-module="delivery_column"
      :data="pageData as unknown as Record<string, unknown>[]"
      :header-tips="{ businessUnitName: BUSINESS_UNIT_TIP }"
      size="small"
      :empty-text="projects.length ? '没有符合条件的交付项目' : '该合同关联组下暂无交付项目'"
    >
      <!-- 所属合同编号：作废合同下的项目仍展示便于追溯，但不计入统计 -->
      <template #col:contractCode="{ row }">
        <span :title="row.contractName">{{ row.contractCode }}</span>
        <ElTag
          v-if="row.contractVoided"
          class="voided-tag"
          size="small"
          type="info"
          disable-transitions
        >
          已作废
        </ElTag>
      </template>
      <template #col:amount="{ row }">{{ formatAmount(row.amount) }}</template>
      <template #col:startDate="{ row }">{{ row.startDate }} ~ {{ row.endDate }}</template>
      <template #col:status="{ row }">
        <ElTag
          :type="deliveryStatusTagMap[row.status as string] || 'info'"
          size="small"
          disable-transitions
        >
          {{ row.status }}
        </ElTag>
      </template>
    </DynamicTable>

    <ElPagination
      v-if="filtered.length > PAGE_SIZES[0]"
      v-model:current-page="page"
      v-model:page-size="pageSize"
      class="delivery-pagination"
      :page-sizes="PAGE_SIZES"
      :total="filtered.length"
      layout="total, sizes, prev, pager, next"
      background
      small
    />
  </section>
</template>
<script setup lang="ts">
  import { computed, reactive, ref, watch } from 'vue'
  import type { PanoramaDeliveryProject, PanoramaRelatedContract } from '@/api/contract'
  import { deliveryStatusTagMap } from '@/api/customerBusinessUnit'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import { BUSINESS_UNIT_TIP } from '@/components/business/BusinessUnitTipLabel/index.vue'

  const props = defineProps<{
    projects: PanoramaDeliveryProject[]
    /** 关联组合同，作为合同筛选项 */
    contracts: PanoramaRelatedContract[]
  }>()

  const STATUS_OPTIONS = ['进行中', '已完成', '已暂停']
  const PAGE_SIZES = [10, 20, 50]

  const filter = reactive<{ contractId?: number; status?: string; keyword: string }>({
    keyword: ''
  })
  const page = ref(1)
  const pageSize = ref(PAGE_SIZES[0])

  /** 保留两位小数展示金额（与页面其余金额口径一致） */
  function formatAmount(value: number | null | undefined): string {
    return Number(value ?? 0).toFixed(2)
  }

  // 筛选结果
  const filtered = computed(() => {
    const keyword = filter.keyword.trim()
    return props.projects.filter(
      (p) =>
        (!filter.contractId || p.contractId === filter.contractId) &&
        (!filter.status || p.status === filter.status) &&
        (!keyword || p.name.includes(keyword) || p.managerName.includes(keyword))
    )
  })

  // 当前页数据
  const pageData = computed(() =>
    filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value)
  )

  // 筛选变化回到第一页
  watch(filter, () => {
    page.value = 1
  })

  // 切换合同关联组时清空筛选
  watch(
    () => props.projects,
    () => {
      filter.contractId = undefined
      filter.status = undefined
      filter.keyword = ''
      page.value = 1
    }
  )
</script>
<style scoped lang="scss">
  .delivery-tab {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .delivery-filter {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
  }

  .filter-contract {
    width: 300px;
  }

  .filter-status {
    width: 140px;
  }

  .filter-keyword {
    width: 220px;
  }

  .filter-result {
    margin-left: auto;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .voided-tag {
    margin-left: 6px;
  }

  .delivery-pagination {
    justify-content: flex-end;
  }
</style>
