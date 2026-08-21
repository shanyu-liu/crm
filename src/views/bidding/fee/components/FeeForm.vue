<!-- 费用申请/编辑弹窗：配置驱动（页面字段编排生效）。常规字段走引擎，
     关联项目/缴纳凭证走插槽，费用类型/状态走 extraOptions；
     保证金专属字段（原到期/回款）为条件固定分区。提交后进入审批流程。 -->
<template>
  <ElDrawer
    v-model="visible"
    :title="isEdit ? '编辑费用记录' : '申请费用'"
    size="960px"
  >
    <!-- v-if 保证每次打开重新挂载，触发引擎按 editData 回填 -->
    <DynamicFormRuntime
      v-if="visible"
      ref="runtimeRef"
      menu="bidding"
      sub-page="bidding_fee"
      sub-module="fee_form"
      label-width="120px"
      :extra-options="extraOptions"
      @loaded="onLoaded"
      @field-change="onFieldChange"
    >
      <!-- 关联投标项目：由项目详情发起时锁定，选中联动项目名称 -->
      <template #field:biddingId="{ value, set }">
        <ElSelect fit-input-width
          :model-value="value as number | undefined"
          placeholder="请选择项目"
          filterable
          :disabled="lockBidding"
          style="width: 100%"
          @update:model-value="(v: any) => onBiddingChange(v, set)"
        >
          <ElOption v-for="b in biddingOptions" :key="b.id" :label="b.name" :value="b.id" />
        </ElSelect>
      </template>
      <!-- 缴纳凭证：文件名占位 -->
      <template #field:payVoucher="{ value, set }">
        <FeeFileField :model-value="value as string" @update:model-value="set" />
      </template>
    </DynamicFormRuntime>

    <!-- 保证金专属字段：仅投标保证金/履约保证金显示（固定分区，不走引擎） -->
    <ElForm v-if="isBondFee" label-width="120px" class="bond-extra">
      <ElRow :gutter="16">
        <ElCol :span="12">
          <ElFormItem label="原到期日期">
            <ElDatePicker
              v-model="bond.originalDueDate"
              type="date"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="回款日期">
            <ElDatePicker
              v-model="bond.refundDate"
              type="date"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="回款金额(元)">
            <ElInputNumber
              v-model="bond.refundAmount"
              :min="0"
              :precision="2"
              :controls="false"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="回款凭证">
            <FeeFileField v-model="bond.refundVoucher" />
          </ElFormItem>
        </ElCol>
      </ElRow>
    </ElForm>

    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">提交</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { FieldOption } from '@/components/DynamicForm/DynamicFieldControl.vue'
  import type { PlacementFieldItem } from '@/api/dictionary'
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

  // 编码枚举选项注入引擎：费用类型/费用状态均为「值=标签」字符串枚举
  const extraOptions = computed<Record<string, FieldOption[]>>(() => ({
    feeType: FEE_TYPES,
    status: FEE_STATUS
  }))

  const visible = ref(false)
  const submitting = ref(false)
  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const biddingOptions = ref<Bidding[]>([])
  const isEdit = computed(() => !!props.editData)
  // 新增且带预设项目时锁定关联项目选择
  const lockBidding = computed(() => !isEdit.value && !!props.presetBidding)

  // 费用类型镜像（引擎 model 不可直接读，靠 field-change 同步）+ 关联项目名称联动
  const feeTypeMirror = ref('')
  const biddingName = ref('')
  const isBondFee = computed(
    () => feeTypeMirror.value === '投标保证金' || feeTypeMirror.value === '履约保证金'
  )

  // 保证金专属字段（固定分区本地承载，提交时并入 payload）
  const bond = reactive({
    originalDueDate: '',
    refundDate: '',
    refundAmount: undefined as number | undefined,
    refundVoucher: ''
  })

  /** 加载关联项目选项，兜底补入预设项目保证锁定项名称正确 */
  async function loadBiddingOptions() {
    try {
      const { data } = await getBiddingList({ page: 1, pageSize: 200 })
      biddingOptions.value = data?.list || []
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

  /** 选择关联项目：写回引擎模型并联动带出项目名称 */
  function onBiddingChange(id: number | undefined, set: (v: unknown) => void) {
    set(id)
    biddingName.value = biddingOptions.value.find((b) => b.id === id)?.name || ''
  }

  /** 引擎字段变化：同步费用类型镜像，切非保证金类型时清空保证金专属字段 */
  function onFieldChange(dictCode: string, value: unknown) {
    if (dictCode !== 'feeType') return
    feeTypeMirror.value = (value as string) || ''
    if (feeTypeMirror.value !== '投标保证金' && feeTypeMirror.value !== '履约保证金') {
      bond.originalDueDate = ''
      bond.refundDate = ''
      bond.refundAmount = undefined
      bond.refundVoucher = ''
    }
  }

  /** 引擎配置加载完成：回填 editData（编辑）或预填/清空（新建） */
  function onLoaded(_fields: PlacementFieldItem[]) {
    const rt = runtimeRef.value
    if (!rt) return
    const d = props.editData
    if (d) {
      rt.setModel({
        biddingId: d.biddingId,
        feeType: d.feeType || '',
        amount: d.amount,
        payDate: d.payDate || '',
        status: d.status || '',
        payVoucher: d.payVoucher || ''
      })
      biddingName.value = d.biddingName || ''
      feeTypeMirror.value = d.feeType || ''
      bond.originalDueDate = d.originalDueDate || ''
      bond.refundDate = d.refundDate || ''
      bond.refundAmount = d.refundAmount ?? undefined
      bond.refundVoucher = d.refundVoucher || ''
    } else {
      // 新建态：清空全部字段，带预设项目时预填并锁定
      rt.setModel({
        biddingId: props.presetBidding?.id,
        feeType: '',
        amount: undefined,
        payDate: '',
        status: '已缴纳',
        payVoucher: ''
      })
      biddingName.value = props.presetBidding?.name || ''
      feeTypeMirror.value = ''
      bond.originalDueDate = ''
      bond.refundDate = ''
      bond.refundAmount = undefined
      bond.refundVoucher = ''
    }
  }

  // 弹窗开合：打开时加载项目选项，关闭时回传父级
  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val) loadBiddingOptions()
    }
  )
  watch(visible, (val) => emit('update:open', val))

  /** 提交：校验 → 取模型 → 并入保证金字段与项目名称 → 新增/更新 */
  async function handleSubmit() {
    const rt = runtimeRef.value
    if (!rt) return
    const ok = await rt.validate()
    if (!ok) return
    try {
      submitting.value = true
      const model = rt.getModel() as Partial<BiddingFee>
      const payload: Partial<BiddingFee> = {
        ...model,
        biddingName: biddingName.value,
        originalDueDate: bond.originalDueDate || null,
        refundDate: bond.refundDate || null,
        refundAmount: bond.refundAmount ?? null,
        refundVoucher: bond.refundVoucher
      }
      if (isEdit.value && props.editData) {
        await updateFee({ ...payload, id: props.editData.id })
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
</script>

<style lang="scss" scoped>
  // 保证金专属分区与引擎表单留出分隔间距
  .bond-extra {
    margin-top: 4px;
  }
</style>
