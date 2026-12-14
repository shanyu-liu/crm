<!-- 部门筛选下拉：从组织部门树搜索选择，v-model 绑定部门名称字符串，供各列表筛选栏复用 -->
<template>
  <ElTreeSelect
    :model-value="selectedId"
    :data="tree"
    :props="DEPT_PROPS"
    node-key="id"
    check-strictly
    filterable
    clearable
    :render-after-expand="false"
    :placeholder="placeholder"
    @update:model-value="handleChange"
  />
</template>

<script setup lang="ts">
  import { computed, onMounted, ref } from 'vue'
  import { getDepartmentTree } from '@/api/organization'

  /** 部门树节点 */
  interface DeptNode {
    id: number
    name: string
    children?: DeptNode[]
  }

  const props = withDefaults(defineProps<{ modelValue?: string; placeholder?: string }>(), {
    modelValue: '',
    placeholder: '请选择部门'
  })
  const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

  const DEPT_PROPS = { label: 'name', children: 'children' }
  const tree = ref<DeptNode[]>([])

  // 按 id 和名称各建一份索引：重名部门取树中首个，筛选按名称匹配
  const nodes = computed(() => {
    const list: DeptNode[] = []
    const walk = (items: DeptNode[]) =>
      items.forEach((n) => {
        list.push(n)
        if (Array.isArray(n.children)) walk(n.children)
      })
    walk(tree.value)
    return list
  })
  const selectedId = computed(() =>
    props.modelValue ? nodes.value.find((n) => n.name === props.modelValue)?.id : undefined
  )

  function handleChange(id: number | undefined | null) {
    emit('update:modelValue', id == null ? '' : (nodes.value.find((n) => n.id === id)?.name ?? ''))
  }

  // 部门树加载失败只影响本下拉，不阻断其他筛选
  onMounted(async () => {
    try {
      const { data } = await getDepartmentTree()
      tree.value = Array.isArray(data) ? (data as DeptNode[]) : []
    } catch {
      tree.value = []
    }
  })
</script>
