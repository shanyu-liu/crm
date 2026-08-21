<!-- 工作台：顶部「待办/日历」双视图切换。待办 = 聚焦条 + 三栏驾驶舱；日历 = 整月大日历 -->
<template>
  <main class="workbench annot-workbench-index-custom-page-main">
    <!-- 顶部视图切换 -->
    <div class="view-tabs" role="tablist" aria-label="工作台视图">
      <button
        type="button"
        role="tab"
        class="view-tab"
        :class="{ active: activeTab === 'todo' }"
        :aria-selected="activeTab === 'todo'"
        @click="activeTab = 'todo'"
      >
        <ElIcon><Tickets /></ElIcon>待办
        <span v-if="pendingCount" class="vt-badge">{{ pendingCount }}</span>
      </button>
      <button
        type="button"
        role="tab"
        class="view-tab"
        :class="{ active: activeTab === 'calendar' }"
        :aria-selected="activeTab === 'calendar'"
        @click="activeTab = 'calendar'"
      >
        <ElIcon><Calendar /></ElIcon>日历
      </button>
    </div>

    <!-- 待办视图 -->
    <section v-show="activeTab === 'todo'" class="view-body">
      <WorkbenchFocusBar :stat="focusStat" :active="focusKey" @select="handleFocus" />
      <WorkbenchTodoCockpit
        ref="cockpitRef"
        :todos="allTodos"
        :current-user-id="currentUserId"
        :today-key="todayKey"
        :focus="focusKey"
        @go="handleGo"
        @feedback="handleFeedback"
        @batch-complete="handleBatchComplete"
        @batch-ignore="handleBatchIgnore"
      />
    </section>

    <!-- 日历视图 -->
    <section v-show="activeTab === 'calendar'" class="view-body">
      <div class="cal-card">
        <WorkbenchCalendarFull
          :todos="allTodos"
          :schedules="schedules"
          :today-key="todayKey"
          @go="handleGo"
          @todo-feedback="handleFeedback"
        />
      </div>
    </section>

    <!-- 拜访详情抽屉：拜访待办「查看拜访」入口，抽屉内 TODO 清单可就地填写反馈 -->
    <VisitDetailDrawer v-model:open="visitDrawerOpen" :record="visitRecord" @success="loadTodos" />
  </main>
</template>

