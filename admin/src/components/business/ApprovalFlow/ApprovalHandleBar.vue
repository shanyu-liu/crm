<!-- 审批处理操作条：可就地处理的审批单在待处理节点下显示「通过 / 驳回」，仅指定审批人或超级管理员可见 -->
<template>
  <div v-if="canHandle" class="approval-handle-bar">
    <ElButton type="primary" size="small" :loading="submitting" @click="handle('通过')"
      >通过</ElButton
    >
    <ElButton type="danger" size="small" plain :loading="submitting" @click="handle('驳回')"
      >驳回</ElButton
    >
  </div>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { useUserStore } from '@/store/modules/user'
  import { handleApprovalFlow, type ApprovalFlowInstance } from '@/api/approvalFlow'

  defineOptions({ name: 'ApprovalHandleBar' })

  const props = defineProps<{ flow: ApprovalFlowInstance }>()
  const emit = defineEmits<{ handled: [] }>()

  // 演示环境无角色接口，超级管理员按 id=1 判定（与 mock 服务端同一口径；真实后端从会话解析）
  const SUPER_ADMIN_ID = 1
  const userStore = useUserStore()
  const submitting = ref(false)

  const canHandle = computed(() => {
    const uid = userStore.info.id
    return (
      !!props.flow.handleable &&
      uid != null &&
      (uid === props.flow.approverId || uid === SUPER_ADMIN_ID)
    )
  })

  /** 审批意见长度上限，与工作台审批详情一致 */
  const COMMENT_MAX_LENGTH = 200

  /** 审批意见校验：驳回必填，长度不超过上限 */
  function validateComment(result: '通过' | '驳回', value: string | null) {
    const text = value?.trim() || ''
    if (result === '驳回' && !text) return '驳回时请填写审批意见'
    if (text.length > COMMENT_MAX_LENGTH) return `不能超过 ${COMMENT_MAX_LENGTH} 字`
    return true
  }

  /** 弹出意见输入后提交；驳回时意见必填，不超过 200 字 */
  async function handle(result: '通过' | '驳回') {
    let comment = ''
    try {
      const { value } = await ElMessageBox.prompt(
        result === '驳回' ? '请填写驳回原因' : '审批意见（选填）',
        `审批${result}`,
        {
          inputType: 'textarea',
          inputPlaceholder: '请输入审批意见',
          inputValidator: (v) => validateComment(result, v),
          confirmButtonText: result,
          cancelButtonText: '取消'
        }
      )
      comment = value?.trim() || ''
    } catch {
      return
    }
    submitting.value = true
    try {
      await handleApprovalFlow({
        id: props.flow.id,
        result,
        comment,
        operatorId: userStore.info.id as number
      })
      ElMessage.success(`已${result}`)
      emit('handled')
    } catch (error: any) {
      ElMessage.error(error?.message || '审批处理失败')
    } finally {
      submitting.value = false
    }
  }
</script>

<style lang="scss" scoped>
  .approval-handle-bar {
    display: flex;
    gap: 8px;
    margin-top: 8px;
  }
</style>
