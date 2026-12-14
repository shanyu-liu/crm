<!-- 商机分配页面：展示全量参与分配的商机（含已分配），由管理员统一调整负责人；支持按分配状态筛选 -->
<template>
  <div class="pending-assign">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <!-- 筛选项及负责人候选加载见 PendingAssignFilterFields；创建人候选为全部人员（含已停用） -->
        <PendingAssignFilterFields :form="filterForm" :creator-options="userOptions" />
      </FilterBar>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <!-- 批量操作栏 -->
      <div class="table-toolbar">
        <ElButton
          v-if="hasAuth('opportunity:pending-assign:export')"
          :icon="Download"
          :loading="exporting"
          @click="handleExport"
          >{{ exporting && progressText ? progressText : '导出 Excel' }}</ElButton
        >
        <ColumnSettings
          v-if="hasAuth('opportunity:pending-assign:field-config')"
          v-model="checkList"
          @reset="resetColumns"
        />
        <ElButton
          v-if="hasAuth('opportunity:pending-assign:batch-assign')"
          type="primary"
          :disabled="selectedRows.length === 0"
          @click="openBatchAssign"
        >
          批量分配{{ selectedRows.length ? `（${selectedRows.length}）` : '' }}
        </ElButton>
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列由「待分配商机/列表列」编排决定；多选走引擎 selection，name/地域/budget 走插槽 -->
        <DynamicTable
          ref="tableRef"
          menu="opportunity"
          sub-page="opportunity_pending"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          :tag-maps="listTagMaps"
          selection
          height="100%"
          empty-text="暂无商机"
          :action-width="230"
          @selection-change="handleSelectionChange"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 商机名称：有详情权限时为链接跳详情，否则纯文本 -->
          <template #col:name="{ row }">
            <ElButton
              v-if="hasAuth('opportunity:pending-assign:detail')"
              link
              type="primary"
              @click="handleViewDetail(row as Opportunity)"
              >{{ row.name }}</ElButton
            >
            <span v-else>{{ row.name }}</span>
          </template>
          <!-- 商机来源：枚举映射为文案（与商机列表同源） -->
          <template #col:source="{ row }">{{ sourceMap[row.source] || '-' }}</template>
          <!-- 商机等级：有值且命中映射才渲染带色标签，否则占位「-」 -->
          <template #col:leadLevel="{ row }">
            <ElTag
              v-if="row.leadLevel && leadLevelTagMap[row.leadLevel]"
              :type="leadLevelTagMap[row.leadLevel].tagType"
              size="small"
              disable-transitions
            >
              {{ leadLevelTagMap[row.leadLevel].label }}
            </ElTag>
            <span v-else>-</span>
          </template>
          <!-- 项目类型：多值枚举拼接为文案 -->
          <template #col:businessTypes="{ row }">{{
            mapMultiLabels(BUSINESS_TYPE_OPTIONS, row.businessTypes)
          }}</template>
          <!-- 商机金额：0 显示「0」，空值显示「-」，其余千分位 -->
          <template #col:budget="{ row }">{{
            row.budget != null ? row.budget.toLocaleString() : '-'
          }}</template>
          <!-- 下次跟进：逾期时红色高亮 -->
          <template #col:nextFollowTime="{ row }">
            <span :class="{ 'overdue-text': isOverdue(row.nextFollowTime) }">
              {{ row.nextFollowTime || '-' }}
            </span>
          </template>
          <!-- 操作列：行内按钮全部无权限时不提供插槽，整列隐藏 -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton
              v-if="hasAuth('opportunity:pending-assign:detail')"
              link
              type="primary"
              @click="handleViewDetail(row as Opportunity)"
              >详情</ElButton
            >
            <ElButton
              v-if="hasAuth('opportunity:pending-assign:assign')"
              link
              type="success"
              @click="openAssign(row as Opportunity)"
              >{{ (row as Opportunity).assignStatus === 2 ? '调整负责人' : '分配' }}</ElButton
            >
            <AuditLogButton
              v-if="hasAuth('opportunity:pending-assign:audit-log')"
              entity-type="opportunity"
              :entity-id="(row as Opportunity).id"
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
    <!-- 分配负责人抽屉（单条/批量共用） -->
    <OpportunityAssignDrawer
      v-model="assignVisible"
      :is-batch="isBatch"
      :target="assignTarget"
      :selected-rows="selectedRows"
      :user-options="activeUserOptions"
      :default-owner-id="assignDefaultOwnerId"
      @success="handleAssigned"
    />

    <!-- 商机详情抽屉 -->
    <OpportunityDetail v-model:open="detailVisible" :opportunity-id="currentId" />
  </div>
