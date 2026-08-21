<!-- 无合同报备审批关联选择器：无合同报备提交合同审批前，关联一条已通过的无合同报备审批（供起拟弹窗与起拟页共用） -->
<template>
  <div class="blank-approval-bar">
    <ElAlert
      type="warning"
      :closable="false"
      show-icon
      title="无合同报备需先取得「无合同报备审批」，关联已通过的审批后方可提交合同审批"
    />
    <div class="blank-approval-select">
      <span class="ba-label">关联无合同报备审批</span>
      <ElSelect fit-input-width
        :model-value="modelValue"
        placeholder="请选择已通过的无合同报备审批"
        filterable
        clearable
        style="flex: 1"
        @update:model-value="emit('update:modelValue', $event)"
      >
        <ElOption
          v-for="a in approvedList"
          :key="a.id"
          :label="`${a.code}｜${a.applyContent}（${a.applicant}）`"
          :value="a.id"
        />
      </ElSelect>
      <ElButton link type="primary" @click="emit('go-apply')">去发起审批</ElButton>
    </div>
  </div>
</template>

<script setup lang="ts">
  import type { BlankDraftApproval } from '@/api/blankDraftApproval'

  defineOptions({ name: 'BlankDraftApprovalSelector' })

  defineProps<{
    /** 当前关联的无合同报备审批 ID */
    modelValue: number | undefined
    /** 已通过的无合同报备审批列表 */
    approvedList: BlankDraftApproval[]
  }>()

  const emit = defineEmits<{
    'update:modelValue': [value: number | undefined]
    'go-apply': []
  }>()
</script>

<style lang="scss" scoped>
  .blank-approval-bar {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 16px;

    .blank-approval-select {
      display: flex;
      align-items: center;
      gap: 12px;

      .ba-label {
        font-size: 14px;
        font-weight: 600;
        color: var(--el-text-color-primary);
        white-space: nowrap;
      }
    }
  }
</style>
