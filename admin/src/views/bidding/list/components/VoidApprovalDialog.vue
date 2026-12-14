<!-- 招投标子记录作废申请弹窗（招标文件/标书/开标结果/竞对/质疑/复盘/改进措施/费用共用）：
     填写作废原因发起申请；审批由审批人在工作台审批中心处理，不在本弹窗内 -->
<template>
  <ElDialog v-model="visible" title="申请作废" width="520px" append-to-body @closed="resetForm">
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="90px">
      <ElFormItem label="作废对象">
        <span>{{ targetLabel }}</span>
      </ElFormItem>
      <ElFormItem label="作废原因" prop="reason">
        <ElInput
          v-model="form.reason"
          type="textarea"
          :rows="3"
          maxlength="500"
          show-word-limit
          placeholder="请输入作废原因"
        />
      </ElFormItem>
      <!-- 业务影响提示：如开标结果作废后投标结果按其余结果重算 -->
      <div v-if="hint" class="void-hint">{{ hint }}</div>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="submitApply">提交申请</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { applyVoid, type VoidTargetType } from '@/api/bidding'

  defineOptions({ name: 'VoidApprovalDialog' })

  const props = defineProps<{
    targetType: VoidTargetType
    targetId: number | null
    /** 作废对象描述，如「招标文件「xx.pdf」」 */
    targetLabel: string
    /** 业务影响提示 */
    hint?: string
  }>()
  const emit = defineEmits<{ success: [] }>()
  const visible = defineModel<boolean>({ default: false })

  const formRef = ref<FormInstance>()
  const submitting = ref(false)
  const form = reactive({ reason: '' })
  const rules: FormRules = {
    reason: [{ required: true, whitespace: true, message: '请输入作废原因', trigger: 'blur' }]
  }

  /** 提交作废申请 */
  async function submitApply() {
    if (props.targetId == null) return
    try {
      await formRef.value?.validate()
      submitting.value = true
      await applyVoid({
        targetType: props.targetType,
        targetId: props.targetId,
        reason: form.reason.trim()
      })
      ElMessage.success('作废申请已提交，等待审批')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  function resetForm() {
    formRef.value?.resetFields()
    form.reason = ''
  }
</script>

<style lang="scss" scoped>
  .void-hint {
    padding-left: 90px;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-color-warning);
  }
</style>
