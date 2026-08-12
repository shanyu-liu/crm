<!-- 财务信息二级弹窗：编辑单条年度财务指标，字段由「页面字段编排」配置驱动
     （bidding/bidding_credit/credit_basic_finance_form）。审计报告/完税证明走文件上传插槽；
     资产负债率/流动比率为派生只读值，不入编排，随录入实时反算。确定后回传父级子表。 -->
<template>
  <ElDialog
    :model-value="modelValue"
    :title="isEditing ? '编辑财务信息' : '添加财务信息'"
    width="720px"
    append-to-body
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
    @closed="handleClosed"
  >
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="bidding"
      sub-page="bidding_credit"
      sub-module="credit_basic_finance_form"
      label-width="130px"
      @loaded="onLoaded"
      @field-change="onFieldChange"
    >
      <!-- 近三年审计报告：PDF -->
      <template #field:auditReportFile="{ value, set }">
        <FileUploadField :model-value="value as string" accept="PDF" @update:model-value="set" />
      </template>
      <!-- 完税证明：PDF/图片 -->
      <template #field:taxCertFile="{ value, set }">
        <FileUploadField
          :model-value="value as string"
          accept="PDF/图片"
          @update:model-value="set"
        />
      </template>
    </DynamicFormRuntime>
    <!-- 派生只读指标：随录入实时反算，不参与字段编排 -->
    <ElDescriptions :column="2" border size="small" class="ratio-info">
      <ElDescriptionsItem label="资产负债率">{{ debtRatio }}</ElDescriptionsItem>
      <ElDescriptionsItem label="流动比率">{{ currentRatio }}</ElDescriptionsItem>
    </ElDescriptions>
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="primary" @click="handleConfirm">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import FileUploadField from './FileUploadField.vue'
  import type { CreditFinance } from '@/api/enterpriseCredit'

  const props = defineProps<{ modelValue: boolean; finance: CreditFinance | null }>()
  const emit = defineEmits<{
    'update:modelValue': [v: boolean]
    save: [data: CreditFinance]
  }>()

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const isEditing = ref(false)
  const initialModel = (): Partial<CreditFinance> => ({
    year: '',
    totalAssets: undefined,
    currentAssets: undefined,
    nonCurrentAssets: undefined,
    totalLiabilities: undefined,
    currentLiabilities: undefined,
    nonCurrentLiabilities: undefined,
    revenue: undefined,
    totalProfit: undefined,
    netProfit: undefined,
    operatingCashFlow: undefined,
    auditReportFile: '',
    taxCertFile: ''
  })

  // 本地副本仅供派生指标实时计算，随 @field-change 同步；提交仍以 getModel() 为准
  const liveModel = reactive<Record<string, unknown>>({ ...initialModel() })
  // 首次打开时 ElDialog 内容懒渲染，运行时组件尚未挂载，需等 @loaded 后再回填
  let pendingModel: Partial<CreditFinance> | null = null

  function applyModel(model: Partial<CreditFinance>) {
    runtimeRef.value?.setModel({ ...model } as Record<string, unknown>)
    Object.assign(liveModel, initialModel(), model)
  }

  // 打开时载入待编辑数据；finance 为空表示新增
  watch(
    () => props.modelValue,
    (open) => {
      if (!open) return
      isEditing.value = !!props.finance
      const model = props.finance ? { ...initialModel(), ...props.finance } : initialModel()
      if (runtimeRef.value) applyModel(model)
      else pendingModel = model
    }
  )

  function onLoaded() {
    if (pendingModel) {
      applyModel(pendingModel)
      pendingModel = null
    }
  }

  function onFieldChange(dictCode: string, value: unknown) {
    liveModel[dictCode] = value
  }

  const toNum = (v: unknown) => (typeof v === 'number' ? v : NaN)
  /** 资产负债率 = 负债总额 ÷ 资产总额 × 100%（资产总额为0或未填时无法计算） */
  const debtRatio = computed(() => {
    const assets = toNum(liveModel.totalAssets)
    const liabilities = toNum(liveModel.totalLiabilities)
    if (Number.isNaN(assets) || Number.isNaN(liabilities) || assets === 0) return '-'
    return `${((liabilities / assets) * 100).toFixed(2)}%`
  })
  /** 流动比率 = 流动资产 ÷ 流动负债（流动负债为0或未填时无法计算） */
  const currentRatio = computed(() => {
    const ca = toNum(liveModel.currentAssets)
    const cl = toNum(liveModel.currentLiabilities)
    if (Number.isNaN(ca) || Number.isNaN(cl) || cl === 0) return '-'
    return (ca / cl).toFixed(2)
  })

  async function handleConfirm() {
    const runtime = runtimeRef.value
    if (!runtime) return
    if (!(await runtime.validate())) return
    const model = runtime.getModel()
    emit('save', { ...(props.finance || {}), ...model } as CreditFinance)
    emit('update:modelValue', false)
  }

  function handleClosed() {
    runtimeRef.value?.setModel(initialModel() as Record<string, unknown>)
    Object.assign(liveModel, initialModel())
    pendingModel = null
  }
</script>

<style scoped>
  .ratio-info {
    margin-top: 8px;
  }
</style>

