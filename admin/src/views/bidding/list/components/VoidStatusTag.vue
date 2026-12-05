<!-- 招投标子记录「是否作废」标签：否 success / 作废审批中 warning / 是 info
     表格列（列头已是「是否作废」）只出值；卡片头部传 with-label 带上「是否作废：」前缀 -->
<template>
  <ElTag :type="meta.type" size="small" disable-transitions>
    {{ withLabel ? `是否作废：${meta.text}` : meta.text }}
  </ElTag>
</template>

<script setup lang="ts">
  import { computed } from 'vue'

  defineOptions({ name: 'VoidStatusTag' })

  const props = defineProps<{ status?: string; withLabel?: boolean }>()

  // 派生状态值（正常/作废审批中/已作废）→ 「是否作废」展示值
  const META: Record<string, { text: string; type: 'success' | 'warning' | 'info' }> = {
    正常: { text: '否', type: 'success' },
    作废审批中: { text: '作废审批中', type: 'warning' },
    已作废: { text: '是', type: 'info' }
  }
  const meta = computed(() => META[props.status || '正常'] || META.正常)
</script>
