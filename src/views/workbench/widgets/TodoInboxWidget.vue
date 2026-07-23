<!-- 待办收件箱挂件：业务域下拉 + 智能视图标签 + 紧凑列表，点击待办弹出详情操作 -->
<template>
  <div class="todo-inbox annot-workbench-index-field-todo-inbox-widget">
    <!-- 顶部筛选：业务域下拉 + 智能视图胶囊 -->
    <div class="inbox-filters">
      <ElSelect v-model="domainValue" size="small" class="domain-select" @change="handleDomainChange">
        <ElOption label="全部业务域" value="all" />
        <ElOption
          v-for="node in domainNav"
          :key="node.key"
          :label="node.label + '（' + node.count + '）'"
          :value="node.key"
        />
      </ElSelect>
    </div>

    <nav class="smart-views" aria-label="智能视图筛选">
      <button
        v-for="view in smartViews"
        :key="view.value"
        type="button"
        class="smart-view"
        :class="{ active: activeView === view.value }"
        :aria-pressed="activeView === view.value"
        @click="activeView = view.value"
      >
        {{ view.label }}<em>{{ view.count }}</em>
      </button>
    </nav>

    <!-- 待办列表 -->
    <ElScrollbar v-if="displayTodos.length" class="inbox-scroll">
      <ul class="todo-list">
        <li
          v-for="todo in displayTodos"
          :key="todo.id"
          class="todo-item"
          :class="['priority-' + todo.priority, { overdue: todo.overdue }]"
          @click="openDetail(todo)"
        >
          <span
            class="type-bar"
            :style="{ background: typeColorMap[todo.type] || 'var(--el-color-info)' }"
          />
          <div class="todo-main">
            <div class="todo-top">
              <ElTag :type="getTypeTagType(todo.type)" size="small" effect="light" disable-transitions>
                {{ todo.type }}
              </ElTag>
              <ElTag v-if="todo.overdue" type="danger" size="small" effect="dark" disable-transitions>
                已逾期
              </ElTag>
            </div>
            <h4>{{ todo.content }}</h4>
            <div class="todo-meta">
              <span class="ellipsis">{{ todo.project }}</span>
              <span :class="{ danger: todo.overdue }">{{ todo.deadline }}</span>
            </div>
          </div>
        </li>
      </ul>
    </ElScrollbar>
    <ElEmpty v-else description="当前没有符合条件的待办" :image-size="80" />

    <!-- 详情弹窗：复用现有 TodoDetail -->
    <ElDialog v-model="detailVisible" title="待办详情" width="480px" append-to-body>
      <TodoDetail
        :todo="selectedTodo"
        @go="handleGo"
        @complete="handleComplete"
        @ignore="handleIgnore"
      />
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  // 待办收件箱挂件：自包含加载待办数据，业务域+智能视图组合筛选，详情用 Dialog 承载
  import { computed, ref, onMounted } from 'vue'
  import { useRouter } from 'vue-router'
  import { useNow } from '@vueuse/core'
  import { ElMessage } from 'element-plus'
  import {
    buildDomainNav,
    filterByDomain,
    filterBySmartView,
    getDateKey,
    getTypeTagType,
    isTodoOverdue,
    normalizePriority,
    type DomainKey,
    type SmartView,
    type WorkbenchTodo
  } from '../workbench'
  import TodoDetail from '../components/TodoDetail.vue'
  import { completeReminder, getReminderList, ignoreReminder, type Reminder } from '@/api/reminder'

  const router = useRouter()
  const now = useNow({ interval: 60_000 })
  const currentDateKey = computed(() => formatDateKey(now.value))

  // 业务类型左侧色条颜色，未登记类型模板兜底 info
  const typeColorMap: Record<string, string> = {
    商机跟进: 'var(--el-color-warning)',
    审批任务: 'var(--el-color-primary)',
    到期预警: 'var(--el-color-danger)',
    费用处理: 'var(--el-color-success)',
    标书任务: 'var(--el-color-primary-light-3)',
    投标文件审核: 'var(--el-color-primary)',
    二次分配: 'var(--el-color-danger)'
  }

  const domainValue = ref<DomainKey | 'all'>('all')
  const activeView = ref<SmartView>('all')
  const detailVisible = ref(false)
  const selectedId = ref<number | null>(null)

  // 待办数据源：仅取待处理项
  const todos = ref<Array<Omit<WorkbenchTodo, 'overdue'>>>([])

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
        // 外部数据边界校验：优先级非法值归一化
        priority: normalizePriority(r.priority),
        path: r.path
      }))
    } catch {
      todos.value = []
      ElMessage.error('待办加载失败，请稍后重试')
    }
  }

  onMounted(loadTodos)

  // 逾期状态按当前时间动态计算
  const allTodos = computed<WorkbenchTodo[]>(() =>
    todos.value.map((todo) => ({ ...todo, overdue: isTodoOverdue(todo, now.value) }))
  )

  // 业务域下拉选项（只列有待办的域）
  const domainNav = computed(() => buildDomainNav(allTodos.value))

  // 按业务域筛选（下拉只按域，不下钻到具体类型）
  const domainTodos = computed(() =>
    filterByDomain(allTodos.value, { domain: domainValue.value, type: null })
  )

  // 智能视图及计数
  const smartViews = computed(() => {
    const base = domainTodos.value
    const todayKey = currentDateKey.value
    return [
      { label: '全部', value: 'all' as SmartView, count: base.length },
      {
        label: '今日',
        value: 'today' as SmartView,
        count: base.filter((todo) => getDateKey(todo.deadline) === todayKey).length
      },
      { label: '逾期', value: 'overdue' as SmartView, count: base.filter((todo) => todo.overdue).length },
      {
        label: '高优',
        value: 'high' as SmartView,
        count: base.filter((todo) => todo.priority === 'high').length
      }
    ]
  })

  // 最终列表：业务域 + 智能视图叠加
  const displayTodos = computed(() =>
    filterBySmartView(domainTodos.value, activeView.value, currentDateKey.value)
  )

  const selectedTodo = computed<WorkbenchTodo | null>(
    () => allTodos.value.find((todo) => todo.id === selectedId.value) ?? null
  )

  function handleDomainChange() {
    // 切换业务域时重置智能视图，避免空结果困惑
    activeView.value = 'all'
  }

  function openDetail(todo: WorkbenchTodo) {
    selectedId.value = todo.id
    detailVisible.value = true
  }

  function handleGo(path: string) {
    if (path) router.push(path)
  }

  // 完成/忽略后从数据源移除，列表与计数随派生数据自动刷新
  function removeTodo(id: number) {
    todos.value = todos.value.filter((todo) => todo.id !== id)
    if (selectedId.value === id) {
      selectedId.value = null
      detailVisible.value = false
    }
  }

  async function handleComplete(id: number) {
    try {
      await completeReminder(id)
      removeTodo(id)
      ElMessage.success('已标记完成')
    } catch {
      ElMessage.error('操作失败，请稍后重试')
    }
  }

  async function handleIgnore(id: number) {
    try {
      await ignoreReminder(id)
      removeTodo(id)
      ElMessage.success('已忽略该待办')
    } catch {
      ElMessage.error('操作失败，请稍后重试')
    }
  }

  function formatDateKey(date: Date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return year + '-' + month + '-' + day
  }
