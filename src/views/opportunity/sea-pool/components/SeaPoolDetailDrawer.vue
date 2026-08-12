<!-- 公海线索详情抽屉：只读展示公海商机的基本信息，供认领前查看 -->
<template>
  <ElDrawer v-model="visible" title="线索详情" size="960px">
    <!-- 复用共享基本信息组件，字段与样式与待分配详情保持一致 -->
    <div v-if="detail" class="detail-wrap">
      <DetailSection title="基本信息">
        <OpportunityBasicInfo :detail="detail" />
      </DetailSection>
      <!-- 审批流程：独立展示本线索的审批流，为后续接入审批流系统预留 -->
      <DetailSection title="审批流程">
        <ApprovalFlow entity-type="opportunity" :entity-id="detail.id ?? null" />
      </DetailSection>
    </div>
    <ElEmpty v-else description="暂无数据" />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { type Opportunity } from '@/api/opportunity'
  import OpportunityBasicInfo from '../../components/OpportunityBasicInfo.vue'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import ApprovalFlow from '@/components/business/ApprovalFlow/index.vue'

  defineOptions({ name: 'SeaPoolDetailDrawer' })

  const props = defineProps<{ open: boolean; detail: Opportunity | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean] }>()

  const visible = ref(false)

  watch(
    () => props.open,
    (val) => (visible.value = val)
  )
  watch(visible, (val) => emit('update:open', val))
</script>

<style lang="scss" scoped>
  // 信息块之间留统一间距，与其他详情抽屉保持一致
  .detail-wrap {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
</style>
