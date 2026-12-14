<!-- 合同提交审批入口：未提交/已驳回合同在详情内提交审批 -->
<template>
  <section v-if="canSubmit" class="approval-panel">
    <span class="approval-panel__hint">{{
      status === '已驳回' ? '合同已驳回，修改后可重新提交审批' : '合同尚未提交审批'
    }}</span>
    <ElButton type="primary" :loading="handling" @click="submit">提交审批</ElButton>
  </section>
</template>

<script setup lang="ts">
  import { ref, computed } from 'vue'
  import { ElMessage } from 'element-plus'
  import { submitApproval } from '@/api/contractFlow'
  import { canSubmitContract } from '@/config/contractRules'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'ContractApprovalPanel' })

  const props = defineProps<{
    contractId: number | null
    /** 合同当前状态：决定是否显示提交审批入口 */
    status?: string
  }>()
  const emit = defineEmits<{ changed: [] }>()

  const handling = ref(false)

  // 按钮权限：提交审批按 contract:list:submit 判定（各入口打开的合同详情同一口径）
  const { hasAuth } = useAuth()
  const canSubmit = computed(
    () => canSubmitContract(props.status) && hasAuth('contract:list:submit')
  )

  /** 提交审批（未提交 / 已驳回） */
  async function submit() {
    if (!props.contractId) return
    handling.value = true
    try {
      await submitApproval(props.contractId)
      ElMessage.success('已提交审批')
      emit('changed')
    } catch (error: any) {
      if (error?.message) ElMessage.error(error.message)
    } finally {
      handling.value = false
    }
  }
</script>

<style lang="scss" scoped>
  .approval-panel {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 14px 16px;
    margin-bottom: 12px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 8px;

    &__hint {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }
  }
</style>
