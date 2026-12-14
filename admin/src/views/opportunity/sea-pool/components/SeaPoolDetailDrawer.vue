<!-- 公海商机详情抽屉：复用商机详情的只读模式，展示完整商机信息与只读跟进记录，供认领前查看 -->
<template>
  <!-- readonly：隐藏编辑、添加跟进与审批处理入口，跟进记录只读展示；超管仍可编辑基本信息，保存后通知列表刷新 -->
  <OpportunityDetail
    :open="open"
    :opportunity-id="detail?.id ?? null"
    readonly
    super-admin-editable
    @update:open="emit('update:open', $event)"
    @refresh="emit('refresh')"
  />
</template>

<script setup lang="ts">
  import { type Opportunity } from '@/api/opportunity'
  import OpportunityDetail from '../../list/components/OpportunityDetail.vue'

  defineOptions({ name: 'SeaPoolDetailDrawer' })

  defineProps<{ open: boolean; detail: Opportunity | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; refresh: [] }>()
</script>
