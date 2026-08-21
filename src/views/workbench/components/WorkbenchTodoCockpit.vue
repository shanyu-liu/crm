<!-- 工作台待办驾驶舱：左业务域导航 + 中时间分组列表/看板 + 右内联详情，三栏协同 -->
<template>
  <div class="cockpit">
    <!-- 左：业务域导航（附概览统计） -->
    <aside class="ck-nav">
      <DomainNav
        :nodes="domainNav"
        :total="relationTodos.length"
        :selection="selection"
        :overview="overview"
        @select="handleSelect"
      />
    </aside>

    <!-- 中：工具条 + 分组列表/看板 -->
    <section class="ck-mid">
      <WorkbenchTodoList
        :todos="displayTodos"
        :today-key="todayKey"
        :relation="relation"
        :active-view="activeView"
        :view-counts="viewCounts"
        :view-mode="viewMode"
        :selected-id="selectedId"
        :checked-ids="checkedIds"
        @select="handleSelectTodo"
        @toggle-one="toggleOne"
        @toggle-all="toggleAll"
        @batch-complete="emit('batch-complete', checkedIds)"
        @batch-ignore="emit('batch-ignore', checkedIds)"
        @update:relation="handleRelationChange"
        @update:view="handleViewChange"
        @update:view-mode="viewMode = $event"
      />
    </section>

    <!-- 右：内联详情面板 -->
    <aside class="ck-detail">
      <TodoDetail
        :todo="selectedTodo"
        @go="(path) => emit('go', path)"
        @feedback="(todo) => emit('feedback', todo)"
      />
    </aside>
  </div>
</template>

