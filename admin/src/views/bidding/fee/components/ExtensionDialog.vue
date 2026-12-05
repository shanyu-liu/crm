<!-- 费用延期申请抽屉（投标保证金 / 履约保证金）：变更预计回款时间，提交后待审批，通过才生效。
     - 顶部回显申请时填写的预计回款时间；新日期须晚于它（已过期按今天起算），最长延期 6 个月
     - 履约保证金须关联本项目下的合同；无法关联时写明原因并上传附件
     - 历史记录里待审核的申请可直接审批；通过后更新预计回款时间并给发起人派回款提醒待办 -->
<template>
  <ElDrawer v-model="visible" title="费用延期申请" size="1600px" @closed="handleClosed">
    <ElDescriptions v-if="fee" :column="3" border size="small" class="fee-info">
      <ElDescriptionsItem label="费用类型">{{ fee.feeType }}</ElDescriptionsItem>
      <ElDescriptionsItem label="申请金额(元)">{{
        Number(fee.amount || 0).toLocaleString()
      }}</ElDescriptionsItem>
      <ElDescriptionsItem label="预计回款时间">{{
        fee.expectedRefundDate || '-'
      }}</ElDescriptionsItem>
      <ElDescriptionsItem label="可选延期区间">{{ rangeText }}</ElDescriptionsItem>
    </ElDescriptions>

    <ElAlert
      v-if="pending"
      type="warning"
      :closable="false"
      show-icon
      class="pending-tip"
      title="已有延期申请在审批中，审批完成后才能再次申请"
    />

    <!-- 表单字段由「页面字段编排」配置驱动（bidding/bidding_fee/extension_apply） -->
    <DynamicFormRuntime
      v-else
      ref="runtimeRef"
      menu="bidding"
      sub-page="bidding_fee"
      sub-module="extension_apply"
      label-width="140px"
      class="ext-form"
      :hidden-codes="hiddenCodes"
      @field-change="onFieldChange"
    >
      <template #field:newDueDate="{ value, set }">
        <ElDatePicker
          :model-value="(value as string) || ''"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择延期后预计回款时间"
          :disabled-date="outOfRange"
          style="width: 100%"
          @update:model-value="set"
        />
      </template>
      <template #field:extContractId="{ set }">
        <ElSelect
          :model-value="contractMirror"
          placeholder="请选择本项目下的合同；无法关联请留空并写明原因"
          clearable
          filterable
          style="width: 100%"
          @update:model-value="(v: any) => onContractChange(v, set)"
        >
          <ElOption
            v-for="c in contracts"
            :key="c.id"
            :label="`${c.code} ${c.name}`"
            :value="c.id"
          />
        </ElSelect>
        <div v-if="!contracts.length" class="field-tip"
          >本项目下暂无合同，请写明无法关联的原因并上传附件</div
        >
      </template>
      <template #label:extNoContractReason>
        <span><span class="required-mark">*</span>无法关联合同原因</span>
      </template>
      <template #label:extAttachments>
        <span><span class="required-mark">*</span>附件</span>
      </template>
      <template #field:extAttachments="{ value, set }">
        <CustomerAttachmentField
          :model-value="(value as Attachment[]) || []"
          :accept="CONTRACT_ATTACHMENT_ACCEPT"
          tip="履约保证金相关附件"
          @update:model-value="set"
        />
      </template>
    </DynamicFormRuntime>

    <section v-if="isPerformance && !pending" class="cc-section" aria-labelledby="refund-cc-title">
      <h3 id="refund-cc-title" class="history-title">回款日期变更抄送</h3>
      <p class="cc-tip">审批通过后，所选人员可在工作台「抄送我」查看新的预计回款日期。</p>
      <ElAlert
        v-if="ccLoadError"
        type="warning"
        :closable="false"
        title="通讯录加载失败，请关闭申请后重试"
        class="pending-tip"
      />
      <ElForm label-width="140px" class="cc-form">
        <ElFormItem v-for="role in FEE_EXTENSION_CC_ROLES" :key="role.key" :label="role.label" required>
          <ElSelect
            v-model="ccRecipients[role.key]"
            multiple
            filterable
            clearable
            :aria-label="`${role.label}抄送人`"
            :placeholder="`请选择${role.label}抄送人`"
            :loading="ccLoading"
            :disabled="ccLoading || ccLoadError"
          >
            <ElOption
              v-for="user in ccUserOptions"
              :key="user.id"
              :label="user.code ? `${user.name}（${user.code}）` : user.name"
              :value="user.id"
            />
          </ElSelect>
        </ElFormItem>
      </ElForm>
    </section>

    <!-- 历史延期记录：列表列走配置驱动，状态条件色 / 审批操作走插槽；原表无斑马纹 -->
    <div class="history-title">历史延期记录</div>
    <DynamicTable
      menu="bidding"
      sub-page="bidding_fee"
      sub-module="extension_column"
      :data="history as unknown as Record<string, unknown>[]"
      size="small"
      :stripe="false"
      :action-width="120"
      :hidden-codes="historyHiddenCodes"
      empty-text="暂无延期记录"
    >
      <template #col:attachments="{ row }">
        <AttachmentListView :model-value="row.attachments as FeeExtension['attachments']" />
      </template>
      <template #col:status="{ row }">
        <ElTag :type="statusTag(row.status as string)" size="small" disable-transitions>{{
          row.status
        }}</ElTag>
      </template>
      <template #actions="{ row }">
        <template v-if="row.status === '待审核'">
          <ElButton link type="primary" @click="review(row as unknown as FeeExtension, true)"
            >通过</ElButton
          >
          <ElButton link type="danger" @click="review(row as unknown as FeeExtension, false)"
            >驳回</ElButton
          >
        </template>
        <span v-else>-</span>
      </template>
    </DynamicTable>

    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" :disabled="pending || ccLoading || ccLoadError" @click="handleSubmit"
        >提交申请</ElButton
      >
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import {
    addExtension,
    FEE_EXTENSION_CC_ROLES,
    getExtensionList,
    reviewExtension,
    type BiddingFee,
    type FeeExtension,
    type FeeExtensionCcRecipients
  } from '@/api/biddingFee'
  import { getBiddingDetail } from '@/api/bidding'
  import { getUserList } from '@/api/organization'
  import { getContractList, type Contract } from '@/api/contract'
  import type { CustomerAttachment as Attachment } from '@/api/customer'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { getDeliveryOwnerIds, splitBiddingOwnerNames } from '@/utils/biddingOwners'
  import { CONTRACT_ATTACHMENT_ACCEPT } from '@/config/contractRules'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import CustomerAttachmentField from '@/views/customer/archive/components/CustomerAttachmentField.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'

  defineOptions({ name: 'ExtensionDialog' })

  const props = defineProps<{ open: boolean; fee: BiddingFee | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const submitting = ref(false)
  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const history = ref<FeeExtension[]>([])
  const contracts = ref<Contract[]>([])
  const pending = computed(() => history.value.some((e) => e.status === '待审核'))

  const isPerformance = computed(() => props.fee?.feeType === '履约保证金')
  const ccRecipients = ref<FeeExtensionCcRecipients>({ delivery: [], market: [] })
  const ccUserOptions = ref<Array<{ id: number; name: string; code?: string }>>([])
  const ccLoading = ref(false)
  const ccLoadError = ref(false)
  // 履约保证金选了合同就不用写原因/附件；未选则两者必填
  const contractMirror = ref<number | undefined>()
  const hiddenCodes = computed(() => {
    if (!isPerformance.value) return ['extContractId', 'extNoContractReason', 'extAttachments']
    return contractMirror.value ? ['extNoContractReason', 'extAttachments'] : []
  })
  // 历史记录的审批依据列（关联合同 / 无法关联原因 / 附件）只属履约保证金
  const historyHiddenCodes = computed(() =>
    isPerformance.value ? [] : ['contractName', 'noContractReason', 'attachments']
  )
  function onContractChange(v: number | undefined, set: (v: unknown) => void) {
    set(v)
    contractMirror.value = v || undefined
  }
  function onFieldChange(code: string, value: unknown) {
    if (code === 'extContractId') contractMirror.value = (value as number) || undefined
  }

  /** 日期工具：本地 YYYY-MM-DD / 加 n 个月（月末溢出截断到目标月最后一天） */
  const p2 = (n: number) => String(n).padStart(2, '0')
  const ymd = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
  function addMonths(s: string, n: number) {
    const [y, m, d] = s.split('-').map(Number)
    const last = new Date(y, m - 1 + n + 1, 0).getDate()
    return ymd(new Date(y, m - 1 + n, Math.min(d, last)))
  }
  /** 可选区间：晚于 base（原预计回款时间，已过期或未填按今天），至多 base + 6 个月（与服务端同口径） */
  const range = computed(() => {
    const today = ymd(new Date())
    const cur = props.fee?.expectedRefundDate || ''
    const base = cur && cur > today ? cur : today
    return { base, max: addMonths(base, 6) }
  })
  const rangeText = computed(() => `${range.value.base} 之后 ~ ${range.value.max}（最长 6 个月）`)
  function outOfRange(date: Date) {
    const s = ymd(date)
    return s <= range.value.base || s > range.value.max
  }

  // 后端状态值为 待审核/通过/驳回（兼容「已通过/已驳回」写法）
  function statusTag(status: string): 'warning' | 'success' | 'danger' {
    if (status === '通过' || status === '已通过') return 'success'
    if (status === '驳回' || status === '已驳回') return 'danger'
    return 'warning'
  }

  async function loadHistory() {
    if (!props.fee) return
    try {
      const { data } = await getExtensionList(props.fee.id)
      history.value = data || []
    } catch {
      history.value = []
    }
  }

  /** 履约保证金：拉本投标项目下的合同（排除流程作废/合同作废/合同终止） */
  async function loadContracts() {
    contracts.value = []
    if (!isPerformance.value || !props.fee?.biddingId) return
    try {
      const biddingId = props.fee.biddingId
      contracts.value = await fetchAllPages((p) =>
        getContractList({ biddingId, excludeDead: true, ...p })
      )
    } catch {
      contracts.value = []
    }
  }

  async function loadCcOptions(biddingId: number, isCancelled: () => boolean) {
    ccLoading.value = true
    try {
      const [users, project] = await Promise.all([
        fetchAllPages((p) => getUserList({ status: 1, ...p })),
        getBiddingDetail(biddingId).then(({ data }) => data, () => null)
      ])
      if (isCancelled()) return
      ccUserOptions.value = users
      if (!project) return
      const deliveryIds = new Set(getDeliveryOwnerIds(project))
      ccRecipients.value.delivery = ccUserOptions.value
        .filter((user) => deliveryIds.has(user.id))
        .map((user) => user.id)
      ccRecipients.value.market = splitBiddingOwnerNames(project.marketOwner).flatMap((name) => {
        const matches = ccUserOptions.value.filter((user) => user.name === name)
        return matches.length === 1 ? [matches[0].id] : []
      })
    } catch {
      if (!isCancelled()) ccLoadError.value = true
    } finally {
      if (!isCancelled()) ccLoading.value = false
    }
  }

  watch(
    () => props.open,
    (val, _previous, onCleanup) => {
      visible.value = val
      if (val) {
        let cancelled = false
        onCleanup(() => { cancelled = true })
        contractMirror.value = undefined
        ccRecipients.value = { delivery: [], market: [] }
        ccUserOptions.value = []
        ccLoading.value = false
        ccLoadError.value = false
        if (isPerformance.value && props.fee?.biddingId) {
          void loadCcOptions(props.fee.biddingId, () => cancelled)
        }
        loadHistory()
        loadContracts()
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function handleSubmit() {
    const runtime = runtimeRef.value
    if (!props.fee || !runtime) return
    if (!(await runtime.validate())) return
    const model = runtime.getModel()
    const contractId = isPerformance.value ? (model.extContractId as number) || null : null
    const noContractReason = String(model.extNoContractReason || '').trim()
    const attachments = (model.extAttachments as Attachment[]) || []
    if (isPerformance.value && !contractId) {
      if (!noContractReason) return ElMessage.warning('未关联合同时请写明无法关联的原因')
      if (!attachments.length) return ElMessage.warning('未关联合同时请上传附件')
    }
    const cc = isPerformance.value ? ccRecipients.value : undefined
    const missingRole = cc && FEE_EXTENSION_CC_ROLES.find(({ key }) => !cc[key].length)
    if (missingRole) return ElMessage.warning(`请选择${missingRole.label}抄送人`)
    submitting.value = true
    try {
      await addExtension({
        feeId: props.fee.id,
        newDueDate: model.newDueDate as string,
        reason: model.reason as string,
        contractId,
        noContractReason: contractId ? '' : noContractReason,
        attachments: contractId ? [] : attachments,
        ...(cc ? { ccRecipients: cc } : {})
      })
      ElMessage.success('延期申请已提交，待审批')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  /** 审批延期：驳回须填意见；通过后预计回款时间更新并派回款提醒待办 */
  async function review(row: FeeExtension, pass: boolean) {
    let comment = ''
    try {
      const res = await ElMessageBox.prompt(
        pass
          ? `通过后预计回款时间将改为 ${row.newDueDate}，并给发起人生成回款提醒待办。${row.ccRecipients ? '同时抄送申请单上所选人员。' : ''}`
          : '请填写驳回意见',
        pass ? '审批通过' : '驳回延期',
        {
          confirmButtonText: pass ? '通过' : '驳回',
          cancelButtonText: '取消',
          inputPlaceholder: pass ? '审批意见（选填）' : '驳回意见（必填）',
          inputValidator: (v) => pass || !!v?.trim() || '请填写驳回意见'
        }
      )
      comment = (res as { value: string }).value || ''
    } catch {
      return
    }
    try {
      await reviewExtension({ id: row.id, pass, comment })
      ElMessage.success(pass ? '已通过，预计回款时间已更新' : '已驳回')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    }
  }

  function handleClosed() {
    contractMirror.value = undefined
    runtimeRef.value?.setModel({
      newDueDate: '',
      reason: '',
      extContractId: undefined,
      extNoContractReason: '',
      extAttachments: []
    })
  }
</script>

<style lang="scss" scoped>
  .fee-info {
    margin-bottom: 16px;
  }
  .pending-tip {
    margin-bottom: 16px;
  }
  .ext-form {
    margin-top: 4px;
  }
  .required-mark {
    margin-right: 4px;
    color: var(--el-color-danger);
  }
  .field-tip {
    margin-top: 4px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.4;
  }
  .cc-section {
    margin: 16px 0 20px;
  }
  .cc-tip {
    margin: 0 0 12px;
    color: var(--el-text-color-secondary);
    font-size: 13px;
  }
  .cc-form {
    max-width: 640px;
  }
  .history-title {
    font-size: 14px;
    font-weight: 600;
    color: var(--el-text-color-primary);
    margin: 8px 0 12px;
  }
</style>
