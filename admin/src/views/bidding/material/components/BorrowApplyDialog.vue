<!-- 证照借阅申请弹窗：填写借阅用途与使用起止时间，提交后进入借阅审批队列 -->
<template>
  <ElDrawer
    :model-value="modelValue"
    title="借阅申请"
    size="1600px"
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
    @closed="resetForm"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="100px">
      <ElFormItem label="借阅证照">
        <ElInput :model-value="targetName" disabled />
      </ElFormItem>
      <ElFormItem label="使用时间" prop="dateRange">
        <ElDatePicker
          v-model="form.dateRange"
          type="daterange"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          value-format="YYYY-MM-DD"
          style="width: 100%"
        />
      </ElFormItem>
      <ElFormItem label="借阅用途" prop="purpose">
        <ElInput
          v-model="form.purpose"
          type="textarea"
          :rows="3"
          maxlength="200"
          show-word-limit
          placeholder="请说明借阅用途"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">提交申请</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { applyBorrow, type BorrowTargetType } from '@/api/biddingMaterial'

  defineOptions({ name: 'MaterialBorrowApplyDialog' })

  // 仅资质证照可借阅（标书材料不设借阅），审批在工作台处理
  const props = withDefaults(
    defineProps<{
      modelValue: boolean
      /** 借阅对象类型 */
      targetType?: BorrowTargetType
      /** 借阅证照 id */
      targetId: number | null
      /** 借阅证照名称（展示用） */
      targetName: string
    }>(),
    { targetType: 'license' }
  )

  const emit = defineEmits<{
    (e: 'update:modelValue', v: boolean): void
    /** 申请提交成功 */
    (e: 'success'): void
  }>()

  const formRef = ref<FormInstance>()
  const submitLoading = ref(false)
  const initialForm = () => ({
    dateRange: [] as string[],
    purpose: ''
  })
  const form = reactive(initialForm())
  const rules: FormRules = {
    dateRange: [{ required: true, message: '请选择使用时间', trigger: 'change' }],
    purpose: [{ required: true, message: '请填写借阅用途', trigger: 'blur' }]
  }

  async function handleSubmit() {
    if (!props.targetId) return
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      await applyBorrow({
        targetType: props.targetType,
        targetId: props.targetId,
        purpose: form.purpose,
        startDate: form.dateRange[0] || '',
        endDate: form.dateRange[1] || ''
      })
      ElMessage.success('借阅申请已提交，等待审批')
      emit('update:modelValue', false)
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitLoading.value = false
    }
  }

  function resetForm() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
</script>
