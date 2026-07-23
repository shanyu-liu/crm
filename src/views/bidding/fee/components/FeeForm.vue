<!-- 费用申请/编辑弹窗：填写费用主表字段，提交后进入审批流程（部门经理→财务→总经理） -->
<template>
  <ElDialog
    v-model="visible"
    :title="isEdit ? '编辑费用记录' : '申请费用'"
    width="640px"
    @closed="handleClosed"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="120px">
      <ElRow :gutter="16">
        <ElCol :span="12">
          <ElFormItem label="关联投标项目" prop="biddingId">
            <!-- 由项目详情发起时锁定关联项目，不可更改 -->
            <ElSelect
              v-model="form.biddingId"
              placeholder="请选择项目"
              filterable
              :disabled="lockBidding"
              style="width: 100%"
              @change="onBiddingChange"
            >
              <ElOption v-for="b in biddingOptions" :key="b.id" :label="b.name" :value="b.id" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="费用类型" prop="feeType">
            <ElSelect v-model="form.feeType" placeholder="请选择费用类型" style="width: 100%">
              <ElOption v-for="t in FEE_TYPES" :key="t" :label="t" :value="t" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="费用金额(元)" prop="amount">
            <ElInputNumber
              v-model="form.amount"
              :min="0"
              :precision="2"
              :controls="false"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="缴纳日期">
            <ElDatePicker
              v-model="form.payDate"
              type="date"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <!-- 保证金类展示到期日期字段 -->
        <ElCol v-if="isBondFee" :span="12">
          <ElFormItem label="原到期日期">
            <ElDatePicker
              v-model="form.originalDueDate"
              type="date"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="费用状态" prop="status">
            <ElSelect v-model="form.status" placeholder="请选择状态" style="width: 100%">
              <ElOption v-for="s in FEE_STATUS" :key="s" :label="s" :value="s" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <!-- 保证金类追踪回款 -->
        <template v-if="isBondFee">
          <ElCol :span="12">
            <ElFormItem label="回款日期">
              <ElDatePicker
                v-model="form.refundDate"
                type="date"
                value-format="YYYY-MM-DD"
                style="width: 100%"
              />
            </ElFormItem>
          </ElCol>
          <ElCol :span="12">
            <ElFormItem label="回款金额(元)">
              <ElInputNumber
                v-model="form.refundAmount"
                :min="0"
                :precision="2"
                :controls="false"
                style="width: 100%"
              />
            </ElFormItem>
          </ElCol>
        </template>
        <ElCol :span="12">
          <ElFormItem label="缴纳凭证">
            <FeeFileField v-model="form.payVoucher" />
          </ElFormItem>
        </ElCol>
        <ElCol v-if="isBondFee" :span="12">
          <ElFormItem label="回款凭证">
            <FeeFileField v-model="form.refundVoucher" />
          </ElFormItem>
        </ElCol>
      </ElRow>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">提交</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { addFee, updateFee, type BiddingFee } from '@/api/biddingFee'
  import { getBiddingList, type Bidding } from '@/api/bidding'
  import FeeFileField from './FeeFileField.vue'

  defineOptions({ name: 'FeeForm' })

  const props = defineProps<{
    open: boolean
    editData: BiddingFee | null
    /** 预设关联投标项目（由项目详情发起时传入，锁定项目不可更改） */
    presetBidding?: { id: number; name: string } | null
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const FEE_TYPES = ['投标报名费', '投标保证金', '投标代理费', '履约保证金']
  const FEE_STATUS = ['已缴纳', '履约中', '已申请延期', '已回款', '已核销', '已逾期']

  const visible = ref(false)
  const submitting = ref(false)
  const formRef = ref<FormInstance>()
  const biddingOptions = ref<Bidding[]>([])
  const isEdit = computed(() => !!props.editData)
  const isBondFee = computed(() => form.feeType === '投标保证金' || form.feeType === '履约保证金')
  // 新增且带预设项目时锁定关联项目选择
  const lockBidding = computed(() => !isEdit.value && !!props.presetBidding)

  // 切换为非保证金类型时清空保证金专属字段，避免提交无意义数据
  watch(
    () => form.feeType,
    (val) => {
      if (val !== '投标保证金' && val !== '履约保证金') {
        form.originalDueDate = ''
        form.refundDate = ''
        form.refundAmount = undefined
        form.refundVoucher = ''
      }
    }
  )

  const initialForm = () => ({
    id: undefined as number | undefined,
    biddingId: undefined as number | undefined,
    biddingName: '',
    feeType: '',
    amount: undefined as number | undefined,
    payDate: '',
    originalDueDate: '',
    status: '已缴纳',
    refundDate: '',
    refundAmount: undefined as number | undefined,
    payVoucher: '',
    refundVoucher: ''
  })
  const form = reactive(initialForm())

  const rules: FormRules = {
    biddingId: [{ required: true, message: '请选择关联投标项目', trigger: 'change' }],
    feeType: [{ required: true, message: '请选择费用类型', trigger: 'change' }],
    amount: [{ required: true, message: '请输入费用金额', trigger: 'blur' }],
    status: [{ required: true, message: '请选择费用状态', trigger: 'change' }]
  }

  async function loadBiddingOptions() {
    try {
      const { data } = await getBiddingList({ page: 1, pageSize: 200 })
      biddingOptions.value = data?.list || []
      // 兜底：预设项目不在列表内时补入，保证锁定项正确显示名称
      if (
        props.presetBidding &&
        !biddingOptions.value.some((b) => b.id === props.presetBidding!.id)
      ) {
        biddingOptions.value.unshift({
          id: props.presetBidding.id,
          name: props.presetBidding.name
        } as Bidding)
      }
    } catch {
      biddingOptions.value = props.presetBidding
        ? [{ id: props.presetBidding.id, name: props.presetBidding.name } as Bidding]
        : []
    }
  }

  function onBiddingChange(id: number) {
    const target = biddingOptions.value.find((b) => b.id === id)
    form.biddingName = target?.name || ''
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val) {
        loadBiddingOptions()
        if (props.editData) {
          Object.assign(form, {
            id: props.editData.id,
            biddingId: props.editData.biddingId,
            biddingName: props.editData.biddingName,
            feeType: props.editData.feeType,
            amount: props.editData.amount,
            payDate: props.editData.payDate || '',
            originalDueDate: props.editData.originalDueDate || '',
            status: props.editData.status,
            refundDate: props.editData.refundDate || '',
            refundAmount: props.editData.refundAmount ?? undefined,
            payVoucher: props.editData.payVoucher,
            refundVoucher: props.editData.refundVoucher
          })
        } else if (props.presetBidding) {
          // 由项目详情发起：预填并锁定关联项目
          form.biddingId = props.presetBidding.id
          form.biddingName = props.presetBidding.name
        }
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      submitting.value = true
      const payload = { ...form }
      if (isEdit.value) {
        await updateFee({ ...payload, id: form.id! })
        ElMessage.success('费用记录已更新')
      } else {
        await addFee(payload)
        ElMessage.success('费用申请已提交')
      }
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  function handleClosed() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
</script>
