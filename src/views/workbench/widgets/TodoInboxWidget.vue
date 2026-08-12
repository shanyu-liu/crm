<!-- 待办收件箱挂件：关系维度(待我处理/我派发/抄送我) + 业务域下拉 + 智能视图，点击待办弹详情 -->
<template>
  <div class="todo-inbox annot-workbench-index-field-todo-inbox-widget">
    <!-- 关系维度切换：按待办与登录用户的关系分角色处理 -->
    <div class="relation-tabs" role="tablist" aria-label="关系维度筛选">
      <button
        v-for="rel in RELATION_TABS"
        :key="rel.value"
        type="button"
        role="tab"
        class="relation-tab"
        :class="{ active: activeRelation === rel.value }"
        :aria-selected="activeRelation === rel.value"
        @click="handleRelationChange(rel.value)"
      >
        {{ rel.label }}<em>{{ relationCounts[rel.value] }}</em>
      </button>
    </div>

    <!-- 业务域下拉 -->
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

    <!-- 智能视图：全部 / 今日 / 逾期 -->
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
          :class="{ overdue: todo.overdue }"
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
        @feedback="handleFeedback"
      />
    </ElDialog>

    <!-- 拜访待办反馈填写弹窗：提交后关闭对应待办 -->
    <TodoFeedbackDialog
      v-model:open="feedbackVisible"
      :visit-id="feedbackVisitId"
      :todo-id="feedbackTodoId"
      :todo-content="feedbackContent"
      @success="handleFeedbackSuccess"
    />
  </div>
