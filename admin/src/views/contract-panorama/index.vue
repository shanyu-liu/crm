<!-- 合同全景页面：顶部合同摘要 + 左侧合同关联树（可搜索） + 右侧统计卡与交付项目/关联合同页签 -->
<template>
  <div class="contract-panorama crm-detail-page">
    <!-- 当前合同摘要：统一说明页面当前查看对象 -->
    <ElCard shadow="never" class="panorama-header">
      <div class="header-content">
        <div class="contract-summary">
          <span class="summary-eyebrow">合同经营全景</span>
          <div class="summary-title-row">
            <h2 class="contract-name" :title="currentContract?.name || '请选择合同'">
              {{ currentContract?.name || '请选择合同' }}
            </h2>
            <ElTag
              v-if="currentContract"
              size="small"
              :type="statusTagMap[currentContract.status] || 'info'"
              :style="{
                color: statusColorMap[currentContract.status],
                borderColor: `color-mix(in srgb, ${statusColorMap[currentContract.status]} 28%, white)`,
                backgroundColor: `color-mix(in srgb, ${statusColorMap[currentContract.status]} 10%, white)`
              }"
              disable-transitions
            >
              {{ currentContract.status }}
            </ElTag>
          </div>
          <p class="summary-description">
            {{
              currentContract
                ? '聚合展示当前合同关联组的签约与交付项目数据'
                : '从左侧合同关联树中选择一份合同，查看其经营数据概览'
            }}
          </p>
        </div>

        <div v-if="currentContract" class="contract-meta">
          <div class="meta-item">
            <span class="meta-label">合同编号</span>
            <strong class="meta-value">{{ currentContract.code }}</strong>
          </div>
          <div class="meta-item">
            <span class="meta-label">创建时间</span>
            <strong class="meta-value">{{ currentContract.createTime || '-' }}</strong>
          </div>
          <div class="meta-item">
            <span class="meta-label">更新时间</span>
            <strong class="meta-value">{{ currentContract.updateTime || '-' }}</strong>
          </div>
          <div class="meta-item">
            <span class="meta-label">客户名称</span>
            <strong class="meta-value" :title="currentContract.customerName">
              {{ currentContract.customerName || '未关联客户' }}
            </strong>
          </div>
          <div class="meta-item">
            <span class="meta-label">合同负责人</span>
            <strong class="meta-value">{{ currentContract.ownerName || '暂未分配' }}</strong>
          </div>
        </div>
      </div>
    </ElCard>
    <div class="panorama-content">
      <!-- 左侧合同关联关系（可搜索） -->
      <ElCard shadow="never" class="tree-panel">
        <template #header>
          <div class="panel-heading">
            <span class="card-title">合同关联关系</span>
            <span class="card-subtitle">点击节点切换查看对象</span>
          </div>
        </template>

        <ElInput v-model="filterText" class="tree-filter" placeholder="搜索合同名称" clearable>
          <template #prefix>
            <ElIcon><Search /></ElIcon>
          </template>
        </ElInput>

        <ElSkeleton v-if="loading" :rows="8" animated />
        <div v-else-if="contractTree.length" class="tree-scroll">
          <ElTree
            ref="treeRef"
            class="contract-tree"
            :data="contractTree"
            node-key="id"
            default-expand-all
            highlight-current
            :expand-on-click-node="false"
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
                    :type="typeTagMap[data.contractType] || 'info'"
                    disable-transitions
                  >
                    {{ data.contractType }}
                  </ElTag>
                </div>
                <span class="node-sub">{{ data.code }} · {{ formatAmount(data.amount) }} 元</span>
              </div>
            </template>
          </ElTree>
        </div>
        <ElEmpty
          v-else
          :description="filterText ? '未找到匹配的合同' : '暂无合同数据'"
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
                v-if="currentContract"
                class="card-subtitle selected-hint"
                :title="currentContract.name"
              >
                {{ currentContract.name }}
              </span>
            </div>
            <span v-if="currentContract" class="update-hint">关联组合计口径</span>
          </div>
        </template>

        <template v-if="currentContract">
          <ElSkeleton v-if="detailLoading" :rows="10" animated />
          <div v-else class="overview-body">
            <!-- 经营数据统计 -->
            <PanoramaStatCards :stats="stats" />

            <!-- 交付项目 / 关联合同 -->
            <ElTabs v-model="activeTab" class="overview-tabs">
              <ElTabPane :label="`交付项目 (${deliveryProjects.length})`" name="delivery">
                <DeliveryProjectTab :projects="deliveryProjects" :contracts="relatedContracts" />
              </ElTabPane>
              <ElTabPane :label="`关联合同 (${relatedContracts.length})`" name="contract">
                <!-- 配置驱动：列由「合同全景/关联合同清单列」编排；金额两位小数无千分位、状态tag走插槽 -->
                <DynamicTable
                  menu="contract"
                  sub-page="contract_panorama"
                  sub-module="related_contract_column"
                  :data="relatedContracts as unknown as Record<string, unknown>[]"
                  size="small"
                  empty-text="暂无关联合同"
                >
                  <!-- 合同金额：两位小数、无千分位（沿用原 formatAmount） -->
                  <template #col:amount="{ row }">{{ formatAmount(row.amount) }}</template>
                  <!-- 状态：合同状态映射标签色 -->
                  <template #col:status="{ row }">
                    <ElTag
                      size="small"
                      :type="statusTagMap[row.status] || 'info'"
                      :style="{
                        color: statusColorMap[row.status],
                        borderColor: `color-mix(in srgb, ${statusColorMap[row.status]} 28%, white)`,
                        backgroundColor: `color-mix(in srgb, ${statusColorMap[row.status]} 10%, white)`
                      }"
                      disable-transitions
                    >
                      {{ row.status }}
                    </ElTag>
                  </template>
                </DynamicTable>
              </ElTabPane>
            </ElTabs>
          </div>
        </template>
        <ElEmpty v-else description="请从左侧合同关联树选择合同" :image-size="112" />
      </ElCard>
    </div>
  </div>
