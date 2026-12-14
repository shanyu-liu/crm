<template>
  <ElSelect
    :model-value="selectedValue"
    :placeholder="placeholder"
    filterable
    remote
    clearable
    fit-input-width
    :remote-method="search"
    :loading="loading"
    no-match-text="暂无匹配数据"
    no-data-text="暂无匹配数据"
    @update:model-value="handleUpdate"
    @visible-change="handleVisibleChange"
  >
    <ElOption v-for="f in fixedOptions" :key="f.value" :label="f.label" :value="f.value" />
    <ElOption v-for="p in displayOptions" :key="p.id" :label="personOptionLabel(p)" :value="p.id" />
  </ElSelect>
</template>

<script setup lang="ts">
  // 操作人筛选下拉：按关键字远程搜索人员档案（显示「姓名（工号）」），另固定列出「系统」「未登录」两项（D87）；人员与固定项只能选其一
  import { computed, ref } from 'vue'
  import { personOptionLabel } from '@/utils/importPerson'
  import {
    searchUserOptions,
    type UserOption
  } from '@/components/business/RemoteNameSelect/sources'
  import { AUDIT_FIXED_OPERATORS, type AuditFixedOperator } from '@/config/auditOperators'

  withDefaults(defineProps<{ placeholder?: string }>(), { placeholder: '请选择' })
  // 选人员写 operatorId 并清空 fixed，选固定项反之；清空时两者都为 null
  const operatorId = defineModel<number | null>('operatorId', { default: null })
  const fixed = defineModel<AuditFixedOperator | null>('fixed', { default: null })

  const options = ref<UserOption[]>([])
  const loading = ref(false)
  const keyword = ref('')
  // 搜索过的人员按编号记下：已选人员不在本次搜索结果里时仍能显示「姓名（工号）」
  const known = new Map<number, UserOption>()
  // 请求序号：输入过快时只采纳最后一次搜索的结果
  let requestSeq = 0

  // 人员值为数字编号、固定项为英文键，两类取值不会相撞
  const selectedValue = computed(() => fixed.value ?? operatorId.value ?? undefined)

  // 固定项随关键字过滤，输入人员姓名时不常驻结果顶部
  const fixedOptions = computed(() =>
    AUDIT_FIXED_OPERATORS.filter((f) => !keyword.value || f.label.includes(keyword.value))
  )

  // 已选人员不在本次搜索结果里时补进选项，保证选中值正常显示
  const displayOptions = computed(() => {
    const id = operatorId.value
    if (id == null || options.value.some((p) => p.id === id)) return options.value
    const selected = known.get(id)
    return selected ? [selected, ...options.value] : options.value
  })

  // 按关键字远程搜索人员；失败时按无候选处理
  async function search(query: string) {
    const seq = ++requestSeq
    keyword.value = query.trim()
    loading.value = true
    try {
      const list = await searchUserOptions(keyword.value)
      list.forEach((p) => known.set(p.id, p))
      if (seq === requestSeq) options.value = list
    } catch {
      if (seq === requestSeq) options.value = []
    } finally {
      if (seq === requestSeq) loading.value = false
    }
  }

  // 固定项只认白名单取值，人员只认正整数编号，其余（含清空）一律回 null
  function handleUpdate(val: unknown) {
    const kind = AUDIT_FIXED_OPERATORS.find((f) => f.value === val)?.value ?? null
    const id = typeof val === 'number' && Number.isInteger(val) && val > 0 ? val : null
    fixed.value = kind
    operatorId.value = kind ? null : id
  }

  // 展开下拉时拉一次默认列表，不输入关键字也能直接挑选
  function handleVisibleChange(visible: boolean) {
    if (visible) search('')
  }
</script>
