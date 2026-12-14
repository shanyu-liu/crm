<!-- 标书审核：审核人处理分配给本人的标书审核任务，填写格式/必填项校验结果并作出通过或驳回结论 -->
<template>
  <div class="doc-review">
    <!-- 视图 Tab：待本人审核为默认视图，全部审核记录供查询与回溯，切换即重置分页重新拉取 -->
    <ElTabs v-model="viewMode" class="view-tabs" @tab-change="handleSearch">
      <ElTabPane label="待本人审核" name="mine" />
      <ElTabPane label="全部审核记录" name="all" />
    </ElTabs>
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="关联招投标项目">
          <RemoteNameSelect
            v-model="filterForm.biddingName"
            :fetcher="searchBiddingNames"
            placeholder="请选择项目名称"
          />
        </ElFormItem>
        <ElFormItem label="标书名称">
          <ElInput v-model="filterForm.docName" placeholder="输入标书名称" clearable />
        </ElFormItem>
        <ElFormItem label="审核类型">
          <ElSelect
            v-model="filterForm.reviewType"
            fit-input-width
            filterable
            placeholder="全部"
            clearable
            style="width: 140px"
          >
            <ElOption v-for="t in BID_REVIEW_TYPES" :key="t" :label="t" :value="t" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="审核状态">
          <ElSelect
            v-model="filterForm.reviewStatus"
            fit-input-width
            filterable
            placeholder="全部"
            clearable
            style="width: 140px"
          >
            <ElOption v-for="s in BID_DOC_REVIEW_STATUS" :key="s" :label="s" :value="s" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="申请人">
          <RemotePersonSelect v-model="filterForm.applicantId" placeholder="请选择申请人" />
        </ElFormItem>
        <ElFormItem label="提交时间">
          <ElDatePicker
            v-model="dateRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
          />
        </ElFormItem>
      </FilterBar>
    </ElCard>
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <ElButton :icon="Document" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
      </div>
      <div class="table-container">
        <DynamicTable
          menu="bidding"
          sub-page="bidding_doc_review"
          sub-module="review_list_column"
          :data="tableData"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          height="100%"
          :empty-text="viewMode === 'mine' ? '暂无待本人审核的标书' : '暂无审核记录'"
          :action-width="300"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 关联招投标项目：点击就地打开该项目详情抽屉，不跳转招投标列表。
               编号列不作跳转锚点，按纯文本渲染（走引擎默认，无需插槽） -->
          <template #col:biddingName="{ row }">
            <ElButton
              v-if="row.biddingId != null"
              link
              type="primary"
              @click="viewBidding(row as BidDocReview)"
              >{{ row.biddingName || '查看项目' }}</ElButton
            >
            <span v-else>-</span>
          </template>
          <!-- 审核状态：在途 warning / 已通过 success / 已驳回 danger / 已撤回 info -->
          <template #col:reviewStatus="{ row }">
            <ApprovalStatusBadge :status="row.reviewStatus" />
          </template>
          <!-- 两个校验状态：通过 success / 不通过 danger / 未校验 info -->
          <template #col:formatCheckStatus="{ row }">
            <ElTag :type="checkTagType(row.formatCheckStatus)" size="small" disable-transitions>
              {{ row.formatCheckStatus || '未校验' }}
            </ElTag>
          </template>
          <template #col:requiredCheckStatus="{ row }">
            <ElTag :type="checkTagType(row.requiredCheckStatus)" size="small" disable-transitions>
              {{ row.requiredCheckStatus || '未校验' }}
            </ElTag>
          </template>
          <template #actions="{ row }">
            <ElButton link type="primary" @click="openHandle(row as BidDocReview)">{{
              isMyActiveNode(row as BidDocReview) ? '审核' : '查看'
            }}</ElButton>
            <ElButton
              v-if="canResubmit(row as BidDocReview)"
              link
              type="primary"
              @click="handleResubmit(row as BidDocReview)"
              >重新发起</ElButton
            >
            <ElButton
              v-if="canWithdraw(row as BidDocReview)"
              link
              type="primary"
              @click="handleWithdraw(row as BidDocReview)"
              >撤回</ElButton
            >
            <AuditLogButton
              entity-type="bidDocReview"
              :entity-id="(row as BidDocReview).biddingId"
            />
          </template>
        </DynamicTable>
      </div>
      <div class="pagination-wrap">
        <ElPagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :total="pagination.total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="fetchList"
          @size-change="handleSizeChange"
        />
      </div>
    </ElCard>
    <!-- 审核处理抽屉：当前节点审核人可填写校验结果并作结论，其他人只读查看 -->
    <ReviewHandleDrawer
      v-model:open="handleVisible"
      :review="currentReview"
      :current-user-id="currentUserId"
      @success="fetchList"
    />
    <!-- 招投标项目详情抽屉：点编号就地查看所属项目，不跳转招投标列表 -->
    <BiddingDetail v-model:open="biddingDetailVisible" :bidding-id="biddingDetailId" />
  </div>
