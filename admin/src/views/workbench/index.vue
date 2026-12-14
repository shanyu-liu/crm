<!-- 工作台：顶部概览数字 + 审批 / 待办两个页签，各自整页 -->
<template>
  <main class="workbench">
    <!-- 页签头与内容区同处一张卡片：页签即概览，各带核心数字 -->
    <div class="wb-shell">
      <nav class="wb-switch" role="tablist" aria-label="工作台视图">
        <button
          v-for="card in switchCards"
          :key="card.key"
          type="button"
          role="tab"
          class="sw-tab"
          :class="{ active: activeTab === card.key }"
          :aria-selected="activeTab === card.key"
          @click="activeTab = card.key"
        >
          <ElIcon class="sw-icon"><component :is="card.icon" /></ElIcon>
          <span class="sw-label">{{ card.label }}</span>
          <span class="sw-num" :title="card.sub">{{ card.count }}</span>
          <span v-if="card.alert" class="sw-alert" :style="getWorkbenchTypeTagStyle('已逾期')">
            {{ card.alert }}
          </span>
        </button>
      </nav>

      <div class="wb-body">
        <section v-show="activeTab === 'approval'" role="tabpanel">
          <ApprovalPanel ref="approvalRef" @go="handleGo" @handled="loadPendingApprovals" />
        </section>
        <section v-show="activeTab === 'todo'" role="tabpanel">
          <TodoPanel
            :todos="allTodos"
            :today-key="todayKey"
            :current-user-id="currentUserId"
            @go="handleGo"
            @complete="(ids) => runBatch(ids, completeReminder, '完成')"
          />
        </section>
      </div>
    </div>

    <!-- 业务详情抽屉：审批 / 待办的「查看详情」统一在此弹出，不跳页 -->
    <BizDetailHost ref="bizHostRef" @refresh="onBizRefresh" />
  </main>
