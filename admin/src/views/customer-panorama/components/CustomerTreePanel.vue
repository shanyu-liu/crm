<!-- 客户全景左侧面板：客户组织关系树 + 名称搜索，自行拉取树数据并对外暴露定位/刷新能力 -->
<template>
  <ElCard shadow="never" class="organization-panel">
    <template #header>
      <div class="panel-heading">
        <span class="card-title">客户组织关系</span>
        <span class="card-subtitle">点击节点切换查看对象</span>
      </div>
    </template>

    <!-- 客户名称搜索：按名称实时过滤组织树节点 -->
    <ElInput v-model="searchKeyword" class="tree-search" placeholder="输入客户名称搜索" clearable>
      <template #prefix>
        <ElIcon><Search /></ElIcon>
      </template>
    </ElInput>

    <ElSkeleton v-if="loading" :rows="8" animated />
    <div v-else-if="customerTree.length" v-show="hasVisibleNode" class="tree-scroll">
      <ElTree
        ref="treeRef"
        class="customer-tree"
        :data="customerTree"
        node-key="id"
        default-expand-all
        highlight-current
        :filter-node-method="filterNode"
        :props="{ label: 'name', children: 'children' }"
        @node-click="handleNodeClick"
      >
        <template #default="{ node, data }">
          <div class="tree-node">
            <div class="node-main">
              <span class="node-name" :title="node.label">{{ node.label }}</span>
              <ElTag
                size="small"
                :type="statusTagMap[data.customerStatus]?.type || 'info'"
                disable-transitions
              >
                {{ statusTagMap[data.customerStatus]?.label || '未知' }}
              </ElTag>
              <!-- 查看详情：.stop 阻止冒泡到 ElTree 的 node-click，避免选中逻辑走两遍；
                   是否显示由父级按客户详情权限传入 -->
              <ElButton
                v-if="showDetail"
                class="node-detail-btn"
                link
                type="primary"
                @click.stop="emit('view-detail', data)"
                >详情</ElButton
              >
            </div>
            <span class="node-owner">
              <span class="node-id">ID：{{ data.id }}</span>
              <span class="node-divider">|</span>
              负责人：{{ data.ownerName || '暂未分配负责人' }}
            </span>
          </div>
        </template>
      </ElTree>
    </div>
    <!-- 搜索无匹配结果时的空态提示 -->
    <ElEmpty
      v-if="!loading && customerTree.length && !hasVisibleNode"
      description="未找到匹配的客户"
      :image-size="88"
    />
    <ElEmpty
      v-else-if="!loading && !customerTree.length"
      description="暂无客户组织数据"
      :image-size="88"
    />
  </ElCard>
</template>

