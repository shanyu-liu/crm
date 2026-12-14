<!-- 保证金超期反馈抽屉（投标保证金 / 履约保证金，预计回款时间已过且未还清）：
     填写未还原因与下次提醒时间，提交后走财务审批；通过后到提醒时间给申请人派跟进待办，循环直到还清。
     交付 / 市场抄送人必填（默认带入项目负责人），财务审批通过后抄送。
     下方列出该费用全部反馈记录，审批在审批流程 / 工作台审批中心处理。 -->
<template>
  <ElDrawer v-model="visible" title="超期反馈" size="1600px" @closed="handleClosed">
    <ElDescriptions
      v-if="fee"
      :column="3"
      border
      class="detail-desc-uniform fee-info"
      style="--dd-cols: 3"
    >
      <ElDescriptionsItem label="费用申请ID">{{ fee.code }}</ElDescriptionsItem>
      <ElDescriptionsItem label="费用类型">{{ fee.feeType }}</ElDescriptionsItem>
      <ElDescriptionsItem label="关联招投标项目">{{ fee.biddingName || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="预计回款时间">{{
        fee.expectedRefundDate || '-'
      }}</ElDescriptionsItem>
      <ElDescriptionsItem label="超期天数">{{ fee.overdueDays || 0 }} 天</ElDescriptionsItem>
      <ElDescriptionsItem label="未确认金额(元)">{{
        formatAmount(fee.unconfirmedAmount)
      }}</ElDescriptionsItem>
    </ElDescriptions>

    <ElAlert
      v-if="pending"
      type="warning"
      :closable="false"
      show-icon
      class="pending-tip"
      title="已有超期反馈在审批中，审批完成后才能再次提交"
    />
    <ElAlert
      v-else-if="!overdue"
      type="info"
      :closable="false"
      show-icon
      class="pending-tip"
      title="该费用未超期，无需填写超期反馈"
    />
    <!-- 只有费用申请人本人或超级管理员可提交，其他人只看反馈记录 -->
    <ElAlert
      v-else-if="!submittable"
      type="info"
      :closable="false"
      show-icon
      class="pending-tip"
      :title="`仅费用申请人「${fee?.applicant || '-'}」或超级管理员可提交超期反馈`"
    />

    <ElForm
      v-else
      ref="formRef"
      :model="form"
      :rules="rules"
      label-width="120px"
      class="overdue-form"
    >
      <ElFormItem label="未还原因" prop="reason">
        <ElInput
          v-model="form.reason"
          type="textarea"
          :rows="4"
          maxlength="500"
          show-word-limit
          placeholder="请写明款项未退还的原因及当前进展"
        />
      </ElFormItem>
      <ElFormItem label="下次提醒时间" prop="nextRemindTime">
        <ElDatePicker
          v-model="form.nextRemindTime"
          type="datetime"
          format="YYYY-MM-DD HH:mm"
          value-format="YYYY-MM-DD HH:mm"
          placeholder="自定义提醒时间"
          :disabled-date="beforeToday"
          style="width: 280px"
        />
        <span class="field-tip">到达下次提醒时间后，系统在工作台给申请人派发跟进待办。</span>
      </ElFormItem>
      <ElFormItem label="附件">
        <CustomerAttachmentField
          v-model="form.attachments"
          :accept="CONTRACT_ATTACHMENT_ACCEPT"
          tip="逾期反馈相关附件"
        />
      </ElFormItem>
      <!-- 抄送（交付 / 市场）：必填，默认带入项目负责人，与延期申请共用选择逻辑 -->
      <ElAlert
        v-if="ccLoadError"
        type="warning"
        :closable="false"
        title="通讯录加载失败，请关闭后重试"
        class="pending-tip"
      />
      <ElFormItem
        v-for="role in FEE_EXTENSION_CC_ROLES"
        :key="role.key"
        :label="`${role.label}抄送人`"
        required
      >
        <ElSelect
          v-model="ccRecipients[role.key]"
          multiple
          filterable
          clearable
          :aria-label="`${role.label}抄送人`"
          :placeholder="`请选择${role.label}抄送人`"
          :loading="ccLoading"
          :disabled="ccLoading || ccLoadError"
          style="width: 100%"
        >
          <ElOption
            v-for="user in ccUserOptions"
            :key="user.id"
            :label="user.code ? `${user.name}（${user.code}）` : user.name"
            :value="user.id"
          />
        </ElSelect>
      </ElFormItem>
      <p class="cc-tip">审批通过后，所选人员可在工作台「抄送我」查看未还原因和下次提醒时间。</p>
    </ElForm>

    <div class="history-title">反馈记录</div>
    <ElTable :data="history" border size="small" empty-text="暂无超期反馈">
      <ElTableColumn prop="code" label="反馈单号" width="100" align="center" />
      <ElTableColumn label="状态" width="90" align="center">
        <template #default="{ row }">
          <ElTag :type="statusTag(row.status)" size="small" disable-transitions>{{
            overdueFeedbackStatusText(row.status)
          }}</ElTag>
        </template>
      </ElTableColumn>
      <ElTableColumn label="超期天数" width="90" align="center">
        <template #default="{ row }">{{ row.overdueDaysSnapshot }}</template>
      </ElTableColumn>
      <ElTableColumn prop="reason" label="未还原因" min-width="220" show-overflow-tooltip />
      <ElTableColumn prop="nextRemindTime" label="下次提醒时间" width="150" align="center" />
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

    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton
        type="primary"
        :loading="submitting"
        :disabled="pending || !overdue || !submittable || ccLoading || ccLoadError"
        @click="handleSubmit"
        >提交审批</ElButton
      >
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import {
    addOverdueFeedback,
    getOverdueFeedbackList,
    overdueFeedbackStatusText,
    FEE_EXTENSION_CC_ROLES,
    type BiddingFee,
    type FeeOverdueFeedback
  } from '@/api/biddingFee'
  import { useFeeCcRecipients } from './useFeeCcRecipients'
  import type { CustomerAttachment as Attachment } from '@/api/customer'
  import { CONTRACT_ATTACHMENT_ACCEPT } from '@/config/contractRules'
  import { nowDateTime } from '@/utils/dataprocess/format'
  import CustomerAttachmentField from '@/views/customer/archive/components/CustomerAttachmentField.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'

  defineOptions({ name: 'OverdueFeedbackDrawer' })

  const props = defineProps<{ open: boolean; fee: BiddingFee | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const submitting = ref(false)
  const formRef = ref<FormInstance>()
  const history = ref<FeeOverdueFeedback[]>([])
  const form = reactive({ reason: '', nextRemindTime: '', attachments: [] as Attachment[] })
  // 交付 / 市场抄送人，与延期申请共用选择逻辑
  const {
    ccRecipients,
    ccUserOptions,
    ccLoading,
    ccLoadError,
    resetCc,
    loadCcOptions,
    findMissingCcRole
  } = useFeeCcRecipients()
  // 每次打开递增，关闭或切换费用后旧的通讯录响应作废
  let ccLoadToken = 0

  const overdue = computed(() => (props.fee?.overdueDays || 0) > 0)
  // 服务端按当前查看人派生；字段缺省（旧数据）时不拦，由提交守卫兜底
  const submittable = computed(() => props.fee?.overdueFeedbackSubmittable !== false)
  // 记录未返回前先用列表派生的在审标记兜底，避免加载期间可点提交
  const pending = computed(
    () => !!props.fee?.overdueFeedbackPending || history.value.some((r) => r.status === '待审核')
  )

  // 与服务端同口径：提醒时间须晚于当前时间（精确到分钟）
  const rules: FormRules = {
    reason: [{ required: true, whitespace: true, message: '请填写未还原因', trigger: 'blur' }],
    nextRemindTime: [
      { required: true, message: '请选择下次提醒时间', trigger: 'change' },
      {
        validator: (_r, v: string, cb) =>
          v && v <= nowDateTime().slice(0, 16) ? cb(new Error('下次提醒时间须晚于当前时间')) : cb(),
        trigger: 'change'
      }
    ]
  }

  function beforeToday(date: Date) {
    const t = new Date()
    return date.getTime() < new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime()
  }

  function formatAmount(v: unknown) {
    return Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })
  }

  // 已撤回为灰色，与待审核区分（D68）
  function statusTag(status: string): 'warning' | 'success' | 'danger' | 'info' {
    if (status === '通过') return 'success'
    if (status === '驳回') return 'danger'
    if (status === '已撤回') return 'info'
    return 'warning'
  }

  async function loadHistory() {
    const id = props.fee?.id
    if (!id) return
    try {
      const { data } = await getOverdueFeedbackList(id)
      // 快速切换费用时丢弃已过期的响应，避免旧费用的记录覆盖当前费用
      if (id === props.fee?.id) history.value = data || []
    } catch {
      if (id === props.fee?.id) history.value = []
    }
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (!val) return
      loadHistory()
      // 只有可填写反馈时才拉通讯录并带入项目负责人
      if (overdue.value && submittable.value) {
        resetCc()
        const token = ++ccLoadToken
        void loadCcOptions(props.fee?.biddingId, () => token !== ccLoadToken)
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function handleSubmit() {
    if (!props.fee || !formRef.value) return
    if (!(await formRef.value.validate().catch(() => false))) return
    const missingRole = findMissingCcRole()
    if (missingRole) {
      ElMessage.warning(`请选择${missingRole.label}抄送人`)
      return
    }
    submitting.value = true
    try {
      await addOverdueFeedback({
        feeId: props.fee.id,
        reason: form.reason.trim(),
        nextRemindTime: form.nextRemindTime,
        attachments: form.attachments,
        ccRecipients: {
          delivery: [...ccRecipients.value.delivery],
          market: [...ccRecipients.value.market]
        }
      })
      ElMessage.success('超期反馈已提交，待财务审批')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  function handleClosed() {
    Object.assign(form, { reason: '', nextRemindTime: '', attachments: [] })
    formRef.value?.clearValidate()
    history.value = []
    ccLoadToken++
    resetCc()
  }
</script>

<style lang="scss" scoped>
  .fee-info,
  .pending-tip {
    margin-bottom: 16px;
  }

  .field-tip {
    margin-left: 8px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .cc-tip {
    margin: -8px 0 16px 120px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .history-title {
    margin: 8px 0 12px;
    font-size: 14px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }
</style>
