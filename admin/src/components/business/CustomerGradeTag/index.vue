<template>
  <ElTag
    v-if="customerId != null && customerId !== ''"
    class="customer-grade-tag business-status-tag"
    :type="meta?.tagType || 'info'"
    :style="getBusinessStatusTagStyle(businessStatusTagColor(meta?.label))"
    size="small"
    disable-transitions
  >
    {{ failed ? '加载失败' : loading ? '加载中' : meta?.label || '未设置' }}
  </ElTag>
  <span v-else>-</span>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { getCustomerDetail, gradeTagMap } from '@/api/customer'
  import { businessStatusTagColor, getBusinessStatusTagStyle } from '@/utils/businessStatusTag'

  const props = defineProps<{ customerId?: unknown; grade?: unknown }>()
  const fetched = ref('')
  const loading = ref(false)
  const failed = ref(false)
  const meta = computed(() => gradeTagMap[String(props.grade ?? fetched.value)])
  watch(
    () => [props.customerId, props.grade],
    async ([id, grade], _old, onCleanup) => {
      let active = true
      onCleanup(() => {
        active = false
      })
      fetched.value = ''
      failed.value = false
      loading.value = false
      if (id == null || id === '' || grade !== undefined) return
      loading.value = true
      try {
        const { data } = await getCustomerDetail(Number(id))
        if (active) fetched.value = data?.customerGrade || ''
      } catch {
        if (active) failed.value = true
      } finally {
        if (active) loading.value = false
      }
    },
    { immediate: true }
  )
</script>

<style scoped>
  .customer-grade-tag {
    margin-left: 6px;
    vertical-align: middle;
  }
</style>