<script setup lang="ts">
  import { nextTick, onMounted, ref, watch } from 'vue'
  import { ElMessage, ElTree } from 'element-plus'
  import { Search } from '@element-plus/icons-vue'
  import { getCustomerTree, type Customer } from '@/api/customer'
  import { statusTagMap } from '../constants'

  defineOptions({ name: 'CustomerTreePanel' })

  // showDetail：是否显示节点上的「详情」按钮（父级按 customer:archive:detail 判定）
  withDefaults(defineProps<{ showDetail?: boolean }>(), { showDetail: true })

  const emit = defineEmits<{
    /** 点击节点：请求父级切换当前查看对象 */
    select: [customer: Customer]
    /** 点击节点上的「查看详情」 */
    'view-detail': [customer: Customer]
  }>()

  const customerTree = ref<Customer[]>([])
  const loading = ref(false)
  const searchKeyword = ref('')
  const treeRef = ref<InstanceType<typeof ElTree>>()
  const hasVisibleNode = ref(true)

  // 按客户名称过滤树节点：命中关键词的节点及其父级路径保留
  function filterNode(value: string, data: Record<string, any>): boolean {
    if (!value) return true
    return String(data.name || '')
      .toLowerCase()
      .includes(value.toLowerCase())
  }

  // 递归判断某节点或其子孙是否命中关键词
  function matchTree(node: Customer, keyword: string): boolean {
    if (filterNode(keyword, node)) return true
    return (node.children || []).some((child) => matchTree(child, keyword))
  }

  // 关键词变化时触发 ElTree 内置过滤，并同步无结果空态
  watch(searchKeyword, (keyword) => {
    treeRef.value?.filter(keyword)
    if (!keyword) {
      hasVisibleNode.value = true
      return
    }
    hasVisibleNode.value = customerTree.value.some((node) => matchTree(node, keyword))
  })

  function handleNodeClick(data: Customer) {
    emit('select', data)
  }

  /** 按 id 在树内递归查找节点 */
  function findNodeById(nodes: Customer[], id: number): Customer | null {
    for (const node of nodes) {
      if (node.id === id) return node
      const hit = findNodeById(node.children || [], id)
      if (hit) return hit
    }
    return null
  }

  async function loadTree() {
    loading.value = true
    try {
      // 全景是查看场景：含审批中的新客户（与客户档案列表口径一致），下游选择场景才只取已通过
      const { data } = await getCustomerTree({ includePending: true })
      customerTree.value = data || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取客户层级失败')
    } finally {
      loading.value = false
    }
  }

  /** 按 id 定位节点并高亮，返回命中的节点供父级同步查看对象；未命中返回 null */
  function focus(id: number): Customer | null {
    const node = findNodeById(customerTree.value, id)
    if (!node) return null
    // 目标被当前搜索过滤掉时（如抽屉内切到不含关键词的上级客户），高亮会落在不可见节点上，
    // 页面查看对象与树显示就此分裂。此时清掉关键词让目标重新可见，保持两处一致
    if (searchKeyword.value && !matchTree(node, searchKeyword.value)) {
      searchKeyword.value = ''
    }
    treeRef.value?.setCurrentKey(id)
    return node
  }

  /**
   * 重载树并保持指定客户的选中态，返回重载后该客户的新节点对象（未命中返回 null）。
   * 树数据整体替换后父级持有的旧节点对象会过期，需用返回值刷新。
   */
  async function reloadKeeping(id: number | null): Promise<Customer | null> {
    await loadTree()
    if (id === null) return null
    const node = findNodeById(customerTree.value, id)
    // 树重载会重建组件、treeRef 短暂为 null，等 ElTree 重新挂载后再恢复高亮与过滤
    await nextTick()
    treeRef.value?.setCurrentKey(id)
    // 重建也丢掉了 ElTree 内部过滤状态，搜索中刷新需重新套用关键词
    if (searchKeyword.value) treeRef.value?.filter(searchKeyword.value)
    return node
  }

  defineExpose({ focus, reloadKeeping })

  onMounted(loadTree)
</script>

<style lang="scss" scoped>
  .organization-panel {
    min-width: 0;
    min-height: 480px;
    border: 1px solid var(--el-border-color-extra-light);
    border-radius: 10px;
    box-shadow: none !important;

    .card-title {
      font-size: 15px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }
  }

  .panel-heading {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
  }

  .card-subtitle {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .tree-search {
    margin-bottom: 12px;
  }

  .tree-scroll {
    max-height: calc(100vh - 340px);
    padding-right: 4px;
    overflow: auto;
  }

  .customer-tree {
    --el-tree-node-hover-bg-color: var(--el-fill-color-light);

    :deep(.el-tree-node__content) {
      height: auto;
      min-height: 58px;
      padding-right: 8px;
      margin-bottom: 4px;
      border-radius: 8px;
    }

    :deep(.el-tree-node.is-current > .el-tree-node__content) {
      color: var(--el-color-primary);
      background: var(--el-color-primary-light-9);
    }
  }

  .tree-node {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 5px;
    min-width: 0;
    padding: 7px 0;
  }

  .node-main {
    display: flex;
    gap: 8px;
    align-items: center;
    min-width: 0;
  }

  .node-name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-size: 14px;
    font-weight: 500;
    color: var(--el-text-color-primary);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  // 面板宽度有限（280–320px），按钮不参与压缩，挤压由客户名称的省略号吸收
  .node-detail-btn {
    flex-shrink: 0;
  }

  .node-owner {
    overflow: hidden;
    font-size: 12px;
    color: var(--el-text-color-secondary);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .node-divider {
    margin: 0 6px;
    color: var(--el-border-color);
  }

  @media (width <= 1100px) {
    .organization-panel {
      min-height: auto;
    }

    .tree-scroll {
      max-height: 340px;
    }
  }
</style>
