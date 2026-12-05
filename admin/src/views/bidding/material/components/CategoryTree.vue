<!-- 知识库分类筛选：收纳为搜索旁的层级选择器，不占独立导航栏 -->
<template>
  <div class="category-filter">
    <span>材料分类</span>
    <ElTreeSelect
      :model-value="currentId"
      :data="treeData"
      :props="treeProps"
      node-key="id"
      check-strictly
      filterable
      clearable
      :render-after-expand="false"
      placeholder="全部分类"
      @update:model-value="handleSelect"
    />
  </div>
</template>

<script setup lang="ts">
  import { computed, onMounted, ref } from 'vue'
  import { ElMessage } from 'element-plus'
  import { getCategoryList, type MaterialCategory } from '@/api/biddingMaterial'

  defineOptions({ name: 'MaterialCategoryTree' })

  const emit = defineEmits<{
    (e: 'select', categoryId: number): void
  }>()

  interface TreeNode {
    id: number
    name: string
    children?: TreeNode[]
  }

  const treeProps = { label: 'name', children: 'children' }
  const categories = ref<MaterialCategory[]>([])
  const currentId = ref<number | null>(0)
  const treeData = computed<TreeNode[]>(() => {
    const build = (node: MaterialCategory): TreeNode => ({
      id: node.id,
      name: node.name,
      children: categories.value.filter((category) => category.parentId === node.id).map(build)
    })
    return [
      { id: 0, name: '全部材料' },
      ...categories.value.filter((category) => category.parentId === null).map(build)
    ]
  })

  function handleSelect(value: number | null | undefined) {
    currentId.value = value ?? 0
    emit('select', currentId.value)
  }

  async function loadCategories() {
    try {
      const { data } = await getCategoryList()
      categories.value = data || []
      if (
        currentId.value &&
        !categories.value.some((category) => category.id === currentId.value)
      ) {
        currentId.value = 0
        emit('select', 0)
      }
    } catch (error: any) {
      ElMessage.error(error.message || '获取材料分类失败')
    }
  }

  onMounted(loadCategories)
  defineExpose({ loadCategories })
</script>

<style lang="scss" scoped>
  .category-filter {
    display: flex;
    flex: 0 0 240px;
    flex-direction: column;
    gap: 8px;
    min-width: 180px;

    > span {
      font-size: 13px;
      font-weight: 500;
      color: var(--el-text-color-regular);
    }
  }
</style>
