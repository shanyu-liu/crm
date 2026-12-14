<!-- 客户全景页面：顶部客户摘要 + 左侧组织树 + 右侧经营数据概览 -->
<template>
  <div class="customer-panorama crm-detail-page">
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
      <CustomerTreePanel
        ref="treePanelRef"
        :show-detail="canCustomerDetail"
        @select="selectCustomer"
        @view-detail="handleViewDetail"
      />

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

        <div v-if="selectedCustomer" v-loading="overviewLoading" class="statistic-grid">
          <template v-for="item in overviewItems" :key="item.id">
            <h3 v-if="item.kind === 'group'" class="form-section-title overview-group">
              {{ item.label }}
            </h3>
            <div v-else class="statistic-item" :style="{ '--statistic-span': item.span }">
              <span class="statistic-group" :class="item.groupClass">{{ item.group }}</span>
              <ElStatistic
                :title="item.label"
                :value="stats[item.code]"
                :suffix="item.suffix"
                :precision="item.precision"
              />
              <span class="statistic-description">{{ item.description }}</span>
            </div>
          </template>
          <ElEmpty
            v-if="!overviewLoading && !overviewItems.some((item) => item.kind === 'metric')"
            class="overview-empty"
            description="暂无可展示的经营指标"
            :image-size="80"
          />
        </div>
        <ElEmpty v-else description="请从左侧客户组织树选择客户" :image-size="112" />
      </ElCard>
    </div>

    <!-- 客户详情抽屉：复用客户档案页同一组件（基本信息 + 关联业务选项卡） -->
    <CustomerDetailDrawer
      v-model:open="detailOpen"
      :customer-id="detailCustomerId"
      @refresh="handleDetailRefresh"
    />
  </div>
</template>

