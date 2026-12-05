<!-- 费用行操作菜单（费用列表页 / 项目详情费用页签共用）：按 2026-10-16 操作项截图逐项排列。
     提交后表单锁定：提交 / 作废 / 修改 只对「未提交」开放；作废审批中只留「审批作废」。
     申请还款 / 转化 / 经营费用报销 / 延期申请：前提都是费用申请「审批通过」且出款「出款成功」。
     延期申请、超期反馈排在末尾，仅保证金类可用；超期反馈在超期未还（或已有反馈记录可查看）时可点。
     申请还款：四种费用都可申请，有可还款金额才可点；投标保证金转来的履约保证金（无需出款）审批通过即可还款。
     费用转化（都占用可用额度，转化单均为「1111不需支付」）：
       招标文件费：中标 → 转招标代理费 / 转项目成本；经营费用报销不限投标结果
       投标保证金：转招标代理费 / 转履约保证金（填一个金额，提交审批即拆出一条新费用）
       招标代理费 / 履约保证金：转项目成本
     终止支付：申请审批通过且钱还没付出去（未出款成功）才可发起。
     转化 / 报销 / 终止支付弹窗由本组件自管，完成后 emit changed 让父级刷新。 -->
<template>
  <ElButton
    v-if="row.voidStatus === '作废审批中'"
    link
    type="primary"
    :disabled="disabled"
    @click="emit('void-approve', row)"
    >审批作废</ElButton
  >
  <ElDropdown
    v-else-if="row.voidStatus !== '已作废'"
    trigger="click"
    :disabled="disabled"
    @command="onCommand"
  >
    <ElButton link type="primary" :disabled="disabled">
      操作<ElIcon class="el-icon--right"><ArrowDown /></ElIcon>
    </ElButton>
    <template #dropdown>
      <ElDropdownMenu>
        <ElDropdownItem
          v-for="it in items"
          :key="it.key"
          :command="it.key"
          :icon="it.icon"
          :disabled="!it.enabled"
          :title="it.enabled ? undefined : it.reason"
          >{{ it.label }}</ElDropdownItem
        >
      </ElDropdownMenu>
    </template>
  </ElDropdown>
  <!-- 弹窗按需挂载：列表每行一个实例，不打开就不渲染 -->
  <FeeConvertDialog
    v-if="convertTarget"
    :open="!!convertTarget"
    :fee="row"
    :target="convertTarget"
    @update:open="(v: boolean) => !v && (convertTarget = null)"
    @success="emit('changed')"
  />
  <!-- 挂载与弹窗开关分开：选完类型弹窗关闭，申请抽屉仍在本组件内打开 -->
  <ReimburseDialog
    v-if="reimburseMounted"
    v-model:open="reimburseOpen"
    :fee="row"
    @success="emit('changed')"
    @closed="reimburseMounted = false"
  />
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import {
    ArrowDown,
    ChatLineSquare,
    CircleClose,
    Edit,
    DocumentDelete,
    Money,
    Tickets,
    Timer
  } from '@element-plus/icons-vue'
  import {
    updateFee,
    repayableOf,
    addTerminatePay,
    BID_WON_STATUS,
    PAYOUT_NO_PAY,
    PAYOUT_TERMINATED,
    TRANSFER_COST_FEE_TYPES,
    type BiddingFee,
    type FeeConvertTarget
  } from '@/api/biddingFee'
  import FeeConvertDialog from './FeeConvertDialog.vue'
  import ReimburseDialog from './ReimburseDialog.vue'

  defineOptions({ name: 'FeeRowActions' })

  const props = defineProps<{
    row: BiddingFee
    /** 整体禁用（如所属项目已作废） */
    disabled?: boolean
  }>()
  const emit = defineEmits<{
    edit: [row: BiddingFee]
    'void-apply': [row: BiddingFee]
    'void-approve': [row: BiddingFee]
    /** 延期申请（保证金类） */
    extend: [row: BiddingFee]
    /** 超期反馈（保证金类超期未还） */
    overdue: [row: BiddingFee]
    /** 申请还款（四种费用都可申请） */
    repay: [row: BiddingFee]
    /** 转项目成本（招标文件费 / 履约保证金 / 招标代理费） */
    'transfer-cost': [row: BiddingFee]
    /** 提交成功，页面刷新列表 */
    changed: []
  }>()

  type ItemKey =
    | 'submit'
    | 'void'
    | 'edit'
    | 'repay'
    | 'toAgency'
    | 'toCost'
    | 'toPerformance'
    | 'reimburse'
    | 'terminate'
    | 'extend'
    | 'overdue'

  // 可延期的费用类型
  const BOND_FEE_TYPES = ['投标保证金', '履约保证金']
  const DOC_FEE = '招标文件费'

  /** 当前打开的转化目标（null 不挂载弹窗） */
  const convertTarget = ref<FeeConvertTarget | null>(null)
  const reimburseOpen = ref(false)
  const reimburseMounted = ref(false)

  // 还款 / 转化 / 报销 / 延期的前置：费用申请审批通过且出款成功（还款例外见 repayPaidOut）
  const PAID_OUT_REASON = '费用申请审批通过且出款成功后才能操作'
  const paidOut = computed(
    () => props.row.applyStatus === '审批通过' && props.row.payoutStatus === '出款成功'
  )

  /** 申请还款不可点的原因（已满足出款前提时）：额度在途或已用完 */
  function repayDisabledReason() {
    if (Number(props.row.confirmingAmount) > 0) return '未确认金额均在确认流程中'
    return '暂无未确认金额'
  }

  /**
   * 额度类操作（还款 / 结转 / 转化 / 报销）的启用判定：类型规则 → 已终止支付 → 出款前提 → 可用额度，
   * 与 mock 服务端校验顺序一致
   */
  function quotaItem(ruleOk: boolean, ruleReason: string, payoutOk = paidOut.value) {
    if (!ruleOk) return { enabled: false, reason: ruleReason }
    if (props.row.payoutStatus === PAYOUT_TERMINATED)
      return { enabled: false, reason: '该费用已终止支付' }
    if (!payoutOk) return { enabled: false, reason: PAID_OUT_REASON }
    return { enabled: repayableOf(props.row) > 0, reason: repayDisabledReason() }
  }

  // 还款另放行投标保证金转来的履约保证金（无需出款）：款项已随原投标保证金付出，与 mock assertRepayable 一致
  const repayPaidOut = computed(
    () =>
      paidOut.value ||
      (props.row.feeType === '履约保证金' &&
        props.row.applyStatus === '审批通过' &&
        props.row.payoutStatus === PAYOUT_NO_PAY)
  )

  /** 终止支付不可点原因（空串可点）：申请审批通过、未出款成功、无在途金额、未还款/结转 */
  function terminateReason() {
    const r = props.row
    if (r.applyStatus !== '审批通过') return '费用申请审批通过后才能终止支付'
    if (r.payoutStatus === PAYOUT_TERMINATED) return '该费用已终止支付'
    if (r.payoutStatus === '出款成功' || r.payoutStatus === PAYOUT_NO_PAY)
      return '款项已付出或无需出款，不可终止支付'
    if (Number(r.confirmingAmount) > 0) return '有审批中的还款/结转/转化申请'
    if (Number(r.repaidAmount) > 0 || Number(r.transferredAmount) > 0)
      return '已有还款或结转记录，不可终止支付'
    return ''
  }

  const items = computed(() => {
    const row = props.row
    const draft = row.applyStatus === '未提交'
    const bond = BOND_FEE_TYPES.includes(row.feeType)
    const doc = row.feeType === DOC_FEE
    const won = row.biddingStatus === BID_WON_STATUS
    const locked = '费用申请已提交，不可操作'
    const termReason = terminateReason()
    // 转化申请被驳回的拆出费用：只留痕查看，全部操作置灰
    const rejected = row.applyStatus === '已驳回'
    const list: { key: ItemKey; label: string; icon: any; enabled: boolean; reason: string }[] = [
      { key: 'submit', label: '提交', icon: Edit, enabled: draft, reason: locked },
      { key: 'void', label: '作废', icon: DocumentDelete, enabled: draft, reason: locked },
      { key: 'edit', label: '修改', icon: Edit, enabled: draft, reason: locked },
      // 申请还款：四种费用都可申请，不受提交锁定；有可还款金额（未确认 − 流程中）才可点
      { key: 'repay', label: '申请还款', icon: Money, ...quotaItem(true, '', repayPaidOut.value) },
      // 转招标代理费：投标保证金；招标文件费须中标
      {
        key: 'toAgency',
        label: '转招标代理费',
        icon: Money,
        ...quotaItem(
          row.feeType === '投标保证金' || (doc && won),
          doc ? '招标文件费须项目中标后才能转招标代理费' : '仅投标保证金、招标文件费可转招标代理费'
        )
      },
      // 转项目成本：招标文件费（须中标）/履约保证金/招标代理费，与还款共用可用额度
      {
        key: 'toCost',
        label: '转项目成本',
        icon: Money,
        ...quotaItem(
          TRANSFER_COST_FEE_TYPES.includes(row.feeType) && (!doc || won),
          doc
            ? '招标文件费须项目中标后才能转项目成本'
            : '仅招标文件费、履约保证金、招标代理费可转项目成本'
        )
      },
      {
        key: 'toPerformance',
        label: '转履约保证金',
        icon: Money,
        ...quotaItem(row.feeType === '投标保证金', '仅投标保证金可转履约保证金')
      },
      // 经营费用报销：招标文件费，不限投标结果
      {
        key: 'reimburse',
        label: '经营费用报销',
        icon: Tickets,
        ...quotaItem(doc, '仅招标文件费可转经营费用报销')
      },
      {
        key: 'terminate',
        label: '终止支付',
        icon: CircleClose,
        enabled: !termReason,
        reason: termReason
      },
      // 延期：保证金类专属，不受提交锁定（延期走独立审批，不改费用申请表单）
      {
        key: 'extend',
        label: '延期申请',
        icon: Timer,
        enabled: bond && paidOut.value,
        reason: bond ? PAID_OUT_REASON : '仅履约保证金、投标保证金可申请延期'
      },
      // 超期反馈：保证金类预计回款时间已过且未还清（overdueDays 由服务端派生），打开后可查看历次反馈
      {
        key: 'overdue',
        label: '超期反馈',
        icon: ChatLineSquare,
        enabled: bond && (Number(row.overdueDays) > 0 || Number(row.overdueFeedbackCount) > 0),
        reason: bond ? '预计回款时间已过且未还清才需反馈' : '仅履约保证金、投标保证金可超期反馈'
      }
    ]
    if (rejected)
      return list.map((it) => ({ ...it, enabled: false, reason: '转化申请已驳回，不可操作' }))
    return list
  })

  /** 列表行直接提交：服务端按已保存内容做提交校验，缺项时提示先「修改」补全 */
  async function submitRow() {
    try {
      await ElMessageBox.confirm(
        `确定提交费用申请「${props.row.code}」吗？提交后不可修改。`,
        '提交确认',
        { type: 'warning', confirmButtonText: '提交', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    try {
      await updateFee({ id: props.row.id, submit: true })
      ElMessage.success('费用申请已提交')
      emit('changed')
    } catch (error: any) {
      ElMessage.error(`${error?.message || '提交失败'}，请先「修改」补全后再提交`)
    }
  }

  function onCommand(key: ItemKey) {
    if (key === 'submit') submitRow()
    else if (key === 'edit') emit('edit', props.row)
    else if (key === 'void') emit('void-apply', props.row)
    else if (key === 'extend') emit('extend', props.row)
    else if (key === 'overdue') emit('overdue', props.row)
    else if (key === 'repay') emit('repay', props.row)
    else if (key === 'toCost') emit('transfer-cost', props.row)
    else if (key === 'toAgency') convertTarget.value = '招标代理费'
    else if (key === 'toPerformance') convertTarget.value = '履约保证金'
    else if (key === 'reimburse') {
      reimburseMounted.value = true
      reimburseOpen.value = true
    } else if (key === 'terminate') terminateRow()
  }

  /** 终止支付：填原因后提交审批，通过后出款状态置「已终止」 */
  async function terminateRow() {
    let reason = ''
    try {
      const res = await ElMessageBox.prompt(
        `费用「${props.row.code}」款项尚未付出，终止后不再出款。请填写终止原因：`,
        '终止支付',
        {
          confirmButtonText: '提交审批',
          cancelButtonText: '取消',
          inputType: 'textarea',
          inputPlaceholder: '请填写终止原因（≤500字）',
          inputValidator: (v: string) =>
            !v?.trim() ? '请填写终止原因' : v.length > 500 ? '不能超过 500 字' : true
        }
      )
      reason = (res as { value: string }).value.trim()
    } catch {
      return
    }
    try {
      await addTerminatePay({ feeId: props.row.id, reason })
      ElMessage.success('终止支付申请已提交，待审批')
      emit('changed')
    } catch (error: any) {
      if (error?.message) ElMessage.error(error.message)
    }
  }
</script>
