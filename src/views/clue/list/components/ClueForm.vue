<!-- 手工录入线索弹窗：客户单位/地区/线索详情由「页面字段编排」配置驱动，来源由系统自动生成为「手工录入」 -->
<template>
  <ElDialog
    v-model="visible"
    title="手工录入线索"
    width="520px"
    append-to-body
    @closed="handleClosed"
  >
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="clue"
      sub-page="clue_list"
      sub-module="clue_basic"
      label-width="90px"
    >
      <!-- 客户单位：关联客户档案下拉，选中后写回模型并同步冗余客户名称 -->
      <template #field:customerId="{ value, set }">
        <ElSelect
          :model-value="(value as number | null) ?? undefined"
          filterable
          clearable
          placeholder="请选择客户单位"
          style="width: 100%"
          @change="(id: number | null) => onCustomerChange(id, set)"
        >
          <ElOption v-for="c in customerOptions" :key="c.id" :label="c.name" :value="c.id" />
        </ElSelect>
      </template>
    </DynamicFormRuntime>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDialog>
</template>
<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import { addClue } from '@/api/clue'
  import { getCustomerOptions } from '@/api/customer'

  defineOptions({ name: 'ClueForm' })

  const visible = defineModel<boolean>('open', { default: false })
  const emit = defineEmits<{ success: [] }>()

  interface CustomerOption {
    id: number
    name: string
  }

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const submitting = ref(false)
  const customerOptions = ref<CustomerOption[]>([])
  // 客户名称冗余留存：随客户单位选择带出，便于列表直接展示
  const customerName = ref('')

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

  // 弹窗打开时按需加载客户选项
  watch(visible, (val) => {
    if (val) loadCustomers()
  })

  /** 客户单位选择变化：写回模型并同步冗余客户名称 */
  function onCustomerChange(id: number | null, set: (v: unknown) => void) {
    set(id)
    customerName.value = customerOptions.value.find((c) => c.id === id)?.name || ''
  }

  /** 提交录入 */
  async function handleSubmit() {
    const runtime = runtimeRef.value
    if (!runtime) return
    if (!(await runtime.validate())) return
    submitting.value = true
    try {
      const model = runtime.getModel()
      await addClue({
        customerId: (model.customerId as number | null) ?? null,
        customerName: customerName.value,
        regionPath: (model.regionPath as string[]) || [],
        detail: (model.detail as string) || ''
      })
      ElMessage.success('录入成功')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error && error.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  /** 弹窗关闭后重置表单 */
  function handleClosed() {
    runtimeRef.value?.setModel({ customerId: null, regionPath: [], detail: '' })
    customerName.value = ''
  }
</script>
