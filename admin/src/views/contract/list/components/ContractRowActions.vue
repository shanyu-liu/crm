<!-- 合同列表行内操作：按合同状态与 contract:list:* 按钮权限显示可执行动作 -->
<template>
  <!-- 详情：受 contract:list:detail 控制，无权限时不渲染 -->
  <ElButton v-if="can('detail')" link type="primary" @click="emit('detail', row)">详情</ElButton>
  <!-- 未提交/已驳回：直接流程作废，无需审批；仅凭归档人身份可见（viewOnly）时不显示任何写操作 -->
  <ElButton
    v-if="!row.viewOnly && can('process-void') && canProcessVoid(row.status)"
    link
    type="danger"
    @click="emit('void', row, 'process')"
    >流程作废</ElButton
  >
  <!-- 审批通过且未归档：发起合同作废审批；仅因审批在途受阻时置灰并提示。
       按钮包一层 span：禁用态的 ElButton 不冒泡鼠标事件，提示会失效 -->
  <ElTooltip
    v-if="!row.viewOnly && can('void') && (canApplyVoid(row) || pendingBlocks(canApplyVoid))"
    :disabled="!row.pendingAction"
    :content="pendingActionHint(row.pendingAction)"
    placement="top"
  >
    <span>
      <ElButton
        link
        type="danger"
        :disabled="!!row.pendingAction"
        @click="emit('void', row, 'apply')"
        >合同作废</ElButton
      >
    </span>
  </ElTooltip>
  <!-- 已生效（含已归档）：发起合同终止审批；审批在途时置灰并提示 -->
  <ElTooltip
    v-if="
      !row.viewOnly &&
      can('terminate') &&
      (canApplyTerminate(row) || pendingBlocks(canApplyTerminate))
    "
    :disabled="!row.pendingAction"
    :content="pendingActionHint(row.pendingAction)"
    placement="top"
  >
    <span>
      <ElButton link type="warning" :disabled="!!row.pendingAction" @click="emit('terminate', row)"
        >合同终止</ElButton
      >
    </span>
  </ElTooltip>
  <AuditLogButton v-if="can('audit-log')" entity-type="contract" :entity-id="row.id" />
</template>

<script setup lang="ts">
  import type { Contract } from '@/api/contract'
  import {
    canProcessVoid,
    canApplyVoid,
    canApplyTerminate,
    pendingActionHint
  } from '@/config/contractRules'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'ContractRowActions' })

  const props = defineProps<{ row: Contract }>()
  const emit = defineEmits<{
    detail: [row: Contract]
    void: [row: Contract, mode: 'process' | 'apply']
    terminate: [row: Contract]
  }>()

  // 按钮权限：与列表页 hasAnyRowAction 判定同一组动作
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`contract:list:${action}`)

  /**
   * 动作是否仅因审批在途而不可用：去掉在审标记后满足条件即是，
   * 此时按钮照常显示但置灰并提示，让用户知道审批完成后可操作
   */
  function pendingBlocks(check: (c: Contract) => boolean): boolean {
    return !!props.row.pendingAction && check({ ...props.row, pendingAction: null })
  }
</script>