</template>
<script setup lang="ts">
  import { nextTick, onMounted, ref, watch } from 'vue'
  import { ElMessage, ElTree } from 'element-plus'
  import { Search } from '@element-plus/icons-vue'
  import {
    getContractList,
    getContractPanorama,
    type Contract,
    type PanoramaDeliveryProject,
    type PanoramaRelatedContract,
    type PanoramaStats
  } from '@/api/contract'
  import { fetchAllPages } from '@/utils/http/pagination'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import DeliveryProjectTab from './components/DeliveryProjectTab.vue'
  import PanoramaStatCards from './components/PanoramaStatCards.vue'
  import {
    CONTRACT_STATUS_TAG as statusTagMap,
    CONTRACT_STATUS_COLOR as statusColorMap
  } from '@/config/contractRules'

  defineOptions({ name: 'ContractPanorama' })

  type TagType = 'info' | 'primary' | 'success' | 'warning' | 'danger'

  // 合同类型 → 标签色（独立签订的单项/框架合同突出，挂靠类按角色区分）
  const typeTagMap: Record<string, TagType> = {
    单项合同: 'primary',
    框架合同: 'primary',
    子合同: 'success',
    订单: 'success',
    增补: 'warning',
    备忘录: 'info',
    附件: 'info'
  }

  const treeRef = ref<InstanceType<typeof ElTree>>()
  const filterText = ref('')
  const contractTree = ref<Contract[]>([])
  const loading = ref(false)
  const detailLoading = ref(false)

  // 当前点击查看的合同（驱动顶部摘要与交付情况）
  const currentContract = ref<Contract | null>(null)
  const stats = ref<PanoramaStats>({
    contractCount: 0,
    totalAmount: 0,
    deliveryProjectCount: 0,
    deliveryStatusCount: {},
    serviceHeadcount: 0,
    deliveryAmount: 0
  })
  const deliveryProjects = ref<PanoramaDeliveryProject[]>([])
  const relatedContracts = ref<PanoramaRelatedContract[]>([])
  const activeTab = ref('delivery')

  /** 保留两位小数展示金额 */
  function formatAmount(value: number | null | undefined): string {
    return Number(value ?? 0).toFixed(2)
  }

  /** 将扁平合同列表按 parentId 组装为上级→下级的树 */
  function buildTree(list: Contract[]): Contract[] {
    const map = new Map<number, Contract & { children: Contract[] }>()
    list.forEach((item) => map.set(item.id, { ...item, children: [] }))
    const roots: Contract[] = []
    map.forEach((node) => {
      if (node.parentId && map.has(node.parentId)) {
        map.get(node.parentId)!.children.push(node)
      } else {
        roots.push(node)
      }
    })
    return roots
  }

  /** 树节点名称过滤 */
  function filterNode(value: string, data: Record<string, any>): boolean {
    if (!value) return true
    return String(data.name || '').includes(value)
  }

  async function loadTree() {
    loading.value = true
    try {
      contractTree.value = buildTree(await fetchAllPages((p) => getContractList(p)))
    } catch (error: any) {
      ElMessage.error(error.message || '获取合同列表失败')
    } finally {
      loading.value = false
    }
  }

  async function handleNodeClick(data: Contract) {
    detailLoading.value = true
    try {
      const res = await getContractPanorama(data.id)
      const panorama = res.data
      currentContract.value = panorama.currentContract
      stats.value = panorama.stats
      deliveryProjects.value = panorama.deliveryProjects
      relatedContracts.value = panorama.relatedContracts
    } catch (error: any) {
      ElMessage.error(error.message || '获取合同全景数据失败')
    } finally {
      detailLoading.value = false
    }
  }

  watch(filterText, (val) => {
    nextTick(() => treeRef.value?.filter(val))
  })

  onMounted(loadTree)
