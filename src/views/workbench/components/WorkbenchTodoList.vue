<!-- 工作台待办中列：工具条(关系筛选+智能视图+视图切换) + 批量条 + 时间分组列表/看板 -->
<template>
  <div class="todo-list-col">
    <!-- 工具条 -->
    <div class="ck-toolbar">
      <ElSelect fit-input-width filterable
        :model-value="relation"
        size="small"
        class="rel-select"
        @change="emit('update:relation', $event)"
      >
        <ElOption
          v-for="opt in RELATION_OPTIONS"
          :key="opt.value"
          :label="opt.label"
          :value="opt.value"
        />
      </ElSelect>

      <div class="chips" role="tablist" aria-label="智能视图">
        <button
          v-for="view in smartViews"
          :key="view.value"
          type="button"
          role="tab"
          class="chip"
          :class="{ active: activeView === view.value }"
          :aria-selected="activeView === view.value"
          @click="emit('update:view', view.value)"
        >
          {{ view.label }}<em>{{ view.count }}</em>
        </button>
      </div>

      <div class="view-switch" role="group" aria-label="列表或看板视图">
        <button
          type="button"
          class="vs"
          :class="{ active: viewMode === 'list' }"
          title="列表视图"
          aria-label="列表视图"
          @click="emit('update:viewMode', 'list')"
        >
          <ElIcon><Menu /></ElIcon>
        </button>
        <button
          type="button"
          class="vs"
          :class="{ active: viewMode === 'kanban' }"
          title="看板视图"
          aria-label="看板视图"
          @click="emit('update:viewMode', 'kanban')"
        >
          <ElIcon><Grid /></ElIcon>
        </button>
      </div>
    </div>

    <!-- 批量操作条：有勾选时出现 -->
    <div v-if="checkedIds.length" class="batch-bar">
      <label class="ck-check">
        <ElCheckbox
          :model-value="allChecked"
          :indeterminate="someChecked"
          @change="(val) => emit('toggle-all', Boolean(val))"
        />
        已选 {{ checkedIds.length }} 项
      </label>
      <div class="batch-actions">
        <ElButton size="small" @click="emit('batch-complete')">批量完成</ElButton>
        <ElButton size="small" @click="emit('batch-ignore')">批量忽略</ElButton>
      </div>
    </div>

    <!-- 列表视图：按时间分组 -->
    <ElScrollbar v-if="viewMode === 'list' && todos.length" class="ck-scroll">
      <div class="ck-scroll-inner">
        <template v-for="group in timeGroups" :key="group.bucket">
          <div class="group-label" :class="{ danger: group.bucket === 'overdue' }">
            {{ group.label }} · {{ group.todos.length }}
          </div>
          <div
            v-for="todo in group.todos"
            :key="todo.id"
            class="li"
            :class="{ overdue: todo.overdue, active: todo.id === selectedId }"
            @click="emit('select', todo.id)"
          >
            <ElCheckbox
              class="li-check"
              :model-value="checkedIds.includes(todo.id)"
              @click.stop
              @change="emit('toggle-one', todo.id)"
            />
            <span class="type-bar" :style="{ background: domainColor(todo.type) }" />
            <div class="li-main">
              <div class="li-tags">
                <ElTag :type="getTypeTagType(todo.type)" size="small" effect="light" disable-transitions>
                  {{ todo.type }}
                </ElTag>
                <ElTag v-if="todo.overdue" type="danger" size="small" effect="dark" disable-transitions>
                  已逾期
                </ElTag>
              </div>
              <h4>{{ todo.content }}</h4>
              <div class="li-meta">
                <span class="proj">{{ todo.project }}</span>
                <span class="dl" :class="{ danger: todo.overdue }">{{ todo.deadline }}</span>
              </div>
            </div>
          </div>
        </template>
      </div>
    </ElScrollbar>

    <!-- 列表分页：仅列表视图且超过一页时展示 -->
    <div v-if="viewMode === 'list' && todos.length > PAGE_SIZE" class="ck-pager">
      <ElPagination
        v-model:current-page="page"
        :page-size="PAGE_SIZE"
        :total="todos.length"
        layout="prev, pager, next, total"
        small
        background
      />
    </div>

    <!-- 看板视图：按业务域分列 -->
    <div v-else-if="viewMode === 'kanban' && todos.length" class="kanban">
      <div v-for="col in kanbanColumns" :key="col.key" class="kb-col">
        <div class="kb-head">
          <span class="dot" :style="{ background: col.color }" />
          {{ col.label }}
          <span class="kb-count">{{ col.todos.length }}</span>
        </div>
        <ElScrollbar class="kb-body">
          <div
            v-for="todo in col.todos"
            :key="todo.id"
            class="kb-card"
            :class="{ overdue: todo.overdue, active: todo.id === selectedId }"
            @click="emit('select', todo.id)"
          >
            <h5>{{ todo.content }}</h5>
            <div class="kb-meta" :class="{ danger: todo.overdue }">{{ todo.deadline }}</div>
          </div>
        </ElScrollbar>
      </div>
    </div>

    <ElEmpty v-else description="当前没有符合条件的待办" :image-size="90" />
  </div>
