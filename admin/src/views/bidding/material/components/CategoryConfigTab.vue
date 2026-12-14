<!-- 分类配置页签：树形管理材料分类，支持新增一级/子分类、重命名、删除（有子分类或材料时禁止删除） -->
<template>
  <div class="category-config-tab" v-loading="loading">
    <div class="config-toolbar">
      <ElButton type="primary" :icon="Plus" @click="handleAddRoot">新增一级分类</ElButton>
    </div>

    <ElScrollbar class="config-body">
      <ElTree
        :data="treeData"
        node-key="id"
        :props="{ label: 'name', children: 'children' }"
        :expand-on-click-node="false"
        default-expand-all
        empty-text="暂无分类"
      >
        <template #default="{ data }">
          <div class="tree-row">
            <span class="tree-label" :class="{ 'is-root': data.parentId === null }">{{
              data.name
            }}</span>
            <span class="tree-ops">
              <!-- 仅一级分类允许再加子分类，保持两级结构 -->
              <ElButton
                v-if="data.parentId === null"
                link
                type="primary"
                @click.stop="handleAddChild(data)"
                >添加子分类</ElButton
              >
              <ElButton link type="primary" @click.stop="handleRename(data)">重命名</ElButton>
              <ElButton link type="danger" @click.stop="handleDelete(data)">删除</ElButton>
              <span v-if="canAuditLog" @click.stop>
                <AuditLogButton entity-type="biddingMaterialCategory" :entity-id="data.id" />
              </span>
            </span>
          </div>
        </template>
      </ElTree>
    </ElScrollbar>
  </div>
</template>

<script setup lang="ts">
  import { ref, computed } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import {
    getCategoryList,
    addCategory,
    updateCategory,
    deleteCategory,
    type MaterialCategory
  } from '@/api/biddingMaterial'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'MaterialCategoryConfigTab' })

  // 页签整体由父组件按 bidding:material:category 控制，这里只额外判定操作日志
  const { hasAuth } = useAuth()
  const canAuditLog = computed(() => hasAuth('bidding:material:audit-log'))

  const emit = defineEmits<{
    /** 分类变更后通知父组件（供分类树刷新） */
    (e: 'changed'): void
  }>()

  interface TreeNode {
    id: number
    name: string
    parentId: number | null
    children?: TreeNode[]
  }

  const loading = ref(false)
  const categories = ref<MaterialCategory[]>([])

  // 平铺分类组装成树
  const treeData = computed<TreeNode[]>(() => {
    const build = (node: MaterialCategory): TreeNode => ({
      id: node.id,
      name: node.name,
      parentId: node.parentId,
      children: categories.value.filter((c) => c.parentId === node.id).map(build)
    })
    return categories.value.filter((c) => c.parentId === null).map(build)
  })

  /** 加载分类列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getCategoryList()
      categories.value = data || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取分类失败')
    } finally {
      loading.value = false
    }
  }

  /** 新增一级分类 */
  async function handleAddRoot() {
    await promptAdd(null, '新增一级分类')
  }

  /** 在指定一级分类下新增子分类 */
  async function handleAddChild(parent: TreeNode) {
    await promptAdd(parent.id, `在「${parent.name}」下新增子分类`)
  }

  /** 分类名称校验（与 mock 同口径）：必填，去首尾空格后不超过 50 个字 */
  function validateCategoryName(v: string): true | string {
    const trimmed = (v || '').trim()
    if (!trimmed) return '分类名称不能为空'
    if (trimmed.length > 50) return '分类名称不能超过 50 个字'
    return true
  }

  /** 弹窗输入分类名并新增 */
  async function promptAdd(parentId: number | null, title: string) {
    try {
      const { value } = await ElMessageBox.prompt('请输入分类名称', title, {
        inputPlaceholder: '请输入分类名称',
        inputValidator: validateCategoryName
      })
      await addCategory({ name: value.trim(), parentId })
      ElMessage.success('新增成功')
      await fetchList()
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
        inputValidator: validateCategoryName
      })
      await updateCategory({ id: node.id, name: value.trim() })
      ElMessage.success('重命名成功')
      await fetchList()
      emit('changed')
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '重命名失败')
    }
  }

  /** 删除分类（存在子分类或材料时后端拦截并提示） */
  async function handleDelete(node: TreeNode) {
    try {
      await ElMessageBox.confirm(`确定删除分类「${node.name}」吗？`, '提示', { type: 'warning' })
      await deleteCategory(node.id)
      ElMessage.success('删除成功')
      await fetchList()
      emit('changed')
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  // 由父组件在页签激活时调用
  defineExpose({ fetchList })
</script>

<style lang="scss" scoped>
  .category-config-tab {
    display: flex;
    flex-direction: column;
    height: 100%;

    .config-toolbar {
      flex-shrink: 0;
      margin-bottom: 16px;
    }

    // 限宽：分类名与操作按钮不被拉到屏幕两端，视线不用横跨整屏
    .config-body {
      flex: 1;
      max-width: 720px;
      overflow: hidden;
      border: 1px solid var(--el-border-color-lighter);
      border-radius: var(--el-border-radius-base);

      :deep(.el-tree) {
        padding: 8px 0;
      }

      // 默认 26px 行高过密，加高便于点击与区分层级
      :deep(.el-tree-node__content) {
        height: 40px;
      }
    }

    .tree-row {
      display: flex;
      flex: 1;
      align-items: center;
      justify-content: space-between;
      padding-right: 16px;

      .tree-label {
        color: var(--el-text-color-regular);

        &.is-root {
          font-weight: 500;
          color: var(--el-text-color-primary);
        }
      }

      .tree-ops {
        display: flex;
        gap: 4px;
      }
    }
  }
</style>