</template>
<script setup lang="ts">
  // 工作台容器：加载待办/待我审批，下发两个页签；页签状态同步到 URL ?tab=
  import { computed, onActivated, onMounted, ref, watch } from 'vue'
  import { Stamp, Tickets } from '@element-plus/icons-vue'
  import { useRoute, useRouter } from 'vue-router'
  import { useNow } from '@vueuse/core'
  import { ElMessage } from 'element-plus'
  import { useUserStore } from '@/store/modules/user'
  import { completeReminder, getReminderList, type Reminder } from '@/api/reminder'
  import { getCurrentPerson } from '@/api/organization'
  import { getApprovalCenterList } from '@/api/approvalCenter'
  import { fetchAllRecords } from '@/utils/http/pagination'
  import {
    filterByRelation,
    formatDateKey,
    isTodoOverdue,
    type BizLink,
    type WorkbenchTodo
  } from './workbench'
  import { getOperator } from './approvalActions'
  import ApprovalPanel from './components/ApprovalPanel.vue'
  import TodoPanel from './components/TodoPanel.vue'
  import BizDetailHost from './components/BizDetailHost.vue'
  import { getWorkbenchTypeTagStyle } from './components/workbenchTypeTag'

  defineOptions({ name: 'Workbench' })

  const route = useRoute()
  const router = useRouter()
  const userStore = useUserStore()
  const now = useNow({ interval: 60_000 })
  const todayKey = computed(() => formatDateKey(now.value))
  // 当前登录人的人员档案编号：待办的处理人/派发人/抄送人存的是档案编号，
  // 不能用 userStore.info.id（登录账号编号，两套编号不同源，只有超管碰巧都是 1）
  const currentUserId = ref<number | null>(null)
  async function loadCurrentPerson() {
    // 登出时账号编号已清空、令牌已失效，不再请求档案接口
    if (userStore.info.id == null) {
      currentUserId.value = null
      return
    }
    try {
      const { data } = await getCurrentPerson()
      // 接口未声明返回类型，先收窄成档案记录再取编号
      const rawId = (data as { id?: unknown } | null | undefined)?.id
      const id = Number(rawId)
      currentUserId.value = rawId != null && Number.isFinite(id) ? id : null
    } catch {
      currentUserId.value = null
    }
  }
  // 登录账号切换时重新认定档案
  watch(() => userStore.info.id, loadCurrentPerson, { immediate: true })

  // 页签：从 URL 读取初值（非法值回落审批），切换时写回 URL 便于刷新与外部直达
  type TabKey = 'approval' | 'todo'
  const TABS: TabKey[] = ['approval', 'todo']
  const initialTab = route.query.tab as TabKey
  const activeTab = ref<TabKey>(TABS.includes(initialTab) ? initialTab : 'approval')
  watch(activeTab, (tab) => {
    router.replace({ query: { ...route.query, tab } })
  })

  const approvalRef = ref<InstanceType<typeof ApprovalPanel> | null>(null)

  // 数据源
  const todos = ref<Array<Omit<WorkbenchTodo, 'overdue'>>>([])
  // 待我审批总数取接口 total：列表单页上限 1000 条，用条数会少算
  const pendingApprovalTotal = ref(0)

  async function loadTodos() {
    try {
      const { data } = await getReminderList({ status: 1, includeVoided: true })
      todos.value = (data || []).map((r: Reminder) => ({
        id: r.id,
        status: r.status,
        displayStatus: r.displayStatus,
        readOnly: r.readOnly,
        type: r.type,
        content: r.content,
        project: r.project,
        customerName: r.customerName,
        deadline: r.deadline,
        assigner: r.assigner,
        path: r.path,
        assigneeId: r.assigneeId,
        assignerId: r.assignerId,
        ccIds: Array.isArray(r.ccIds) ? r.ccIds : [],
        copiedToMe: r.copiedToMe,
        assigneeName: r.assigneeName,
        assigneeCode: r.assigneeCode,
        createTime: r.createTime,
        sourceType: r.sourceType,
        sourceId: r.sourceId,
        sourceTodoId: r.sourceTodoId
      }))
    } catch {
      todos.value = []
      ElMessage.error('待办加载失败，请稍后重试')
    }
  }

  // 待我审批全量（概览计数）；审批页签自行分页请求，互不干扰
  async function loadPendingApprovals() {
    try {
      const list = await fetchAllRecords((p) =>
        getApprovalCenterList({ view: 'pending', ...p, ...getOperator() })
      )
      pendingApprovalTotal.value = list.length
    } catch {
      pendingApprovalTotal.value = 0
    }
  }

  let firstActivation = true
  onMounted(() => {
    loadTodos()
    loadPendingApprovals()
  })
  // 首次挂载已由父子各自初始化；后续从项目返回时刷新，带出新提交的审批。
  onActivated(() => {
    if (firstActivation) {
      firstActivation = false
      return
    }
    onBizRefresh()
  })

  // 逾期状态按当前时间动态计算
  const allTodos = computed<WorkbenchTodo[]>(() =>
    todos.value.map((todo) => ({ ...todo, overdue: isTodoOverdue(todo, now.value) }))
  )

  // 概览指标：待办与逾期与待办页签默认筛选同口径——超管（档案编号 1）算全部，其他账号算「我负责」
  const isSuperAdminPerson = computed(() => currentUserId.value === 1)
  const myTodos = computed(() =>
    filterByRelation(
      allTodos.value,
      isSuperAdminPerson.value ? 'all' : 'assignee',
      currentUserId.value
    )
  )
  const overdueCount = computed(() => myTodos.value.filter((todo) => todo.overdue).length)

  // 页签：计数为该页签核心数字（悬停显示口径），逾期单独以警示小标签提示
  const switchCards = computed(() => [
    {
      key: 'approval' as TabKey,
      label: '审批',
      icon: Stamp,
      count: pendingApprovalTotal.value,
      sub: '待我审批',
      alert: ''
    },
    {
      key: 'todo' as TabKey,
      label: '待办',
      icon: Tickets,
      count: myTodos.value.length,
      sub: isSuperAdminPerson.value ? '全部待办' : '我负责的待办',
      alert: overdueCount.value ? `已逾期 ${overdueCount.value}` : ''
    }
  ])

  // 查看详情：有关联业务对象时在工作台内直接弹出业务详情抽屉，无对应抽屉的来源才跳业务页面
  const bizHostRef = ref<InstanceType<typeof BizDetailHost> | null>(null)
  function handleGo(link: BizLink) {
    if (link.target) bizHostRef.value?.open(link.target, link.tab)
    else if (link.path) router.push(link.path)
  }

  // 业务详情里有改动（编辑/就地审批等）：刷新工作台两类数据
  function onBizRefresh() {
    loadTodos()
    loadPendingApprovals()
    approvalRef.value?.reload()
  }

  // 批量完成：逐条落库，全部结束后统一刷新与提示
  async function runBatch(ids: number[], action: (id: number) => Promise<unknown>, label: string) {
    if (!ids.length) return
    const results = await Promise.allSettled(ids.map((id) => action(id)))
    const okIds = ids.filter((_, index) => results[index].status === 'fulfilled')
    if (okIds.length) {
      const okSet = new Set(okIds)
      todos.value = todos.value.filter((todo) => !okSet.has(todo.id))
    }
    const failed = ids.length - okIds.length
    if (failed) ElMessage.warning(`${label} ${okIds.length} 项，${failed} 项失败`)
    else ElMessage.success(`已${label} ${okIds.length} 项`)
  }
