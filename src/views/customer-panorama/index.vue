<!-- 客户全景页面：顶部客户摘要 + 左侧组织树 + 右侧经营数据概览 -->
<template>
  <div class="customer-panorama">
    <!-- 当前客户摘要：统一说明页面当前查看对象 -->
    <ElCard shadow="never" class="panorama-header">
      <div class="header-content">
        <div class="customer-summary">
          <span class="summary-eyebrow">客户经营全景</span>
          <div class="summary-title-row">
            <h2 class="customer-name" :title="selectedCustomer?.name || '请选择客户'">
              {{ selectedCustomer?.name || '请选择客户' }}
            </h2>
            <ElTag
              v-if="selectedCustomer"
              size="small"
              :type="statusTagMap[selectedCustomer.customerStatus]?.type || 'info'"
              disable-transitions
            >
              {{ statusTagMap[selectedCustomer.customerStatus]?.label || '未知状态' }}
            </ElTag>
          </div>
          <p class="summary-description">
            {{
              selectedCustomer
                ? '聚合展示当前客户的商机、合同与拜访经营数据'
                : '从客户组织树中选择一个客户，查看其经营数据概览'
            }}
          </p>
        </div>

        <div v-if="selectedCustomer" class="customer-meta">
          <div class="meta-item">
            <span class="meta-label">客户编号</span>
            <strong class="meta-value">{{ selectedCustomer.code }}</strong>
          </div>
          <div class="meta-item">
            <span class="meta-label">客户等级</span>
            <ElTag
              :type="gradeTagMap[selectedCustomer.customerGrade]?.tagType || 'info'"
              size="small"
              disable-transitions
            >
              {{ gradeTagMap[selectedCustomer.customerGrade]?.label || '-' }}
            </ElTag>
          </div>
          <div class="meta-item owner-meta">
            <span class="meta-label">客户负责人</span>
            <strong class="meta-value">
              {{ selectedCustomer.ownerName || '暂未分配负责人' }}
            </strong>
          </div>
          <div class="meta-item">
            <span class="meta-label">创建时间</span>
            <strong class="meta-value">{{ selectedCustomer.createTime || '-' }}</strong>
          </div>
          <div class="meta-item">
            <span class="meta-label">更新时间</span>
            <strong class="meta-value">{{ selectedCustomer.updateTime || '-' }}</strong>
          </div>
        </div>
      </div>
    </ElCard>

    <div class="panorama-content">
      <!-- 左侧客户层级关系 -->
      <ElCard shadow="never" class="organization-panel">
        <template #header>
          <div class="panel-heading">
            <span class="card-title">客户组织关系</span>
            <span class="card-subtitle">点击节点切换查看对象</span>
          </div>
        </template>

        <!-- 客户名称搜索：按名称实时过滤组织树节点 -->
        <ElInput
          v-model="searchKeyword"
          class="tree-search"
          placeholder="输入客户名称搜索"
          clearable
        >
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

      <!-- 右侧经营数据概览 -->
      <ElCard shadow="never" class="overview-panel">
        <template #header>
          <div class="panel-heading overview-heading">
            <div>
              <span class="card-title">经营数据概览</span>
              <span
                v-if="selectedCustomer"
                class="card-subtitle selected-hint"
                :title="selectedCustomer.name"
              >
                {{ selectedCustomer.name }}
              </span>
            </div>
            <span v-if="selectedCustomer" class="update-hint">当前客户口径</span>
          </div>
        </template>

        <div v-if="selectedCustomer" class="statistic-grid">
          <div class="statistic-item">
            <span class="statistic-group">商机</span>
            <ElStatistic title="商机数量" :value="stats.opportunityCount" suffix="个" />
            <span class="statistic-description">客户名下全部商机</span>
          </div>
          <div class="statistic-item">
            <span class="statistic-group">商机</span>
            <ElStatistic title="跟进商机" :value="stats.activeOpportunities" suffix="个" />
            <span class="statistic-description">当前处于跟进阶段</span>
          </div>
          <div class="statistic-item">
            <span class="statistic-group contract-group">合同</span>
            <ElStatistic title="合同数量" :value="stats.contractCount" suffix="份" />
            <span class="statistic-description">客户历史合同总量</span>
          </div>
          <div class="statistic-item">
            <span class="statistic-group contract-group">合同</span>
            <ElStatistic title="签约总额" :value="stats.totalAmount" suffix="万元" :precision="2" />
            <span class="statistic-description">历史合同签约金额</span>
          </div>
          <div class="statistic-item">
            <span class="statistic-group contract-group">合同</span>
            <ElStatistic title="履约合同" :value="stats.activeContracts" suffix="份" />
            <span class="statistic-description">当前正在履约合同</span>
          </div>
          <div class="statistic-item">
            <span class="statistic-group visit-group">客户互动</span>
            <ElStatistic title="拜访次数" :value="stats.visitCount" suffix="次" />
            <span class="statistic-description">累计客户拜访记录</span>
          </div>
        </div>
        <ElEmpty v-else description="请从左侧客户组织树选择客户" :image-size="112" />
      </ElCard>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { onMounted, ref, watch } from 'vue'
  import { ElMessage, ElTree } from 'element-plus'
  import { Search } from '@element-plus/icons-vue'
  import { getCustomerTree, gradeTagMap, type Customer } from '@/api/customer'

  defineOptions({ name: 'CustomerPanorama' })

  type TagType = 'info' | 'primary' | 'success' | 'danger'

  const statusTagMap: Record<number, { label: string; type: TagType }> = {
    1: { label: '潜在客户', type: 'info' },
    2: { label: '合作客户', type: 'success' }
  }

  const customerTree = ref<Customer[]>([])
  const selectedCustomer = ref<Customer | null>(null)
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

  // 关键词变化时触发 ElTree 内置过滤，并同步无结果空态
  watch(searchKeyword, (keyword) => {
    treeRef.value?.filter(keyword)
    if (!keyword) {
      hasVisibleNode.value = true
      return
    }
    hasVisibleNode.value = customerTree.value.some((node) => matchTree(node, keyword))
  })

  // 递归判断某节点或其子孙是否命中关键词
  function matchTree(node: Customer, keyword: string): boolean {
    if (filterNode(keyword, node)) return true
    return (node.children || []).some((child) => matchTree(child, keyword))
  }
  const stats = ref({
    opportunityCount: 0,
    contractCount: 0,
    totalAmount: 0,
    visitCount: 0,
    activeOpportunities: 0,
    activeContracts: 0
  })

  async function loadTree() {
    loading.value = true
    try {
      const { data } = await getCustomerTree()
      customerTree.value = data || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取客户层级失败')
    } finally {
      loading.value = false
    }
  }

  function handleNodeClick(data: Customer) {
    selectedCustomer.value = data
    // 沿用现有页面的本地统计数据生成逻辑，后续可替换为后端聚合接口。
    stats.value = {
      opportunityCount: Math.floor(Math.random() * 20) + 5,
      contractCount: Math.floor(Math.random() * 10) + 2,
      totalAmount: Math.floor(Math.random() * 5000) + 1000,
      visitCount: Math.floor(Math.random() * 30) + 10,
      activeOpportunities: Math.floor(Math.random() * 8) + 2,
      activeContracts: Math.floor(Math.random() * 5) + 1
    }
  }

  onMounted(loadTree)