</template>
<script setup lang="ts">
  import { ref, reactive, computed, onMounted } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Document } from '@element-plus/icons-vue'
  import {
    getDocReviewList,
    withdrawReview,
    resubmitReview,
    BID_DOC_REVIEW_STATUS,
    type BidDocReview
  } from '@/api/bidDocument'
  import FilterBar from '@/components/FilterBar/index.vue'
  import RemoteNameSelect from '@/components/business/RemoteNameSelect/index.vue'
  import RemotePersonSelect from '@/components/business/RemotePersonSelect/index.vue'
  import { searchBiddingNames } from '@/components/business/RemoteNameSelect/sources'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import { useExcelExport } from '@/composables/useExcelExport'
  import { useUserStore } from '@/store/modules/user'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import ReviewHandleDrawer from '@/views/bidding/list/components/ReviewHandleDrawer.vue'
  import BiddingDetail from '@/views/bidding/list/components/BiddingDetail.vue'
  import { listToExportColumns } from '@/components/DynamicForm/exportColumns'
  import { reviewExportFormatters } from './constants'
  import { fetchAllPages } from '@/utils/http/pagination'

  defineOptions({ name: 'BiddingDocReview' })

  /** 审核类型可选值（与 Mock 种子及新增审核时的取值一致） */
  const BID_REVIEW_TYPES = ['内部审核', '专家评审', '合规审核']

  // 当前登录人：判定「待本人审核」与节点处理权限（真实后端从会话解析，不信任前端）
  const userStore = useUserStore()
  const currentUserId = computed(() => userStore.info.id ?? null)

  const viewMode = ref<'mine' | 'all'>('mine')
  const loading = ref(false)
  const tableData = ref<BidDocReview[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    biddingName: '',
    docName: '',
    reviewType: '',
    reviewStatus: '',
    // 申请人存人员档案编号（D83），未选为 null
    applicantId: null as number | null
  })
  const dateRange = ref<[string, string] | null>(null)

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('bidding-doc-review')

  // 列表已加载的列：导出列由此派生，与列表字段/顺序一致
  const listColumns = ref<PlacementFieldItem[]>([])

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }

  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  // 统一构造查询入参：供列表与导出共用，避免两处各写一份导致导出拿全量
  function buildQuery() {
    return {
      biddingName: filterForm.biddingName || undefined,
      docName: filterForm.docName || undefined,
      reviewType: filterForm.reviewType || undefined,
      reviewStatus: filterForm.reviewStatus || undefined,
      applicantId: filterForm.applicantId ?? undefined,
      startTime: dateRange.value?.[0] || undefined,
      endTime: dateRange.value?.[1] || undefined,
      // 待本人审核：按登录人 ID 过滤激活节点审核人
      pendingMine: viewMode.value === 'mine' ? 1 : undefined,
      operatorId: currentUserId.value ?? undefined
    }
  }

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getDocReviewList({
        ...buildQuery(),
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取标书审核列表失败')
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
      biddingName: '',
      docName: '',
      reviewType: '',
      reviewStatus: '',
      applicantId: null
    })
    dateRange.value = null
    handleSearch()
  }

  function handleSizeChange() {
    pagination.page = 1
    fetchList()
  }

  // 导出：与列表共用 buildQuery，按页翻取当前筛选下全量
  const { exporting, progressText, handleExport } = useExcelExport<BidDocReview>({
    fetchAll: () => fetchAllPages((p) => getDocReviewList({ ...buildQuery(), ...p })),
    // 主表列 = 列表当前显示的列（formatter 对齐本页插槽显示口径）
    columns: () =>
      listToExportColumns(listColumns.value, hiddenCodes.value, reviewExportFormatters),
    fileName: '标书审核',
    mainSheetName: '标书审核'
  })

  /** 校验状态配色：通过 success / 不通过 danger / 未校验 info */
  function checkTagType(status: string) {
    if (status === '通过') return 'success'
    if (status === '不通过') return 'danger'
    return 'info'
  }

  /** 在途判定：待审核（无人处理过）与审核中（已有节点通过）两态 */
  function isPending(row: BidDocReview) {
    return row.reviewStatus === '待审核' || row.reviewStatus === '审核中'
  }

  /** 登录人是否为本行激活节点审核人（决定操作列是「审核」还是「查看」） */
  function isMyActiveNode(row: BidDocReview) {
    return isPending(row) && row.currentReviewerId === currentUserId.value
  }

  /**
   * 重新发起：已结束（驳回/撤回）且为最新一轮才可整改后重投
   */
  function canResubmit(row: BidDocReview) {
    return (row.reviewStatus === '已驳回' || row.reviewStatus === '已撤回') && row.isLatestRound
  }

  /**
   * 撤回：仅申请人本人或管理员、且无任何节点已作出结论时可撤回
   * 申请人判定取服务端派生的 withdrawAllowed：登录账号编号与人员档案编号不同源，前端比编号会认错人
   */
  function canWithdraw(row: BidDocReview) {
    if (row.reviewStatus !== '待审核' || !row.withdrawAllowed) return false
    return (row.reviewFlow || []).every((n) => n.status === '待审核' || n.status === '未开始')
  }

  const handleVisible = ref(false)
  const currentReview = ref<BidDocReview | null>(null)
  const biddingDetailVisible = ref(false)
  const biddingDetailId = ref<number | null>(null)

  /** 点关联项目编号：就地打开该招投标项目详情 */
  function viewBidding(row: BidDocReview) {
    biddingDetailId.value = row.biddingId
    biddingDetailVisible.value = true
  }

  function openHandle(row: BidDocReview) {
    currentReview.value = row
    handleVisible.value = true
  }

  /** 撤回审核：整轮退回制作侧，节点全部重置，审核版本不递增 */
  async function handleWithdraw(row: BidDocReview) {
    try {
      await ElMessageBox.confirm(
        `确认撤回「${row.docName || row.biddingName}」的第 V${row.reviewVersion} 轮审核？撤回后需重新发起。`,
        '撤回审核',
        { type: 'warning' }
      )
    } catch {
      return
    }
    try {
      await withdrawReview({ id: row.id, operatorId: currentUserId.value as number })
      ElMessage.success('已撤回')
      fetchList()
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    }
  }

  /** 重新发起审核：新开一轮独立记录，审核版本 +1 */
  async function handleResubmit(row: BidDocReview) {
    try {
      await ElMessageBox.confirm(
        `确认对「${row.docName || row.biddingName}」重新发起审核？将新建第 V${row.reviewVersion + 1} 轮审核记录。`,
        '重新发起审核',
        { type: 'warning' }
      )
    } catch {
      return
    }
    try {
      await resubmitReview({ id: row.id, operatorId: currentUserId.value as number })
      ElMessage.success('已重新发起审核')
      fetchList()
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    }
  }

  onMounted(fetchList)
</script>
<style lang="scss" scoped>
  @use '@/assets/styles/mixin.scss' as *;

  .doc-review {
    @include listPageLayout;

    /* 视图 Tab：紧贴顶部，去除默认下边距（与其余列表页 Tab 一致） */
    .view-tabs {
      flex-shrink: 0;

      :deep(.el-tabs__header) {
        margin-bottom: 0;
      }
    }

    /* 表格工具栏：mixin 只含各列表页逐字相同的骨架，工具栏属页面差异部分须页面内自写 */
    .table-header {
      display: flex;
      flex-shrink: 0;
      gap: 12px;
      align-items: center;
      justify-content: flex-end;
      margin-bottom: 16px;
    }

    .pagination-wrap {
      display: flex;
      flex-shrink: 0;
      justify-content: flex-end;
      margin-top: 16px;
    }
  }
</style>
