<!-- 招投标列表页面：项目筛选、列表、增删改、详情 -->
<template>
  <div class="bidding-list">
    <!-- 状态 Tab：进行中(流程态/结果态) / 已作废(仅项目作废)，切换即重置分页并按状态拉取 -->
    <ElTabs v-model="activeTab" class="status-tabs" @tab-change="handleTabChange">
      <ElTabPane label="进行中" name="active" />
      <ElTabPane label="已作废" name="void" />
    </ElTabs>
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="项目名称">
          <ElInput v-model="filterForm.name" placeholder="输入项目名称" clearable />
        </ElFormItem>
        <ElFormItem label="招标单位">
          <ElInput v-model="filterForm.bidUnit" placeholder="输入招标单位" clearable />
        </ElFormItem>
        <ElFormItem label="投标负责人">
          <ElInput v-model="filterForm.ownerName" placeholder="输入投标负责人" clearable />
        </ElFormItem>
        <ElFormItem label="投标状态">
          <ElSelect fit-input-width filterable v-model="filterForm.status" placeholder="请选择" clearable>
            <ElOption
              v-for="s in filterStatusOptions"
              :key="s.value"
              :label="s.label"
              :value="s.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="立项方式">
          <ElSelect fit-input-width filterable v-model="filterForm.createType" placeholder="请选择" clearable>
            <ElOption label="商机转化" value="商机转化" />
            <ElOption label="独立新建" value="独立新建" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="投标截止时间">
          <ElDatePicker
            v-model="filterForm.deadlineRange"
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
        <ElButton :icon="Download" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
        <!-- 新增仅进行中 Tab 可用，作废 Tab 为归档只读视图 -->
        <ElButton v-if="activeTab === 'active'" type="primary" :icon="Plus" @click="handleAdd"
          >新增招投标</ElButton
        >
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
      </div>

      <div class="table-container">
        <!-- 配置驱动列表：列/顺序/表头/列宽均来自「招投标列表-列表列」编排，实时同步 -->
        <DynamicTable
          menu="bidding"
          sub-page="bidding_list"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :tag-maps="listTagMaps"
          :hidden-codes="hiddenCodes"
          :action-width="310"
          height="100%"
          empty-text="暂无招投标项目数据"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- name 列：可点跳招投标详情（链接非配置可表达，走列插槽逃生舱） -->
          <template #col:name="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Bidding)">{{
              row.name
            }}</ElButton>
          </template>
          <!-- budget 列：0 也视为空显示「-」（业务特殊逻辑，区别于引擎 amount 的 0→"0"） -->
          <template #col:budget="{ row }">{{
            row.budget ? row.budget.toLocaleString() : '-'
          }}</template>
          <!-- bidDeadline 列：距截止≤3天时橙色高亮 -->
          <template #col:bidDeadline="{ row }">
            <span :class="{ 'warning-text': isDeadlineNear(row.bidDeadline) }">{{
              row.bidDeadline
            }}</span>
          </template>
          <!-- 尾部操作列：详情/调整状态(仅流程态)/操作日志，不参与编排 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Bidding)">详情</ElButton>
            <!-- 调整状态：仅进行中 Tab 且流程态（待审核/已立项/编标中/标书审核中/标书定稿等）显示，结果态经「开标结果」登记变更 -->
            <ElButton
              v-if="activeTab === 'active' && canAdjustStatus(row as Bidding)"
              link
              type="warning"
              @click="openStatusDialog(row as Bidding)"
              >调整状态</ElButton
            >
            <AuditLogButton entity-type="bidding" :entity-id="(row as Bidding).id" />
            <!-- 作废 Tab：恢复项目至作废前状态 -->
            <ElButton
              v-if="activeTab === 'void'"
              link
              type="success"
              @click="handleRestore(row as Bidding)"
              >恢复</ElButton
            >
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

    <!-- 新增弹窗（商机转化立项时携带预填数据） -->
    <BiddingForm
      v-model:open="formVisible"
      :prefill="biddingPrefill"
      @success="handleFormSuccess"
      @closed="handleFormClosed"
    />
    <!-- 详情抽屉 -->
    <BiddingDetail v-model:open="detailVisible" :bidding-id="currentId" @refresh="fetchList" />


    <!-- 调整状态弹窗：仅流程态项目可用 -->
    <AdjustStatusDialog v-model:open="statusVisible" :bidding="statusRow" @success="fetchList" />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted, computed } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Download } from '@element-plus/icons-vue'
  import { getBiddingList, restoreBidding, type Bidding } from '@/api/bidding'
  import FilterBar from '@/components/FilterBar/index.vue'
  import { useBiddingExport } from './exportConfig'
  import { getOpportunityDetail } from '@/api/opportunity'
  import BiddingForm from './components/BiddingForm.vue'
  import BiddingDetail from './components/BiddingDetail.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import AdjustStatusDialog from './components/AdjustStatusDialog.vue'
  import { STATUS_OPTIONS, statusTagMap, SUBMITTED_STATUSES, type BiddingStatus } from './constants'

  defineOptions({ name: 'BiddingList' })

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const { checkList, syncColumns, reset: resetColumns } = useDynamicColumnSettings('bidding-list')

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[]) {
    syncColumns(columns)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  // tag 列配色映射：投标状态标签沿用页面既有色彩规则，注入 DynamicTable 渲染带色标签
  const listTagMaps = {
    status: statusTagMap
  }

  const loading = ref(false)
  const tableData = ref<Bidding[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    name: '',
    bidUnit: '',
    ownerName: '',
    status: undefined as string | undefined,
    createType: '',
    deadlineRange: undefined as [string, string] | undefined
  })
  // 状态 Tab：active=进行中（流程态+结果态），void=已作废（仅项目作废）
  const activeTab = ref<'active' | 'void'>('active')
  // 状态筛选下拉选项：始终排除「项目作废」（作废项目专由「已作废」Tab 承载），
  // 防止用户在进行中 Tab 手选该状态绕过 Tab 隔离拉取作废项目
  const filterStatusOptions = computed(() =>
    STATUS_OPTIONS.filter((s) => s.value !== '项目作废')
  )

  const route = useRoute()
  const router = useRouter()
  const formVisible = ref(false)
  const detailVisible = ref(false)
  const currentId = ref<number | null>(null)
  // 商机转化立项预填数据：由待办跳转携带 opportunityId 时加载
  interface BiddingPrefill {
    opportunityId: number
    name?: string
    budget?: number | null
    /** 从来源商机带出的行业线 */
    industryLine?: string
    /** 来源商机名称：用于表单内「来源商机」只读区块展示 */
    opportunityName?: string
  }
  const biddingPrefill = ref<BiddingPrefill | null>(null)

  /** 判断距投标截止时间是否≤3天 */
  function isDeadlineNear(deadline: string) {
    if (!deadline) return false
    const diff = new Date(deadline).getTime() - Date.now()
    return diff > 0 && diff <= 3 * 24 * 3600 * 1000
  }

  async function fetchList() {
    loading.value = true
    try {
      // 作废 Tab 固定按「项目作废」拉取；进行中 Tab 沿用筛选状态（mock 默认排除项目作废）
      const { data } = await getBiddingList({
        name: filterForm.name || undefined,
        bidUnit: filterForm.bidUnit || undefined,
        ownerName: filterForm.ownerName || undefined,
        status: activeTab.value === 'void' ? '项目作废' : filterForm.status,
        createType: filterForm.createType || undefined,
        bidDeadlineStart: filterForm.deadlineRange?.[0] || undefined,
        bidDeadlineEnd: filterForm.deadlineRange?.[1] || undefined,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取招投标项目失败')
    } finally {
      loading.value = false
    }
  }

  // 导出：主体列跟随「招投标详情/基本信息」编排增删，前后固定系统列，配置见 exportConfig.ts；
  // 一对多明细（招标文件/竞对/评审/质疑）各成一个 Sheet，通过项目编号+名称关联主表
  const { exporting, progressText, handleExport, loadExportColumns } = useBiddingExport(
    filterForm,
    () => activeTab.value === 'void'
  )

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, {
      name: '',
      bidUnit: '',
      ownerName: '',
      status: undefined,
      createType: '',
      deadlineRange: undefined
    })
    handleSearch()
  }

  // 切换状态 Tab：清空筛选状态并回到首页重新拉取
  function handleTabChange() {
    filterForm.status = undefined
    pagination.page = 1
    fetchList()
  }

  // 恢复作废项目：二次确认后还原至作废前状态
  async function handleRestore(row: Bidding) {
    try {
      await ElMessageBox.confirm(
        `确认恢复项目「${row.name}」？将还原为作废前的状态。`,
        '恢复确认',
        { type: 'warning', confirmButtonText: '确认恢复', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    try {
      await restoreBidding(row.id)
      ElMessage.success('已恢复项目')
      fetchList()
    } catch (error: any) {
      ElMessage.error(error.message || '恢复项目失败')
    }
  }

  function handleAdd() {
    // 手动新增：清空预填，走独立新建
    biddingPrefill.value = null
    formVisible.value = true
  }

  /**
   * 从商机转化立项：按 opportunityId 拉取商机详情，预填新建表单并打开弹窗
   * @param opportunityId 来源商机 ID（由待办跳转 query 携带）
   */
  async function openConvertForm(opportunityId: number) {
    // 注意：此处仅原型 mock 直接信任 URL query 的 opportunityId。真实后端 POST /admin/crm/bidding/add
    // （携带 opportunityId 时）必须从会话/Token 校验当前登录人是否为该商机的投标负责人，防止越权代建。
    try {
      const { data } = await getOpportunityDetail(opportunityId)
      if (!data) {
        ElMessage.error('来源商机不存在')
        return
      }
      biddingPrefill.value = {
        opportunityId,
        name: data.name,
        budget: data.budget,
        // 行业线从来源商机带出，招投标表单可再手动调整
        industryLine: data.industryLine || '',
        opportunityName: data.name
      }
      formVisible.value = true
    } catch (error: any) {
      ElMessage.error(error.message || '加载来源商机失败')
    }
  }

  /** 新建成功后刷新列表 */
  function handleFormSuccess() {
    fetchList()
  }

  /** 弹窗关闭后（无论提交或取消）清除商机转化立项的预填与 URL query，避免刷新重复弹出 */
  function handleFormClosed() {
    if (biddingPrefill.value) {
      biddingPrefill.value = null
      if (route.query.opportunityId) router.replace({ query: {} })
    }
  }

  function handleViewDetail(row: Bidding) {
    currentId.value = row.id
    detailVisible.value = true
  }


  // 调整状态：仅流程态（未进入已投标及之后终态）项目可手动切换，结果态经开标结果登记变更
  // 弹窗提交逻辑在 AdjustStatusDialog 组件内，父组件仅负责按钮显示与打开
  const statusVisible = ref(false)
  const statusRow = ref<Bidding | null>(null)

  /** 是否允许手动调整状态：未进入已投标及之后阶段才可调整 */
  function canAdjustStatus(row: Bidding) {
    // 已投标及之后结果态、以及已作废态均不可手动调整（作废项目只能走恢复流程）
    return row.status !== '项目作废' && !SUBMITTED_STATUSES.includes(row.status as BiddingStatus)
  }

  function openStatusDialog(row: Bidding) {
    statusRow.value = row
    statusVisible.value = true
  }

  onMounted(() => {
    fetchList()
    // 拉取配置驱动的导出主体列（跟随基本信息编排）
    loadExportColumns()
    // 待办跳转携带 opportunityId 时，自动打开商机转化立项表单
    const oppId = Number(route.query.opportunityId)
    if (oppId) openConvertForm(oppId)
    // 支持从线索详情等外部页面携带 detailId 跳转，自动打开对应招投标项目详情
    const detailId = Number(route.query.detailId)
    if (detailId) {
      currentId.value = detailId
      detailVisible.value = true
      // 消费后清除 query，避免刷新页面重复弹出详情
      router.replace({ query: {} })
    }
  })
</script>

<style lang="scss" scoped>
  .bidding-list {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;

    // 状态 Tab：紧贴顶部，去除默认下边距
    .status-tabs {
      flex-shrink: 0;

      :deep(.el-tabs__header) {
        margin-bottom: 0;
      }
    }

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

      .warning-text {
        color: var(--el-color-warning);
        font-weight: 600;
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
