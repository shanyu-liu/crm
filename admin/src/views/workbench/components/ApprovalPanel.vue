<!-- 工作台审批页签：左类型导航 + 右视角切换/搜索/审批列表，行内或抽屉就地通过/驳回 -->
<template>
  <div class="wb-panel">
    <aside class="wb-panel__nav">
      <TypeNav v-model="activeType" title="审批类型" :items="typeItems" :total="typeTotal" />
    </aside>

    <section class="wb-panel__main">
      <div class="wb-toolbar">
        <ElRadioGroup v-model="view">
          <ElRadioButton v-for="v in VIEWS" :key="v.value" :value="v.value">
            {{ v.label }}
          </ElRadioButton>
        </ElRadioGroup>
        <ElInput
          v-model="keywordInput"
          class="wb-search"
          clearable
          placeholder="搜索名称 / 申请人 / 摘要"
          :prefix-icon="Search"
          @keyup.enter="applyKeyword"
          @clear="applyKeyword"
          @blur="applyKeyword"
        />
      </div>

      <!-- 批量通过：仅待我审批且选中具体类型时可用，避免跨来源混批 -->
      <div v-if="checked.length" class="wb-batch">
        <span>已选 {{ checked.length }} 条</span>
        <ElButton type="primary" :loading="batching" @click="handleBatch">批量通过</ElButton>
      </div>

      <ElTable
        v-loading="loading"
        :data="records"
        row-key="key"
        empty-text="暂无审批"
        @selection-change="(rows: ApprovalTask[]) => (checked = rows)"
      >
        <ElTableColumn
          v-if="batchEnabled"
          type="selection"
          width="44"
          :selectable="(row: ApprovalTask) => row.handleable"
        />
        <!-- 类型名最长 6 字，small 标签约 88px；110 扣掉单元格内边距只剩 86px 会被裁出省略号 -->
        <ElTableColumn label="类型" width="120" align="center">
          <template #default="{ row }">
            <ElTag :style="getWorkbenchTypeTagStyle(row.typeName)" size="small" disable-transitions>
              {{ row.typeName }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn label="审批事项" min-width="220">
          <template #default="{ row }">
            <!-- 标题与「详情」为仅有入口：打开审批单（内容 + 审批记录），点行其他位置不触发 -->
            <button type="button" class="ap-title" @click.stop="openDetail(row as ApprovalTask)">
              {{ row.title }}
            </button>
            <div v-if="getApprovalSummaryText(row.summary, row.customerName)" class="ap-sub">
              {{ getApprovalSummaryText(row.summary, row.customerName) }}
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn label="所属客户" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">{{ row.customerName || '-' }}</template>
        </ElTableColumn>
        <ElTableColumn label="客户等级" width="100" align="center">
          <template #default="{ row }">
            <CustomerGradeTag :customer-id="row.customerId" :grade="row.customerGrade" />
          </template>
        </ElTableColumn>
        <ElTableColumn prop="applicantName" label="申请人" width="110" align="center" />
        <ElTableColumn label="申请部门" width="130" align="center">
          <template #default="{ row }">{{ row.applicantDeptName || '-' }}</template>
        </ElTableColumn>
        <ElTableColumn prop="submitTime" label="提交时间" min-width="180" align="center" />
        <ElTableColumn label="当前节点" min-width="190" align="center">
          <template #default="{ row }">{{ row.currentNode || '-' }}</template>
        </ElTableColumn>
        <!-- 待我审批全部是待审批，状态列冗余，仅其余视角展示 -->
        <ElTableColumn v-if="view !== 'pending'" label="状态" width="100" align="center">
          <template #default="{ row }">
            <ApprovalStatusBadge :status="row.status" />
          </template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="210" align="left" fixed="right">
          <template #default="{ row }">
            <div class="op-actions">
              <ElButton link @click.stop="openDetail(row as ApprovalTask)">详情</ElButton>
              <template v-if="view === 'pending' && row.handleable">
                <ElButton
                  link
                  type="primary"
                  @click.stop="handleQuick(row as ApprovalTask, 'approve')"
                >
                  通过
                </ElButton>
                <ElButton
                  link
                  type="danger"
                  @click.stop="handleQuick(row as ApprovalTask, 'reject')"
                >
                  驳回
                </ElButton>
              </template>
              <ElButton
                v-if="view === 'initiated' && row.status === '待审批'"
                link
                type="warning"
                @click.stop="handleWithdraw(row as ApprovalTask)"
              >
                撤回
              </ElButton>
              <!-- 标书审核须录入校验结论，不给快捷通过，直接开审核处理表单 -->
              <ElButton
                v-else-if="view === 'pending' && row.sourceType === 'bidDocReview'"
                link
                type="primary"
                @click.stop="openReview(row as ApprovalTask)"
              >
                审核
              </ElButton>
            </div>
          </template>
        </ElTableColumn>
      </ElTable>

      <div v-if="total > PAGE_SIZE" class="wb-pager">
        <ElPagination
          v-model:current-page="page"
          :page-size="PAGE_SIZE"
          :total="total"
          layout="total, prev, pager, next"
          background
        />
      </div>
    </section>

    <ApprovalDetailDrawer
      v-model:open="drawerOpen"
      :task="activeTask"
      :pending-view="view === 'pending'"
      @go="(link) => emit('go', link)"
      @handled="onHandled"
      @review="openReview"
    />
    <!-- 标书审核处理表单：与审批单抽屉互斥打开，不叠抽屉 -->
    <ReviewHandleDrawer
      v-model:open="reviewOpen"
      :review="reviewRecord"
      :current-user-id="getOperator().operatorId ?? null"
      @success="onHandled"
    />
  </div>
</template>
<script setup lang="ts">
  import CustomerGradeTag from '@/components/business/CustomerGradeTag/index.vue'
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'
  // 审批页签：自行请求审批中心接口；处理成功后刷新列表与计数，并上抛待我审批总数供概览条展示
  import { computed, ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Search } from '@element-plus/icons-vue'
  import {
    getApprovalCenterList,
    type ApprovalCenterView,
    type ApprovalSourceType,
    type ApprovalTask,
    type ApprovalTypeCount
  } from '@/api/approvalCenter'
  import { batchApprove, getOperator, quickApproval, withdrawApproval } from '../approvalActions'
  import type { BizLink } from '../workbench'
  import TypeNav, { type TypeNavItem } from './TypeNav.vue'
  import ApprovalDetailDrawer from './ApprovalDetailDrawer.vue'
  import ReviewHandleDrawer from '@/views/bidding/list/components/ReviewHandleDrawer.vue'
  import { useBidDocReview } from '../useBidDocReview'
  import { getApprovalSummaryText } from './approvalSummary'
  import { getWorkbenchTypeTagStyle } from './workbenchTypeTag'

  const emit = defineEmits<{
    go: [link: BizLink]
    /** 有审批被处理（父级据此刷新概览条的待我审批数） */
    handled: []
  }>()

  // 选项常量
  const VIEWS: Array<{ label: string; value: ApprovalCenterView }> = [
    { label: '待我审批', value: 'pending' },
    { label: '我已审批', value: 'handled' },
    { label: '我发起的', value: 'initiated' }
  ]
  const PAGE_SIZE = 15

  // 筛选态
  const view = ref<ApprovalCenterView>('pending')
  const activeType = ref<string | null>(null)
  const keywordInput = ref('')
  const keyword = ref('')
  const page = ref(1)

  // 列表数据
  const loading = ref(false)
  const records = ref<ApprovalTask[]>([])
  const total = ref(0)
  const typeCounts = ref<ApprovalTypeCount[]>([])
  // 一级分组 → 二级来源类型；分组 key 带 group: 前缀，与来源类型区分
  const TYPE_GROUPS: Array<{ key: string; label: string; types: ApprovalSourceType[] }> = [
    {
      key: 'group:customer',
      label: '客户',
      types: ['customer', 'keyPerson', 'businessUnit']
    },
    { key: 'group:clue', label: '线索', types: ['clueConvert'] },
    {
      key: 'group:opportunity',
      label: '商机',
      types: ['opportunityCreate', 'opportunityConvert']
    },
    {
      key: 'group:contract',
      label: '合同',
      types: [
        'contract',
        'contractChange',
        'contractArchive',
        'contractArchiveVoid',
        'contractArchiveRestore',
        'blankDraft'
      ]
    },
    {
      key: 'group:bidding',
      label: '招投标',
      types: [
        'biddingInit',
        'biddingCost',
        'bidDocReview',
        'biddingFee',
        'feeExtension',
        'feeOverdue',
        'biddingResultSubmit',
        'biddingVoid'
      ]
    },
    { key: 'group:material', label: '标书材料', types: ['materialAudit', 'materialBorrow'] }
  ]
  // 客户分组下三类导航名与列表行类型名同口径（行内为「客户新增」「客户变更」等）
  const CHILD_LABEL: Partial<Record<ApprovalSourceType, string>> = {
    customer: '客户新增/变更',
    keyPerson: '关键人新增/变更',
    businessUnit: '经营单元新增/变更'
  }

  const typeItems = computed<TypeNavItem[]>(() => {
    const byType = new Map(typeCounts.value.map((t) => [t.sourceType, t]))
    return TYPE_GROUPS.map((group) => {
      const children = group.types.map((type) => ({
        key: type,
        label: CHILD_LABEL[type] ?? byType.get(type)?.typeName ?? type,
        count: byType.get(type)?.count ?? 0
      }))
      const count = children.reduce((sum, c) => sum + c.count, 0)
      return { key: group.key, label: group.label, count, children }
    })
  })
  const activeGroup = computed(() => TYPE_GROUPS.find((g) => g.key === activeType.value))
  const typeTotal = computed(() => typeCounts.value.reduce((sum, t) => sum + t.count, 0))

  // 请求序号：只接受最后一次请求的结果，避免快速切换时旧响应覆盖新结果
  let requestSeq = 0

  // 加载列表（视角/类型/关键字/页码任一变化触发）
  async function reload() {
    const seq = ++requestSeq
    loading.value = true
    try {
      const { data } = await getApprovalCenterList({
        view: view.value,
        ...(activeGroup.value
          ? { sourceTypes: activeGroup.value.types.join(',') }
          : { sourceType: (activeType.value ?? undefined) as ApprovalSourceType | undefined }),
        keyword: keyword.value || undefined,
        current: page.value,
        size: PAGE_SIZE,
        ...getOperator()
      })
      if (seq !== requestSeq) return
      records.value = data?.records ?? []
      total.value = data?.total ?? 0
      typeCounts.value = data?.typeCounts ?? []
      // 处理后当前页可能清空，回退一页重查
      if (!records.value.length && page.value > 1) {
        page.value -= 1
        return
      }
    } catch (error: any) {
      if (seq !== requestSeq) return
      records.value = []
      total.value = 0
      ElMessage.error(error?.message || '审批列表加载失败')
    } finally {
      if (seq === requestSeq) loading.value = false
    }
  }

  // 视角/类型/关键字变化回到第一页；页码变化直接重查
  watch([view, activeType, keyword], () => {
    if (page.value !== 1) page.value = 1
    else reload()
  })
  watch(page, reload)

  function applyKeyword() {
    keyword.value = keywordInput.value.trim()
  }

  // 批量：仅待我审批 + 选中具体二级类型时开启勾选列（一级分组混合多来源，不开）；
  // 标书审核须逐条录入校验结论，不支持批量通过，不出勾选列
  const batchEnabled = computed(
    () =>
      view.value === 'pending' &&
      !!activeType.value &&
      !activeGroup.value &&
      activeType.value !== 'bidDocReview'
  )
  const checked = ref<ApprovalTask[]>([])
  const batching = ref(false)
  watch(records, () => {
    checked.value = []
  })

  async function handleBatch() {
    batching.value = true
    try {
      const ok = await batchApprove(checked.value)
      if (ok) onHandled()
    } finally {
      batching.value = false
    }
  }

  // 行内快捷通过/驳回
  async function handleQuick(task: ApprovalTask, action: 'approve' | 'reject') {
    if (await quickApproval(task, action)) onHandled()
  }

  async function handleWithdraw(task: ApprovalTask) {
    if (await withdrawApproval(task)) onHandled()
  }

  // 处理成功：刷新本页签并通知父级
  function onHandled() {
    reload()
    emit('handled')
  }

  // 详情抽屉
  const drawerOpen = ref(false)
  const activeTask = ref<ApprovalTask | null>(null)
  function openDetail(task: ApprovalTask) {
    activeTask.value = task
    drawerOpen.value = true
  }

  // 标书审核处理表单：打开前先关审批单抽屉
  const { reviewOpen, reviewRecord, openReview } = useBidDocReview(() => {
    drawerOpen.value = false
  })

  /** 父级概览条联动：回到待我审批全部 */
  function focusPending() {
    view.value = 'pending'
    activeType.value = null
    keywordInput.value = ''
    keyword.value = ''
  }

  reload()
  defineExpose({ reload, focusPending })
</script>

<style lang="scss" scoped src="./workbench-panel.scss"></style>
<style lang="scss" scoped>
  // 标题按链接样式呈现：主色、悬停下划线，明确可点
  .ap-title {
    padding: 0;
    font: inherit;
    color: var(--el-color-primary);
    text-align: left;
    cursor: pointer;
    background: none;
    border: 0;

    &:hover {
      text-decoration: underline;
    }

    &:focus-visible {
      outline: 2px solid var(--el-color-primary-light-5);
      outline-offset: 2px;
    }
  }

  .ap-sub {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
</style>
