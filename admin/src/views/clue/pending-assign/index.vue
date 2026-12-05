<!-- 线索分配页：展示全量参与分配的线索（含已分配），由管理员统一调整负责人；支持按分配状态筛选 -->
<template>
  <div class="clue-pending">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="线索编号">
          <ElInput v-model="filterForm.code" placeholder="输入线索编号" clearable />
        </ElFormItem>
        <ElFormItem label="所属客户">
          <ElInput v-model="filterForm.customerUnitName" placeholder="输入所属客户" clearable />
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
        <ElFormItem label="负责人">
          <ElSelect
            fit-input-width
            v-model="filterForm.ownerId"
            placeholder="请选择"
            clearable
            filterable
          >
            <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
          </ElSelect>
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
        <ElFormItem label="分配状态">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.assignStatus"
            placeholder="请选择"
            clearable
          >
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
        <ElButton :icon="Download" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
        <ElButton type="primary" :disabled="selectedRows.length === 0" @click="openBatchAssign">
          批量分配{{ selectedRows.length ? `（${selectedRows.length}）` : '' }}
        </ElButton>
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列由「待分配线索/列表列」编排决定；多选走引擎selection，customerUnitName链接/地区派生走插槽 -->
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
          :action-width="230"
          @selection-change="handleSelectionChange"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 客户单位：链接跳详情 -->
          <template #col:customerUnitName="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Clue)">{{
              row.customerUnitName || '-'
            }}</ElButton>
          </template>
          <!-- 地区：regionPath 数组 → 省市文本 -->
          <template #col:regionPath="{ row }">{{ formatClueRegion(row.regionPath) }}</template>
          <!-- 线索来源：按 sourceType 枚举展示（爬虫统一显示"爬虫线索"） -->
          <template #col:source="{ row }">{{ sourceTypeMap[row.sourceType] || '-' }}</template>
          <!-- 关联来源：合同到期→合同编号/名称，投标未中标→项目编号/名称，可点击跳转对应详情 -->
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
          <!-- 转化状态：与线索主列表统一展示审批与转化结果 -->
          <template #col:convertStatus="{ row }">
            <ElTag
              v-if="clueConvertStateOf(row as Clue)"
              size="small"
              :type="clueConvertStateOf(row as Clue)!.tagType"
              class="business-status-tag"
              :style="
                getBusinessStatusTagStyle(
                  businessStatusTagColor(clueConvertStateOf(row as Clue)!.label)
                )
              "
              disable-transitions
              >{{ clueConvertStateOf(row as Clue)!.label }}</ElTag
            >
            <ElTag
              v-else
              class="business-status-tag"
              :style="getBusinessStatusTagStyle(businessStatusTagColor('未转化'))"
              size="small"
              type="info"
              disable-transitions
              >未转化</ElTag
            >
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
      :target-name="assignTarget?.customerUnitName || '-'"
      :selected-ids="selectedRows.map((r) => r.id)"
      :user-options="assignUserOptions"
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
  import { businessStatusTagColor, getBusinessStatusTagStyle } from '@/utils/businessStatusTag'
  import { useRouter } from 'vue-router'
  import { ElMessage } from 'element-plus'
  import { Download } from '@element-plus/icons-vue'
  import {
    getCluePendingList,
    formatClueRegion,
    sourceTypeMap,
    CLUE_SOURCE_TYPE_OPTIONS,
    CLUE_ASSIGN_STATUS_OPTIONS,
    getClueCreatorOptions,
    clueAssignStatusMap,
    clueAuditStatusMap,
    clueValidStatusMap,
    clueConvertStateOf,
    recommendClueOwner,
    type Clue
  } from '@/api/clue'
  import { gradeTagMap } from '@/api/customer'
  import { getUserList } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { formatRefLabel } from '@/utils/businessCode'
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
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('clue-pending-assign')

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }
  // 列表已加载的列（含候选列），导出主表列由此派生
  const listColumns = ref<PlacementFieldItem[]>([])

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
    code: '',
    customerUnitName: '',
    contactName: '',
    contactPhone: '',
    contactAddress: '',
    sourceType: undefined as number | undefined,
    // 不设有效性筛选：分配列表服务端固定排除作废线索，选「无效」恒为空、选「有效」等于不选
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
    customerGrade: gradeTagMap,
    assignStatus: clueAssignStatusMap,
    validStatus: clueValidStatusMap,
    // auditStatus 为候选列（本列表未编排，由「字段配置」勾出），无映射会显示码值
    auditStatus: clueAuditStatusMap
  }

  const router = useRouter()

  /** 关联来源列展示文本：仅合同到期(3)/投标未中标(4)有溯源，其余来源类型无关联可展示 */
  function formatSourceRef(row: Clue) {
    if (row.sourceType !== 3 && row.sourceType !== 4) return '-'
    return formatRefLabel(
      { id: row.sourceRefId, code: row.sourceRefCode, name: row.sourceRefName },
      row.sourceType === 3 ? '合同' : '项目'
    )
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

  // 分配抽屉的负责人下拉：只列启用人员（筛选栏的负责人下拉仍含停用人员，便于按历史负责人查询）
  const assignUserOptions = ref<UserOption[]>([])

  /** 表格多选变化（引擎回传泛型行，转回 Clue） */
  function handleSelectionChange(rows: Record<string, unknown>[]) {
    selectedRows.value = rows as unknown as Clue[]
  }

  /** 加载负责人下拉选项 */
  async function loadUsers() {
    try {
      const list = await fetchAllPages((p) => getUserList(p))
      userOptions.value = list.map((u: any) => ({ id: u.id, name: u.name }))
      assignUserOptions.value = list
        .filter((u: any) => Number(u.status) === 1)
        .map((u: any) => ({ id: u.id, name: u.name }))
    } catch {
      userOptions.value = []
      assignUserOptions.value = []
    }
  }

  /** 加载创建人筛选下拉选项（去重，含「系统爬虫」「系统」等非人员账户；失败静默留空） */
  async function loadCreatorOptions() {
    try {
      // 取分配页口径：含待分配线索的创建人，默认口径只算已分配会漏掉这部分
      const { data } = await getClueCreatorOptions('pending')
      creatorOptions.value = data || []
    } catch {
      creatorOptions.value = []
    }
  }

  /**
   * 按分配规则推荐负责人：服务端调用与自动分配同一个匹配函数（取最精确的一行、跳过停用人员），
   * 爬虫线索与其余线索统一走线索分配规则。失败或未命中返回 null，不阻断手动分配
   * @param id 线索 ID
   */
  async function fetchRecommendedOwner(id: number): Promise<number | null> {
    try {
      const { data } = await recommendClueOwner(id)
      return data?.ownerId ?? null
    } catch {
      return null
    }
  }

  /** 拉取线索分配列表（全量含已分配，可按分配状态筛选） */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getCluePendingList({
        code: filterForm.code || undefined,
        customerUnitName: filterForm.customerUnitName || undefined,
        contactName: filterForm.contactName || undefined,
        contactPhone: filterForm.contactPhone || undefined,
        contactAddress: filterForm.contactAddress || undefined,
        sourceType: filterForm.sourceType,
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

  // 导出：主表列与列表列一模一样（字段/顺序/表头/显隐），复用线索模块统一导出工厂
  const { exporting, progressText, handleExport } = useClueDerivedExport({
    fetchAll: () =>
      fetchAllPages((p) =>
        getCluePendingList({
          code: filterForm.code || undefined,
          customerUnitName: filterForm.customerUnitName || undefined,
          contactName: filterForm.contactName || undefined,
          contactPhone: filterForm.contactPhone || undefined,
          contactAddress: filterForm.contactAddress || undefined,
          sourceType: filterForm.sourceType,
          ownerId: filterForm.ownerId,
          creatorName: filterForm.creatorName,
          assignStatus: filterForm.assignStatus,
          startTime: filterForm.createTimeRange?.[0],
          endTime: filterForm.createTimeRange?.[1],
          ...p
        })
      ),
    fileName: '线索分配',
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
  async function openAssign(row: Clue) {
    isBatch.value = false
    assignTarget.value = row
    if (row.assignStatus === 2 && row.ownerId != null) {
      defaultOwnerId.value = row.ownerId
      recommendedByRule.value = false
    } else {
      const recommended = await fetchRecommendedOwner(row.id)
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
    fetchList()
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
