<!-- 费用转化弹窗：转招标代理费（投标保证金 / 中标的招标文件费）、转履约保证金（投标保证金），只填一个转化金额。
     提交审批即从源费用拆出一条新费用（审批中），审批通过生效、驳回撤销；
     源费用详情「拆分记录」可查看拆出的那条。金额不超过可转化额度（未确认 − 确认流程中）。 -->
<template>
  <ElDialog
    :model-value="open"
    :title="`转${target}`"
    width="560px"
    append-to-body
    destroy-on-close
    @update:model-value="emit('update:open', $event)"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="180px">
      <ElFormItem label="申请单未确认金额(元)：">
        <span>{{ formatAmount(fee.unconfirmedAmount) }}</span>
      </ElFormItem>
      <ElFormItem :label="`转${target}(元)：`" prop="amount">
        <ElInputNumber
          v-model="form.amount"
          :min="0"
          :max="max"
          :precision="2"
          :controls="false"
          :placeholder="`请输入转${target}金额`"
          :aria-label="`转${target}金额`"
          style="width: 100%"
        />
      </ElFormItem>
    </ElForm>

    <template #footer>
      <ElButton @click="emit('update:open', false)">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDialog>
</template>
<script setup lang="ts">
  import { computed, reactive, ref } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import {
    addFeeConvert,
    repayableOf,
    type BiddingFee,
    type FeeConvertTarget
  } from '@/api/biddingFee'
  import { formatAmount } from './transferForm'

  defineOptions({ name: 'FeeConvertDialog' })

  const props = defineProps<{ open: boolean; fee: BiddingFee; target: FeeConvertTarget }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  // 可转化上限：未确认金额里扣掉已在确认流程中的部分（与还款 / 结转共用额度）
  const max = computed(() => Math.max(0, repayableOf(props.fee)))

  const formRef = ref<FormInstance>()
  const form = reactive<{ amount: number | undefined }>({ amount: undefined })
  const submitting = ref(false)

  const rules: FormRules = {
    amount: [
      {
        required: true,
        validator: (_r, v, cb) => {
          if (!(Number(v) > 0)) return cb(new Error(`请输入大于 0 的转${props.target}金额`))
          if (Number(v) > max.value)
            return cb(new Error(`不能超过可转化金额 ${formatAmount(max.value)} 元`))
          cb()
        },
        trigger: 'blur'
      }
    ]
  }

  async function handleSubmit() {
    const ok = await formRef.value?.validate().catch(() => false)
    if (!ok) return
    submitting.value = true
    try {
      await addFeeConvert({
        feeId: props.fee.id,
        target: props.target,
        bills: [{ amount: Number(form.amount), expectedRefundDate: '', promisedInvoiceDate: '' }]
      })
      ElMessage.success(`转${props.target}已提交审批，已生成一条${props.target}`)
      emit('update:open', false)
      emit('success')
    } catch (error: any) {
      if (error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }
</script>
