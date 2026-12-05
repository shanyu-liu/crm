<!-- 审批单字段变化明细：变更类申请展示「字段 / 原值 / 新值」，审批人据此判断是否通过 -->
<template>
  <section class="approval-changes">
    <h4 class="changes-title">变更内容</h4>
    <ElTable :data="changes" size="small" border>
      <ElTableColumn prop="label" label="字段" width="140" align="center" />
      <ElTableColumn prop="before" label="原值" align="center" show-overflow-tooltip />
      <ElTableColumn prop="after" label="新值" align="center" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="after-value">{{ row.after }}</span>
        </template>
      </ElTableColumn>
    </ElTable>
  </section>
</template>

<script setup lang="ts">
  import type { ApprovalFieldChange } from '@/api/approvalFlow'

  defineOptions({ name: 'ApprovalChanges' })

  defineProps<{ changes: ApprovalFieldChange[] }>()
</script>

<style lang="scss" scoped>
  .approval-changes {
    margin-bottom: 16px;

    .changes-title {
      margin: 0 0 8px;
      font-size: 13px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }

    .after-value {
      color: #f5222d !important;
    }
  }
</style>
