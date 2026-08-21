<!-- 线索基本信息编辑表单：新增/编辑共用。客户单位/地区/线索详情由「页面字段编排」配置驱动，
     客户单位下拉带出档案名留存；通过 ref 暴露 submit()，对外契约与商机 InfoEdit 一致。 -->
<template>
  <div class="clue-info-edit">
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="clue"
      sub-page="clue_list"
      sub-module="clue_basic"
      label-width="90px"
      @loaded="onLoaded"
    >
      <!-- 客户单位：关联客户档案下拉（选填，转商机时必填），选中后带出档案名留存 -->
      <template #field:customerId="{ value, set }">
        <ElSelect fit-input-width
          :model-value="(value as number | null) ?? undefined"
          filterable
          clearable
          placeholder="请选择客户单位（选填，转商机时必填）"
          style="width: 100%"
          @change="(id: number | null) => onCustomerChange(id, set)"
        >
          <ElOption v-for="c in customerOptions" :key="c.id" :label="c.name" :value="c.id" />
        </ElSelect>
      </template>
    </DynamicFormRuntime>
  </div>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import { addClue, updateClue, type Clue } from '@/api/clue'
  import { getCustomerOptions } from '@/api/customer'

  defineOptions({ name: 'ClueInfoEdit' })

  // editData 有值即编辑态，回填其基本字段；null/undefined 为新增态
  const props = defineProps<{ editData?: Clue | null }>()
  const emit = defineEmits<{ (e: 'success', saved: Clue): void }>()

  interface CustomerOption {
    id: number
    name: string
  }

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const submitting = ref(false)
  const customerOptions = ref<CustomerOption[]>([])
  // 客户单位档案名冗余留存：随客户单位选择带出，供详情/转商机展示（客户名称由用户自由填写，不再由此带出）
  const customerUnitName = ref('')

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

  /** 配置加载完成：编辑态回填线索基本字段，新增态显式清空（避免同实例复用残留旧值） */
  function onLoaded() {
    const d = props.editData
    if (d && d.id) {
      runtimeRef.value?.setModel({
        customerName: d.customerName || '',
        customerId: d.customerId ?? null,
        regionPath: Array.isArray(d.regionPath) ? [...d.regionPath] : [],
        detail: d.detail || ''
      })
      customerUnitName.value = d.customerUnitName || ''
    } else {
      runtimeRef.value?.setModel({
        customerName: '',
        customerId: null,
        regionPath: [],
        detail: ''
      })
      customerUnitName.value = ''
    }
  }

  /** 客户单位选择变化：写回模型并带出客户单位档案名（不影响用户自由填写的客户名称） */
  function onCustomerChange(id: number | null, set: (v: unknown) => void) {
    set(id)
    customerUnitName.value = customerOptions.value.find((c) => c.id === id)?.name || ''
  }

  /** 提交表单：由父级通过 ref 调用，成功返回 true */
  async function submit(): Promise<boolean> {
    const runtime = runtimeRef.value
    if (!runtime) return false
    if (!(await runtime.validate())) return false
    submitting.value = true
    try {
      const model = runtime.getModel()
      const payload = {
        customerId: (model.customerId as number | null) ?? null,
        customerName: (model.customerName as string) || '',
        customerUnitName: customerUnitName.value,
        regionPath: (model.regionPath as string[]) || [],
        detail: (model.detail as string) || ''
      }
      let saved: Clue
      if (props.editData && props.editData.id) {
        const { data } = await updateClue(props.editData.id, payload)
        saved =
          data && typeof data === 'object'
            ? (data as Clue)
            : ({ ...props.editData, ...payload } as Clue)
        ElMessage.success('更新成功')
      } else {
        const { data } = await addClue(payload)
        saved = data as Clue
        ElMessage.success('录入成功')
      }
      emit('success', saved)
      return true
    } catch (error: any) {
      if (error && error.message) ElMessage.error(error.message)
      return false
    } finally {
      submitting.value = false
    }
  }

  // editData 变化时按需加载客户选项并触发引擎重新加载配置（onLoaded 负责回填/清空）
  watch(
    () => props.editData,
    () => {
      loadCustomers()
      runtimeRef.value?.reload()
    },
    { immediate: true }
  )

  defineExpose({ submit, submitting })
</script>

<style lang="scss" scoped>
  .clue-info-edit {
    display: flex;
    flex-direction: column;
  }
</style>
