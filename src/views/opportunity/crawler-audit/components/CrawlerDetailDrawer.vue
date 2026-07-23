<!-- 爬虫商机详情抽屉：展示爬虫抓取的招标信息和原始来源 -->
<template>
  <ElDrawer v-model="visible" title="爬虫商机详情" size="760px">
    <ElDescriptions v-if="detail" :column="1" border>
      <ElDescriptionsItem label="商机名称">{{ detail.name }}</ElDescriptionsItem>
      <ElDescriptionsItem label="招标单位">{{ detail.customerName || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="预算(万元)">
        {{ detail.budget ? detail.budget.toLocaleString() : '-' }}
      </ElDescriptionsItem>
      <ElDescriptionsItem label="命中关键词">{{
        detail.crawlerKeywords || '-'
      }}</ElDescriptionsItem>
      <ElDescriptionsItem label="来源平台">{{ detail.crawlerPlatform || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="抓取时间">{{ detail.createTime }}</ElDescriptionsItem>
      <!-- 无效商机专属信息：仅在标记无效后展示 -->
      <ElDescriptionsItem v-if="showInvalidInfo" label="无效原因">
        <ElTag type="danger" size="small" disable-transitions>
          {{ invalidReasonMap[detail.invalidReason as number] || '-' }}
        </ElTag>
      </ElDescriptionsItem>
      <ElDescriptionsItem v-if="showInvalidInfo" label="原因说明">{{
        detail.invalidReasonDesc || '-'
      }}</ElDescriptionsItem>
      <ElDescriptionsItem v-if="showInvalidInfo" label="标记时间">{{
        detail.updateTime || '-'
      }}</ElDescriptionsItem>
      <ElDescriptionsItem label="商机描述">{{ detail.description || '-' }}</ElDescriptionsItem>
    </ElDescriptions>
    <ElEmpty v-else description="暂无数据" />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { invalidReasonMap, type Opportunity } from '@/api/opportunity'

  defineOptions({ name: 'CrawlerDetailDrawer' })

  const props = defineProps<{ open: boolean; detail: Opportunity | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean] }>()

  const visible = ref(false)

  /** 存在无效原因时才展示无效相关信息（无效商机池复用本抽屉） */
  const showInvalidInfo = computed(() => !!props.detail?.invalidReason)

  watch(
    () => props.open,
    (val) => (visible.value = val)
  )
  watch(visible, (val) => emit('update:open', val))
</script>
