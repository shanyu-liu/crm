<!-- 添加跟进记录弹窗：填写跟进方式、内容、阶段、下次计划与时间 -->
<template>
  <ElDialog v-model="visible" title="添加跟进记录" width="560px" class="annot-oppo-list-action-follow" @closed="handleClosed">
    <ElForm ref="formRef" :model="form" :rules="formRules" label-width="100px">
      <ElFormItem label="跟进方式" prop="followType">
        <ElSelect v-model="form.followType" placeholder="请选择跟进方式" style="width: 100%">
          <ElOption v-for="t in FOLLOW_TYPES" :key="t" :label="t" :value="t" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="跟进内容" prop="content">
        <ElInput
          v-model="form.content"
          type="textarea"
          :rows="4"
          maxlength="1000"
          placeholder="记录本次沟通内容和进展（10-1000字）"
        />
      </ElFormItem>
      <ElFormItem label="下次计划">
        <ElInput
          v-model="form.nextPlan"
          type="textarea"
          :rows="2"
          maxlength="500"
          placeholder="下次跟进计划"
        />
      </ElFormItem>
      <ElFormItem label="下次跟进时间" prop="nextFollowTime">
        <ElDatePicker
          v-model="form.nextFollowTime"
          type="datetime"
          placeholder="请选择下次跟进时间"
          value-format="YYYY-MM-DD HH:mm:ss"
          style="width: 100%"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { addFollow } from '@/api/opportunity'

  defineOptions({ name: 'OpportunityFollowForm' })

  const props = defineProps<{ open: boolean; opportunityId: number | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const FOLLOW_TYPES = ['电话', '微信', '邮件', '面谈']

  const visible = ref(false)
  const submitLoading = ref(false)
  const formRef = ref<FormInstance>()
  const initialForm = () => ({
    followType: '',
    content: '',
    nextPlan: '',
    nextFollowTime: ''
  })
  const form = reactive(initialForm())

  const formRules: FormRules = {
    followType: [{ required: true, message: '请选择跟进方式', trigger: 'change' }],
    content: [
      { required: true, message: '请输入跟进内容', trigger: 'blur' },
      { min: 10, max: 1000, message: '跟进内容长度为10-1000字', trigger: 'blur' }
    ],
    nextFollowTime: [{ required: true, message: '请选择下次跟进时间', trigger: 'change' }]
  }

  watch(
    () => props.open,
    (val) => (visible.value = val)
  )
  watch(visible, (val) => emit('update:open', val))

  async function handleSubmit() {
    if (!props.opportunityId) return
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      await addFollow({ opportunityId: props.opportunityId, ...form })
      ElMessage.success('跟进记录已添加')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitLoading.value = false
    }
  }

  function handleClosed() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
</script>
