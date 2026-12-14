<!-- 投标还款申请弹窗（四种费用都可申请）：直接填写本次还款金额，提交后走人工审批。
     与往来款无任何关联：不选到款、不占用到款余额。
     未确认金额 / 本次还款金额 / 备注 / 附件由「页面字段编排」配置驱动（bidding/bidding_fee/repay_apply）。 -->
<template>
  <ElDialog
    :model-value="open"
    title="投标还款申请"
    width="720px"
    destroy-on-close
    @update:model-value="emit('update:open', $event)"
  >
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="bidding"
      sub-page="bidding_fee"
      sub-module="repay_apply"
      label-width="170px"
      @loaded="onLoaded"
    >
      <template #field:repayUnconfirmedAmount>
        <span class="readonly-text">{{ formatAmount(fee?.unconfirmedAmount) }}</span>
        <span v-if="confirming > 0" class="field-tip"
          >（其中确认流程中 {{ formatAmount(confirming) }}，本次最多可还
          {{ formatAmount(max) }}）</span
        >
      </template>
      <template #field:repayAmount="{ value, set }">
        <ElInputNumber
          :model-value="(value as number | undefined) ?? undefined"
          :min="0"
          :max="max"
          :precision="2"
          :controls="false"
          aria-label="本次还款金额"
          placeholder="请输入本次还款金额"
          style="width: 240px"
          @update:model-value="set"
        />
        <span class="field-tip">（不超过可还款金额 {{ formatAmount(max) }}）</span>
      </template>
      <template #field:repayAttachments="{ value, set }">
        <CustomerAttachmentField
          :model-value="(value as Attachment[]) || []"
          :accept="CONTRACT_ATTACHMENT_ACCEPT"
          tip="还款凭证等相关附件"
          @update:model-value="set"
        />
      </template>
    </DynamicFormRuntime>

    <template #footer>
      <ElButton @click="emit('update:open', false)">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, computed } from 'vue'
  import { ElMessage } from 'element-plus'
  import { addRepay, repayableOf, type BiddingFee } from '@/api/biddingFee'
  import type { CustomerAttachment as Attachment } from '@/api/customer'
  import { CONTRACT_ATTACHMENT_ACCEPT } from '@/config/contractRules'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import CustomerAttachmentField from '@/views/customer/archive/components/CustomerAttachmentField.vue'
  import { errorText } from '@/utils/errorText'

  defineOptions({ name: 'RepayDialog' })

  const props = defineProps<{ open: boolean; fee: BiddingFee | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const submitting = ref(false)

  const confirming = computed(() => Number(props.fee?.confirmingAmount) || 0)
  const max = computed(() => (props.fee ? Math.max(0, repayableOf(props.fee)) : 0))

  function formatAmount(v: unknown) {
    return Number(v || 0).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })
  }

  function onLoaded() {
    runtimeRef.value?.setModel({ repayAmount: undefined, repayRemark: '', repayAttachments: [] })
  }

  async function handleSubmit() {
    const rt = runtimeRef.value
    if (!props.fee || !rt) return
    if (!(await rt.validate())) return
    // 读单个字段用 getValue：getModel 会剔除字段权限只读的键，只读时会误读为空
    const amount = Number(rt.getValue('repayAmount'))
    if (!(amount > 0)) return ElMessage.warning('还款金额须大于 0')
    if (amount > max.value)
      return ElMessage.warning(`还款金额不能超过可还款金额 ${formatAmount(max.value)} 元`)
    submitting.value = true
    try {
      await addRepay({
        feeId: props.fee.id,
        amount,
        remark: String(rt.getValue('repayRemark') || '').trim(),
        attachments: (rt.getValue('repayAttachments') as Attachment[]) || []
      })
      ElMessage.success('还款申请已提交，待审批')
      emit('update:open', false)
      emit('success')
    } catch (error: unknown) {
      // 服务端返回明确原因时才提示
      const message = errorText(error, '')
      if (message) ElMessage.error(message)
    } finally {
      submitting.value = false
    }
  }
</script>

<style lang="scss" scoped>
  .readonly-text {
    color: var(--el-text-color-regular);
  }

  .field-tip {
    margin-left: 8px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
</style>
