<!-- 投标费用管理页面：收纳全部招投标项目产生的费用，含费用申请与费用延期申请。
     单一列表页形态（不套页签）——页签只剩一个时是纯噪声 -->
<template>
  <div class="bidding-fee">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="feeFilter" @search="searchFees" @reset="resetFeeFilter">
        <ElFormItem label="费用申请ID">
          <ElInput v-model="feeFilter.code" placeholder="输入费用申请ID" clearable />
        </ElFormItem>
        <ElFormItem label="项目名称">
          <ElInput v-model="feeFilter.biddingName" placeholder="输入项目名称" clearable />
        </ElFormItem>
        <ElFormItem label="费用类型">
          <ElSelect
            fit-input-width
            filterable
            v-model="feeFilter.feeType"
            placeholder="全部"
            clearable
          >
            <ElOption v-for="t in FEE_TYPES" :key="t" :label="t" :value="t" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="费用申请状态">
          <ElSelect
            fit-input-width
            filterable
            v-model="feeFilter.applyStatus"
            placeholder="全部"
            clearable
          >
            <ElOption v-for="s in FEE_APPLY_STATUS_OPTIONS" :key="s" :label="s" :value="s" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="出款状态">
          <ElSelect
            fit-input-width
            filterable
            v-model="feeFilter.payoutStatus"
            placeholder="全部"
            clearable
          >
            <ElOption v-for="s in FEE_PAYOUT_STATUS_OPTIONS" :key="s" :label="s" :value="s" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="申请部门">
          <ElTreeSelect
            v-model="feeFilter.applyDeptId"
            :data="deptTree"
            :props="DEPT_PROPS"
            node-key="id"
            check-strictly
            filterable
            clearable
            placeholder="全部"
          />
        </ElFormItem>
        <ElFormItem label="发起人">
          <ElInput v-model="feeFilter.applicant" placeholder="输入发起人" clearable />
        </ElFormItem>
        <ElFormItem label="行业线">
          <ElSelect
            fit-input-width
            filterable
            v-model="feeFilter.industryLine"
            placeholder="全部"
            clearable
          >
            <ElOption v-for="t in OPPO_INDUSTRY_LINE_OPTIONS" :key="t" :label="t" :value="t" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="出款单位">
          <ElInput v-model="feeFilter.payerUnit" placeholder="输入出款单位" clearable />
        </ElFormItem>
        <ElFormItem label="收款账户">
          <ElInput v-model="feeFilter.payeeAccount" placeholder="输入收款帐户名" clearable />
        </ElFormItem>
        <ElFormItem label="是否作废">
          <ElSelect fit-input-width v-model="feeFilter.voidStatus" placeholder="全部" clearable>
            <ElOption label="否" value="正常" />
            <ElOption label="作废审批中" value="作废审批中" />
            <ElOption label="是" value="已作废" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="拆分类型">
          <ElSelect fit-input-width v-model="feeFilter.splitType" placeholder="全部" clearable>
            <ElOption v-for="t in FEE_SPLIT_TYPES" :key="t" :label="t" :value="t" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="申请时间">
          <ElDatePicker
            v-model="feeFilter.applyRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
          />
        </ElFormItem>
        <ElFormItem label="审核通过时间">
          <ElDatePicker
            v-model="feeFilter.approveRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
          />
        </ElFormItem>
        <ElFormItem label="预计回款时间">
          <ElDatePicker
            v-model="feeFilter.refundRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
          />
        </ElFormItem>
      </FilterBar>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <!-- 本页收纳全部招投标项目的费用：可直接发起申请（表单内选项目），
           也可在项目详情内发起（那里锁定当前项目），两个入口等价 -->
      <div class="table-header">
        <ElButton v-if="canViewBondReport" @click="openBondReport()">投标保证金超期汇总</ElButton>
        <ElButton v-if="canViewBondReport" @click="openBondReport(undefined, 'extension')"
          >履约保证金延期汇总</ElButton
        >
        <ElButton :icon="Document" :loading="feeExporting" @click="handleFeeExport">{{
          feeExporting && feeProgressText ? feeProgressText : '导出 Excel'
        }}</ElButton>
        <ColumnSettings v-model="feeCheckList" @reset="resetFeeColumns" />
        <ElButton type="primary" :icon="Plus" @click="openFeeApply">申请费用</ElButton>
      </div>

      <div class="table-container">
        <!-- 配置驱动费用表：列由「投标费用/费用列表列」编排决定；申请/出款状态与操作走插槽，金额走引擎千分位 -->
        <DynamicTable
          menu="bidding"
          sub-page="bidding_fee"
          sub-module="fee_list_column"
          :data="feeList"
          :data-loading="feeLoading"
          :hidden-codes="feeHiddenCodes"
          empty-text="暂无费用记录"
          :action-width="260"
          :header-tips="FEE_HEADER_TIPS"
          height="100%"
          @columns-loaded="onFeeColumnsLoaded"
        >
          <!-- 费用申请状态 / 出款状态：色由映射表决定，文案为原值，空值显示 - -->
          <template #col:applyStatus="{ row }">
            <ElTag
              v-if="row.applyStatus"
              :type="APPLY_STATUS_TAG[row.applyStatus as string] || 'info'"
              size="small"
              disable-transitions
              >{{ row.applyStatus }}</ElTag
            >
            <span v-else>-</span>
          </template>
          <template #col:payoutStatus="{ row }">
            <ElTag
              v-if="row.payoutStatus"
              :type="PAYOUT_STATUS_TAG[row.payoutStatus as string] || 'info'"
              size="small"
              disable-transitions
              >{{ row.payoutStatus }}</ElTag
            >
            <span v-else>-</span>
          </template>
          <template #col:voidStatus="{ row }">
            <VoidStatusTag :status="row.voidStatus as string" />
          </template>
          <!-- 拆分关系：拆出的费用指回源费用、源费用列出拆出的费用，点编号打开对应详情 -->
          <template #col:splitType="{ row }">
            <ElTag
              :type="SPLIT_TYPE_TAG[row.splitType as string] || 'info'"
              size="small"
              disable-transitions
              >{{ row.splitType || '未拆分' }}</ElTag
            >
          </template>
          <template #col:relatedFeeCodes="{ row }">
            <template v-if="(row as BiddingFee).relatedFees?.length">
              <ElButton
                v-for="r in (row as BiddingFee).relatedFees"
                :key="r.id"
                link
                type="primary"
                @click="openDetail(r.id)"
                >{{ r.code }}</ElButton
              >
            </template>
            <span v-else>-</span>
          </template>
          <!-- 费用申请ID：点击打开详情（含审批流程） -->
          <template #col:code="{ row }">
            <ElButton link type="primary" @click="openDetail((row as BiddingFee).id)">{{
              row.code
            }}</ElButton>
          </template>
          <!-- 操作列：操作项按截图收进下拉菜单（提交后表单锁定）；已作废只读留痕，日志始终可看 -->
          <template #actions="{ row }">
            <FeeRowActions
              :row="row as BiddingFee"
              @edit="editFee"
              @void-apply="openVoid($event, 'apply')"
              @void-approve="openVoid($event, 'approve')"
              @extend="openExtension"
              @overdue="openOverdue"
              @repay="openRepay"
              @transfer-cost="openTransfer"
              @changed="fetchFees"
            />
            <AuditLogButton entity-type="biddingFee" :entity-id="(row as BiddingFee).id" />
          </template>
        </DynamicTable>
      </div>

      <div class="pagination-container">
        <ElPagination
          v-model:current-page="feePage.page"
          v-model:page-size="feePage.pageSize"
          :total="feePage.total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next"
          @size-change="fetchFees"
          @current-change="fetchFees"
        />
      </div>
    </ElCard>

    <!-- 弹窗 -->
    <FeeForm v-model:open="feeFormVisible" :edit-data="currentFee" @success="onFeeSuccess" />
    <ExtensionDialog v-model:open="extVisible" :fee="currentFee" @success="onFeeSuccess" />
    <RepayDialog v-model:open="repayVisible" :fee="repayFee" @success="fetchFees" />
    <OverdueFeedbackDrawer v-model:open="overdueVisible" :fee="overdueFee" @success="fetchFees" />
    <BondOverdueReportDrawer
      v-if="canViewBondReport"
      v-model:open="bondReportVisible"
      :period="bondReportPeriod"
      :kind="bondReportKind"
    />
    <TransferCostDialog v-model:open="transferVisible" :fee="transferFee" @success="fetchFees" />
    <FeeDetailDrawer v-model:open="detailVisible" :fee-id="detailId" @changed="fetchFees" />
    <VoidApprovalDialog
      v-model="voidVisible"
      :mode="voidMode"
      target-type="fee"
      :target-id="voidTarget?.id ?? null"
      :target-label="voidTarget ? `${voidTarget.feeType}费用「${voidTarget.code}」` : ''"
      :reason="voidTarget?.voidReason"
      @success="fetchFees"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, onMounted, watch } from 'vue'
  import { useRoute } from 'vue-router'
  import { ElMessage } from 'element-plus'
  import { Plus, Document } from '@element-plus/icons-vue'
  import {
    getFeeList,
    FEE_TYPE_OPTIONS as FEE_TYPES,
    FEE_APPLY_STATUS_OPTIONS,
    FEE_PAYOUT_STATUS_OPTIONS,
    FEE_SPLIT_TYPES,
    type BiddingFee
  } from '@/api/biddingFee'
  import { getBondOverdueReportAccess } from '@/api/bidBondOverdueReport'
  import VoidApprovalDialog from '@/views/bidding/list/components/VoidApprovalDialog.vue'
  import VoidStatusTag from '@/views/bidding/list/components/VoidStatusTag.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import { useFeeExport, emptyFeeFilter, toFeeListParams, type FeeFilterForm } from './exportConfig'
  import { getDepartmentTree } from '@/api/organization'
  import { OPPO_INDUSTRY_LINE_OPTIONS } from '@/api/opportunity'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import FeeForm from './components/FeeForm.vue'
  import FeeRowActions from './components/FeeRowActions.vue'
  import ExtensionDialog from './components/ExtensionDialog.vue'
  import FeeDetailDrawer from './components/FeeDetailDrawer.vue'
  import RepayDialog from './components/RepayDialog.vue'
  import OverdueFeedbackDrawer from './components/OverdueFeedbackDrawer.vue'
  import BondOverdueReportDrawer from './components/BondOverdueReportDrawer.vue'
  import TransferCostDialog from './components/TransferCostDialog.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import {
    APPLY_STATUS_TAG,
    PAYOUT_STATUS_TAG,
    SPLIT_TYPE_TAG,
    FEE_HEADER_TIPS
  } from './feeColumnTags'

  defineOptions({ name: 'BiddingFee' })

  const route = useRoute()
  const canViewBondReport = ref(false)
  const bondReportVisible = ref(false)
  const bondReportPeriod = ref<string>()
  const bondReportKind = ref<'overdue' | 'extension'>('overdue')

  function openBondReport(period?: string, kind: 'overdue' | 'extension' = 'overdue') {
    bondReportPeriod.value = period
    bondReportKind.value = kind
    bondReportVisible.value = true
  }

  async function loadBondReportAccess() {
    const { data } = await getBondOverdueReportAccess()
    canViewBondReport.value = !!data
  }

  watch([canViewBondReport, () => route.query.overduePeriod], ([allowed, period]) => {
    if (allowed && typeof period === 'string') openBondReport(period)
  })

  // 费用表列显示配置：勾选清单由费用表编排列动态构建（最全且以编排为准）
  // 2026-10-16 列集按新字段表重做，存储键加 v2 废弃旧的本地勾选（旧值会把候选列钉成显示）
  const {
    checkList: feeCheckList,
    syncColumns: syncFeeColumns,
    reset: resetFeeColumns
  } = useDynamicColumnSettings('bidding-fee-list-v2')

  // 费用表已加载的列：同时供「字段配置」与导出使用，导出列与列表列一模一样
  const feeListColumns = ref<PlacementFieldItem[]>([])

  /** 费用表配置列加载完成：构建费用表「字段配置」勾选清单 */
  function onFeeColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    feeListColumns.value = columns
    // 候选列（同实体其它位置补来的缴纳日期/费用状态等）默认不显示，须把清单传入
    syncFeeColumns(columns, candidateCodes)
  }

  // 未勾选项 → 运行时隐藏列 dictCode，透传 DynamicTable
  const feeHiddenCodes = computed(() =>
    feeCheckList.value.filter((c) => !c.checked).map((c) => c.prop)
  )

  // 费用列表
  const feeLoading = ref(false)
  const feeList = ref<BiddingFee[]>([])
  const feePage = reactive({ page: 1, pageSize: 20, total: 0 })
  const feeFilter = reactive<FeeFilterForm>(emptyFeeFilter())

  // 申请部门筛选用部门树（与往来付款同口径）
  const DEPT_PROPS = { label: 'name', children: 'children' }
  const deptTree = ref<any[]>([])
  async function loadDeptTree() {
    try {
      const { data } = await getDepartmentTree()
      deptTree.value = (data as any[]) || []
    } catch {
      deptTree.value = []
    }
  }

  async function fetchFees() {
    feeLoading.value = true
    try {
      const { data } = await getFeeList({
        ...toFeeListParams(feeFilter),
        page: feePage.page,
        pageSize: feePage.pageSize
      })
      feeList.value = data?.list || []
      feePage.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取费用列表失败')
    } finally {
      feeLoading.value = false
    }
  }

  /** 费用筛选查询：先回到第 1 页再查，避免停在旧页码上查出空表 */
  function searchFees() {
    feePage.page = 1
    fetchFees()
  }

  function resetFeeFilter() {
    Object.assign(feeFilter, emptyFeeFilter())
    feePage.page = 1
    fetchFees()
  }

  const {
    exporting: feeExporting,
    progressText: feeProgressText,
    handleExport: handleFeeExport
  } = useFeeExport(feeFilter, feeListColumns, feeHiddenCodes)

  // 费用表单
  const feeFormVisible = ref(false)
  const currentFee = ref<BiddingFee | null>(null)

  /**
   * 申请费用：不带预设项目，项目由表单内选择（项目详情入口则锁定当前项目）
   *
   * 必须显式清空 currentFee——编辑后点取消不走 success 回调，它会一直留着上一条记录，
   * 再点「申请费用」就被 FeeForm 当成编辑态（它按 editData 是否为空判断新建/编辑）
   */
  function openFeeApply() {
    currentFee.value = null
    feeFormVisible.value = true
  }

  function editFee(row: BiddingFee) {
    currentFee.value = row
    feeFormVisible.value = true
  }

  /** 费用表单提交成功：清掉选中记录并刷新列表 */
  function onFeeSuccess() {
    currentFee.value = null
    fetchFees()
  }
  // 费用作废申请/审批弹窗（费用不提供删除）
  const voidVisible = ref(false)
  const voidMode = ref<'apply' | 'approve'>('apply')
  const voidTarget = ref<BiddingFee | null>(null)
  function openVoid(row: BiddingFee, mode: 'apply' | 'approve') {
    voidTarget.value = row
    voidMode.value = mode
    voidVisible.value = true
  }

  // 延期申请（操作菜单末项，保证金类）
  const extVisible = ref(false)
  function openExtension(row: BiddingFee) {
    currentFee.value = row
    extVisible.value = true
  }

  // 费用转项目成本（招标文件费 / 履约保证金 / 招标代理费）
  const transferVisible = ref(false)
  const transferFee = ref<BiddingFee | null>(null)
  function openTransfer(row: BiddingFee) {
    transferFee.value = row
    transferVisible.value = true
  }

  // 投标还款申请（四种费用都可申请）
  const repayVisible = ref(false)
  const repayFee = ref<BiddingFee | null>(null)
  function openRepay(row: BiddingFee) {
    repayFee.value = row
    repayVisible.value = true
  }

  // 超期反馈（保证金类超期未还）
  const overdueVisible = ref(false)
  const overdueFee = ref<BiddingFee | null>(null)
  function openOverdue(row: BiddingFee) {
    overdueFee.value = row
    overdueVisible.value = true
  }

  // 费用详情（只读 + 审批流程）
  const detailVisible = ref(false)
  const detailId = ref<number | null>(null)
  function openDetail(id: number) {
    detailId.value = id
    detailVisible.value = true
  }

  onMounted(() => {
    void loadBondReportAccess().catch(() => {})
    fetchFees()
    loadDeptTree()
  })
</script>

<style lang="scss" scoped>
  @use '@/assets/styles/mixin.scss' as *;

  .bidding-fee {
    @include listPageLayout;

    // 表格工具栏：mixin 只含各列表页逐字相同的骨架，工具栏属页面差异部分须页面内自写
    .table-header {
      display: flex;
      flex-shrink: 0;
      gap: 12px;
      align-items: center;
      justify-content: flex-end;
      margin-bottom: 16px;
    }
  }
</style>
