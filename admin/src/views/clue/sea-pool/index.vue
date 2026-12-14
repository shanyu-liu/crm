<!-- 线索公海池页面：审核有效且无主的线索，供市场人员认领 -->
<template>
  <div class="clue-sea-pool">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="线索编号">
          <ElInput v-model="filterForm.code" placeholder="输入线索编号" clearable />
        </ElFormItem>
        <ElFormItem label="所属客户">
          <CustomerNameSelect v-model="filterForm.customerUnitName" />
        </ElFormItem>
        <ElFormItem label="联系人姓名"
          ><ElInput v-model="filterForm.contactName" placeholder="输入联系人姓名" clearable
        /></ElFormItem>
        <ElFormItem label="联系人电话"
          ><ElInput v-model="filterForm.contactPhone" placeholder="输入联系人电话" clearable
        /></ElFormItem>
        <ElFormItem label="联系人地址"
          ><ElInput v-model="filterForm.contactAddress" placeholder="输入联系人地址" clearable
        /></ElFormItem>
        <ElFormItem label="线索来源">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.sourceType"
            placeholder="请选择"
            clearable
          >
            <ElOption
              v-for="opt in CLUE_SOURCE_TYPE_OPTIONS"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="所在区域">
          <!-- 与线索录入、区域市场人员映射共用省市字典；可只选到省 -->
          <ElCascader
            v-model="filterForm.regionPath"
            :options="CHINA_REGIONS"
            :props="{ checkStrictly: true }"
            placeholder="请选择省份/城市"
            clearable
            filterable
          />
        </ElFormItem>
        <ElFormItem label="创建人">
          <ElSelect
            fit-input-width
            v-model="filterForm.creatorName"
            placeholder="请选择"
            clearable
            filterable
          >
            <ElOption v-for="n in creatorOptions" :key="n" :label="n" :value="n" />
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
            clearable
          />
        </ElFormItem>
      </FilterBar>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-toolbar">
        <!-- 工具栏按钮按 clue:sea-pool:* 按钮权限显隐 -->
        <ElButton
          v-if="hasAuth('clue:sea-pool:export')"
          :icon="Download"
          :loading="exporting"
          @click="handleExport"
          >{{ exporting && progressText ? progressText : '导出 Excel' }}</ElButton
        >
        <ColumnSettings
          v-if="hasAuth('clue:sea-pool:field-config')"
          v-model="checkList"
          @reset="resetColumns"
        />
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列由「线索公海/列表列」编排决定；customerUnitName链接/地区派生走插槽 -->
        <DynamicTable
          menu="clue"
          sub-page="clue_sea"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :tag-maps="listTagMaps"
          :hidden-codes="hiddenCodes"
          height="100%"
          empty-text="暂无公海线索数据"
          :action-width="200"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 客户单位：有详情权限时为链接跳详情，否则纯文本 -->
          <template #col:customerUnitName="{ row }">
            <ElButton
              v-if="hasAuth('clue:sea-pool:detail')"
              link
              type="primary"
              @click="handleViewDetail(row as Clue)"
              >{{ row.customerUnitName || '-' }}</ElButton
            >
            <span v-else>{{ row.customerUnitName || '-' }}</span>
          </template>
          <!-- 地区：regionPath 数组 → 省市文本 -->
          <template #col:regionPath="{ row }">{{ formatClueRegion(row.regionPath) }}</template>
          <!-- 线索来源：按 sourceType 枚举展示（爬虫统一显示"爬虫线索"） -->
          <template #col:source="{ row }">{{ sourceTypeMap[row.sourceType] || '-' }}</template>
          <!-- 操作列：行内按钮全无权限时不提供插槽，整列隐藏 -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton
              v-if="hasAuth('clue:sea-pool:detail')"
              link
              type="primary"
              @click="handleViewDetail(row as Clue)"
              >详情</ElButton
            >
            <ElButton
              v-if="hasAuth('clue:sea-pool:claim')"
              link
              type="success"
              @click="handleClaim(row as Clue)"
              >认领</ElButton
            >
            <AuditLogButton
              v-if="hasAuth('clue:sea-pool:audit-log')"
              entity-type="clue"
              :entity-id="(row as Clue).id"
            />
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

    <!-- 线索详情抽屉 -->
    <ClueDetailDrawer v-model:open="detailVisible" :clue-id="currentId" @converted="refreshPool" />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, onActivated } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Download } from '@element-plus/icons-vue'
  import {
    getClueSeaPoolList,
    getClueCreatorOptions,
    claimClue,
    formatClueRegion,
    sourceTypeMap,
    CLUE_SOURCE_TYPE_OPTIONS,
    clueValidStatusMap,
    clueAssignStatusMap,
    clueAuditStatusMap,
    type Clue
  } from '@/api/clue'
  import { gradeTagMap } from '@/api/customer'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { CHINA_REGIONS } from '@/utils/constants/chinaRegion'
  import { useVisibleUserOptions } from '@/composables/useVisibleUserOptions'
  import { useClueDerivedExport } from '../list/exportConfig'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import CustomerNameSelect from '@/components/business/CustomerNameSelect/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import ClueDetailDrawer from '../list/components/ClueDetailDrawer.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'ClueSeaPool' })

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const { checkList, syncColumns, reset: resetColumns } = useDynamicColumnSettings('clue-sea-pool')

  // 按钮权限：超管恒有全部权限，其余按登录人角色授权的 clue:sea-pool:* 判定
  const { hasAuth } = useAuth()

  /** 行内是否至少有一个按钮有权限；全无时不提供操作列插槽，整列隐藏 */
  const hasAnyRowAction = computed(() =>
    ['detail', 'claim', 'audit-log'].some((a) => hasAuth(`clue:sea-pool:${a}`))
  )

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
    customerGrade: gradeTagMap,
    validStatus: clueValidStatusMap,
    assignStatus: clueAssignStatusMap,
    auditStatus: clueAuditStatusMap
  }

  const loading = ref(false)
  const tableData = ref<Clue[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    code: '',
    customerUnitName: '',
    contactName: '',
    contactPhone: '',
    contactAddress: '',
    sourceType: undefined as number | undefined,
    // 所在区域省市路径（可只选到省，空数组不限）
    regionPath: [] as string[],
    // 创建人名称（含「系统爬虫」「系统」等非人员账户）
    creatorName: undefined as string | undefined,
    // 创建时间范围 [起, 止]，YYYY-MM-DD（与列表「创建时间」列同口径）
    dateRange: undefined as [string, string] | undefined
  })
  // 创建人筛选原始选项（公海口径：有效无主线索去重）
  const allCreatorOptions = ref<string[]>([])
  // 创建人筛选可选项：超管为全部，其余只保留本人及所有层级下属（与线索列表同一套可见人员规则）
  const { loadVisibleUsers, filterVisibleNames } = useVisibleUserOptions()
  const creatorOptions = computed(() => filterVisibleNames(allCreatorOptions.value))

  // 详情抽屉
  const detailVisible = ref(false)
  const currentId = ref<number | null>(null)

  /** 拉取公海线索列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getClueSeaPoolList({
        code: filterForm.code || undefined,
        customerUnitName: filterForm.customerUnitName || undefined,
        contactName: filterForm.contactName || undefined,
        contactPhone: filterForm.contactPhone || undefined,
        contactAddress: filterForm.contactAddress || undefined,
        sourceType: filterForm.sourceType,
        regionPath: filterForm.regionPath?.length ? filterForm.regionPath : undefined,
        creatorName: filterForm.creatorName || undefined,
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取公海线索失败')
    } finally {
      loading.value = false
    }
  }

  // 导出：主表列与列表列一模一样（字段/顺序/表头/显隐），复用线索模块统一导出工厂
  const { exporting, progressText, handleExport } = useClueDerivedExport({
    fetchAll: () =>
      fetchAllPages((p) =>
        getClueSeaPoolList({
          code: filterForm.code || undefined,
          customerUnitName: filterForm.customerUnitName || undefined,
          contactName: filterForm.contactName || undefined,
          contactPhone: filterForm.contactPhone || undefined,
          contactAddress: filterForm.contactAddress || undefined,
          sourceType: filterForm.sourceType,
          regionPath: filterForm.regionPath?.length ? filterForm.regionPath : undefined,
          creatorName: filterForm.creatorName || undefined,
          startTime: filterForm.dateRange?.[0],
          endTime: filterForm.dateRange?.[1],
          ...p
        })
      ),
    fileName: '线索公海池',
    source: { listColumns, hiddenCodes, tagMaps: listTagMaps }
  })

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, {
      code: '',
      customerUnitName: '',
      contactName: '',
      contactPhone: '',
      contactAddress: '',
      sourceType: undefined,
      regionPath: [],
      creatorName: undefined,
      dateRange: undefined
    })
    handleSearch()
  }

  /** 加载创建人筛选下拉选项（公海口径：有效无主线索去重；失败静默留空） */
  async function loadCreators() {
    try {
      const { data } = await getClueCreatorOptions('sea')
      allCreatorOptions.value = Array.isArray(data) ? data : []
    } catch {
      allCreatorOptions.value = []
    }
  }

  /** 查看线索详情 */
  function handleViewDetail(row: Clue) {
    currentId.value = row.id
    detailVisible.value = true
  }

  /** 认领公海线索 */
  async function handleClaim(row: Clue) {
    try {
      await ElMessageBox.confirm(`确认认领线索「${row.customerUnitName || '-'}」吗？`, '提示', {
        type: 'warning'
      })
      await claimClue(row.id)
      ElMessage.success('认领成功')
      refreshPool()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '认领失败')
    }
  }

  /** 公海线索增减后同时刷新列表与创建人下拉（3.5.3.4-3：认领、转化会移出线索，选项须随之更新） */
  function refreshPool() {
    loadCreators()
    fetchList()
  }

  // 本页 keepAlive：释放发生在其他页面，回到本页时不会重新挂载；onActivated 首次挂载与每次激活都会触发
  onActivated(() => {
    loadVisibleUsers()
    refreshPool()
  })
</script>

<style lang="scss" scoped>
  .clue-sea-pool {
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

      .table-toolbar {
        margin-bottom: 12px;
        flex-shrink: 0;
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
