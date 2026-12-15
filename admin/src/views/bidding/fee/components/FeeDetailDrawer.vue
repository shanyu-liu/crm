<!-- 投标费用详情抽屉：版式对齐往来付款抽屉（分区标题 + 区块），只读。
     基本信息 / 账号清单 / 其他信息 走与申请表单同一份编排（DynamicDetail 读 fee_form / fee_extra），
     下方为关联记录 Tab（拆分 / 延期（仅保证金类）/ 还款 / 审批流程），版式对齐客户详情抽屉；
     审批流程含费用申请 / 费用延期 / 作废；延期在此只读，审批统一在工作台审批中心处理。 -->
<template>
  <ElDrawer
    class="crm-detail-drawer"
    :model-value="open"
    size="1600px"
    destroy-on-close
    :before-close="handleBeforeClose"
    @update:model-value="emit('update:open', $event)"
  >
    <template #header>
      <div class="drawer-header">
        <span class="drawer-title">投标费用详情</span>
        <template v-if="fee">
          <span class="drawer-code">{{ fee.code }}</span>
          <ElTag
            :type="APPLY_STATUS_TAG[fee.applyStatus] || 'info'"
            size="small"
            disable-transitions
            >{{ fee.applyStatus || '-' }}</ElTag
          >
          <VoidStatusTag :status="fee.voidStatus as string" />
        </template>
      </div>
    </template>

    <!-- 信息区限高滚动 + 关联记录 Tab 区占满（基线见 app.scss 的 .detail-split） -->
    <div
      v-loading="loading"
      class="drawer-body detail-split"
      :class="{ 'detail-split--expanded': basicInfoExpanded }"
    >
      <div v-if="fee" class="detail-split__info">
        <DetailSection title="基本信息" class="form-section">
          <template #actions>
            <ElButton link type="primary" @click="basicInfoExpanded = !basicInfoExpanded">{{
              basicInfoExpanded ? '收起' : '展开'
            }}</ElButton>
            <AuditLogButton
              v-if="!reportPeriod && !hideLog"
              entity-type="biddingFee"
              :entity-id="fee.id"
            />
          </template>
          <DynamicDetail
            presentation="summary"
            menu="bidding"
            sub-page="bidding_fee"
            sub-module="fee_form"
            :entity="entity"
            :column="3"
            :hidden-codes="hiddenCodes"
            label-width="130px"
          >
            <template #detail:biddingId="{ entity: e }">{{ e.biddingName || '-' }}</template>
            <template #detail:applyDeptId="{ entity: e }">{{ e.applyDeptName || '-' }}</template>
            <!-- 关联合同：与表单下拉同一展示口径（编号 + 名称），未选显示「-」 -->
            <template #detail:contractId="{ entity: e }">{{
              e.contractId ? `${e.contractCode || ''} ${e.contractName || ''}`.trim() : '-'
            }}</template>
            <template #detail:amount="{ entity: e }">
              <span class="amount-text">{{ formatAmount(e.amount) }}</span>
            </template>
            <template #append>
              <ElDescriptionsItem label="出款状态">
                <ElTag
                  v-if="fee.payoutStatus"
                  :type="PAYOUT_STATUS_TAG[fee.payoutStatus] || 'info'"
                  size="small"
                  disable-transitions
                  >{{ fee.payoutStatus }}</ElTag
                >
                <span v-else>-</span>
              </ElDescriptionsItem>
              <ElDescriptionsItem label="提交时间">{{ fee.submitTime || '-' }}</ElDescriptionsItem>
              <ElDescriptionsItem label="创建时间">{{ fee.createTime || '-' }}</ElDescriptionsItem>
            </template>
          </DynamicDetail>
        </DetailSection>

        <section class="form-section">
          <h3 class="section-title">账号清单 ({{ fee.accounts?.length || 0 }})</h3>
          <FeeAccountTable :model-value="fee.accounts || []" readonly extra-columns />
        </section>

        <section class="form-section">
          <h3 class="section-title">其他信息</h3>
          <DynamicDetail
            presentation="summary"
            menu="bidding"
            sub-page="bidding_fee"
            sub-module="fee_extra"
            :entity="entity"
            :column="1"
            label-width="130px"
          >
            <template #detail:attachments="{ entity: e }">
              <AttachmentListView :model-value="e.attachments" />
            </template>
          </DynamicDetail>
        </section>

        <!-- 拆分关系：拆出的费用指回源费用；源费用列出拆出的费用，点编号在本抽屉内切换查看 -->
        <section v-if="fee.sourceFeeId" class="form-section">
          <h3 class="section-title">来源费用</h3>
          <span>由{{ fee.sourceFeeType || '费用' }}</span>
          <span v-if="reportPeriod">{{ fee.sourceFeeCode || '-' }}</span>
          <ElButton v-else link type="primary" @click="navigateTo(fee.sourceFeeId)">{{
            fee.sourceFeeCode || '-'
          }}</ElButton>
          <span>拆分生成</span>
        </section>
      </div>

      <!-- 关联记录：区块标题由 Tab 标签承担 -->
      <ElTabs v-if="fee" v-show="!basicInfoExpanded" v-model="activeTab" class="detail-split__tabs">
        <ElTabPane :label="`拆分记录 (${fee.splitFees?.length || 0})`" name="split">
          <ElTable :data="fee.splitFees || []" border size="small" empty-text="暂无拆分记录">
            <ElTableColumn label="费用申请ID" min-width="160">
              <template #default="{ row }">
                <span v-if="reportPeriod">{{ row.code }}</span>
                <ElButton v-else link type="primary" @click="navigateTo(row.id)">{{
                  row.code
                }}</ElButton>
              </template>
            </ElTableColumn>
            <ElTableColumn prop="feeType" label="费用类型" width="120" align="center" />
            <ElTableColumn label="金额(元)" width="140" align="right">
              <template #default="{ row }">{{ formatAmount(row.amount) }}</template>
            </ElTableColumn>
            <ElTableColumn label="申请状态" width="110" align="center">
              <template #default="{ row }">
                <ElTag
                  :type="APPLY_STATUS_TAG[row.applyStatus] || 'info'"
                  size="small"
                  disable-transitions
                  >{{ row.applyStatus || '-' }}</ElTag
                >
              </template>
            </ElTableColumn>
            <ElTableColumn prop="createTime" label="拆分时间" width="170" align="center" />
          </ElTable>
        </ElTabPane>

        <ElTabPane v-if="isBond" :label="`延期记录 (${extensions.length})`" name="extension">
          <DynamicTable
            menu="bidding"
            sub-page="bidding_fee"
            sub-module="extension_column"
            :data="extensionRows as unknown as Record<string, unknown>[]"
            size="small"
            :stripe="false"
            :hidden-codes="extHiddenCodes"
            empty-text="暂无延期记录"
          >
            <template #col:newDueDate="{ row }">
              <span>{{ row.newDueDate || '—' }}</span>
              <ElTag
                v-if="row.id === reportExtensionId"
                size="small"
                class="selected-extension-tag"
              >
                本次申请
              </ElTag>
            </template>
            <template #col:attachments="{ row }">
              <AttachmentListView :model-value="row.attachments as FeeExtension['attachments']" />
            </template>
            <template #col:status="{ row }">
              <ElTag :type="extTag(row.status as string)" size="small" disable-transitions>{{
                row.status
              }}</ElTag>
            </template>
          </DynamicTable>
        </ElTabPane>

        <!-- 还款记录：一行一张还款单（与往来款无关联） -->
        <ElTabPane :label="`还款记录 (${repayments.length})`" name="repay">
          <ElTable :data="repayments" border size="small" empty-text="暂无还款记录">
            <ElTableColumn prop="code" label="还款单号" width="100" align="center" />
            <ElTableColumn label="状态" width="100" align="center">
              <template #default="{ row }">
                <ElTag :type="repayTag(row.status)" size="small" disable-transitions>{{
                  row.status
                }}</ElTag>
              </template>
            </ElTableColumn>
            <ElTableColumn label="还款金额(元)" width="130" align="right">
              <template #default="{ row }">{{ formatAmount(row.amount) }}</template>
            </ElTableColumn>
            <ElTableColumn label="备注" min-width="160" align="center" show-overflow-tooltip>
              <template #default="{ row }">{{ row.remark || '-' }}</template>
            </ElTableColumn>
            <ElTableColumn prop="applicant" label="申请人" width="110" align="center" />
            <ElTableColumn prop="applyTime" label="申请时间" width="170" align="center" />
            <ElTableColumn label="审批时间" width="170" align="center">
              <template #default="{ row }">{{ row.reviewTime || '-' }}</template>
            </ElTableColumn>
          </ElTable>
        </ElTabPane>

        <!-- 超期反馈：保证金类历次未还原因与跟进提醒（审批在「审批流程」页签处理） -->
        <ElTabPane v-if="isBond" :label="`超期反馈 (${overdueFeedbacks.length})`" name="overdue">
          <ElTable :data="overdueFeedbacks" border size="small" empty-text="暂无超期反馈">
            <ElTableColumn prop="code" label="反馈单号" width="100" align="center" />
            <ElTableColumn label="状态" width="90" align="center">
              <template #default="{ row }">
                <ElTag :type="extTag(row.status)" size="small" disable-transitions>{{
                  overdueFeedbackStatusText(row.status)
                }}</ElTag>
              </template>
            </ElTableColumn>
            <ElTableColumn prop="overdueDaysSnapshot" label="超期天数" width="90" align="center" />
            <ElTableColumn prop="reason" label="未还原因" min-width="220" show-overflow-tooltip />
            <ElTableColumn prop="nextRemindTime" label="下次提醒时间" width="150" align="center" />
            <!-- 附件、审批人两列与超期反馈抽屉保持一致（3.5.5.6-5） -->
            <ElTableColumn label="附件" min-width="160">
              <template #default="{ row }">
                <AttachmentListView :model-value="row.attachments" />
              </template>
            </ElTableColumn>
            <ElTableColumn prop="applicant" label="反馈人" width="100" align="center" />
            <ElTableColumn prop="applyTime" label="反馈时间" width="165" align="center" />
            <ElTableColumn label="审批人" width="140" align="center">
              <template #default="{ row }">{{ row.reviewer || '-' }}</template>
            </ElTableColumn>
            <ElTableColumn label="审批意见" min-width="140" show-overflow-tooltip>
              <template #default="{ row }">{{ row.reviewComment || '-' }}</template>
            </ElTableColumn>
          </ElTable>
        </ElTabPane>

        <!-- 审批流程：与其他详情同用通用审批流组件 -->
        <ElTabPane :label="`审批流程 (${approvalCount})`" name="approval">
          <!-- 审批只在工作台审批中心处理，详情仅查看审批流程 -->
          <ApprovalFlow
            :key="flowKey"
            entity-type="biddingFee"
            :entity-id="fee.id"
            :provided-flows="reportFlows"
            hide-handle
            @count-change="approvalCount = $event"
            @handled="onHandled"
          />
        </ElTabPane>
      </ElTabs>
      <!-- 主详情取数失败（如无权访问）：给出空态与原因，避免只剩空白抽屉 -->
      <ElEmpty v-if="!fee && !loading && loadFailed" :description="loadErrorText" />
    </div>

    <template #footer>
      <ElButton @click="handleFooterClose">关闭</ElButton>
    </template>
  </ElDrawer>