</template>

<script setup lang="ts">
  // 待办中列：受控组件。列表数据、筛选态、勾选态由父级传入，交互以事件上抛
  import { computed, ref, watch } from 'vue'
  import { Grid, Menu } from '@element-plus/icons-vue'
  import {
    buildDomainNav,
    getTypeTagType,
    groupTodosByTime,
    type SmartView,
    type TodoRelation,
    type WorkbenchTodo
  } from '../workbench'

  /** 列表/看板视图模式 */
  export type ViewMode = 'list' | 'kanban'

  const props = defineProps<{
    /** 已按当前筛选与排序处理好的待办列表 */
    todos: WorkbenchTodo[]
    /** 今日日期键 YYYY-MM-DD */
    todayKey: string
    /** 当前关系维度 */
    relation: TodoRelation
    /** 当前智能视图 */
    activeView: SmartView
    /** 智能视图各计数（未叠加智能视图的基准） */
    viewCounts: { all: number; today: number; overdue: number }
    /** 列表/看板模式 */
    viewMode: ViewMode
    /** 选中的待办 ID */
    selectedId: number | null
    /** 勾选的待办 ID 集合 */
    checkedIds: number[]
  }>()

  const emit = defineEmits<{
    select: [id: number]
    'toggle-one': [id: number]
    'toggle-all': [checked: boolean]
    'batch-complete': []
    'batch-ignore': []
    'update:relation': [value: TodoRelation]
    'update:view': [value: SmartView]
    'update:viewMode': [value: ViewMode]
  }>()

  // 关系维度下拉选项
  const RELATION_OPTIONS: Array<{ label: string; value: TodoRelation }> = [
    { label: '待我处理', value: 'assignee' },
    { label: '我派发的', value: 'assigner' },
    { label: '抄送我的', value: 'cc' },
    { label: '全部', value: 'all' }
  ]

  // 智能视图 chips
  const smartViews = computed(() => [
    { label: '全部', value: 'all' as SmartView, count: props.viewCounts.all },
    { label: '今日', value: 'today' as SmartView, count: props.viewCounts.today },
    { label: '逾期', value: 'overdue' as SmartView, count: props.viewCounts.overdue }
  ])

  // 列表视图分页：对已排序的扁平列表先切片，再按时间分组渲染当前页
  const PAGE_SIZE = 10
  const page = ref(1)
  const pagedTodos = computed(() => {
    const start = (page.value - 1) * PAGE_SIZE
    return props.todos.slice(start, start + PAGE_SIZE)
  })
  const timeGroups = computed(() => groupTodosByTime(pagedTodos.value, props.todayKey))

  // 数据量或筛选态变化时回到第一页，避免停留在空白页
  watch(
    () => [props.todos.length, props.relation, props.activeView] as const,
    () => {
      page.value = 1
    }
  )

  // 看板视图：按业务域分列（复用导航归组，带颜色）
  const kanbanColumns = computed(() =>
    buildDomainNav(props.todos).map((node) => ({
      key: node.key,
      label: node.label,
      color: node.color,
      todos: props.todos.filter((todo) => nodeHasType(node, todo.type))
    }))
  )

  function nodeHasType(node: { children: Array<{ type: string }> }, type: string) {
    return node.children.some((child) => child.type === type)
  }

  // 业务域色条颜色：借用导航归组的颜色映射
  const typeColorMap = computed(() => {
    const map: Record<string, string | undefined> = {}
    for (const node of buildDomainNav(props.todos)) {
      for (const child of node.children) map[child.type] = node.color
    }
    return map
  })

  function domainColor(type: string) {
    return typeColorMap.value[type] || 'var(--el-color-info)'
  }

  // 全选/半选态：以当前可见列表为基准
  const visibleIds = computed(() => props.todos.map((todo) => todo.id))
  const allChecked = computed(
    () => visibleIds.value.length > 0 && visibleIds.value.every((id) => props.checkedIds.includes(id))
  )
  const someChecked = computed(
    () => props.checkedIds.length > 0 && !allChecked.value
  )
</script>

<style lang="scss" scoped src="./workbench-todo-list.scss"></style>
