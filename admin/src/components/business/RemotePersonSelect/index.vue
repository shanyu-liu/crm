<!-- 人员筛选下拉：按关键字远程搜索人员档案（含停用），选项显示「姓名（工号）」，v-model 绑定人员档案编号，供各列表筛选栏的人员条件复用 -->
<template>
  <ElSelect
    :model-value="modelValue ?? undefined"
    :placeholder="placeholder"
    filterable
    remote
    clearable
    fit-input-width
    :remote-method="search"
    :loading="loading"
    :no-match-text="emptyText"
    :no-data-text="emptyText"
    @update:model-value="handleUpdate"
    @visible-change="handleVisibleChange"
  >
    <ElOption v-for="p in displayOptions" :key="p.id" :label="personOptionLabel(p)" :value="p.id" />
  </ElSelect>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import { personOptionLabel } from '@/utils/importPerson'
  import {
    searchUserOptions,
    type UserOption,
    type UserOptionFetcher
  } from '@/components/business/RemoteNameSelect/sources'

  const props = withDefaults(
    defineProps<{
      /** 人员档案编号；未选为 null */
      modelValue?: number | null
      placeholder?: string
      emptyText?: string
      /** 按关键字取候选人员，空关键字返回全部；缺省为全部人员档案 */
      fetcher?: UserOptionFetcher
    }>(),
    {
      modelValue: null,
      placeholder: '请选择',
      emptyText: '暂无匹配数据',
      fetcher: () => searchUserOptions
    }
  )
  // change 在 update:modelValue 之后触发，供「选中即查询」的筛选栏使用
  const emit = defineEmits<{
    (e: 'update:modelValue', value: number | null): void
    (e: 'change', value: number | null): void
  }>()

  const options = ref<UserOption[]>([])
  const loading = ref(false)
  // 搜索过的人员按编号记下：已选人员不在本次搜索结果里时仍能显示「姓名（工号）」
  const known = new Map<number, UserOption>()
  // 请求序号：输入过快时只采纳最后一次搜索的结果，丢弃先发后到的旧响应
  let requestSeq = 0

  // 已选人员不在本次搜索结果里时补进选项，保证选中值正常显示
  const displayOptions = computed(() => {
    const id = props.modelValue
    if (id == null || options.value.some((p) => p.id === id)) return options.value
    const selected = known.get(id)
    return selected ? [selected, ...options.value] : options.value
  })

  // 按关键字远程搜索；失败时按无候选处理，不影响其他筛选项
  async function search(query: string) {
    const seq = ++requestSeq
    loading.value = true
    try {
      const list = await props.fetcher(query.trim())
      list.forEach((p) => known.set(p.id, p))
      if (seq === requestSeq) options.value = list
    } catch {
      if (seq === requestSeq) options.value = []
    } finally {
      if (seq === requestSeq) loading.value = false
    }
  }

  // 清空时下拉给 undefined / ''，统一回传 null；只接受正整数编号
  function handleUpdate(val: unknown) {
    const id = Number(val)
    const next = val === '' || val == null || !Number.isInteger(id) || id <= 0 ? null : id
    emit('update:modelValue', next)
    emit('change', next)
  }

  // 展开下拉时拉一次默认列表，不输入关键字也能直接挑选
  function handleVisibleChange(visible: boolean) {
    if (visible) search('')
  }
</script>