</template>
<script setup lang="ts">
  import { ref, reactive, computed, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Download } from '@element-plus/icons-vue'
  import {
    getPendingAssignList,
    assignStatusMap,
    sourceMap,
    leadLevelTagMap,
    stageTagMap,
    mapMultiLabels,
    BUSINESS_TYPE_OPTIONS,
    type Opportunity
  } from '@/api/opportunity'
  import { getUserList } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { usePendingAssignExport } from './exportConfig'
  import { buildPendingAssignQuery, createPendingAssignFilterForm } from './queryHelpers'
  import OpportunityAssignDrawer from './components/OpportunityAssignDrawer.vue'
  import PendingAssignFilterFields from './components/PendingAssignFilterFields.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import { useAuth } from '@/composables/useAuth'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import OpportunityDetail from '../list/components/OpportunityDetail.vue'

  defineOptions({ name: 'OpportunityPendingAssign' })

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('opportunity-pending-assign')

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
    /** 工号：同名人员按工号区分 */
    code?: string
    status?: number
  }

  const loading = ref(false)
  const tableData = ref<Opportunity[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive(createPendingAssignFilterForm())
  // 全部人员（含已停用）：创建人筛选直接使用；分配负责人候选只列启用人员
  const userOptions = ref<UserOption[]>([])
  const activeUserOptions = computed(() => userOptions.value.filter((u) => u.status === 1))

  // 按钮权限：超管恒有全部权限；行内按钮全部无权限时隐藏整个操作列
  const { hasAuth } = useAuth()
  const hasAnyRowAction = computed(() =>
    ['detail', 'assign', 'audit-log'].some((a) => hasAuth(`opportunity:pending-assign:${a}`))
  )

  // 配置驱动表格标签配色：商机状态(stage)、分配状态(assignStatus)列走 tagMaps
  // 注：leadLevel 有「空值占位 -」的条件渲染，仍走列插槽，此处仅供 stage / assignStatus 使用
  const listTagMaps = {
    stage: stageTagMap,
    assignStatus: assignStatusMap
  }

  /** 判断下次跟进时间是否逾期（与商机列表口径一致） */
  function isOverdue(time: string | null) {
    return !!time && new Date(time).getTime() < Date.now()
  }

  // 详情抽屉
  const detailVisible = ref(false)
  const currentId = ref<number | null>(null)

  // 表格多选
  const tableRef = ref()
  const selectedRows = ref<Opportunity[]>([])

  // 导出：主表列与列表列一模一样（字段/顺序/表头/显隐），按当前筛选拉全量
  const { exporting, progressText, handleExport } = usePendingAssignExport(filterForm, {
    listColumns,
    hiddenCodes,
    tagMaps: listTagMaps,
    slotCodes: ['source', 'leadLevel', 'businessTypes', 'attachments', 'budget']
  })

  // 分配抽屉（单条/批量共用，isBatch 区分）
  const assignVisible = ref(false)
  const assignTarget = ref<Opportunity | null>(null)
  const assignDefaultOwnerId = ref<number | undefined>(undefined)
  const isBatch = ref(false)

  /** 表格多选变化（DynamicTable 回传泛型行，断言为 Opportunity） */
  function handleSelectionChange(rows: Record<string, unknown>[]) {
    selectedRows.value = rows as unknown as Opportunity[]
  }

  /** 加载可分配的负责人选项 */
  async function loadUsers() {
    try {
      const list = await fetchAllPages((p) => getUserList(p))
      userOptions.value = list.map((u: any) => ({
        id: u.id,
        name: u.name,
        code: u.code || '',
        status: u.status
      }))
    } catch {
      userOptions.value = []
    }
  }

  /** 拉取商机分配列表（全量含已分配，可按分配状态筛选） */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getPendingAssignList({
        ...buildPendingAssignQuery(filterForm),
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取商机分配列表失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, createPendingAssignFilterForm())
    handleSearch()
  }

  /** 查看商机详情 */
  function handleViewDetail(row: Opportunity) {
    currentId.value = row.id
    detailVisible.value = true
  }

  /** 打开单条分配弹窗（不预填当前负责人：抽屉内只读显示原负责人，候选人排除当前负责人） */
  function openAssign(row: Opportunity) {
    isBatch.value = false
    assignTarget.value = row
    assignDefaultOwnerId.value = undefined
    assignVisible.value = true
  }

  /** 打开批量分配弹窗 */
  function openBatchAssign() {
    if (selectedRows.value.length === 0) {
      ElMessage.warning('请先勾选待分配商机')
      return
    }
    isBatch.value = true
    assignTarget.value = null
    assignDefaultOwnerId.value = undefined
    assignVisible.value = true
  }

  /** 分配已提交：清空勾选态，避免旧行对象残留导致重复分配，并刷新列表 */
  function handleAssigned() {
    tableRef.value?.clearSelection()
    selectedRows.value = []
    fetchList()
  }

  onMounted(() => {
    loadUsers()
    fetchList()
  })
</script>
<style lang="scss" scoped>
  .pending-assign {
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

    // 下次跟进逾期文字高亮（与商机列表口径一致）
    .overdue-text {
      color: var(--el-color-danger);
    }
  }
</style>
