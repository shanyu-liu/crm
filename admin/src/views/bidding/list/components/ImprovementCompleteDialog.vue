<!-- 改进措施完成情况登记弹窗：责任人登记完成说明与实际完成时间，提交后关闭对应工作台待办 -->
<template>
  <ElDrawer v-model="visible" title="登记完成情况" size="1600px" @closed="handleClosed">
    <ElDescriptions v-if="improvement" :column="1" border size="small" class="im-info">
      <ElDescriptionsItem label="改进措施">{{ improvement.action }}</ElDescriptionsItem>
      <ElDescriptionsItem label="责任人">{{ improvement.owner || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="计划完成">{{ improvement.deadline || '-' }}</ElDescriptionsItem>
    </ElDescriptions>
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="110px">
      <ElFormItem label="完成情况" prop="completionNote">
        <ElInput
          v-model="form.completionNote"
          type="textarea"
          :rows="4"
          maxlength="2000"
          show-word-limit
          placeholder="请填写改进措施的落实情况与成果"
        />
      </ElFormItem>
      <ElFormItem label="实际完成时间" prop="completedTime">
        <ElDatePicker
          v-model="form.completedTime"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          :disabled-date="afterToday"
          style="width: 280px"
        />
      </ElFormItem>
      <!-- 完成附件：非必填，支持多附件 -->
      <ElFormItem label="完成附件">
        <BidDocAttachmentField v-model="form.completionAttachments" />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">提交</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { completeImprovement, type ImprovementItem } from '@/api/biddingReview'
  import type { BidDocAttachment } from '@/api/bidDocument'
  import { nowDateTime } from '@/utils/dataprocess/format'
  import BidDocAttachmentField from './BidDocAttachmentField.vue'

  defineOptions({ name: 'ImprovementCompleteDialog' })

  const props = defineProps<{ open: boolean; improvement: ImprovementItem | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const submitting = ref(false)
  const formRef = ref<FormInstance>()

  const initialForm = () => ({
    completionNote: '',
    completedTime: '',
    completionAttachments: [] as BidDocAttachment[]
  })
  const form = reactive(initialForm())

  const rules: FormRules = {
    completionNote: [
      { required: true, whitespace: true, message: '请填写完成情况', trigger: 'blur' }
    ],
    completedTime: [{ required: true, message: '请选择实际完成时间', trigger: 'change' }]
  }

  // 实际完成时间不能晚于今天
  function afterToday(date: Date) {
    return date.getTime() > Date.now()
  }

  // 打开时默认带入当前时间
  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val) form.completedTime = nowDateTime()
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function handleSubmit() {
    const id = props.improvement?.id
    if (id == null || !formRef.value) return
    if (!(await formRef.value.validate().catch(() => false))) return
    submitting.value = true
    try {
      await completeImprovement({
        id,
        completionNote: form.completionNote.trim(),
        completedTime: form.completedTime,
        completionAttachments: form.completionAttachments
      })
      ElMessage.success('完成情况已登记')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  function handleClosed() {
    Object.assign(form, initialForm())
    formRef.value?.clearValidate()
  }
</script>

<style lang="scss" scoped>
  .im-info {
    margin-bottom: 16px;
  }
</style>
