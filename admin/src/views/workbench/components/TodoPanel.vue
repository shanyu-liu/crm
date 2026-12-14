<!-- 工作台待办页签：左类型导航 + 右工具条与平铺待办列表，点击标题直接进入业务详情 -->
<template>
  <div class="wb-panel">
    <aside class="wb-panel__nav">
      <TypeNav
        v-model="activeType"
        title="待办类型"
        :items="typeItems"
        :total="relationTodos.length"
      />
    </aside>

    <section class="wb-panel__main">
      <!-- 工具条：快捷视图 + 关系 + 搜索 -->
      <div class="wb-toolbar">
        <ElRadioGroup v-model="smartView" size="default">
          <ElRadioButton v-for="v in SMART_VIEWS" :key="v.value" :value="v.value">
            {{ v.label }}<span class="wb-count">{{ viewCounts[v.value] }}</span>
          </ElRadioButton>
        </ElRadioGroup>
        <div class="wb-toolbar__right">
          <ElSelect v-model="relation" class="wb-relation" aria-label="与我的关系">
            <ElOption
              v-for="o in RELATIONS"
              :key="o.value"
              :label="o.value === 'cc' && ccCount ? `${o.label}（${ccCount}）` : o.label"
              :value="o.value"
            />
          </ElSelect>
          <ElInput
            v-model="keyword"
            class="wb-search"
            clearable
            placeholder="搜索待办内容 / 项目"
            :prefix-icon="Search"
          />
        </div>
      </div>

      <!-- 批量条：有勾选时出现 -->
      <div v-if="checkedIds.length" class="wb-batch">
        <ElCheckbox
          :model-value="allChecked"
          :indeterminate="!allChecked"
          @change="(val) => toggleAll(Boolean(val))"
        />
        <span>已选 {{ checkedIds.length }} 项</span>
        <ElButton type="primary" @click="emit('complete', [...checkedIds])">批量完成</ElButton>
      </div>

      <!-- 平铺列表（当前页）：逾期在前、其后按截止时间升序，列头与行内各列对齐 -->
      <div v-if="displayTodos.length" class="todo-list">
        <div class="todo-row todo-row--head" aria-hidden="true">
          <span class="todo-row__check" />
          <span class="todo-row__type">类型</span>
          <span class="todo-row__main">待办内容 / 关联项目</span>
          <span class="todo-row__customer">客户单位</span>
          <span class="todo-row__assigner">派发人</span>
          <span class="todo-row__time">截止时间</span>
          <span class="todo-row__ops">操作</span>
        </div>
        <ul class="todo-rows">
          <li
            v-for="todo in pageTodos"
            :key="todo.id"
            class="todo-row"
            :class="{ overdue: todo.overdue }"
          >
            <!-- 只有处理人能完成：非本人待办禁用勾选、不给完成入口，只能查看 -->
            <span class="todo-row__check">
              <ElCheckbox
                :disabled="!canOperate(todo)"
                :model-value="checkedIds.includes(todo.id)"
                :aria-label="'选择 ' + todo.content"
                @change="toggleOne(todo.id)"
              />
            </span>
            <span class="todo-row__type">
              <!-- 显示小类名，与左侧类型导航同口径 -->
              <ElTag
                :style="getWorkbenchTypeTagStyle(getTodoCategory(todo))"
                size="small"
                disable-transitions
              >
                {{ getTodoCategory(todo) }}
              </ElTag>
            </span>
            <div class="todo-row__main">
              <!-- 标题为详情入口，点行其他位置不触发 -->
              <button type="button" class="todo-row__title" @click="openDetail(todo)">
                {{ todo.content }}
              </button>
              <span class="todo-row__sub">{{ todo.project || '-' }}</span>
            </div>
            <span class="todo-row__customer" :title="getTodoCustomerUnitName(todo.customerName)">
              {{ getTodoCustomerUnitName(todo.customerName) }}
            </span>
            <span class="todo-row__assigner">{{ todo.assigner || '-' }}</span>
            <span class="todo-row__time" :class="{ danger: todo.overdue }">
              <span>{{ formatDeadline(todo.deadline) }}</span>
              <span class="todo-row__rel">{{ describeDeadline(todo, todayKey) }}</span>
              <ElTag v-if="todo.status === 4" type="info" size="small">
                {{ todo.displayStatus || '已作废' }}
              </ElTag>
            </span>
            <div class="todo-row__ops op-actions">
              <ElButton link @click="openDetail(todo)">详情</ElButton>
              <ElButton
                v-if="canOperate(todo)"
                link
                type="primary"
                @click="emit('complete', [todo.id])"
              >
                完成
              </ElButton>
            </div>
          </li>
        </ul>
      </div>
      <ElEmpty v-else description="当前没有符合条件的待办" :image-size="90" />

      <div v-if="displayTodos.length > PAGE_SIZE" class="wb-pager">
        <ElPagination
          v-model:current-page="page"
          :page-size="PAGE_SIZE"
          :total="displayTodos.length"
          layout="total, prev, pager, next"
          background
        />
      </div>
    </section>
  </div>
