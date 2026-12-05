<!-- 商机分配页面：展示全量参与分配的商机（含已分配），由管理员统一调整负责人；支持按分配状态筛选 -->
<template>
  <div class="pending-assign">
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
        <ElFormItem label="商机状态">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.stage"
            placeholder="请选择"
            clearable
          >
            <ElOption
              v-for="opt in STAGE_OPTIONS"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </ElSelect>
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
              v-for="opt in SOURCE_FILTER_OPTIONS"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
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
              v-for="opt in LEAD_LEVEL_OPTIONS"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="项目类型">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.businessType"
            placeholder="请选择"
            clearable
          >
            <ElOption
              v-for="opt in BUSINESS_TYPE_OPTIONS"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="创建人">
          <ElSelect
            fit-input-width
            v-model="filterForm.creatorId"
            placeholder="请选择"
            clearable
            filterable
          >
            <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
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
        <ElFormItem label="分配状态">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.assignStatus"
            placeholder="请选择"
            clearable
          >
            <ElOption
              v-for="opt in ASSIGN_STATUS_OPTIONS"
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
      <!-- 批量操作栏 -->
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
          <!-- 商机名称：链接跳详情 -->
          <template #col:name="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Opportunity)">{{
              row.name
            }}</ElButton>
          </template>
          <!-- 商机来源：枚举映射为文案（与商机列表同源） -->
          <template #col:source="{ row }">{{ sourceMap[row.source] || '-' }}</template>
          <!-- 线索等级：有值且命中映射才渲染带色标签，否则占位「-」 -->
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
          <!-- 商机金额：0 视作未填显示 '-'（保留原逻辑，非引擎 amount 的 "0"） -->
          <template #col:budget="{ row }">{{
            row.budget ? row.budget.toLocaleString() : '-'
          }}</template>
          <!-- 下次跟进：逾期时红色高亮 -->
          <template #col:nextFollowTime="{ row }">
            <span :class="{ 'overdue-text': isOverdue(row.nextFollowTime) }">
              {{ row.nextFollowTime || '-' }}
            </span>
          </template>
          <!-- 操作列 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Opportunity)"
              >详情</ElButton
            >
            <ElButton link type="success" @click="openAssign(row as Opportunity)">{{
              (row as Opportunity).assignStatus === 2 ? '调整负责人' : '分配'
            }}</ElButton>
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
    <!-- 分配负责人弹窗（单条/批量共用） -->
    <ElDrawer
      v-model="assignVisible"
      :title="isBatch ? '批量分配负责人' : '分配负责人'"
      size="1600px"
      append-to-body
    >
      <ElForm label-width="90px">
        <ElFormItem :label="isBatch ? '已选商机' : '商机名称'">
          <span class="assign-oppo-name">{{
            isBatch ? `共 ${selectedRows.length} 条商机` : assignTarget?.name
          }}</span>
        </ElFormItem>
        <ElFormItem label="负责人" required>
          <ElSelect
            fit-input-width
            v-model="assignOwnerId"
            filterable
            placeholder="请选择负责人"
            style="width: 100%"
          >
            <ElOption v-for="u in activeUserOptions" :key="u.id" :label="u.name" :value="u.id" />
          </ElSelect>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="assignVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="assigning" @click="handleAssign">确认分配</ElButton>
      </template>
    </ElDrawer>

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
    manualAssign,
    batchAssign,
    assignStatusMap,
    ASSIGN_STATUS_OPTIONS,
    sourceMap,
    leadLevelTagMap,
    stageTagMap,
    mapMultiLabels,
    BUSINESS_TYPE_OPTIONS,
    STAGE_OPTIONS,
    SOURCE_FILTER_OPTIONS,
    LEAD_LEVEL_OPTIONS,
    type Opportunity
  } from '@/api/opportunity'
  import { getUserList } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { usePendingAssignExport } from './exportConfig'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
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
    status?: number
  }

  const loading = ref(false)
  const tableData = ref<Opportunity[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    code: '',
    name: '',
    customerName: '',
    // 商机状态（stage 枚举）
    stage: undefined as number | undefined,
    // 商机来源（source 枚举）
    source: undefined as number | undefined,
    // 线索等级（A/B/C）
    leadLevel: undefined as string | undefined,
    // 项目类型（单值，命中商机 businessTypes 数组即匹配）
    businessType: undefined as number | undefined,
    creatorId: undefined as number | undefined,
    // 负责人
    ownerId: undefined as number | undefined,
    // 分配状态筛选：1待分配 2已分配（不选则全量）
    assignStatus: undefined as number | undefined,
    // 创建时间范围 [起, 止]，daterange 组件绑定
    createTimeRange: undefined as [string, string] | undefined
  })
  // 筛选用全部人员（含已停用，可查其名下历史商机）；分配负责人只列启用人员
  const userOptions = ref<UserOption[]>([])
  const activeUserOptions = computed(() => userOptions.value.filter((u) => u.status === 1))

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

  // 分配弹窗（单条/批量共用，isBatch 区分）
  const assignVisible = ref(false)
  const assigning = ref(false)
  const assignTarget = ref<Opportunity | null>(null)
  const assignOwnerId = ref<number | undefined>(undefined)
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
        code: filterForm.code || undefined,
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        stage: filterForm.stage,
        source: filterForm.source,
        leadLevel: filterForm.leadLevel,
        businessType: filterForm.businessType,
        creatorId: filterForm.creatorId,
        ownerId: filterForm.ownerId,
        assignStatus: filterForm.assignStatus,
        startTime: filterForm.createTimeRange?.[0],
        endTime: filterForm.createTimeRange?.[1],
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
    Object.assign(filterForm, {
      code: '',
      name: '',
      customerName: '',
      stage: undefined,
      source: undefined,
      leadLevel: undefined,
      businessType: undefined,
      creatorId: undefined,
      ownerId: undefined,
      assignStatus: undefined,
      createTimeRange: undefined
    })
    handleSearch()
  }

  /** 查看商机详情 */
  function handleViewDetail(row: Opportunity) {
    currentId.value = row.id
    detailVisible.value = true
  }

  /** 打开单条分配弹窗（已分配记录回填当前负责人，便于调整） */
  function openAssign(row: Opportunity) {
    isBatch.value = false
    assignTarget.value = row
    assignOwnerId.value = row.ownerId ?? undefined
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
    assignOwnerId.value = undefined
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
        // 按接口返回的实际成功条数提示：不存在、已作废、未过审的商机服务端会跳过
        const { data } = await batchAssign(ids, assignOwnerId.value, owner?.name || '')
        const done = Number(data) || 0
        const skipped = ids.length - done
        ElMessage.success(
          skipped > 0
            ? `已分配 ${done} 条商机，${skipped} 条未分配（商机不存在、已作废或未审核）`
            : `已分配 ${done} 条商机`
        )
      } else {
        if (!assignTarget.value) return
        await manualAssign(assignTarget.value.id, assignOwnerId.value, owner?.name || '')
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

    .assign-oppo-name {
      color: var(--el-text-color-primary);
      font-weight: 500;
    }
  }
</style>
