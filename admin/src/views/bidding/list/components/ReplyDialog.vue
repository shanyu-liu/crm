<!-- 质疑回复登记弹窗：登记招标方回复内容 -->
<template>
  <ElDrawer v-model="visible" title="登记质疑回复" size="1600px" @closed="handleClosed">
    <ElDescriptions v-if="challenge" :column="1" border size="small" class="ch-info">
      <ElDescriptionsItem label="关联项目">{{ challenge.biddingName }}</ElDescriptionsItem>
      <ElDescriptionsItem label="质疑内容">{{ challenge.content }}</ElDescriptionsItem>
      <ElDescriptionsItem label="提交时间">{{ challenge.submitTime }}</ElDescriptionsItem>
      <ElDescriptionsItem label="质疑附件">
        <AttachmentListView :model-value="challenge.attachments" />
      </ElDescriptionsItem>
    </ElDescriptions>
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="100px" class="reply-form">
      <ElFormItem label="回复内容" prop="replyContent">
        <ElInput
          v-model="form.replyContent"
          type="textarea"
          :rows="4"
          maxlength="2000"
          show-word-limit
          placeholder="登记招标方回复内容"
        />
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
  import { replyChallenge, type OpenChallenge } from '@/api/biddingReview'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'

  defineOptions({ name: 'ReplyDialog' })

  const props = defineProps<{ open: boolean; challenge: OpenChallenge | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const submitting = ref(false)
  const formRef = ref<FormInstance>()

  const initialForm = () => ({ replyContent: '' })
  const form = reactive(initialForm())

  const rules: FormRules = {
    replyContent: [{ required: true, message: '请填写回复内容', trigger: 'blur' }]
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val && props.challenge) {
        Object.assign(form, { replyContent: props.challenge.replyContent || '' })
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function handleSubmit() {
    if (!props.challenge) return
    try {
      await formRef.value?.validate()
      submitting.value = true
      await replyChallenge({
        id: props.challenge.id,
        replyContent: form.replyContent,
        // 待审核登记回复后转为已回复，其余状态保持不变
        status: props.challenge.status === '待审核' ? '已回复' : props.challenge.status
      })
      ElMessage.success('回复已登记')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  function handleClosed() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
</script>

<style lang="scss" scoped>
  .ch-info {
    margin-bottom: 16px;
  }
</style>
