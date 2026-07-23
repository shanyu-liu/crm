<!-- 二次分配弹窗：为待分配商机（单条或批量）指定最终负责人 -->
<template>
  <ElDialog v-model="visible" title="分配商机" width="480px" @closed="handleClosed">
    <ElForm ref="formRef" :model="form" :rules="formRules" label-width="100px" class="annot-pending-assign-field-assign-form">
      <ElFormItem label="待分配商机">
        <span>{{ summaryText }}</span>
      </ElFormItem>
      <ElFormItem label="负责人" prop="ownerId">
        <ElSelect
          v-model="form.ownerId"
          filterable
          placeholder="请选择最终负责人"
          style="width: 100%"
        >
          <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
        </ElSelect>
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { batchAssign } from '@/api/opportunity'

  defineOptions({ name: 'OpportunityAssignDialog' })

  interface UserOption {
    id: number
    name: string
  }

  const props = defineProps<{
    open: boolean
    // 待分配商机 ID 集合，支持单条与批量
    ids: number[]
    // 首条商机名称，仅供单条时提示展示
    firstName: string
    userOptions: UserOption[]
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const submitLoading = ref(false)
  const formRef = ref<FormInstance>()
  const form = reactive({ ownerId: undefined as number | undefined })

  const formRules: FormRules = {
    ownerId: [{ required: true, message: '请选择负责人', trigger: 'change' }]
  }

  // 单条展示名称，多条展示数量
  const summaryText = computed(() =>
    props.ids.length === 1 ? props.firstName || '1 个商机' : `已选 ${props.ids.length} 个商机`
  )

  watch(
    () => props.open,
    (val) => (visible.value = val)
  )
  watch(visible, (val) => emit('update:open', val))

  /** 提交分配 */
  async function handleSubmit() {
    if (props.ids.length === 0) {
      ElMessage.warning('请先选择要分配的商机')
      return
    }
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      const owner = props.userOptions.find((u) => u.id === form.ownerId)
      const { data } = await batchAssign(props.ids, form.ownerId as number, owner?.name || '')
      ElMessage.success(`已分配 ${data?.count ?? props.ids.length} 个商机`)
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitLoading.value = false
    }
  }

  /** 关闭时重置表单 */
  function handleClosed() {
    formRef.value?.resetFields()
    form.ownerId = undefined
  }
</script>
