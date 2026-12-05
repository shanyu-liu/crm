<!-- 线索标记作废抽屉：填写无效原因后作废线索（替代删除），提交成功后通知父级刷新列表 -->
<template>
  <ElDrawer
    :model-value="modelValue"
    title="标记线索作废"
    size="1600px"
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
  >
    <!-- v-if 保证每次打开重新挂载，触发引擎清空回填 -->
    <DynamicFormRuntime
      v-if="modelValue"
      ref="runtimeRef"
      menu="clue"
      sub-page="clue_list"
      sub-module="clue_void"
      label-width="90px"
    />
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDrawer>
</template>
<script setup lang="ts">
  import { ref } from 'vue'
  import { ElMessage } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import { voidClue } from '@/api/clue'

  const props = defineProps<{
    /** 抽屉显示状态 */
    modelValue: boolean
    /** 待作废的线索 id */
    clueId: number | null
  }>()

  const emit = defineEmits<{
    'update:modelValue': [value: boolean]
    /** 作废成功，父级据此刷新列表 */
    success: []
  }>()

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const submitting = ref(false)

  /** 提交标记作废 */
  async function handleSubmit() {
    const rt = runtimeRef.value
    if (props.clueId == null || !rt) return
    if (!(await rt.validate())) return
    try {
      submitting.value = true
      const model = rt.getModel()
      await voidClue(props.clueId, {
        invalidReason: (model.invalidReason as string) || ''
      })
      ElMessage.success('已标记为作废')
      emit('update:modelValue', false)
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }
</script>
