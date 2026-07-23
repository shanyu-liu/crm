<!-- 公海线索详情抽屉：只读展示公海商机的基本信息，供认领前查看 -->
<template>
  <ElDrawer v-model="visible" title="线索详情" size="900px">
    <!-- 复用共享基本信息组件，字段与样式与待分配详情保持一致 -->
    <OpportunityBasicInfo v-if="detail" :detail="detail" />
    <ElEmpty v-else description="暂无数据" />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { type Opportunity } from '@/api/opportunity'
  import OpportunityBasicInfo from '../../components/OpportunityBasicInfo.vue'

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