<script setup lang="ts">
  // 驾驶舱编排：持有筛选/选中/勾选态，派生三栏数据；聚焦条选择由父级经 focus 驱动
  import { computed, ref, watch } from 'vue'
  import {
    buildDomainNav,
    buildDomainOverview,
    filterByDomain,
    filterByRelation,
    filterBySmartView,
    type DomainSelection,
    type SmartView,
    type TodoRelation,
    type WorkbenchTodo
  } from '../workbench'
  import type { FocusKey } from './WorkbenchFocusBar.vue'
  import type { ViewMode } from './WorkbenchTodoList.vue'
  import DomainNav from './DomainNav.vue'
  import TodoDetail from './TodoDetail.vue'
  import WorkbenchTodoList from './WorkbenchTodoList.vue'

  const props = defineProps<{
    /** 全部待办（已计算 overdue） */
    todos: WorkbenchTodo[]
    /** 当前登录用户 ID */
    currentUserId: number | null
    /** 今日日期键 YYYY-MM-DD */
    todayKey: string
    /** 聚焦条当前选中项，联动筛选 */
    focus: FocusKey | null
  }>()

  const emit = defineEmits<{
    go: [path: string]
    feedback: [todo: WorkbenchTodo]
    'batch-complete': [ids: number[]]
    'batch-ignore': [ids: number[]]
  }>()

  // 筛选态：关系默认「待我处理」，业务域默认全部，智能视图默认全部
  const relation = ref<TodoRelation>('assignee')
  const selection = ref<DomainSelection>({ domain: 'all', type: null })
  const activeView = ref<SmartView>('all')
  const viewMode = ref<ViewMode>('list')

  // 选中/勾选态
  const selectedId = ref<number | null>(null)
  const checkedIds = ref<number[]>([])

  // 关系过滤后的待办（其余筛选在此之上叠加）
  const relationTodos = computed(() =>
    filterByRelation(props.todos, relation.value, props.currentUserId)
  )

  // 左侧业务域导航节点
  const domainNav = computed(() => buildDomainNav(relationTodos.value))

  // 业务域筛选结果
  const domainTodos = computed(() => filterByDomain(relationTodos.value, selection.value))

  // 智能视图各计数（业务域筛选后的基准）
  const viewCounts = computed(() => {
    const base = domainTodos.value
    return {
      all: base.length,
      today: filterBySmartView(base, 'today', props.todayKey).length,
      overdue: filterBySmartView(base, 'overdue', props.todayKey).length
    }
  })

  // 最终列表：关系 + 业务域 + 智能视图叠加
  const displayTodos = computed(() =>
    filterBySmartView(domainTodos.value, activeView.value, props.todayKey)
  )

  // 概览统计：当前业务域筛选范围
  const overview = computed(() => buildDomainOverview(domainTodos.value, props.todayKey))

  // 选中待办
  const selectedTodo = computed<WorkbenchTodo | null>(
    () => props.todos.find((todo) => todo.id === selectedId.value) ?? null
  )

  // 聚焦条联动：不同聚焦项映射到不同筛选组合
  watch(
    () => props.focus,
    (focus) => {
      if (!focus) return
      switch (focus) {
        case 'todo': // 今日待处理：待我处理 + 今日
          relation.value = 'assignee'
          selection.value = { domain: 'all', type: null }
          activeView.value = 'today'
          break
        case 'overdue': // 已逾期：全部关系 + 逾期
          relation.value = 'all'
          selection.value = { domain: 'all', type: null }
          activeView.value = 'overdue'
          break
        case 'approval': // 待我审批：待我处理 + 审批域
          relation.value = 'assignee'
          selection.value = { domain: 'approval', type: null }
          activeView.value = 'all'
          break
        case 'warn': // 到期预警：全部关系 + 预警域
          relation.value = 'all'
          selection.value = { domain: 'warning', type: null }
          activeView.value = 'all'
          break
        // 'today'（今日日程）不改待办筛选，由父级切到日历视图处理
      }
    }
  )

  // 列表变化时清理失效的选中/勾选（完成/忽略后 ID 可能已消失）
  watch(
    () => props.todos,
    (todos) => {
      const ids = new Set(todos.map((todo) => todo.id))
      if (selectedId.value != null && !ids.has(selectedId.value)) selectedId.value = null
      checkedIds.value = checkedIds.value.filter((id) => ids.has(id))
    }
  )

  function handleSelect(next: DomainSelection) {
    selection.value = next
    activeView.value = 'all'
  }

  function handleRelationChange(next: TodoRelation) {
    relation.value = next
    selection.value = { domain: 'all', type: null }
    activeView.value = 'all'
    checkedIds.value = []
  }

  function handleViewChange(next: SmartView) {
    activeView.value = next
  }

  function handleSelectTodo(id: number) {
    selectedId.value = id
  }

  function toggleOne(id: number) {
    checkedIds.value = checkedIds.value.includes(id)
      ? checkedIds.value.filter((item) => item !== id)
      : [...checkedIds.value, id]
  }

  function toggleAll(checked: boolean) {
    checkedIds.value = checked ? displayTodos.value.map((todo) => todo.id) : []
  }

  // 供父级批量操作成功后清空勾选
  function clearChecked() {
    checkedIds.value = []
  }

  defineExpose({ clearChecked })
</script>

<style lang="scss" scoped>
  .cockpit {
    display: grid;
    grid-template-columns: 200px 1fr 320px;
    min-height: 540px;
    overflow: hidden;
    background: var(--el-bg-color);
    border-radius: 10px;
    box-shadow: 0 1px 3px rgb(0 0 0 / 6%);

    .ck-nav {
      padding: 12px 8px;
      border-right: 1px solid var(--el-border-color-lighter);
    }

    .ck-mid {
      min-width: 0;
      border-right: 1px solid var(--el-border-color-lighter);
    }

    .ck-detail {
      padding: 18px;
      overflow-y: auto;
      background: var(--el-fill-color-light);
    }
  }

  // 窄屏：详情面板下沉，导航收窄
  @media (max-width: 1200px) {
    .cockpit {
      grid-template-columns: 180px 1fr;

      .ck-detail {
        display: none;
      }
    }
  }
</style>