</script>

<style lang="scss" scoped>
  .todo-inbox {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
    min-height: 0;

    :deep(.el-empty) {
      margin: auto;
    }

    .inbox-filters {
      .domain-select {
        width: 100%;
      }
    }

    // 智能视图胶囊按钮，沿用工作台既有交互手法
    .smart-views {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;

      .smart-view {
        display: inline-flex;
        gap: 5px;
        align-items: center;
        padding: 5px 12px;
        font-size: 12px;
        color: var(--el-text-color-regular);
        cursor: pointer;
        background: var(--el-fill-color-light);
        border: 0;
        border-radius: 15px;

        em {
          font-style: normal;
          font-weight: 600;
        }

        &.active {
          color: #fff;
          background: var(--el-color-primary);
        }
      }
    }

    .inbox-scroll {
      flex: 1;
      min-height: 0;
    }

    .todo-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 0;
      margin: 0;
      list-style: none;
    }

    .todo-item {
      position: relative;
      display: flex;
      gap: 10px;
      padding: 10px 12px 10px 16px;
      cursor: pointer;
      background: var(--el-fill-color-blank);
      border-radius: 8px;
      // 仅描边变化，避免动画非合成器属性
      box-shadow: inset 0 0 0 1px var(--el-border-color-lighter);

      &:hover {
        box-shadow: inset 0 0 0 1px var(--el-color-primary-light-5);
      }

      // 逾期左侧危险色描边强调
      &.overdue {
        box-shadow: inset 0 0 0 1px var(--el-color-danger-light-5);
      }

      // 类型色条
      .type-bar {
        position: absolute;
        top: 10px;
        bottom: 10px;
        left: 0;
        width: 4px;
        border-radius: 0 3px 3px 0;
      }

      .todo-main {
        flex: 1;
        min-width: 0;
      }

      .todo-top {
        display: flex;
        gap: 6px;
        margin-bottom: 6px;
      }

      h4 {
        margin: 0 0 6px;
        font-size: 13px;
        font-weight: 600;
        line-height: 1.4;
        color: var(--el-text-color-primary);
      }

      .todo-meta {
        display: flex;
        gap: 12px;
        justify-content: space-between;
        font-size: 12px;
        color: var(--el-text-color-secondary);

        .ellipsis {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .danger {
          font-weight: 600;
          color: var(--el-color-danger);
        }
      }
    }
  }
</style>
