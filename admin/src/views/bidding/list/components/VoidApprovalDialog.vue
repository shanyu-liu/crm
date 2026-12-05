<!-- 招投标子记录作废弹窗（招标文件/开标结果/竞对共用）：
     apply 模式填写作废原因发起申请；approve 模式审批人通过/驳回（驳回必填意见） -->
<template>
  <ElDialog
    v-model="visible"
    :title="mode === 'apply' ? '申请作废' : '审批作废申请'"
    width="520px"
    append-to-body
    @closed="resetForm"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="90px">
      <ElFormItem label="作废对象">
        <span>{{ targetLabel }}</span>
      </ElFormItem>
      <ElFormItem v-if="mode === 'apply'" label="作废原因" prop="reason">
        <ElInput
          v-model="form.reason"
          type="textarea"
          :rows="3"
          maxlength="500"
          show-word-limit
          placeholder="请输入作废原因"
        />
      </ElFormItem>
      <template v-else>
        <ElFormItem label="作废原因">
          <span>{{ reason || '-' }}</span>
        </ElFormItem>
        <ElFormItem label="审批意见">
          <ElInput
            v-model="form.comment"
            type="textarea"
            :rows="3"
            maxlength="500"
            show-word-limit
            placeholder="驳回时必填"
          />
        </ElFormItem>
      </template>
      <!-- 业务影响提示：如开标结果作废后项目退回已投标 -->
      <div v-if="hint" class="void-hint">{{ hint }}</div>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton v-if="mode === 'apply'" type="primary" :loading="submitting" @click="submitApply"
        >提交申请</ElButton
      >
      <template v-else>
        <ElButton type="danger" :loading="submitting" @click="submitApprove(false)">驳回</ElButton>
        <ElButton type="primary" :loading="submitting" @click="submitApprove(true)">通过</ElButton>
      </template>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, computed } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { applyVoid, approveVoid, type VoidTargetType } from '@/api/bidding'

  defineOptions({ name: 'VoidApprovalDialog' })

  const props = defineProps<{
    mode: 'apply' | 'approve'
    targetType: VoidTargetType
    targetId: number | null
    /** 作废对象描述，如「招标文件「xx.pdf」」 */
    targetLabel: string
    /** 审批模式下展示的申请原因 */
    reason?: string
    /** 业务影响提示 */
    hint?: string
  }>()
  const emit = defineEmits<{ success: [] }>()
  const visible = defineModel<boolean>({ default: false })

  const formRef = ref<FormInstance>()
  const submitting = ref(false)
  const form = reactive({ reason: '', comment: '' })
  // 驳回必填意见按按钮区分，在 submitApprove 里判；表单规则只管申请原因
  const rules = computed<FormRules>(() =>
    props.mode === 'apply'
      ? {
          reason: [{ required: true, whitespace: true, message: '请输入作废原因', trigger: 'blur' }]
        }
      : {}
  )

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

  /** 审批：pass=true 通过，false 驳回（驳回必填意见） */
  async function submitApprove(pass: boolean) {
    if (props.targetId == null) return
    const comment = form.comment.trim()
    if (!pass && !comment) {
      ElMessage.warning('驳回时请填写审批意见')
      return
    }
    try {
      submitting.value = true
      await approveVoid({ targetType: props.targetType, targetId: props.targetId, pass, comment })
      ElMessage.success(pass ? '审批通过，已作废' : '已驳回作废申请')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  function resetForm() {
    formRef.value?.resetFields()
    form.reason = ''
    form.comment = ''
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