<script setup lang="ts">
  import { computed, onActivated, onDeactivated, onMounted, ref } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    gradeTagMap,
    getCustomerPanoramaStats,
    type Customer,
    type CustomerPanoramaStats
  } from '@/api/customer'
  import {
    getFieldsByPlacement,
    getFieldLinkageRules,
    type FieldLinkageRule,
    type PlacementFieldItem
  } from '@/api/dictionary'
  import { customerOverviewLocation } from '@/config/placementFieldSupport'
  import { fieldKey } from '@/components/DynamicForm/fieldKey'
  import CustomerDetailDrawer from '@/views/customer/archive/components/CustomerDetailDrawer.vue'
  import CustomerTreePanel from './components/CustomerTreePanel.vue'
  import { statusTagMap } from './constants'
  import { resolveOverviewLayout } from './overviewLayout'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'CustomerPanorama' })

  // 节点「详情」打开的是客户详情，按客户档案 customer:archive:detail 判定（与合同全景一致）
  const { hasAuth } = useAuth()
  const canCustomerDetail = computed(() => hasAuth('customer:archive:detail'))

  const selectedCustomer = ref<Customer | null>(null)
  const treePanelRef = ref<InstanceType<typeof CustomerTreePanel>>()

  // 详情抽屉状态：customerId 与 selectedCustomer 分开存，关闭抽屉不影响页面当前查看对象
  const detailOpen = ref(false)
  const detailCustomerId = ref<number | null>(null)

  const EMPTY_STATS: CustomerPanoramaStats = {
    opportunityCount: 0,
    contractCount: 0,
    totalAmount: 0,
    receivedAmount: 0,
    visitCount: 0,
    activeOpportunities: 0,
    activeContracts: 0
  }
  const stats = ref<CustomerPanoramaStats>({ ...EMPTY_STATS })
  const overviewFields = ref<PlacementFieldItem[]>([])
  const overviewRules = ref<FieldLinkageRule[]>([])
  const overviewLoading = ref(false)
  const metricDetails: Record<
    keyof CustomerPanoramaStats,
    {
      group: string
      groupClass?: string
      suffix: string
      precision?: number
      description: string
    }
  > = {
    opportunityCount: { group: '商机', suffix: '个', description: '客户名下全部商机' },
    activeOpportunities: { group: '商机', suffix: '个', description: '当前处于跟进阶段' },
    contractCount: {
      group: '合同',
      groupClass: 'contract-group',
      suffix: '份',
      description: '客户历史合同总量'
    },
    totalAmount: {
      group: '合同',
      groupClass: 'contract-group',
      suffix: '元',
      precision: 2,
      description: '已生效合同签约金额'
    },
    receivedAmount: {
      group: '合同',
      groupClass: 'contract-group',
      suffix: '元',
      precision: 2,
      description: '合同收款计划中已收款金额'
    },
    activeContracts: {
      group: '合同',
      groupClass: 'contract-group',
      suffix: '份',
      description: '当前正在履约合同'
    },
    visitCount: {
      group: '客户互动',
      groupClass: 'visit-group',
      suffix: '次',
      description: '累计客户拜访记录'
    }
  }
  const overviewItems = computed(() =>
    resolveOverviewLayout(overviewFields.value, overviewRules.value, stats.value).map((field) => {
      if (field.nodeType === 'group') {
        return { kind: 'group' as const, id: field.id, label: field.title || '分组标题' }
      }
      // 统计对象按属性名取值，用数据键（编码加前缀后仍对得上）
      const code = fieldKey(field) as keyof CustomerPanoramaStats
      return {
        ...metricDetails[code],
        kind: 'metric' as const,
        code,
        id: field.id,
        label: field.dictName,
        span: Math.max(1, Math.min(24, field.colSpan ?? 8))
      }
    })
  )

  async function loadOverviewFields() {
    if (overviewLoading.value) return
    overviewLoading.value = true
    try {
      const [fields, rules] = await Promise.all([
        getFieldsByPlacement(customerOverviewLocation),
        getFieldLinkageRules(customerOverviewLocation)
      ])
      overviewFields.value = fields.data?.list || []
      overviewRules.value = rules.data?.list || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取经营指标配置失败')
    } finally {
      overviewLoading.value = false
    }
  }

  let overviewDeactivated = false
  onMounted(loadOverviewFields)
  onActivated(() => {
    if (overviewDeactivated) void loadOverviewFields()
  })
  onDeactivated(() => {
    overviewDeactivated = true
  })
  // 请求序号：快速切换客户时只接受最后一次请求结果
  let statsSeq = 0

  /** 按客户拉取经营数据概览（服务端按客户汇总商机/合同/回款/拜访） */
  async function fetchStats(customerId: number) {
    const seq = ++statsSeq
    stats.value = { ...EMPTY_STATS }
    try {
      const { data } = await getCustomerPanoramaStats(customerId)
      if (seq === statsSeq && data) stats.value = data
    } catch (error: any) {
      if (seq === statsSeq) ElMessage.error(error.message || '获取经营数据失败')
    }
  }

  // 切换页面当前查看对象；同一客户重复点击不重新请求统计
  function selectCustomer(data: Customer) {
    const changed = selectedCustomer.value?.id !== data.id
    selectedCustomer.value = data
    if (changed) fetchStats(data.id)
  }

  /** 点击节点上的「查看详情」：先切为当前查看对象，再打开详情抽屉；无 customer:archive:detail 时入口不生效 */
  function handleViewDetail(data: Customer) {
    if (!canCustomerDetail.value) return
    selectCustomer(data)
    treePanelRef.value?.focus(data.id)
    detailCustomerId.value = data.id
    detailOpen.value = true
  }

  /** 抽屉内编辑保存：客户名称/状态/负责人可能已变，重载树并恢复选中态 */
  async function handleDetailRefresh() {
    const currentId = selectedCustomer.value?.id ?? null
    // 树数据整体替换后原节点对象会过期，用重载后的新节点刷新顶部摘要；
    // 同一客户不走 selectCustomer，避免把统计数据重算一遍
    const node = await treePanelRef.value?.reloadKeeping(currentId)
    if (node) selectedCustomer.value = node
  }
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

    .statistic-grid {
      display: grid;
      grid-template-columns: repeat(24, minmax(0, 1fr));
      gap: 1px;
      overflow: hidden;
      background: transparent;
      border-radius: 10px;
    }

    .statistic-item {
      grid-column: span var(--statistic-span, 8);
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

    .overview-empty,
    .overview-group {
      grid-column: 1 / -1;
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

      .overview-panel {
        min-height: auto;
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
        grid-column: 1 / -1;
        min-height: 150px;
      }

      .selected-hint {
        max-width: 100%;
      }
    }
  }
</style>