<script setup lang="ts">
  // 工作台容器：集中加载待办/日程数据，下发双视图；批量与单项操作在此落库并刷新
  import { computed, onMounted, ref } from 'vue'
  import { useRouter } from 'vue-router'
  import { useNow } from '@vueuse/core'
  import { ElMessage } from 'element-plus'
  import { Calendar, Tickets } from '@element-plus/icons-vue'
  import { useUserStore } from '@/store/modules/user'
  import { completeReminder, getReminderList, ignoreReminder, type Reminder } from '@/api/reminder'
  import { getScheduleList } from '@/api/schedule'
  import { getVisitDetail, type Visit } from '@/api/visit'
  import type { ScheduleEvent } from '@/types/workbench-widget'
  import {
    filterByRelation,
    getDateKey,
    getDomainKey,
    isTodoOverdue,
    type WorkbenchTodo
  } from './workbench'
  import WorkbenchFocusBar, { type FocusKey, type FocusStat } from './components/WorkbenchFocusBar.vue'
  import WorkbenchTodoCockpit from './components/WorkbenchTodoCockpit.vue'
  import WorkbenchCalendarFull from './components/WorkbenchCalendarFull.vue'
  import VisitDetailDrawer from '@/views/visit/components/VisitDetailDrawer.vue'

  defineOptions({ name: 'Workbench' })

  const router = useRouter()
  const userStore = useUserStore()
  const now = useNow({ interval: 60_000 })
  const todayKey = computed(() => formatDateKey(now.value))
  const currentUserId = computed(() => userStore.info.id ?? null)

  // 顶部视图切换
  const activeTab = ref<'todo' | 'calendar'>('todo')
  // 聚焦条选中项
  const focusKey = ref<FocusKey | null>(null)
  // 驾驶舱引用：批量操作成功后清空勾选
  const cockpitRef = ref<InstanceType<typeof WorkbenchTodoCockpit> | null>(null)

  // 拜访详情抽屉状态：拜访待办「查看拜访」按 sourceId 拉取记录后打开
  const visitDrawerOpen = ref(false)
  const visitRecord = ref<Visit | null>(null)

  // 数据源
  const todos = ref<Array<Omit<WorkbenchTodo, 'overdue'>>>([])
  const schedules = ref<ScheduleEvent[]>([])

  async function loadTodos() {
    try {
      const { data } = await getReminderList({ status: 1 })
      todos.value = (data || []).map((r: Reminder) => ({
        id: r.id,
        type: r.type,
        content: r.content,
        project: r.project,
        deadline: r.deadline,
        assigner: r.assigner,
        path: r.path,
        assigneeId: r.assigneeId,
        assignerId: r.assignerId,
        ccIds: Array.isArray(r.ccIds) ? r.ccIds : [],
        assigneeName: r.assigneeName,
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

  async function loadSchedules() {
    try {
      const { data } = await getScheduleList()
      schedules.value = data || []
    } catch {
      schedules.value = []
      ElMessage.error('日程加载失败，请稍后重试')
    }
  }

  onMounted(() => {
    loadTodos()
    loadSchedules()
  })

  // 逾期状态按当前时间动态计算
  const allTodos = computed<WorkbenchTodo[]>(() =>
    todos.value.map((todo) => ({ ...todo, overdue: isTodoOverdue(todo, now.value) }))
  )

  const pendingCount = computed(() => allTodos.value.length)

  // 聚焦条五项指标
  const focusStat = computed<FocusStat>(() => {
    const mine = filterByRelation(allTodos.value, 'assignee', currentUserId.value)
    const key = todayKey.value
    return {
      todo: mine.filter((todo) => !todo.overdue && getDateKey(todo.deadline) === key).length,
      overdue: allTodos.value.filter((todo) => todo.overdue).length,
      approval: mine.filter((todo) => getDomainKey(todo.type) === 'approval').length,
      warn: allTodos.value.filter((todo) => getDomainKey(todo.type) === 'warning').length,
      today: schedules.value.filter((ev) => ev.date === key).length
    }
  })

  // 聚焦条点击：今日日程切到日历视图，其余联动待办筛选
  function handleFocus(key: FocusKey) {
    if (key === 'today') {
      activeTab.value = 'calendar'
      focusKey.value = null
      return
    }
    focusKey.value = focusKey.value === key ? null : key
  }

  function handleGo(path: string) {
    if (path) router.push(path)
  }

  // 批量完成：逐条落库，全部结束后统一刷新与提示
  async function handleBatchComplete(ids: number[]) {
    await runBatch(ids, completeReminder, '完成')
  }

  async function handleBatchIgnore(ids: number[]) {
    await runBatch(ids, ignoreReminder, '忽略')
  }

  async function runBatch(ids: number[], action: (id: number) => Promise<unknown>, label: string) {
    if (!ids.length) return
    const results = await Promise.allSettled(ids.map((id) => action(id)))
    const okIds = ids.filter((_, index) => results[index].status === 'fulfilled')
    if (okIds.length) {
      const okSet = new Set(okIds)
      todos.value = todos.value.filter((todo) => !okSet.has(todo.id))
    }
    cockpitRef.value?.clearChecked()
    const failed = ids.length - okIds.length
    if (failed) {
      ElMessage.warning(`批量${label}完成 ${okIds.length} 项，${failed} 项失败`)
    } else {
      ElMessage.success(`已批量${label} ${okIds.length} 项`)
    }
  }

  /** 拜访待办「查看拜访」：按 sourceId 拉取拜访记录并打开详情抽屉（缺关联信息则提示） */
  async function handleFeedback(todo: WorkbenchTodo) {
    if (todo.sourceId == null) {
      ElMessage.warning('该待办缺少关联信息，请前往拜访记录处理')
      return
    }
    try {
      const { data } = await getVisitDetail(todo.sourceId)
      if (!data) {
        ElMessage.error('未找到对应的拜访记录')
        return
      }
      visitRecord.value = data
      visitDrawerOpen.value = true
    } catch (error: any) {
      ElMessage.error(error?.message || '获取拜访记录失败')
    }
  }

  function formatDateKey(date: Date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }
</script>

<style lang="scss" scoped>
  .workbench {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 20px;

    // 顶部视图切换大标签
    .view-tabs {
      display: flex;
      gap: 6px;

      .view-tab {
        display: inline-flex;
        gap: 6px;
        align-items: center;
        padding: 10px 22px;
        font-size: 15px;
        font-weight: 600;
        color: var(--el-text-color-regular);
        cursor: pointer;
        background: transparent;
        border: 0;
        border-radius: 10px 10px 0 0;

        &.active {
          color: var(--el-color-primary);
          background: var(--el-bg-color);
          box-shadow: 0 1px 3px rgb(0 0 0 / 6%);
        }

        .vt-badge {
          min-width: 18px;
          padding: 0 6px;
          font-size: 12px;
          color: #fff;
          text-align: center;
          background: var(--el-color-danger);
          border-radius: 10px;
        }
      }
    }

    .view-body {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    // 日历卡片外壳
    .cal-card {
      min-height: 620px;
      padding: 18px;
      background: var(--el-bg-color);
      border-radius: 10px;
      box-shadow: 0 1px 3px rgb(0 0 0 / 6%);
    }
  }
</style>
