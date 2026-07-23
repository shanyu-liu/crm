<!-- 财务信息二级弹窗：编辑单条年度财务指标，资产负债率/流动比率自动计算，确定后回传父级子表 -->
<template>
  <ElDialog
    :model-value="modelValue"
    :title="isEditing ? '编辑财务信息' : '添加财务信息'"
    width="720px"
    append-to-body
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
    @closed="handleClosed"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="130px">
      <ElRow :gutter="16">
        <ElCol :span="12"
          ><ElFormItem label="年度" prop="year"
            ><ElInput v-model="form.year" placeholder="如 2024" maxlength="4" /></ElFormItem
        ></ElCol>
        <ElCol :span="12"
          ><ElFormItem label="资产总额"
            ><ElInputNumber
              v-model="form.totalAssets"
              :min="0"
              :controls="false"
              style="width: 100%" /></ElFormItem
        ></ElCol>
        <ElCol :span="12"
          ><ElFormItem label="流动资产"
            ><ElInputNumber
              v-model="form.currentAssets"
              :min="0"
              :controls="false"
              style="width: 100%" /></ElFormItem
        ></ElCol>
        <ElCol :span="12"
          ><ElFormItem label="非流动资产"
            ><ElInputNumber
              v-model="form.nonCurrentAssets"
              :min="0"
              :controls="false"
              style="width: 100%" /></ElFormItem
        ></ElCol>
        <ElCol :span="12"
          ><ElFormItem label="负债总额"
            ><ElInputNumber
              v-model="form.totalLiabilities"
              :min="0"
              :controls="false"
              style="width: 100%" /></ElFormItem
        ></ElCol>
        <ElCol :span="12"
          ><ElFormItem label="流动负债"
            ><ElInputNumber
              v-model="form.currentLiabilities"
              :min="0"
              :controls="false"
              style="width: 100%" /></ElFormItem
        ></ElCol>
        <ElCol :span="12"
          ><ElFormItem label="非流动负债"
            ><ElInputNumber
              v-model="form.nonCurrentLiabilities"
              :min="0"
              :controls="false"
              style="width: 100%" /></ElFormItem
        ></ElCol>
        <ElCol :span="12"
          ><ElFormItem label="营业收入"
            ><ElInputNumber
              v-model="form.revenue"
              :min="0"
              :controls="false"
              style="width: 100%" /></ElFormItem
        ></ElCol>
        <ElCol :span="12"
          ><ElFormItem label="利润总额"
            ><ElInputNumber
              v-model="form.totalProfit"
              :controls="false"
              style="width: 100%" /></ElFormItem
        ></ElCol>
        <ElCol :span="12"
          ><ElFormItem label="净利润"
            ><ElInputNumber
              v-model="form.netProfit"
              :controls="false"
              style="width: 100%" /></ElFormItem
        ></ElCol>
        <ElCol :span="12"
          ><ElFormItem label="经营现金流净额"
            ><ElInputNumber
              v-model="form.operatingCashFlow"
              :controls="false"
              style="width: 100%" /></ElFormItem
        ></ElCol>
        <ElCol :span="12"
          ><ElFormItem label="资产负债率"
            ><ElInput :model-value="debtRatio(form)" disabled /></ElFormItem
        ></ElCol>
        <ElCol :span="12"
          ><ElFormItem label="流动比率"
            ><ElInput :model-value="currentRatio(form)" disabled /></ElFormItem
        ></ElCol>
        <ElCol :span="12"
          ><ElFormItem label="近三年审计报告"
            ><FileUploadField v-model="form.auditReportFile" accept="PDF" /></ElFormItem
        ></ElCol>
        <ElCol :span="12"
          ><ElFormItem label="完税证明"
            ><FileUploadField v-model="form.taxCertFile" accept="PDF/图片" /></ElFormItem
        ></ElCol>
      </ElRow>
    </ElForm>
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="primary" @click="handleConfirm">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { type FormInstance, type FormRules } from 'element-plus'
  import FileUploadField from './FileUploadField.vue'
  import type { CreditFinance } from '@/api/enterpriseCredit'

  const props = defineProps<{ modelValue: boolean; finance: CreditFinance | null }>()
  const emit = defineEmits<{
    'update:modelValue': [v: boolean]
    save: [data: CreditFinance]
  }>()

  const formRef = ref<FormInstance>()
  const isEditing = ref(false)
  const initialForm = (): Partial<CreditFinance> => ({
    id: undefined,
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
  const form = reactive<Partial<CreditFinance>>(initialForm())
  const rules: FormRules = {
    year: [{ required: true, message: '请输入年度', trigger: 'blur' }]
  }

  // 打开时载入待编辑数据；finance 为空表示新增
  watch(
    () => props.modelValue,
    (open) => {
      if (!open) return
      if (props.finance) {
        isEditing.value = true
        Object.assign(form, initialForm(), props.finance)
      } else {
        isEditing.value = false
        Object.assign(form, initialForm())
      }
    }
  )

  /** 资产负债率 = 负债总额 ÷ 资产总额 × 100%（资产总额为0或未填时无法计算） */
  function debtRatio(row: Partial<CreditFinance>) {
    if (row.totalAssets == null || row.totalLiabilities == null || row.totalAssets === 0) return '-'
    return `${((row.totalLiabilities / row.totalAssets) * 100).toFixed(2)}%`
  }
  /** 流动比率 = 流动资产 ÷ 流动负债（流动负债为0或未填时无法计算） */
  function currentRatio(row: Partial<CreditFinance>) {
    if (row.currentAssets == null || row.currentLiabilities == null || row.currentLiabilities === 0)
      return '-'
    return (row.currentAssets / row.currentLiabilities).toFixed(2)
  }

  async function handleConfirm() {
    await formRef.value?.validate()
    emit('save', { ...(form as CreditFinance) })
    emit('update:modelValue', false)
  }
  function handleClosed() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
</script>
