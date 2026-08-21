<!-- 质疑回复登记弹窗：登记招标方回复内容并更新审核状态 -->
<template>
  <ElDrawer v-model="visible" title="登记质疑回复" size="960px" @closed="handleClosed">
    <ElDescriptions v-if="challenge" :column="1" border size="small" class="ch-info">
      <ElDescriptionsItem label="关联项目">{{ challenge.biddingName }}</ElDescriptionsItem>
      <ElDescriptionsItem label="质疑内容">{{ challenge.content }}</ElDescriptionsItem>
      <ElDescriptionsItem label="提交时间">{{ challenge.submitTime }}</ElDescriptionsItem>
      <ElDescriptionsItem label="质疑附件">
        <template v-if="challenge.attachments && challenge.attachments.length">
          <span v-for="(f, i) in challenge.attachments" :key="i" class="attach-name">{{
            f.name
          }}</span>
        </template>
        <template v-else>-</template>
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
      <ElFormItem label="审核人" prop="reviewer">
        <ElInput v-model="form.reviewer" maxlength="50" placeholder="处理该质疑的负责人" />
      </ElFormItem>
      <ElFormItem label="审核状态" prop="status">
        <ElSelect fit-input-width filterable v-model="form.status" placeholder="请选择状态" style="width: 100%">
          <ElOption label="已回复" value="已回复" />
          <ElOption label="已关闭" value="已关闭" />
        </ElSelect>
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

  defineOptions({ name: 'ReplyDialog' })

  const props = defineProps<{ open: boolean; challenge: OpenChallenge | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const submitting = ref(false)
  const formRef = ref<FormInstance>()

  const initialForm = () => ({ replyContent: '', reviewer: '', status: '已回复' })
  const form = reactive(initialForm())

  const rules: FormRules = {
    replyContent: [{ required: true, message: '请填写回复内容', trigger: 'blur' }],
    reviewer: [{ required: true, message: '请填写审核人', trigger: 'blur' }],
    status: [{ required: true, message: '请选择审核状态', trigger: 'change' }]
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val && props.challenge) {
        Object.assign(form, {
          replyContent: props.challenge.replyContent || '',
          reviewer: props.challenge.reviewer || '',
          status: props.challenge.status === '待审核' ? '已回复' : props.challenge.status
        })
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
        reviewer: form.reviewer,
        status: form.status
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
  // 附件文件名：多个横向排列，靠间距分隔
  .attach-name {
    & + .attach-name {
      margin-left: 12px;
    }
  }
</style>
