<!-- 线索分配页：展示全量参与分配的线索（含已分配），由管理员统一调整负责人；支持按分配状态筛选 -->
<template>
  <div class="clue-pending">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.customerName" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem label="线索来源">
          <ElSelect fit-input-width filterable v-model="filterForm.sourceType" placeholder="请选择" clearable>
            <ElOption
              v-for="opt in CLUE_SOURCE_TYPE_OPTIONS"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="有效性">
          <ElSelect fit-input-width filterable v-model="filterForm.validStatus" placeholder="请选择" clearable>
            <ElOption
              v-for="opt in CLUE_VALID_STATUS_OPTIONS"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="负责人">
          <ElSelect fit-input-width v-model="filterForm.ownerId" placeholder="请选择" clearable filterable>
            <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="创建人">
          <ElSelect fit-input-width v-model="filterForm.creatorName" placeholder="请选择" clearable filterable>
            <ElOption v-for="n in creatorOptions" :key="n" :label="n" :value="n" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="分配状态">
          <ElSelect fit-input-width filterable v-model="filterForm.assignStatus" placeholder="请选择" clearable>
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
            v-model="filterForm.createTimeRange"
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
        <ElButton type="primary" :disabled="selectedRows.length === 0" @click="openBatchAssign">
          批量分配{{ selectedRows.length ? `（${selectedRows.length}）` : '' }}
        </ElButton>
        <ElButton :icon="Download" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列由「待分配线索/列表列」编排决定；多选走引擎selection，customerName链接/地区派生走插槽 -->
        <DynamicTable
          ref="tableRef"
          menu="clue"
          sub-page="clue_pending"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          :tag-maps="listTagMaps"
          height="100%"
          empty-text="暂无线索"
          selection
          :action-width="210"
          @selection-change="handleSelectionChange"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 客户名称：链接跳详情 -->
          <template #col:customerName="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Clue)">{{
              row.customerName
            }}</ElButton>
          </template>
          <!-- 地区：regionPath 数组 → 省市文本 -->
          <template #col:regionPath="{ row }">{{ formatClueRegion(row.regionPath) }}</template>
          <!-- 线索来源：按 sourceType 枚举展示（爬虫统一显示"爬虫线索"） -->
          <template #col:source="{ row }">{{ sourceTypeMap[row.sourceType] || '-' }}</template>
          <!-- 关联来源：合同到期→合同ID/名称，投标未中标→项目ID/名称，可点击跳转对应详情 -->
          <template #col:sourceRef="{ row }">
            <ElButton
              v-if="(row.sourceType === 3 || row.sourceType === 4) && row.sourceRefId"
              link
              type="primary"
              @click="handleViewSourceRef(row as Clue)"
              >{{ formatSourceRef(row as Clue) }}</ElButton
            >
            <span v-else>-</span>
          </template>
          <!-- 转化状态：converted 布尔派生 -->
          <template #col:converted="{ row }">
            <ElTag v-if="row.converted" size="small" type="success" disable-transitions
              >已转商机</ElTag
            >
            <span v-else>-</span>
          </template>
          <!-- 操作列 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Clue)">详情</ElButton>
            <ElButton link type="success" @click="openAssign(row as Clue)">{{
              (row as Clue).assignStatus === 2 ? '调整负责人' : '分配'
            }}</ElButton>
            <AuditLogButton entity-type="clue" :entity-id="(row as Clue).id" />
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

    <!-- 分配负责人抽屉（单条/批量共用，提交逻辑在 ClueAssignDrawer 内） -->
    <ClueAssignDrawer
      v-model="assignVisible"
      :is-batch="isBatch"
      :target-id="assignTarget?.id ?? null"
      :target-name="assignTarget?.customerName"
      :selected-ids="selectedRows.map((r) => r.id)"
      :user-options="userOptions"
      :recommended-by-rule="recommendedByRule"
      :default-owner-id="defaultOwnerId"
      @success="handleAssigned"
    />

    <!-- 线索详情抽屉 -->
    <ClueDetailDrawer v-model:open="detailVisible" :clue-id="currentId" @converted="fetchList" />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, onMounted } from 'vue'
  import { useRouter } from 'vue-router'
  import { ElMessage } from 'element-plus'
  import { Download } from '@element-plus/icons-vue'
  import {
    getCluePendingList,
    formatClueRegion,
    sourceTypeMap,
    CLUE_SOURCE_TYPE_OPTIONS,
    CLUE_ASSIGN_STATUS_OPTIONS,
    CLUE_VALID_STATUS_OPTIONS,
    getClueCreatorOptions,
    clueAssignStatusMap,
    clueValidStatusMap,
    type Clue
  } from '@/api/clue'
  import { getAssignConfig, type AssignConfig } from '@/api/opportunity'
  import { getUserList } from '@/api/organization'
  import { useClueDerivedExport } from '../list/exportConfig'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import ClueDetailDrawer from '../list/components/ClueDetailDrawer.vue'
  import ClueAssignDrawer from './components/ClueAssignDrawer.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'

  defineOptions({ name: 'CluePendingAssign' })

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const { checkList, syncColumns, reset: resetColumns } = useDynamicColumnSettings('clue-pending-assign')

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[]) {
    syncColumns(columns)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  interface UserOption {
    id: number
    name: string
  }

  const loading = ref(false)
  const tableData = ref<Clue[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    customerName: '',
    sourceType: undefined as number | undefined,
    // 有效性状态：1有效 2无效
    validStatus: undefined as number | undefined,
    // 负责人
    ownerId: undefined as number | undefined,
    // 创建人名称（含「系统爬虫」「系统」等非人员账户）
    creatorName: undefined as string | undefined,
    // 分配状态筛选：1待分配 2已分配（不选则全量）
    assignStatus: undefined as number | undefined,
    // 创建时间范围 [起, 止]，daterange 组件绑定
    createTimeRange: undefined as [string, string] | undefined
  })
  const userOptions = ref<UserOption[]>([])
  // 创建人筛选下拉选项（含「系统爬虫」「系统」等非人员账户）
  const creatorOptions = ref<string[]>([])

  // 配置驱动表格标签配色：分配状态(assignStatus)、有效性(validStatus)列走 tagMaps
  const listTagMaps = {
    assignStatus: clueAssignStatusMap,
    validStatus: clueValidStatusMap
  }

  const router = useRouter()

  /** 关联来源列展示文本：合同到期→合同名，投标未中标→项目名，统一带 ID（名称 #ID），无名称时仅显示 ID */
  function formatSourceRef(row: Clue) {
    const prefix = row.sourceType === 3 ? '合同' : '项目'
    if (row.sourceType !== 3 && row.sourceType !== 4) return '-'
    if (!row.sourceRefId) return '-'
    return row.sourceRefName
      ? `${row.sourceRefName}（#${row.sourceRefId}）`
      : `${prefix}#${row.sourceRefId}`
  }

  /** 点击关联来源跳转：合同到期→合同列表、投标未中标→招投标列表，带 detailId 自动打开对应详情 */
  function handleViewSourceRef(row: Clue) {
    if (!row.sourceRefId) return
    const routeName = row.sourceType === 3 ? 'ContractList' : 'BiddingList'
    router.push({ name: routeName, query: { detailId: String(row.sourceRefId) } })
  }

  // 详情抽屉
  const detailVisible = ref(false)
  const currentId = ref<number | null>(null)

  // 表格多选
  const tableRef = ref()
  const selectedRows = ref<Clue[]>([])

  // 分配弹窗（单条/批量共用，isBatch 区分）
  const assignVisible = ref(false)
  const assignTarget = ref<Clue | null>(null)
  // 打开抽屉时预填的负责人（已分配回填 / 地域规则推荐 / 批量置空）
  const defaultOwnerId = ref<number | undefined>(undefined)
  const isBatch = ref(false)
  // 当前单条分配是否命中地域规则推荐（命中时弹窗提示「可修改」）
  const recommendedByRule = ref(false)

  // 全局分配规则配置（商机与线索共用），用于单条手动分配时按地域推荐负责人
  const assignConfig = ref<AssignConfig | null>(null)

  /** 表格多选变化（引擎回传泛型行，转回 Clue） */
  function handleSelectionChange(rows: Record<string, unknown>[]) {
    selectedRows.value = rows as unknown as Clue[]
  }

  /** 加载负责人下拉选项 */
  async function loadUsers() {
    try {
      const { data } = await getUserList({ page: 1, pageSize: 100 })
      userOptions.value = (data?.list || []).map((u: any) => ({ id: u.id, name: u.name }))
    } catch {
      userOptions.value = []
    }
  }

  /** 加载创建人筛选下拉选项（去重，含「系统爬虫」「系统」等非人员账户；失败静默留空） */
  async function loadCreatorOptions() {
    try {
      const { data } = await getClueCreatorOptions()
      creatorOptions.value = data || []
    } catch {
      creatorOptions.value = []
    }
  }

  /** 加载全局分配规则配置（失败静默，仅影响推荐能力，不阻断手动分配） */
  async function loadAssignConfig() {
    try {
      const { data } = await getAssignConfig()
      assignConfig.value = data || null
    } catch {
      assignConfig.value = null
    }
  }

  /**
   * 按线索地域用分配规则推荐负责人（与自动分配同一前缀匹配口径）
   * 仅在规则启用且为「按地域」时生效；命中返回该地域配置的首个人员 ID，否则 null。
   * 前端推荐取首个即可，不做轮流计数（轮流由自动分配落库时处理）。
   * @param regionPath 线索地区路径
   */
  function recommendOwnerByRegion(regionPath?: string[]): number | null {
    const cfg = assignConfig.value
    if (!cfg || !cfg.enabled || cfg.ruleType !== 2) return null
    const region = Array.isArray(regionPath) ? regionPath : []
    if (!region.length) return null
    for (const rule of cfg.regionAssignments || []) {
      const rulePaths = rule.regionPaths || []
      if (rulePaths.length === 0 || !rule.userIds || rule.userIds.length === 0) continue
      // 该行配置的任一地域路径是 region 的前缀即命中（省级规则命中该省任意市）
      for (const rulePath of rulePaths) {
        if (!rulePath || rulePath.length === 0) continue
        const isPrefix =
          rulePath.length <= region.length && rulePath.every((v, i) => v === region[i])
        if (isPrefix) return Number(rule.userIds[0])
      }
    }
    return null
  }

  /** 拉取线索分配列表（全量含已分配，可按分配状态筛选） */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getCluePendingList({
        customerName: filterForm.customerName || undefined,
        sourceType: filterForm.sourceType,
        validStatus: filterForm.validStatus,
        ownerId: filterForm.ownerId,
        creatorName: filterForm.creatorName,
        assignStatus: filterForm.assignStatus,
        startTime: filterForm.createTimeRange?.[0],
        endTime: filterForm.createTimeRange?.[1],
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取线索分配列表失败')
    } finally {
      loading.value = false
    }
  }

  // 导出配置驱动：主体列随字段编排动态变化，复用线索模块统一导出工厂
  const { exporting, progressText, handleExport, loadExportColumns } = useClueDerivedExport({
    fetchAll: async () => {
      const { data } = await getCluePendingList({
        customerName: filterForm.customerName || undefined,
        sourceType: filterForm.sourceType,
        validStatus: filterForm.validStatus,
        ownerId: filterForm.ownerId,
        creatorName: filterForm.creatorName,
        assignStatus: filterForm.assignStatus,
        startTime: filterForm.createTimeRange?.[0],
        endTime: filterForm.createTimeRange?.[1],
        page: 1,
        pageSize: 99999
      })
      return data?.list || []
    },
    fileName: '线索分配',
    createTimeLabel: '创建时间'
  })

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, {
      customerName: '',
      sourceType: undefined,
      validStatus: undefined,
      ownerId: undefined,
      creatorName: undefined,
      assignStatus: undefined,
      createTimeRange: undefined
    })
    handleSearch()
  }

  /** 查看线索详情 */
  function handleViewDetail(row: Clue) {
    currentId.value = row.id
    detailVisible.value = true
  }

  /**
   * 打开单条分配弹窗
   * 已分配记录：回填当前负责人便于调整（不再按地域推荐，尊重现有指派）；
   * 待分配记录：按地域规则预填推荐负责人，管理员可修改。
   */
  function openAssign(row: Clue) {
    isBatch.value = false
    assignTarget.value = row
    if (row.assignStatus === 2 && row.ownerId != null) {
      defaultOwnerId.value = row.ownerId
      recommendedByRule.value = false
    } else {
      const recommended = recommendOwnerByRegion(row.regionPath)
      defaultOwnerId.value = recommended ?? undefined
      recommendedByRule.value = recommended != null
    }
    assignVisible.value = true
  }

  /** 打开批量分配弹窗（多条不同地域，不做推荐预填） */
  function openBatchAssign() {
    if (selectedRows.value.length === 0) {
      ElMessage.warning('请先勾选待分配线索')
      return
    }
    isBatch.value = true
    assignTarget.value = null
    defaultOwnerId.value = undefined
    recommendedByRule.value = false
    assignVisible.value = true
  }

  /** 分配成功回调：清空勾选态（避免旧行对象残留导致重复分配）并刷新列表 */
  function handleAssigned() {
    tableRef.value?.clearSelection()
    selectedRows.value = []
    fetchList()
  }

  onMounted(() => {
    loadUsers()
    loadCreatorOptions()
    loadAssignConfig()
    fetchList()
    loadExportColumns()
  })
</script>

<style lang="scss" scoped>
  .clue-pending {
    @include listPageLayout;

    .table-card {
      .table-toolbar {
        margin-bottom: 12px;
        flex-shrink: 0;
        display: flex;
        justify-content: flex-end;
        gap: 12px;

        // flex 容器下清除 Element 相邻按钮默认 margin，间距统一由 gap 控制
        :deep(.el-button + .el-button) {
          margin-left: 0;
        }
      }
    }

  }
</style>