</script>
<style lang="scss" scoped>
  .contract-panorama {
    display: flex;
    flex-direction: column;
    gap: 16px;
    height: 100%;
    min-height: 0;
    overflow: auto;

    .panorama-header,
    .tree-panel,
    .overview-panel {
      border: 1px solid var(--el-border-color-extra-light);
      border-radius: 10px;
      box-shadow: none !important;
    }

    .panorama-header {
      flex-shrink: 0;

      :deep(.el-card__body) {
        padding: 24px;
      }
    }

    .header-content {
      display: flex;
      gap: 24px;
      align-items: center;
      justify-content: space-between;
    }

    .contract-summary {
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

    .contract-name {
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

    .contract-meta {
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
      min-width: 130px;
      max-width: 200px;
      padding: 13px 18px;

      & + .meta-item {
        border-left: 1px solid var(--el-border-color-lighter);
      }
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
      grid-template-columns: minmax(300px, 340px) minmax(0, 1fr);
      gap: 16px;
      min-height: 0;
    }

    .tree-panel,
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

    .tree-filter {
      margin-bottom: 12px;
    }

    .tree-scroll {
      max-height: calc(100vh - 340px);
      padding-right: 4px;
      overflow: auto;
    }

    .contract-tree {
      --el-tree-node-hover-bg-color: var(--el-fill-color-light);

      :deep(.el-tree-node__content) {
        height: auto;
        min-height: 54px;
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
      padding: 6px 0;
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

    .node-sub {
      overflow: hidden;
      font-size: 12px;
      color: var(--el-text-color-secondary);
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .overview-body {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .overview-tabs :deep(.el-tabs__header) {
      margin-bottom: 12px;
    }

    .overview-panel :deep(.el-empty) {
      justify-content: center;
      min-height: 360px;
    }

    @media (width <= 1100px) {
      .panorama-content {
        grid-template-columns: minmax(0, 1fr);
      }

      .tree-panel,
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

      .contract-meta {
        width: 100%;
      }

      .meta-item {
        flex: 1;
        min-width: 0;
        max-width: none;
      }

      .selected-hint {
        max-width: 100%;
      }
    }
  }
</style>
