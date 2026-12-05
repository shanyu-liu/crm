<template>
  <ApprovalStatusBadge v-if="record" :status="customerApprovalLabel(record)" />
</template>

<script setup lang="ts">
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'
  import { customerApprovalLabel, type ApprovalMeta } from '@/api/customerApproval'

  defineProps<{ record: ApprovalMeta | null | undefined }>()
</script>
