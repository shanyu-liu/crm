<!-- 公海池页面：公海商机筛选、列表、认领 -->
<template>
  <div class="sea-pool">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="商机编号">
          <ElInput v-model="filterForm.code" placeholder="输入商机编号" clearable />
        </ElFormItem>
        <ElFormItem label="商机名称">
          <ElInput v-model="filterForm.name" placeholder="输入商机名称" clearable />
        </ElFormItem>
        <ElFormItem label="所属客户">
          <ElInput v-model="filterForm.customerName" placeholder="输入所属客户" clearable />
        </ElFormItem>
        <ElFormItem label="商机来源">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.source"
            placeholder="请选择"
            clearable
          >
            <ElOption
              v-for="s in SOURCE_OPTIONS"
              :key="s.value"
              :label="s.label"
              :value="s.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="商机等级">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.leadLevel"
            placeholder="请选择"
            clearable
          >
            <ElOption
              v-for="l in LEAD_LEVEL_OPTIONS"
              :key="l.value"
              :label="l.label"
              :value="l.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="创建时间">
          <ElDatePicker
            v-model="filterForm.dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
          />
        </ElFormItem>
      </FilterBar>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <ElButton :icon="Document" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列由「商机公海/列表列」编排决定；name/source映射/convertStatus/leadLevel/relatedTenderUrl/businessTypes/budget(0→-)走插槽 -->
        <DynamicTable
          menu="opportunity"
          sub-page="opportunity_sea"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :tag-maps="listTagMaps"
          :hidden-codes="hiddenCodes"
          height="100%"
          empty-text="暂无公海商机数据"
          :action-width="210"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 商机名称：链接跳详情 -->
          <template #col:name="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Opportunity)">{{
              row.name
            }}</ElButton>
          </template>
          <!-- 商机来源：sourceMap 映射 -->
          <template #col:source="{ row }">{{ sourceMap[row.source] || '-' }}</template>
          <!-- 转化状态：码值映射为文案并带色标签（与商机列表同源） -->
          <template #col:convertStatus="{ row }">
            <ElTag
              v-if="row.convertStatus"
              class="business-status-tag"
              :style="
                getBusinessStatusTagStyle(
                  businessStatusTagColor(convertStatusMap[row.convertStatus])
                )
              "
              size="small"
              disable-transitions
            >
              {{ convertStatusMap[row.convertStatus] || '-' }}
            </ElTag>
            <span v-else>-</span>
          </template>
          <!-- 商机等级：有值且命中映射才渲染带色标签，否则纯文本「-」（与商机列表同源） -->
          <template #col:leadLevel="{ row }">
            <ElTag
              v-if="row.leadLevel && leadLevelTagMap[row.leadLevel]"
              class="business-status-tag"
              :type="leadLevelTagMap[row.leadLevel].tagType"
              :style="
                getBusinessStatusTagStyle(
                  businessStatusTagColor(leadLevelTagMap[row.leadLevel].label)
                )
              "
              size="small"
              disable-transitions
            >
              {{ leadLevelTagMap[row.leadLevel].label }}
            </ElTag>
            <span v-else>-</span>
          </template>
          <!-- 招投标项目：展示立项后的项目名称，不显示原始公告链接（与商机列表同源） -->
          <template #col:relatedTenderUrl="{ row }">{{ row.biddingName || '-' }}</template>
          <!-- 项目类型：多值枚举拼接为文案 -->
          <template #col:businessTypes="{ row }">{{
            mapMultiLabels(BUSINESS_TYPE_OPTIONS, row.businessTypes)
          }}</template>
          <!-- 商机金额：0 视作未填显示 '-'（保留原逻辑） -->
          <template #col:budget="{ row }">{{
            row.budget ? row.budget.toLocaleString() : '-'
          }}</template>
          <!-- 操作列 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Opportunity)"
              >详情</ElButton
            >
            <ElButton link type="success" @click="handleClaim(row as Opportunity)">认领</ElButton>
            <AuditLogButton entity-type="opportunity" :entity-id="(row as Opportunity).id" />
          </template>
        </DynamicTable>
      </div>

      <div class="pagination-container">
        <ElPagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :total="pagination.total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="fetchList"
          @current-change="fetchList"
        />
      </div>
    </ElCard>

    <!-- 线索详情抽屉（只读） -->
    <SeaPoolDetailDrawer v-model:open="detailVisible" :detail="currentRow" />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, onMounted } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Document } from '@element-plus/icons-vue'
  import {
    getSeaPoolList,
    claimOpportunity,
    SOURCE_OPTIONS,
    LEAD_LEVEL_OPTIONS,
    sourceMap,
    stageTagMap,
    leadLevelTagMap,
    assignStatusMap,
    convertStatusMap,
    mapMultiLabels,
    BUSINESS_TYPE_OPTIONS,
    type Opportunity
  } from '@/api/opportunity'
  import { businessStatusTagColor, getBusinessStatusTagStyle } from '@/utils/businessStatusTag'
  import { useSeaPoolExport } from './exportConfig'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import SeaPoolDetailDrawer from './components/SeaPoolDetailDrawer.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'

  defineOptions({ name: 'OpportunitySeaPool' })

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('opportunity-sea-pool')

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }
  // 列表已加载的列（含候选列），导出主表列由此派生
  const listColumns = ref<PlacementFieldItem[]>([])

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  // tag 列配色映射：三项均为候选列（本位置未编排，由「字段配置」勾出），无映射会显示码值
  const listTagMaps = {
    stage: stageTagMap,
    leadLevel: leadLevelTagMap,
    assignStatus: assignStatusMap
  }

  const loading = ref(false)
  const tableData = ref<Opportunity[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    code: '',
    name: '',
    customerName: '',
    source: undefined as number | undefined,
    leadLevel: undefined as string | undefined,
    // 创建时间范围 [开始, 结束]，YYYY-MM-DD
    dateRange: undefined as [string, string] | undefined
  })

  // 线索详情抽屉：列表已返回完整商机数据，直接展示当前行，无需额外请求
  const detailVisible = ref(false)
  const currentRow = ref<Opportunity | null>(null)

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getSeaPoolList({
        code: filterForm.code || undefined,
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        source: filterForm.source,
        leadLevel: filterForm.leadLevel,
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取公海商机失败')
    } finally {
      loading.value = false
    }
  }

  // 导出：主表列与列表列一模一样（字段/顺序/表头/显隐）+ 跟进记录子明细
  const { exporting, progressText, handleExport } = useSeaPoolExport(filterForm, {
    listColumns,
    hiddenCodes,
    tagMaps: listTagMaps,
    slotCodes: [
      'source',
      'convertStatus',
      'leadLevel',
      'businessTypes',
      'relatedTenderUrl',
      'attachments',
      'budget'
    ]
  })

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, {
      code: '',
      name: '',
      customerName: '',
      source: undefined,
      leadLevel: undefined,
      dateRange: undefined
    })
    handleSearch()
  }

  /** 查看线索详情 */
  function handleViewDetail(row: Opportunity) {
    currentRow.value = row
    detailVisible.value = true
  }

  async function handleClaim(row: Opportunity) {
    try {
      await ElMessageBox.confirm(`确认认领商机"${row.name}"吗？认领后将成为您的商机`, '提示', {
        type: 'warning'
      })
      await claimOpportunity(row.id)
      ElMessage.success('认领成功')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '认领失败')
    }
  }

  onMounted(() => {
    fetchList()
  })
</script>

<style lang="scss" scoped>
  .sea-pool {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;

    .filter-card {
      flex-shrink: 0;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;

      :deep(.el-card__body) {
        padding: 12px 20px;
      }
    }

    .table-card {
      flex: 1;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      flex-direction: column;

      :deep(.el-card__body) {
        padding: 20px;
        height: 100%;
        display: flex;
        flex-direction: column;
      }

      .table-header {
        flex-shrink: 0;
        margin-bottom: 16px;
        display: flex;
        justify-content: flex-end;
        align-items: center;
        gap: 12px;
      }

      .table-container {
        flex: 1;
        overflow: hidden;
      }

      .pagination-container {
        display: flex;
        justify-content: flex-end;
        margin-top: 16px;
        flex-shrink: 0;
      }
    }
  }
</style>