</template>
<script setup lang="ts">
  // 待办收件箱挂件：关系维度 + 业务域 + 智能视图三级筛选，详情用 Dialog 承载
  // config 由布局注入，作为关系/业务域的初始默认值（支持同类挂件多实例各锁不同视角）
  import { computed, ref, watch, onMounted } from 'vue'
  import { useRouter } from 'vue-router'
  import { useNow } from '@vueuse/core'
  import { ElMessage } from 'element-plus'
  import { useUserStore } from '@/store/modules/user'
  import {
    buildDomainNav,
    filterByDomain,
    filterByRelation,
    filterBySmartView,
    getDateKey,
    getTypeTagType,
    isTodoOverdue,
    type DomainKey,
    type SmartView,
    type TodoRelation,
    type WorkbenchTodo
  } from '../workbench'
  import TodoDetail from '../components/TodoDetail.vue'
  import TodoFeedbackDialog from '@/views/visit/components/TodoFeedbackDialog.vue'
  import { completeReminder, getReminderList, ignoreReminder, type Reminder } from '@/api/reminder'
  import type { TodoWidgetConfig } from '@/types/workbench-widget'

  const props = defineProps<{
    /** 挂件实例配置：关系/业务域默认值，随布局持久化 */
    config?: TodoWidgetConfig
  }>()

  const router = useRouter()
  const userStore = useUserStore()
  const now = useNow({ interval: 60_000 })
  const currentDateKey = computed(() => formatDateKey(now.value))

  // 当前登录用户 ID，用于按关系匹配待办
  const currentUserId = computed(() => userStore.info.id ?? null)

  // 关系维度 Tab 定义
  const RELATION_TABS: Array<{ label: string; value: TodoRelation }> = [
    { label: '待我处理', value: 'assignee' },
    { label: '我派发的', value: 'assigner' },
    { label: '抄送我的', value: 'cc' },
    { label: '全部', value: 'all' }
  ]

  // 业务类型左侧色条颜色，未登记类型模板兜底 info
  const typeColorMap: Record<string, string> = {
    商机跟进: 'var(--el-color-warning)',
    拜访待办: 'var(--el-color-success)',
    审批任务: 'var(--el-color-primary)',
    到期预警: 'var(--el-color-danger)',
    费用处理: 'var(--el-color-success)',
    标书任务: 'var(--el-color-primary-light-3)',
    投标文件审核: 'var(--el-color-primary)',
    二次分配: 'var(--el-color-danger)'
  }

  // 关系/业务域初始值取自配置（缺省全部）
  const activeRelation = ref<TodoRelation>(props.config?.relation ?? 'all')
  const domainValue = ref<DomainKey | 'all'>((props.config?.domain as DomainKey | 'all') ?? 'all')
  const activeView = ref<SmartView>('all')

  // 配置变更时同步筛选（编辑态保存配置后，已挂载挂件即时生效，无需重挂载）
  watch(
    () => props.config,
    (cfg) => {
      activeRelation.value = cfg?.relation ?? 'all'
      domainValue.value = (cfg?.domain as DomainKey | 'all') ?? 'all'
      activeView.value = 'all'
    }
  )
  const detailVisible = ref(false)
  const selectedId = ref<number | null>(null)

  // 拜访待办反馈弹窗状态
  const feedbackVisible = ref(false)
  const feedbackVisitId = ref<number | null>(null)
  const feedbackTodoId = ref<number | null>(null)
  const feedbackContent = ref('')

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
        path: r.path,
        // 关系维度字段：处理人/派发人/抄送人
        assigneeId: r.assigneeId,
        assignerId: r.assignerId,
        ccIds: Array.isArray(r.ccIds) ? r.ccIds : [],
        // 溯源字段：拜访待办据此支持就地填写反馈
        sourceType: r.sourceType,
        sourceId: r.sourceId,
        sourceTodoId: r.sourceTodoId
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

  // 各关系维度的待办计数（基于全部待办，供 Tab 角标展示）
  const relationCounts = computed<Record<TodoRelation, number>>(() => ({
    assignee: filterByRelation(allTodos.value, 'assignee', currentUserId.value).length,
    assigner: filterByRelation(allTodos.value, 'assigner', currentUserId.value).length,
    cc: filterByRelation(allTodos.value, 'cc', currentUserId.value).length,
    all: allTodos.value.length
  }))

  // 关系过滤后的待办（后续业务域/智能视图在此之上叠加）
  const relationTodos = computed(() =>
    filterByRelation(allTodos.value, activeRelation.value, currentUserId.value)
  )

  // 业务域下拉选项（只列当前关系下有待办的域）
  const domainNav = computed(() => buildDomainNav(relationTodos.value))

  // 按业务域筛选（下拉只按域，不下钻到具体类型）
  const domainTodos = computed(() =>
    filterByDomain(relationTodos.value, { domain: domainValue.value, type: null })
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
      { label: '逾期', value: 'overdue' as SmartView, count: base.filter((todo) => todo.overdue).length }
    ]
  })

  // 最终列表：关系 + 业务域 + 智能视图叠加
  const displayTodos = computed(() =>
    filterBySmartView(domainTodos.value, activeView.value, currentDateKey.value)
  )

  const selectedTodo = computed<WorkbenchTodo | null>(
    () => allTodos.value.find((todo) => todo.id === selectedId.value) ?? null
  )
  function handleRelationChange(relation: TodoRelation) {
    activeRelation.value = relation
    // 切换关系时重置业务域与智能视图，避免空结果困惑
    domainValue.value = 'all'
    activeView.value = 'all'
  }

  function handleDomainChange() {
    // 切换业务域时重置智能视图，避免叠加筛选后列表静默变空
    activeView.value = 'all'
  }

  function openDetail(todo: WorkbenchTodo) {
    selectedId.value = todo.id
    detailVisible.value = true
  }

  function handleGo(path: string) {
    if (path) router.push(path)
  }

  /** 打开拜访待办反馈弹窗（缺少溯源信息则提示跳转处理） */
  function handleFeedback(todo: WorkbenchTodo) {
    if (todo.sourceId == null || todo.sourceTodoId == null) {
      ElMessage.warning('该待办缺少关联信息，请前往拜访记录处理')
      return
    }
    feedbackVisitId.value = todo.sourceId
    feedbackTodoId.value = todo.sourceTodoId
    feedbackContent.value = todo.content
    feedbackVisible.value = true
  }

  /** 反馈提交成功：该待办已在服务端关闭，从列表移除并关闭详情 */
  function handleFeedbackSuccess() {
    if (selectedId.value != null) removeTodo(selectedId.value)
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

    // 关系维度 Tab：分段按钮组，作为顶层分角色入口
    .relation-tabs {
      display: flex;
      gap: 4px;
      padding: 3px;
      background: var(--el-fill-color-light);
      border-radius: 8px;

      .relation-tab {
        display: inline-flex;
        gap: 4px;
        align-items: center;
        justify-content: center;
        flex: 1;
        padding: 6px 4px;
        font-size: 12px;
        color: var(--el-text-color-regular);
        cursor: pointer;
        background: transparent;
        border: 0;
        border-radius: 6px;

        em {
          font-style: normal;
          font-weight: 600;
        }

        &.active {
          color: var(--el-color-primary);
          background: var(--el-bg-color);
          box-shadow: 0 1px 3px rgb(0 0 0 / 8%);
        }
      }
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