</script>

<style lang="scss" scoped>
  .customer-panorama {
    display: flex;
    flex-direction: column;
    gap: 16px;
    height: 100%;
    min-height: 0;
    overflow: auto;

    .panorama-header,
    .organization-panel,
    .overview-panel {
      border: none !important;
      border-radius: 12px;
      box-shadow: none !important;
    }

    .panorama-header {
      flex-shrink: 0;

      :deep(.el-card__body) {
        padding: 22px 24px;
      }
    }

    .header-content {
      display: flex;
      gap: 24px;
      align-items: center;
      justify-content: space-between;
    }

    .customer-summary {
      min-width: 0;
    }

    .summary-eyebrow {
      display: block;
      margin-bottom: 7px;
      font-size: 12px;
      font-weight: 600;
      color: var(--el-color-primary);
      letter-spacing: 0.08em;
    }

    .summary-title-row {
      display: flex;
      gap: 10px;
      align-items: center;
      min-width: 0;
    }

    .customer-name {
      min-width: 0;
      margin: 0;
      overflow: hidden;
      font-size: 22px;
      font-weight: 600;
      line-height: 1.35;
      color: var(--el-text-color-primary);
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .summary-description {
      margin: 8px 0 0;
      font-size: 13px;
      line-height: 1.6;
      color: var(--el-text-color-secondary);
    }

    .customer-meta {
      display: flex;
      flex-shrink: 0;
      align-items: stretch;
      background: var(--el-fill-color-light);
      border-radius: 10px;
    }

    .meta-item {
      display: flex;
      flex-direction: column;
      gap: 6px;
      justify-content: center;
      min-width: 110px;
      padding: 13px 18px;

      & + .meta-item {
        border-left: 1px solid var(--el-border-color-lighter);
      }
    }

    .owner-meta {
      min-width: 170px;
    }

    .meta-label {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }

    .meta-value {
      overflow: hidden;
      font-size: 14px;
      font-weight: 600;
      color: var(--el-text-color-primary);
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .panorama-content {
      display: grid;
      flex: 1;
      grid-template-columns: minmax(280px, 320px) minmax(0, 1fr);
      gap: 16px;
      min-height: 0;
    }

    .organization-panel,
    .overview-panel {
      min-width: 0;
      min-height: 480px;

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

    .card-subtitle,
    .update-hint {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }

    .selected-hint {
      display: block;
      max-width: 360px;
      margin-top: 5px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .update-hint {
      flex-shrink: 0;
      padding: 4px 9px;
      background: var(--el-fill-color-light);
      border-radius: 12px;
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

    .statistic-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 1px;
      overflow: hidden;
      background: var(--el-fill-color-lighter);
      border-radius: 10px;
    }

    .statistic-item {
      display: flex;
      flex-direction: column;
      justify-content: center;
      min-width: 0;
      min-height: 178px;
      padding: 24px;
      background: var(--el-bg-color);

      :deep(.el-statistic__head) {
        margin-bottom: 8px;
        font-size: 13px;
        color: var(--el-text-color-secondary);
      }

      :deep(.el-statistic__content) {
        font-size: 28px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
    }

    .statistic-group {
      align-self: flex-start;
      padding: 3px 8px;
      margin-bottom: 14px;
      font-size: 12px;
      font-weight: 600;
      color: var(--el-color-primary);
      background: var(--el-color-primary-light-9);
      border-radius: 10px;
    }

    .contract-group {
      color: var(--el-color-success);
      background: var(--el-color-success-light-9);
    }

    .visit-group {
      color: var(--el-color-warning);
      background: var(--el-color-warning-light-9);
    }

    .statistic-description {
      margin-top: 10px;
      font-size: 12px;
      line-height: 1.5;
      color: var(--el-text-color-placeholder);
    }

    .overview-panel :deep(.el-empty) {
      justify-content: center;
      min-height: 360px;
    }

    @media (width <= 1100px) {
      .panorama-content {
        grid-template-columns: minmax(0, 1fr);
      }

      .organization-panel,
      .overview-panel {
        min-height: auto;
      }

      .tree-scroll {
        max-height: 340px;
      }
    }

    @media (width <= 768px) {
      .header-content,
      .overview-heading {
        flex-direction: column;
        align-items: flex-start;
      }

      .customer-meta {
        width: 100%;
      }

      .meta-item {
        flex: 1;
        min-width: 0;
      }

      .owner-meta {
        min-width: 0;
      }

      .statistic-grid {
        grid-template-columns: minmax(0, 1fr);
      }

      .statistic-item {
        min-height: 150px;
      }

      .selected-hint {
        max-width: 100%;
      }
    }
  }
</style>
