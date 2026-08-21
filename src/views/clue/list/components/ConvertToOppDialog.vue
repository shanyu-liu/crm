<!-- 转商机补选客户单位抽屉：线索未关联客户单位时，转商机前须补选客户档案 -->
<template>
  <ElDrawer v-model="visible" title="转商机 · 补选客户单位" size="960px" append-to-body @closed="handleClosed">
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="90px">
      <ElFormItem label="客户名称">
        <span class="clue-name">{{ clue?.customerName || '-' }}</span>
      </ElFormItem>
      <ElFormItem label="客户单位" prop="customerId">
        <ElSelect fit-input-width
          v-model="form.customerId"
          filterable
          clearable
          placeholder="请选择客户单位"
          style="width: 100%"
          @change="onCustomerChange"
        >
          <ElOption v-for="c in customerOptions" :key="c.id" :label="c.name" :value="c.id" />
        </ElSelect>
      </ElFormItem>
      <p class="tip">转商机需关联客户单位，请为该线索选择对应的客户档案。</p>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="loading" @click="handleConfirm">确定转化</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import type { FormInstance, FormRules } from 'element-plus'
  import { getCustomerOptions } from '@/api/customer'
  import type { Clue } from '@/api/clue'

  defineOptions({ name: 'ConvertToOppDialog' })

  const visible = defineModel<boolean>('open', { default: false })
  // loading 由父级传入，跟随真实转商机异步（防提交态与请求脱节）
  const props = defineProps<{ clue: Clue | null; loading?: boolean }>()
  const emit = defineEmits<{ confirm: [payload: { customerId: number; customerUnitName: string }] }>()

  interface CustomerOption {
    id: number
    name: string
  }

  const formRef = ref<FormInstance>()
  const customerOptions = ref<CustomerOption[]>([])
  // 表单模型：customerId 关联客户档案，customerUnitName 冗余档案名随选择带出
  const form = reactive<{ customerId: number | null; customerUnitName: string }>({
    customerId: null,
    customerUnitName: ''
  })
  const rules: FormRules = {
    customerId: [{ required: true, message: '请选择客户单位', trigger: 'change' }]
  }

  /** 加载客户单位下拉选项（与商机同一数据源） */
  async function loadCustomers() {
    if (customerOptions.value.length) return
    try {
      const { data } = await getCustomerOptions()
      customerOptions.value = (data || []).map((c: any) => ({ id: c.id, name: c.name }))
    } catch {
      customerOptions.value = []
    }
  }

  // 抽屉打开时加载客户选项并预填线索已有关联（一般为空，兜底回填）
  watch(visible, (val) => {
    if (val) {
      loadCustomers()
      form.customerId = props.clue?.customerId ?? null
      form.customerUnitName = props.clue?.customerUnitName ?? ''
    }
  })

  /** 客户单位选择变化：带出档案名 */
  function onCustomerChange(id: number | null) {
    form.customerUnitName = customerOptions.value.find((c) => c.id === id)?.name || ''
  }

  /** 确认转化：校验通过后回传补选结果（loading/重入由父级 confirming 控制） */
  async function handleConfirm() {
    if (props.loading) return
    const valid = await formRef.value?.validate().catch(() => false)
    if (!valid) return
    emit('confirm', {
      customerId: form.customerId as number,
      customerUnitName: form.customerUnitName
    })
  }

  /** 关闭后重置表单 */
  function handleClosed() {
    form.customerId = null
    form.customerUnitName = ''
  }
</script>

<style lang="scss" scoped>
  .clue-name {
    color: var(--el-text-color-primary);
    font-weight: 600;
  }

  .tip {
    margin: 8px 0 0;
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }
</style>
