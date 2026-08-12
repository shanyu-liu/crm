<!-- 标书材料库左侧分类树：按分类筛选右侧材料列表，并支持直接增删改分类目录 -->
<template>
  <div class="category-tree">
    <div class="tree-header">
      <span>材料分类</span>
      <ElButton link type="primary" :icon="Plus" @click="handleAddRoot">新增分类</ElButton>
    </div>
    <ElInput
      v-model="keyword"
      placeholder="搜索分类"
      clearable
      size="small"
      :prefix-icon="Search"
      class="tree-search"
    />
    <ElScrollbar class="tree-body">
      <ElTree
        ref="treeRef"
        :data="treeData"
        node-key="id"
        :props="treeProps"
        :expand-on-click-node="false"
        :filter-node-method="filterNode"
        highlight-current
        default-expand-all
        @node-click="handleNodeClick"
      >
        <template #default="{ data }">
          <div class="tree-node">
            <span class="node-label">{{ data.name }}</span>
            <!-- 「全部材料」（id=0）不可编辑；一级分类可加子分类 -->
            <span v-if="data.id !== 0" class="node-ops">
              <ElIcon
                v-if="data.parentId === null"
                title="添加子分类"
                @click.stop="handleAddChild(data)"
              >
                <Plus />
              </ElIcon>
              <ElIcon title="重命名" @click.stop="handleRename(data)">
                <Edit />
              </ElIcon>
              <ElIcon title="删除" class="op-danger" @click.stop="handleDelete(data)">
                <Delete />
              </ElIcon>
            </span>
          </div>
        </template>
      </ElTree>
    </ElScrollbar>
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, watch, onMounted, nextTick } from 'vue'
  import { ElMessage, ElMessageBox, type TreeInstance } from 'element-plus'
  import { Search, Plus, Edit, Delete } from '@element-plus/icons-vue'
  import {
    getCategoryList,
    addCategory,
    updateCategory,
    deleteCategory,
    type MaterialCategory
  } from '@/api/biddingMaterial'

  defineOptions({ name: 'MaterialCategoryTree' })

  const emit = defineEmits<{
    /** 选中分类时抛出分类 id（0 表示全部） */
    (e: 'select', categoryId: number): void
    /** 分类增删改后通知父组件（供上传弹窗分类下拉同步） */
    (e: 'changed'): void
  }>()

  interface TreeNode {
    id: number
    name: string
    parentId?: number | null
    children?: TreeNode[]
  }

  const treeProps = { label: 'name', children: 'children' }
  const treeRef = ref<TreeInstance>()
  const keyword = ref('')
  const categories = ref<MaterialCategory[]>([])
  // 当前选中的分类 id（供删除当前分类后回退到「全部材料」）
  const currentId = ref(0)

  // 平铺分类组装成树，顶部固定「全部材料」节点（id=0）
  const treeData = computed<TreeNode[]>(() => {
    const roots = categories.value.filter((c) => c.parentId === null)
    const build = (node: MaterialCategory): TreeNode => ({
      id: node.id,
      name: node.name,
      parentId: node.parentId,
      children: categories.value
        .filter((c) => c.parentId === node.id)
        .map(build)
    })
    return [{ id: 0, name: '全部材料' }, ...roots.map(build)]
  })

  // 关键词变化时过滤树节点
  watch(keyword, (val) => treeRef.value?.filter(val))

  function filterNode(value: string, data: any) {
    if (!value) return true
    // 「全部材料」（id=0）为固定导航入口，始终保留可见
    if (data.id === 0) return true
    return String(data.name || '').includes(value)
  }

  function handleNodeClick(node: TreeNode) {
    currentId.value = node.id
    emit('select', node.id)
  }

  /** 加载分类列表（重载后按当前关键词重新过滤，保持过滤态一致） */
  async function loadCategories() {
    try {
      const { data } = await getCategoryList()
      categories.value = data || []
      if (keyword.value) nextTick(() => treeRef.value?.filter(keyword.value))
    } catch (error: any) {
      ElMessage.error(error.message || '获取材料分类失败')
    }
  }

  /** 新增一级分类 */
  function handleAddRoot() {
    promptAdd(null, '新增一级分类')
  }

  /** 在指定一级分类下新增子分类 */
  function handleAddChild(node: TreeNode) {
    promptAdd(node.id, `在「${node.name}」下新增子分类`)
  }

  /** 弹窗输入分类名并新增 */
  async function promptAdd(parentId: number | null, title: string) {
    try {
      const { value } = await ElMessageBox.prompt('请输入分类名称', title, {
        inputPlaceholder: '请输入分类名称',
        inputValidator: (v) => (v && v.trim() ? true : '分类名称不能为空')
      })
      await addCategory({ name: value.trim(), parentId })
      ElMessage.success('新增成功')
      await loadCategories()
      emit('changed')
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '新增失败')
    }
  }

  /** 重命名分类 */
  async function handleRename(node: TreeNode) {
    try {
      const { value } = await ElMessageBox.prompt('请输入新的分类名称', '重命名分类', {
        inputValue: node.name,
        inputValidator: (v) => (v && v.trim() ? true : '分类名称不能为空')
      })
      await updateCategory({ id: node.id, name: value.trim() })
      ElMessage.success('重命名成功')
      await loadCategories()
      emit('changed')
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '重命名失败')
    }
  }

  /** 删除分类（存在子分类或材料时后端拦截并提示；删的是当前选中则回退到全部） */
  async function handleDelete(node: TreeNode) {
    try {
      await ElMessageBox.confirm(`确定删除分类"${node.name}"吗？`, '提示', { type: 'warning' })
      await deleteCategory(node.id)
      ElMessage.success('删除成功')
      await loadCategories()
      if (currentId.value === node.id) {
        currentId.value = 0
        emit('select', 0)
        nextTick(() => treeRef.value?.setCurrentKey(0))
      }
      emit('changed')
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  onMounted(loadCategories)

  // 供父组件在分类配置变更后主动刷新
  defineExpose({ loadCategories })
</script>

<style lang="scss" scoped>
  .category-tree {
    display: flex;
    flex-direction: column;
    height: 100%;

    .tree-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 14px;
      font-weight: 600;
      color: var(--el-text-color-primary);
      margin-bottom: 12px;
    }

    .tree-search {
      margin-bottom: 12px;
    }

    .tree-body {
      flex: 1;
      overflow: hidden;
    }

    // 树节点：名称占位 + 悬停显示操作图标
    .tree-node {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-right: 8px;
      overflow: hidden;

      .node-label {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .node-ops {
        display: none;
        gap: 8px;
        flex-shrink: 0;

        .el-icon {
          color: var(--el-color-primary);
          cursor: pointer;

          &.op-danger {
            color: var(--el-color-danger);
          }
        }
      }

      &:hover .node-ops {
        display: flex;
      }
    }
  }
</style>
