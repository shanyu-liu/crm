<!-- 重复商机创建审批申请内容只读回显 -->
<template>
  <div class="opportunity-create-apply-form">
    <OpportunityBasicInfo :detail="opportunity" />
    <DuplicateOpportunityMatches :matches="matches" @go="(link) => emit('go', link)" />
  </div>
</template>
<script setup lang="ts">
  import { computed } from 'vue'
  import type { Opportunity } from '@/api/opportunity'
  import OpportunityBasicInfo from '@/views/opportunity/components/OpportunityBasicInfo.vue'
  import DuplicateOpportunityMatches from './DuplicateOpportunityMatches.vue'

  const props = defineProps<{ entity: Record<string, any> }>()
  const emit = defineEmits<{ go: [{ target: { type: 'opportunity'; id: number } }] }>()
  const opportunity = computed(() => props.entity as unknown as Opportunity)
  const matches = computed(() =>
    Array.isArray(props.entity.duplicateMatches) ? props.entity.duplicateMatches : []
  )
</script>
