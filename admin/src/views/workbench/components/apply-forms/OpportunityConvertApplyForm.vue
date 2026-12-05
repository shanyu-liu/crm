<!-- 商机转招投标审批申请内容只读回显 -->
<template>
  <OpportunityBasicInfo :detail="opportunity" />
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import type { Opportunity } from '@/api/opportunity'
  import OpportunityBasicInfo from '@/views/opportunity/components/OpportunityBasicInfo.vue'

  const props = defineProps<{ entity: Record<string, any> }>()
  const opportunity = computed(() => props.entity as unknown as Opportunity)
</script>