</template>
<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getFeeDetail,
    getExtensionList,
    getRepayList,
    getOverdueFeedbackList,
    overdueFeedbackStatusText,
    type BiddingFee,
    type FeeExtension,
    type FeeOverdueFeedback,
    type FeeRepayment
  } from '@/api/biddingFee'
  import { getBondReportFeeDetail } from '@/api/bidBondOverdueReport'
  import type { ApprovalFlowInstance } from '@/api/approvalFlow'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ApprovalFlow from '@/components/business/ApprovalFlow/index.vue'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import FeeAccountTable from './FeeAccountTable.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import { feeFormHiddenCodes } from '../feeFormRules'
  import VoidStatusTag from '@/views/bidding/list/components/VoidStatusTag.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'

  defineOptions({ name: 'FeeDetailDrawer' })

  const props = withDefaults(
    defineProps<{
      open: boolean
      feeId: number | null
      initialTab?: string
      reportPeriod?: string
      reportExtension?: boolean
      reportExtensionId?: number
      /** 隐藏操作日志入口（招投标详情内按 bidding:list:audit-log 授权控制） */
      hideLog?: boolean
    }>(),
    { initialTab: 'split', hideLog: false }
  )
  const emit = defineEmits<{
    'update:open': [value: boolean]
    /** 详情内就地审批（费用申请 / 还款 / 结转 / 超期反馈等；延期不在此处理）后，父级刷新列表 */
    changed: []
  }>()

  type TagType = 'info' | 'warning' | 'success' | 'primary' | 'danger'
  // 与费用列表同一套配色
  const APPLY_STATUS_TAG: Record<string, TagType> = {
    未提交: 'warning',
    已提交: 'primary',
    审批中: 'primary',
    审批通过: 'success',
    已驳回: 'danger'
  }
  const PAYOUT_STATUS_TAG: Record<string, TagType> = {
    业务单填写中: 'info',
    业务单审核中: 'primary',
    财务出款中: 'warning',
    出款成功: 'success',
    无需出款: 'info',
    已终止: 'danger'
  }

  const loading = ref(false)
  // 主详情取数失败态与原因文案：失败时抽屉展示空态
  const loadFailed = ref(false)
  const loadErrorText = ref('获取费用详情失败')
  const basicInfoExpanded = ref(false)
  const fee = ref<BiddingFee | null>(null)
  const extensions = ref<FeeExtension[]>([])
  const extensionRows = computed(() => {
    const selectedId = props.reportExtensionId
    const selected = extensions.value.find((item) => item.id === selectedId)
    if (!selected) return extensions.value
    return [selected, ...extensions.value.filter((item) => item.id !== selectedId)]
  })
  const repayments = ref<FeeRepayment[]>([])
  const overdueFeedbacks = ref<FeeOverdueFeedback[]>([])
  const reportFlows = ref<ApprovalFlowInstance[]>()

  function repayTag(status: string): TagType {
    if (status === '通过') return 'success'
    if (status === '驳回') return 'danger'
    return 'warning'
  }
  const approvalCount = ref(0)
  // 关联记录当前页签：打开或切换查看的费用时回到首个页签（延期页签只属保证金类，停留会落空）
  const activeTab = ref('split')
  // 审批完成后重挂审批流组件，拉最新节点
  const flowKey = ref(0)

  const entity = computed(() => (fee.value || {}) as unknown as Record<string, any>)
  const isBond = computed(() => ['投标保证金', '履约保证金'].includes(fee.value?.feeType || ''))
  // 与申请表单同一判据（含「关联合同只属履约保证金」）
  const hiddenCodes = computed(() => feeFormHiddenCodes(fee.value?.feeType))
  // 延期记录的审批依据列（关联合同 / 无法关联原因 / 附件）只属履约保证金
  const extHiddenCodes = computed(() =>
    fee.value?.feeType === '履约保证金' ? [] : ['contractName', 'noContractReason', 'attachments']
  )

  function formatAmount(v: unknown) {
    return Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })
  }
  // 延期记录、超期反馈共用；已撤回为灰色，与待审核区分（D68）
  function extTag(status: string): TagType {
    if (status === '通过' || status === '已通过') return 'success'
    if (status === '驳回' || status === '已驳回') return 'danger'
    if (status === '已撤回') return 'info'
    return 'warning'
  }

  // 当前查看的费用：打开时取父级传入的 feeId，在拆分记录/来源费用间切换时改它
  const viewId = ref<number | null>(null)
  let loadRequest = 0
  // 抽屉内跳转（拆分记录 / 来源费用）的返回栈：关闭时先逐级退回上一张费用及其页签，退空才真正关闭
  let backStack: { id: number; tab: string }[] = []
  let restoreTab: string | null = null
  function navigateTo(id: number | null | undefined) {
    if (!id || !viewId.value || id === viewId.value) return
    backStack.push({ id: viewId.value, tab: activeTab.value })
    viewId.value = id
  }
  /** 右上角关闭 / ESC / 点遮罩 / 底部「关闭」共用：有上一张先返回，否则关闭抽屉 */
  function handleBeforeClose(done: () => void) {
    const prev = backStack.pop()
    if (!prev) return done()
    restoreTab = prev.tab
    viewId.value = prev.id
  }
  function handleFooterClose() {
    handleBeforeClose(() => emit('update:open', false))
  }

  async function load() {
    const id = viewId.value
    if (!id) return
    const request = ++loadRequest
    loading.value = true
    loadFailed.value = false
    try {
      if (props.reportPeriod) {
        const { data } = await getBondReportFeeDetail(props.reportPeriod, id, props.reportExtension)
        if (request !== loadRequest) return
        reportFlows.value = data.flows
        extensions.value = data.extensions
        repayments.value = data.repayments
        overdueFeedbacks.value = data.feedbacks
        fee.value = data.fee
        return
      }
      const { data } = await getFeeDetail(id)
      // 在来源费用 / 拆分记录间快速切换时，丢弃已过期的响应，避免旧费用内容覆盖新费用
      if (request !== loadRequest) return
      fee.value = data
      // 子列表各自独立：任一失败只让对应页签为空，不连带清空已加载的主详情
      const [ext, rep, od] = await Promise.allSettled([
        isBond.value ? getExtensionList(id) : Promise.resolve({ data: [] }),
        getRepayList(id),
        isBond.value ? getOverdueFeedbackList(id) : Promise.resolve({ data: [] })
      ])
      if (request !== loadRequest) return
      extensions.value = ext.status === 'fulfilled' ? ext.value.data || [] : []
      repayments.value = rep.status === 'fulfilled' ? rep.value.data || [] : []
      overdueFeedbacks.value = od.status === 'fulfilled' ? od.value.data || [] : []
      if ([ext, rep, od].some((item) => item.status === 'rejected')) {
        ElMessage.warning('部分记录加载失败，对应页签暂不可用')
      }
    } catch (error: any) {
      if (request !== loadRequest) return
      fee.value = null
      loadFailed.value = true
      loadErrorText.value = error?.message || '获取费用详情失败'
      ElMessage.error(loadErrorText.value)
    } finally {
      if (request === loadRequest) loading.value = false
    }
  }

  /** 审批记录里就地审批后：重拉详情（金额 / 状态可能已变）并通知父级刷新列表 */
  async function onHandled() {
    await load()
    flowKey.value++
    emit('changed')
  }

  watch(
    () => [props.open, props.feeId] as const,
    ([open]) => {
      // 每次打开 / 关闭都从父级传入的费用重新开始，清空抽屉内跳转的返回栈
      backStack = []
      restoreTab = null
      if (open) {
        basicInfoExpanded.value = false
        approvalCount.value = 0
        activeTab.value = props.initialTab
        if (viewId.value === props.feeId) load()
        else viewId.value = props.feeId
      } else {
        loadRequest++
        loading.value = false
        fee.value = null
        reportFlows.value = undefined
        extensions.value = []
        repayments.value = []
        overdueFeedbacks.value = []
      }
    },
    { immediate: true }
  )

  // 切换查看的费用：重拉详情并重挂审批流
  watch(viewId, (id) => {
    if (!id || !props.open) return
    basicInfoExpanded.value = false
    approvalCount.value = 0
    // 返回上一张费用时回到离开时的页签；跳到新费用则回首个页签
    activeTab.value = restoreTab ?? props.initialTab
    restoreTab = null
    flowKey.value++
    load()
  })
</script>

<style lang="scss" scoped>
  // 版式对齐往来付款抽屉（PaymentFormDrawer）：分区标题 + 区块间距
  .drawer-header {
    display: flex;
    gap: 10px;
    align-items: center;
  }

  .drawer-title {
    font-size: 16px;
    color: var(--el-text-color-primary);
  }

  .drawer-code {
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  .drawer-body {
    min-height: 200px;

    &.detail-split--expanded .detail-split__info {
      flex: 1;
      min-height: 0;
      max-height: none;
    }

    .form-section {
      margin-bottom: 20px;

      // 信息区与 Tab 区的间距由 .detail-split 的 gap 提供，末块不再叠加
      &:last-child {
        margin-bottom: 0;
      }
    }

    .section-title {
      margin: 0 0 12px;
      font-size: 14px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }
  }

  .amount-text {
    font-weight: 600;
  }

  .selected-extension-tag {
    margin-left: 4px;
  }
</style>
