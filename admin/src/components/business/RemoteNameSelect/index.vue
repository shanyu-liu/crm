<!-- 名称筛选下拉：按关键字从已有数据远程搜索名称，v-model 绑定名称字符串，供各列表筛选栏复用（人员、合同、招投标项目、商机等） -->
<template>
  <ElSelect
    :model-value="modelValue || undefined"
    :placeholder="placeholder"
    filterable
    remote
    clearable
    fit-input-width
    :remote-method="search"
    :loading="loading"
    :no-match-text="emptyText"
    :no-data-text="emptyText"
    @update:model-value="(val: string | undefined) => emit('update:modelValue', val ?? '')"
    @change="(val: string | undefined) => emit('change', val ?? '')"
    @visible-change="handleVisibleChange"
  >
    <ElOption v-for="name in displayOptions" :key="name" :label="name" :value="name" />
  </ElSelect>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'

  const props = withDefaults(
    defineProps<{
      modelValue?: string
      placeholder?: string
      emptyText?: string
      /** 按关键字取候选名称，空关键字返回全部 */
      fetcher: (keyword: string) => Promise<string[]>
    }>(),
    { modelValue: '', placeholder: '请选择', emptyText: '暂无匹配数据' }
  )
  // change 在 update:modelValue 之后触发，供「选中即查询」的筛选栏使用
  const emit = defineEmits<{
    (e: 'update:modelValue', value: string): void
    (e: 'change', value: string): void
  }>()

  const options = ref<string[]>([])
  const loading = ref(false)
  // 当前搜索关键字：已选值与关键字不匹配时不补进选项，避免在无关搜索结果中置顶
  const keyword = ref('')
  // 请求序号：输入过快时只采纳最后一次搜索的结果，丢弃先发后到的旧响应
  let requestSeq = 0

  // 已选中的名称不在本次搜索结果里时补进选项，保证选中值正常显示
  const displayOptions = computed(() =>
    props.modelValue &&
    props.modelValue.includes(keyword.value) &&
    !options.value.includes(props.modelValue)
      ? [props.modelValue, ...options.value]
      : options.value
  )

  // 按关键字远程搜索；失败时按无候选处理，不影响其他筛选项
  async function search(query: string) {
    const seq = ++requestSeq
    keyword.value = query.trim()
    loading.value = true
    try {
      const names = await props.fetcher(keyword.value)
      if (seq === requestSeq) options.value = names
    } catch {
      if (seq === requestSeq) options.value = []
    } finally {
      if (seq === requestSeq) loading.value = false
    }
  }

  // 展开下拉时拉一次默认列表，不输入关键字也能直接挑选
  function handleVisibleChange(visible: boolean) {
    if (visible) search('')
  }
</script>