</script>
<style lang="scss" scoped>
  .workbench {
    padding: 20px;
  }

  // 外壳卡片：页签头 + 内容区合为一张白卡，避免页签卡与内容卡上下割裂
  .wb-shell {
    overflow: hidden;
    background: var(--el-bg-color);
    border-radius: 10px;
    box-shadow: 0 1px 3px rgb(0 0 0 / 6%);
  }

  // 页签头：按内容宽度左排，不再拉伸成等宽大卡
  .wb-switch {
    display: flex;
    padding: 0 24px;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  // 文字页签：图标 + 名称 + 计数小标签，选中态为主色文字与底边线
  .sw-tab {
    position: relative;
    display: flex;
    gap: 8px;
    align-items: center;
    height: 52px;
    padding: 0 4px;
    margin-right: 28px;
    color: var(--el-text-color-regular);
    cursor: pointer;
    background: transparent;
    border: 0;
    transition: color 0.2s;

    // 选中指示条：底边主色线，用 transform 做出现动画
    &::after {
      position: absolute;
      right: 0;
      bottom: -1px;
      left: 0;
      height: 2px;
      content: '';
      background: var(--el-color-primary);
      transition: transform 0.2s;
      transform: scaleX(0);
    }

    &:hover {
      color: var(--el-color-primary);
    }

    &:focus-visible {
      outline: 2px solid var(--el-color-primary-light-5);
      outline-offset: -2px;
    }

    &.active {
      font-weight: 600;
      color: var(--el-color-primary);

      &::after {
        transform: scaleX(1);
      }

      .sw-num {
        color: var(--el-color-primary);
        background: var(--el-color-primary-light-9);
      }
    }
  }

  .sw-icon {
    font-size: 16px;
  }

  .sw-label {
    font-size: 15px;
  }

  // 计数小标签：未选中灰底、选中主色浅底，数字等宽
  .sw-num {
    min-width: 22px;
    padding: 0 7px;
    font-size: 12px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    line-height: 20px;
    color: var(--el-text-color-secondary);
    text-align: center;
    background: var(--el-fill-color);
    border-radius: 10px;
  }

  // 逾期警示小标签：只在有逾期时出现
  .sw-alert {
    padding: 0 6px;
    font-size: 11px;
    font-weight: 500;
    line-height: 18px;
    white-space: nowrap;
    border: 1px solid transparent;
    border-radius: 4px;
  }

  // 内容区：限制最小宽度为 0，防止表格把整页撑出横向滚动
  .wb-body {
    min-width: 0;
  }
</style>
