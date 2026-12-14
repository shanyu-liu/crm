<!-- 投标费用管理页面：收纳全部招投标项目产生的费用，含费用申请与费用延期申请。
     单一列表页形态（不套页签）——页签只剩一个时是纯噪声 -->
<template>
  <div class="bidding-fee">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="feeFilter" @search="searchFees" @reset="resetFeeFilter">
        <!-- 筛选项及申请部门树加载见 FeeFilterFields -->
        <FeeFilterFields :form="feeFilter" />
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
        <!-- 工具栏按钮按 bidding:fee:* 按钮权限显隐；保证金汇总仍由汇总访问权控制 -->
        <ElButton
          v-if="hasAuth('bidding:fee:export')"
          :icon="Document"
          :loading="feeExporting"
          @click="handleFeeExport"
          >{{ feeExporting && feeProgressText ? feeProgressText : '导出 Excel' }}</ElButton
        >
        <ColumnSettings
          v-if="hasAuth('bidding:fee:field-config')"
          v-model="feeCheckList"
          @reset="resetFeeColumns"
        />
        <ElButton
          v-if="hasAuth('bidding:fee:add')"
          type="primary"
          :icon="Plus"
          @click="openFeeApply"
          >申请费用</ElButton
        >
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
              <template v-if="canDetail">
                <ElButton
                  v-for="r in (row as BiddingFee).relatedFees"
                  :key="r.id"
                  link
                  type="primary"
                  @click="openDetail(r.id)"
                  >{{ r.code }}</ElButton
                >
              </template>
              <span v-else>{{
                (row as BiddingFee).relatedFees!.map((r) => r.code).join('、')
              }}</span>
            </template>
            <span v-else>-</span>
          </template>
          <!-- 费用申请ID：有详情权限时点击打开详情（含审批流程），否则纯文本 -->
          <template #col:code="{ row }">
            <ElButton
              v-if="canDetail"
              link
              type="primary"
              @click="openDetail((row as BiddingFee).id)"
              >{{ row.code }}</ElButton
            >
            <span v-else>{{ row.code || '-' }}</span>
          </template>
          <!-- 操作列：操作项按截图收进下拉菜单（提交后表单锁定）；已作废只读留痕。
               下拉项按 bidding:fee:* 逐项过滤，下拉与日志全无权限时整列隐藏 -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <FeeRowActions
              :row="row as BiddingFee"
              perm-prefix="bidding:fee"
              @edit="editFee"
              @void-apply="openVoid"
              @extend="openExtension"
              @overdue="openOverdue"
              @repay="openRepay"
              @transfer-cost="openTransfer"
              @changed="fetchFees"
            />
            <AuditLogButton
              v-if="hasAuth('bidding:fee:audit-log')"
              entity-type="biddingFee"
              :entity-id="(row as BiddingFee).id"
            />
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
      target-type="fee"
      :target-id="voidTarget?.id ?? null"
      :target-label="voidTarget ? `${voidTarget.feeType}费用「${voidTarget.code}」` : ''"
      @success="fetchFees"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, onMounted, watch } from 'vue'
  import { useRoute } from 'vue-router'
  import { ElMessage } from 'element-plus'
  import { Plus, Document } from '@element-plus/icons-vue'
  import { getFeeList, type BiddingFee } from '@/api/biddingFee'
  import { getBondOverdueReportAccess } from '@/api/bidBondOverdueReport'
  import VoidApprovalDialog from '@/views/bidding/list/components/VoidApprovalDialog.vue'
  import VoidStatusTag from '@/views/bidding/list/components/VoidStatusTag.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import FeeFilterFields from './components/FeeFilterFields.vue'
  import { useFeeExport, emptyFeeFilter, toFeeListParams, type FeeFilterForm } from './exportConfig'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import FeeForm from './components/FeeForm.vue'
  import FeeRowActions from './components/FeeRowActions.vue'
  import { FEE_ROW_PERM_ACTIONS } from './feeRowPerms'
  import { useAuth } from '@/composables/useAuth'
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

  // 按钮权限：超管恒有全部权限，其余按登录人角色授权的 bidding:fee:* 判定
  const { hasAuth } = useAuth()
  // 详情覆盖费用申请ID与关联费用链接
  const canDetail = computed(() => hasAuth('bidding:fee:detail'))

  /** 行内是否至少有一个按钮有权限（下拉项任一动作或操作日志）；全无时不提供操作列插槽，整列隐藏 */
  const hasAnyRowAction = computed(() =>
    [...FEE_ROW_PERM_ACTIONS, 'audit-log'].some((a) => hasAuth(`bidding:fee:${a}`))
  )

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
  // 筛选表单；申请部门树由 FeeFilterFields 自行加载
  const feeFilter = reactive<FeeFilterForm>(emptyFeeFilter())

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
  // 费用作废申请弹窗（费用不提供删除；审批在工作台审批中心处理）
  const voidVisible = ref(false)
  const voidTarget = ref<BiddingFee | null>(null)
  function openVoid(row: BiddingFee) {
    voidTarget.value = row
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
