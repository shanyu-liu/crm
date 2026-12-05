<!-- 无合同报备审批操作抽屉：填写审批意见后通过/驳回，提交成功后通知父级刷新列表 -->
<template>
  <ElDrawer
    :model-value="modelValue"
    :title="`审批 - ${result}`"
    size="1600px"
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
    @closed="resetForm"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="90px">
      <ElFormItem label="审批意见" prop="comment">
        <ElInput
          v-model="form.comment"
          type="textarea"
          :rows="4"
          maxlength="500"
          show-word-limit
          :placeholder="result === '驳回' ? '驳回时必须填写审批意见' : '选填审批意见'"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit"
        >确定{{ result }}</ElButton
      >
    </template>
  </ElDrawer>
</template>
<script setup lang="ts">
  import { ref, reactive } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { handleBlankDraftApproval } from '@/api/blankDraftApproval'

  const props = defineProps<{
    /** 抽屉显示状态 */
    modelValue: boolean
    /** 待审批的申请 id */
    approvalId: number | null
    /** 审批结果：通过 / 驳回 */
    result: '通过' | '驳回'
  }>()

  const emit = defineEmits<{
    'update:modelValue': [value: boolean]
    /** 审批提交成功，父级据此刷新列表 */
    success: []
  }>()

  const formRef = ref<FormInstance>()
  const submitting = ref(false)
  const form = reactive({ comment: '' })
  // 驳回必须填意见，通过时选填
  const rules: FormRules = {
    comment: [
      {
        validator: (_r, value, cb) => {
          if (props.result === '驳回' && !value?.trim()) {
            cb(new Error('驳回时必须填写审批意见'))
          } else {
            cb()
          }
        },
        trigger: 'blur'
      }
    ]
  }

  /** 提交审批结果 */
  async function handleSubmit() {
    if (props.approvalId == null) return
    try {
      await formRef.value?.validate()
      submitting.value = true
      await handleBlankDraftApproval(props.approvalId, {
        result: props.result,
        comment: form.comment || undefined
      })
      ElMessage.success(props.result === '通过' ? '审批通过' : '已驳回')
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
    form.comment = ''
    formRef.value?.clearValidate()
  }
</script>
