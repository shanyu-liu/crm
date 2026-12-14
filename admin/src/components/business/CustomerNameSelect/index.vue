<!-- 所属客户筛选下拉：从客户档案按名称远程搜索，v-model 绑定客户名称，供各列表筛选栏复用 -->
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
    no-match-text="暂无匹配客户"
    no-data-text="暂无匹配客户"
    @update:model-value="(val: string | undefined) => emit('update:modelValue', val ?? '')"
    @visible-change="handleVisibleChange"
  >
    <ElOption v-for="name in displayOptions" :key="name" :label="name" :value="name" />
  </ElSelect>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import { getCustomerOptions } from '@/api/customer'

  const props = withDefaults(defineProps<{ modelValue?: string; placeholder?: string }>(), {
    modelValue: '',
    placeholder: '请选择所属客户'
  })
  const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

  const options = ref<string[]>([])
  const loading = ref(false)
  // 当前搜索关键字：已选值与关键字不匹配时不补进选项，避免在无关搜索结果中置顶
  const keyword = ref('')
  // 请求序号：输入过快时只采纳最后一次搜索的结果，丢弃先发后到的旧响应
  let requestSeq = 0

  // 已选中的客户名不在本次搜索结果里时补进选项，保证选中值正常回显
  const displayOptions = computed(() =>
    props.modelValue &&
    props.modelValue.includes(keyword.value) &&
    !options.value.includes(props.modelValue)
      ? [props.modelValue, ...options.value]
      : options.value
  )

  // 按关键字远程搜索客户档案，空关键字返回全部
  async function search(query: string) {
    const seq = ++requestSeq
    keyword.value = query.trim()
    loading.value = true
    try {
      // 不限条数：选项为全部已审批通过的客户档案，不只当前页、不截断
      const { data } = await getCustomerOptions({ keyword: keyword.value })
      if (seq !== requestSeq) return
      const names = (Array.isArray(data) ? data : [])
        .map((item) => item?.name?.trim())
        .filter((name): name is string => Boolean(name))
      options.value = Array.from(new Set(names))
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