</template>
<script setup lang="ts">
  // 待办页签：持有类型/快捷视图/关系/关键字/勾选态，数据由父级下发，完成上抛父级落库（待办不提供忽略）
  import { computed, ref, watch } from 'vue'
  import { Search } from '@element-plus/icons-vue'
  import {
    buildTypeNavItems,
    resolveTodoTypes,
    filterByRelation,
    filterBySmartView,
    describeDeadline,
    getTodoCategory,
    getTodoCustomerUnitName,
    sortTodos,
    type BizLink,
    type SmartView,
    type TodoRelation,
    type WorkbenchTodo,
    resolveTodoLink
  } from '../workbench'
  import { getWorkbenchTypeTagStyle } from './workbenchTypeTag'
  import TypeNav from './TypeNav.vue'
  import { isFeedbackCompletedSource } from '@/utils/reminderFeedbackSource'

  const props = defineProps<{
    /** 全部待处理待办（已计算 overdue） */
    todos: WorkbenchTodo[]
    /** 今日日期键 YYYY-MM-DD */
    todayKey: string
    /** 当前登录用户 ID */
    currentUserId: number | null
  }>()

  const emit = defineEmits<{
    go: [link: BizLink]
    complete: [ids: number[]]
  }>()

  // 选项常量
  const SMART_VIEWS: Array<{ label: string; value: SmartView }> = [
    { label: '今天', value: 'today' },
    { label: '逾期', value: 'overdue' },
    { label: '全部', value: 'all' }
  ]
  const RELATIONS: Array<{ label: string; value: TodoRelation }> = [
    { label: '我负责', value: 'assignee' },
    { label: '我指派', value: 'assigner' },
    { label: '抄送我', value: 'cc' },
    { label: '全部关系', value: 'all' }
  ]
  const PAGE_SIZE = 15

  // 筛选态
  // 超级管理员默认查看全部关系的待办；其他账号默认查看本人负责的待办
  const defaultRelation = (id: number | null): TodoRelation => (id === 1 ? 'all' : 'assignee')
  const relation = ref<TodoRelation>(defaultRelation(props.currentUserId))
  const activeType = ref<string | null>(null)
  const smartView = ref<SmartView>('all')
  const keyword = ref('')
  const page = ref(1)
  const ccCount = computed(() => filterByRelation(props.todos, 'cc', props.currentUserId).length)

  // 关系 + 关键字过滤后的基准（类型计数以此为准）
  const relationTodos = computed(() => {
    const kw = keyword.value.trim()
    const list = filterByRelation(props.todos, relation.value, props.currentUserId)
    if (!kw) return list
    return list.filter((todo) => todo.content.includes(kw) || todo.project?.includes(kw))
  })
  const typeItems = computed(() => buildTypeNavItems(relationTodos.value))

  // 类型筛选后的结果（快捷视图计数以此为准）；选中一级分组时匹配组内全部类型
  const typedTodos = computed(() => {
    if (!activeType.value) return relationTodos.value
    const types = resolveTodoTypes(activeType.value)
    return relationTodos.value.filter((todo) => types.includes(getTodoCategory(todo)))
  })
  const viewCounts = computed<Record<SmartView, number>>(() => ({
    all: typedTodos.value.length,
    today: filterBySmartView(typedTodos.value, 'today', props.todayKey).length,
    overdue: filterBySmartView(typedTodos.value, 'overdue', props.todayKey).length
  }))

  // 最终列表：排序后切当前页
  const displayTodos = computed(() =>
    sortTodos(filterBySmartView(typedTodos.value, smartView.value, props.todayKey))
  )
  const pageTodos = computed(() => {
    const start = (page.value - 1) * PAGE_SIZE
    return displayTodos.value.slice(start, start + PAGE_SIZE)
  })

  // 勾选态
  const checkedIds = ref<number[]>([])

  // 选中的类型从导航中消失（如无数据的「其他预警」被隐藏）时回到「全部」，避免列表为空且无高亮项
  watch(typeItems, (items) => {
    const key = activeType.value
    if (!key) return
    const exists = items.some(
      (item) => item.key === key || item.children?.some((child) => child.key === key)
    )
    if (!exists) activeType.value = null
  })

  // 筛选变化回到第一页并清空勾选
  watch([relation, activeType, smartView, keyword], () => {
    page.value = 1
    checkedIds.value = []
  })

  // 登录人档案编号异步载入或切换登录人时，回到该账号的默认关系
  watch(
    () => props.currentUserId,
    (id) => {
      relation.value = defaultRelation(id)
    }
  )

  // 是否本人处理的待办（只有处理人可完成，与服务端守卫同口径）；
  // 靠业务反馈关闭的待办（拜访、质疑回复、改进措施、保证金超期等）不给完成/勾选入口
  function canOperate(todo: WorkbenchTodo) {
    if (todo.readOnly || todo.status === 4) return false
    if (isFeedbackCompletedSource(todo.sourceType)) return false
    if (props.currentUserId === 1) return true
    if (props.currentUserId == null) return false
    // 处理人编号无法确认（重名或档案查无此人）时由派发人本人处理，与服务端同口径
    if (todo.assigneeId == null) return todo.assignerId === props.currentUserId
    return todo.assigneeId === props.currentUserId
  }
  const operableIds = computed(() => displayTodos.value.filter(canOperate).map((todo) => todo.id))

  // 全选判定以当前筛选结果中可操作的待办为基准，数据变化后剔除已不存在的 ID
  const allChecked = computed(
    () => operableIds.value.length > 0 && checkedIds.value.length === operableIds.value.length
  )
  watch(
    () => props.todos,
    (todos) => {
      const ids = new Set(todos.filter(canOperate).map((todo) => todo.id))
      checkedIds.value = checkedIds.value.filter((id) => ids.has(id))
      // 完成后当前页可能被清空，回退到最后一页
      const maxPage = Math.max(1, Math.ceil(displayTodos.value.length / PAGE_SIZE))
      if (page.value > maxPage) page.value = maxPage
    }
  )

  function toggleOne(id: number) {
    checkedIds.value = checkedIds.value.includes(id)
      ? checkedIds.value.filter((item) => item !== id)
      : [...checkedIds.value, id]
  }

  function toggleAll(checked: boolean) {
    checkedIds.value = checked ? [...operableIds.value] : []
  }

  // 标题与详情按钮统一进入对应业务详情页
  function openDetail(todo: WorkbenchTodo) {
    emit('go', resolveTodoLink(todo) ?? {})
  }

  // 截止时间显示完整年份，精确到分钟
  function formatDeadline(deadline: string) {
    return deadline.slice(0, 16).replace('T', ' ')
  }

  /** 父级概览条联动：切换到指定快捷视图并重置其余筛选 */
  function applyFocus(view: SmartView) {
    relation.value = 'assignee'
    activeType.value = null
    keyword.value = ''
    smartView.value = view
  }

  defineExpose({ applyFocus })
