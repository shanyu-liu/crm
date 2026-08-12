<!-- 待分配线索页：展示自动分配未命中地域规则的线索，由管理员手动分配负责人 -->
<template>
  <div class="clue-pending">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <ElForm :model="filterForm" :inline="true" class="filter-form">
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.customerName" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem label="线索来源">
          <ElSelect v-model="filterForm.sourceType" placeholder="请选择" clearable>
            <ElOption
              v-for="opt in CLUE_SOURCE_TYPE_OPTIONS"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem>
          <ElButton type="primary" :icon="Search" @click="handleSearch">搜索</ElButton>
          <ElButton @click="handleReset">重置</ElButton>
        </ElFormItem>
      </ElForm>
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
          height="100%"
          empty-text="暂无待分配线索"
          selection
          :action-width="210"
          @selection-change="handleSelectionChange"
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
          <!-- 操作列 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Clue)">详情</ElButton>
            <ElButton link type="success" @click="openAssign(row as Clue)">分配</ElButton>
            <ElButton link type="primary" @click="openHistory(row as Clue)">操作日志</ElButton>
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

    <!-- 分配负责人弹窗（单条/批量共用） -->
    <ElDialog
      v-model="assignVisible"
      :title="isBatch ? '批量分配负责人' : '分配负责人'"
      width="420px"
      append-to-body
    >
      <ElForm label-width="90px">
        <ElFormItem :label="isBatch ? '已选线索' : '客户名称'">
          <span class="assign-clue-name">{{
            isBatch ? `共 ${selectedRows.length} 条线索` : assignTarget?.customerName
          }}</span>
        </ElFormItem>
        <ElFormItem label="负责人" required>
          <ElSelect v-model="assignOwnerId" filterable placeholder="请选择负责人" style="width: 100%">
            <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
          </ElSelect>
          <!-- 命中地域规则时提示：已按规则预填，仍可改成其他人 -->
          <p v-if="!isBatch && recommendedByRule" class="assign-tip">已按地域规则推荐，可修改</p>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="assignVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="assigning" @click="handleAssign">确认分配</ElButton>
      </template>
    </ElDialog>

    <!-- 线索详情抽屉 -->
    <ClueDetailDrawer v-model:open="detailVisible" :clue-id="currentId" @converted="fetchList" />
    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer v-model:open="historyVisible" entity-type="clue" :entity-id="historyId" />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Search, Download } from '@element-plus/icons-vue'
  import {
    getCluePendingList,
    assignClue,
    batchAssignClue,
    formatClueRegion,
    sourceTypeMap,
    CLUE_SOURCE_TYPE_OPTIONS,
    type Clue
  } from '@/api/clue'
  import { getAssignConfig, type AssignConfig } from '@/api/opportunity'
  import { getUserList } from '@/api/organization'
  import { useClueDerivedExport } from '../list/exportConfig'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ClueDetailDrawer from '../list/components/ClueDetailDrawer.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'

  defineOptions({ name: 'CluePendingAssign' })

  interface UserOption {
    id: number
    name: string
  }

  const loading = ref(false)
  const tableData = ref<Clue[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    customerName: '',
    sourceType: undefined as number | undefined
  })
  const userOptions = ref<UserOption[]>([])

  // 详情抽屉
  const detailVisible = ref(false)
  const currentId = ref<number | null>(null)
  // 操作日志抽屉状态
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)
  function openHistory(row: Clue) {
    historyId.value = row.id
    historyVisible.value = true
  }

  // 表格多选
  const tableRef = ref()
  const selectedRows = ref<Clue[]>([])

  // 分配弹窗（单条/批量共用，isBatch 区分）
  const assignVisible = ref(false)
  const assigning = ref(false)
  const assignTarget = ref<Clue | null>(null)
  const assignOwnerId = ref<number | undefined>(undefined)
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

  /** 拉取待分配线索列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getCluePendingList({
        customerName: filterForm.customerName || undefined,
        sourceType: filterForm.sourceType,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取待分配线索失败')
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
        page: 1,
        pageSize: 99999
      })
      return data?.list || []
    },
    fileName: '待分配线索',
    createTimeLabel: '创建时间'
  })

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, { customerName: '', sourceType: undefined })
    handleSearch()
  }

  /** 查看线索详情 */
  function handleViewDetail(row: Clue) {
    currentId.value = row.id
    detailVisible.value = true
  }

  /** 打开单条分配弹窗（按地域规则预填推荐负责人，管理员可修改） */
  function openAssign(row: Clue) {
    isBatch.value = false
    assignTarget.value = row
    const recommended = recommendOwnerByRegion(row.regionPath)
    assignOwnerId.value = recommended ?? undefined
    recommendedByRule.value = recommended != null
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
    assignOwnerId.value = undefined
    recommendedByRule.value = false
    assignVisible.value = true
  }

  /** 确认分配（单条/批量共用） */
  async function handleAssign() {
    if (!assignOwnerId.value) {
      ElMessage.warning('请选择负责人')
      return
    }
    const owner = userOptions.value.find((u) => u.id === assignOwnerId.value)
    try {
      assigning.value = true
      if (isBatch.value) {
        const ids = selectedRows.value.map((r) => r.id)
        await batchAssignClue(ids, assignOwnerId.value, owner?.name || '')
        ElMessage.success(`已分配 ${ids.length} 条线索`)
      } else {
        if (!assignTarget.value) return
        await assignClue(assignTarget.value.id, assignOwnerId.value, owner?.name || '')
        ElMessage.success('分配成功')
      }
      assignVisible.value = false
      // 分配成功后清空勾选态，避免旧行对象残留导致重复分配
      tableRef.value?.clearSelection()
      selectedRows.value = []
      fetchList()
    } catch (error: any) {
      ElMessage.error(error.message || '分配失败')
    } finally {
      assigning.value = false
    }
  }

  onMounted(() => {
    loadUsers()
    loadAssignConfig()
    fetchList()
    loadExportColumns()
  })
</script>

<style lang="scss" scoped>
  .clue-pending {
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

      .filter-form {
        @include responsiveFilterForm();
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
        gap: 12px;

        // flex 容器下清除 Element 相邻按钮默认 margin，间距统一由 gap 控制
        :deep(.el-button + .el-button) {
          margin-left: 0;
        }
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

    .assign-clue-name {
      color: var(--el-text-color-primary);
      font-weight: 500;
    }

    // 地域规则推荐提示
    .assign-tip {
      margin: 4px 0 0;
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }
  }
</style>
