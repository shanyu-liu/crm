<!-- 线索标记无效抽屉：填写无效原因后作废线索（替代删除），提交成功后通知父级刷新列表 -->
<template>
  <ElDrawer
    :model-value="modelValue"
    title="标记线索无效"
    size="960px"
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
    @closed="resetForm"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="90px">
      <ElFormItem label="无效原因" prop="invalidReason">
        <ElSelect
          v-model="form.invalidReason"
          fit-input-width
          filterable
          placeholder="请选择无效原因"
          style="width: 100%"
        >
          <ElOption
            v-for="r in INVALID_REASON_OPTIONS"
            :key="r.value"
            :label="r.label"
            :value="r.value"
          />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="原因说明">
        <ElInput
          v-model="form.invalidReasonDesc"
          type="textarea"
          :rows="3"
          maxlength="500"
          show-word-limit
          placeholder="补充说明作废依据"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDrawer>
</template>
<script setup lang="ts">
  import { ref, reactive } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { voidClue } from '@/api/clue'
  import { INVALID_REASON_OPTIONS } from '@/api/opportunity'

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

  const formRef = ref<FormInstance>()
  const submitting = ref(false)
  const form = reactive({
    invalidReason: undefined as number | undefined,
    invalidReasonDesc: ''
  })
  const rules: FormRules = {
    invalidReason: [{ required: true, message: '请选择无效原因', trigger: 'change' }]
  }

  /** 提交标记无效 */
  async function handleSubmit() {
    if (props.clueId == null) return
    try {
      await formRef.value?.validate()
      submitting.value = true
      await voidClue(props.clueId, {
        invalidReason: form.invalidReason!,
        invalidReasonDesc: form.invalidReasonDesc
      })
      ElMessage.success('已标记为无效')
      emit('update:modelValue', false)
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  /** 关闭抽屉时重置表单 */
  function resetForm() {
    formRef.value?.resetFields()
    Object.assign(form, { invalidReason: undefined, invalidReasonDesc: '' })
  }
</script>