</script>

<style lang="scss" scoped src="./workbench-panel.scss"></style>
<style lang="scss" scoped>
  // 列表外框：带列头的平铺列表，与审批页签的表格观感一致
  .todo-list {
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 8px;
  }

  .todo-rows {
    padding: 0;
    margin: 0;
    list-style: none;

    .todo-row:last-child {
      border-bottom: 0;
    }
  }

  // 内容列限制最大宽度，右侧信息列加宽并保持对齐，避免宽屏下待办内容过度拉伸
  .todo-row {
    display: flex;
    gap: 12px;
    align-items: center;
    min-height: 60px;
    padding: 8px 16px;
    font-size: var(--el-font-size-base);
    border-bottom: 1px solid var(--el-border-color-lighter);

    &:hover {
      background: var(--el-fill-color-light);
    }

    .el-button + .el-button {
      margin-left: 0;
    }

    // 对齐审批表格表头的高度、底色、字色和字重
    &--head {
      box-sizing: border-box;
      height: 46px;
      min-height: 46px;
      padding-top: 0;
      padding-bottom: 0;
      font-weight: 600;
      color: var(--art-text-gray-1000);
      background: var(--art-gray-200);
      border-radius: 8px 8px 0 0;

      &:hover {
        background: var(--art-gray-200);
      }
    }

    &__check {
      flex-shrink: 0;
      width: 16px;
    }

    &__type {
      display: flex;
      flex-shrink: 0;
      width: 110px;
      justify-content: center;
      text-align: center;
    }

    &__assigner {
      flex-shrink: 0;
      width: 180px;
      overflow: hidden;
      color: var(--el-text-color-regular);
      text-overflow: ellipsis;
      text-align: center;
      white-space: nowrap;
    }

    &__customer {
      flex: 0 0 260px;
      margin-left: auto;
      overflow: hidden;
      color: var(--el-text-color-regular);
      text-overflow: ellipsis;
      text-align: left;
      white-space: nowrap;
    }

    &__main {
      display: flex;
      flex: 1 1 360px;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      max-width: min(42vw, 720px);
    }

    &--head &__main {
      flex-direction: row;
      align-items: center;
      text-align: left;
    }

    // 标题按链接样式呈现，明确可点
    &__title {
      max-width: 100%;
      padding: 0;
      overflow: hidden;
      font: inherit;
      color: var(--el-color-primary);
      text-align: left;
      text-overflow: ellipsis;
      white-space: nowrap;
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

    &__sub {
      overflow: hidden;
      font-size: 12px;
      color: var(--el-text-color-secondary);
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    // 截止时间两行：上为日期时刻，下为相对说明（逾期 N 天 / 今天到期 / 剩 N 天）
    &__time {
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
      gap: 2px;
      width: 220px;
      font-variant-numeric: tabular-nums;
      color: var(--el-text-color-regular);
      align-items: center;
      text-align: center;

      > span:first-child {
        white-space: nowrap;
      }

      &.danger {
        color: var(--el-color-danger);
      }
    }

    &__rel {
      font-size: 12px;
      opacity: 0.8;
    }

    // 操作列加宽以容纳链接，列头和操作入口保持左对齐
    &__ops {
      display: flex;
      flex-shrink: 0;
      width: 160px;
    }

    &--head &__ops {
      justify-content: flex-start;
      text-align: left;
    }
  }

  @media (width <= 1200px) {
    .todo-row {
      gap: 8px;
      padding-right: 12px;
      padding-left: 12px;

      &__type {
        width: 110px;
      }

      &__customer {
        flex-basis: 180px;
      }

      &__assigner {
        width: 110px;
      }

      &__time {
        width: 180px;
      }

      &__ops {
        width: 136px;
      }

      &__main {
        max-width: none;
      }
    }
  }
</style>
