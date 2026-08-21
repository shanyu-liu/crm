<!-- 工作台日历视图：整月大日历，待办只读打点 + 日程可增删改，选中日查看明细 -->
<template>
  <div class="calendar-full">
    <!-- 左栏：整月日历 + 选中日明细 -->
    <div class="cal-main">
      <div class="cal-body">
        <ElCalendar ref="calendarRef" v-model="selectedDate" class="big-calendar">
          <!-- 自定义头部：月份标题、图例、月份导航合并为一行 -->
          <template #header="{ date }">
            <div class="cal-header">
              <span class="cal-title">{{ date }}</span>
              <div class="cal-legend">
                <span class="lg"><i class="dot todo" />待办</span>
                <span class="lg"><i class="dot event" />日程</span>
              </div>
              <div class="cal-nav">
                <ElButtonGroup>
                  <ElButton size="small" @click="calendarRef?.selectDate('prev-month')">
                    上个月
                  </ElButton>
                  <ElButton size="small" @click="calendarRef?.selectDate('today')">今天</ElButton>
                  <ElButton size="small" @click="calendarRef?.selectDate('next-month')">
                    下个月
                  </ElButton>
                </ElButtonGroup>
              </div>
            </div>
          </template>
          <template #date-cell="{ data }">
            <div
              class="cell"
              :class="{ selected: data.isSelected, today: data.day === todayKey }"
              @click="selectDay(data.day)"
            >
              <span class="cell-day">{{ cellDayNumber(data.day) }}</span>
              <div class="cell-events">
                <span
                  v-for="ev in cellEvents(data.day)"
                  :key="ev.key"
                  class="ev"
                  :class="ev.kind"
                  :title="ev.text"
                  @click="onCellEventClick(ev, $event)"
                >
                  {{ ev.text }}
                </span>
                <span v-if="cellOverflow(data.day) > 0" class="ev more">
                  +{{ cellOverflow(data.day) }}
                </span>
              </div>
            </div>
          </template>
        </ElCalendar>
      </div>

      <!-- 选中日明细 -->
      <section class="cal-detail">
        <h3 class="detail-title">{{ selectedDayKey }} 安排</h3>
        <div v-if="hasSelectedItems" class="detail-list">
          <!-- 待办（点击查看详情，详情内可跳转处理） -->
          <div
            v-for="todo in selectedDayTodos"
            :key="'todo-' + todo.id"
            class="detail-item todo"
            @click="openTodo(todo)"
          >
            <span class="tag-dot todo" />
            <span class="item-text">{{ todo.content }}</span>
            <span class="item-time">{{ todo.deadline.slice(11) || '待办' }}</span>
          </div>
          <!-- 日程（点击右栏查看详情，详情内编辑/删除） -->
          <div
            v-for="ev in selectedDaySchedules"
            :key="'ev-' + ev.id"
            class="detail-item event"
            @click="openSchedule(ev)"
          >
            <span class="tag-dot event" />
            <span class="item-text">{{ ev.title }}</span>
            <span class="item-time">{{ formatEventTime(ev) }}</span>
          </div>
        </div>
        <ElEmpty v-else description="当日暂无安排" :image-size="70" />
      </section>
    </div>

    <!-- 右栏：选中项内联详情（待办 / 日程，取代弹窗） -->
    <aside class="cal-side">
      <TodoDetail
        v-if="activeTodo"
        :todo="activeTodo"
        @go="handleTodoGo"
        @feedback="handleTodoFeedback"
      />
      <ScheduleDetail v-else-if="activeSchedule" :event="activeSchedule" @go="handleTodoGo" />
      <ElEmpty v-else description="选择一条待办或日程查看详情" :image-size="90" />
    </aside>
  </div>
</template>

<script setup lang="ts">
  // 日历视图：待办与日程合并按日打点，选中日展示明细；日程增删改经弹窗，成功后请父级刷新
  import { computed, ref } from 'vue'
  import type { ScheduleEvent } from '@/types/workbench-widget'
  import { getDateKey, type WorkbenchTodo } from '../workbench'
  import ScheduleDetail from './ScheduleDetail.vue'
  import TodoDetail from './TodoDetail.vue'

  const props = defineProps<{
    /** 全部待办（用于日历打点，只读） */
    todos: WorkbenchTodo[]
    /** 全部日程事件 */
    schedules: ScheduleEvent[]
    /** 今日日期键 YYYY-MM-DD */
    todayKey: string
  }>()

  const emit = defineEmits<{
    /** 待办「查看详情」/日程「查看详情」跳转 */
    go: [path: string]
    /** 拜访待办查看拜访（打开拜访详情抽屉） */
    'todo-feedback': [todo: WorkbenchTodo]
  }>()

  const selectedDate = ref(new Date())
  // 日历实例引用：驱动自定义头部的月份导航
  const calendarRef = ref<{ selectDate: (type: 'prev-month' | 'next-month' | 'today') => void } | null>(null)

  // 右栏内联详情选中项：存 kind + id 而非对象，父级移除该项后派生详情自动回落空态
  const active = ref<{ kind: 'todo' | 'schedule'; id: number } | null>(null)
  const activeTodo = computed<WorkbenchTodo | null>(() =>
    active.value?.kind === 'todo'
      ? (props.todos.find((todo) => todo.id === active.value!.id) ?? null)
      : null
  )
  const activeSchedule = computed<ScheduleEvent | null>(() =>
    active.value?.kind === 'schedule'
      ? (props.schedules.find((ev) => ev.id === active.value!.id) ?? null)
      : null
  )

  // 每格最多展示的事件条数，超出折叠为 +N
  const MAX_CELL_EVENTS = 2

  const selectedDayKey = computed(() => toDateKey(selectedDate.value))

  // 按日期归组待办与日程
  const dayMap = computed(() => {
    const map: Record<string, { todos: WorkbenchTodo[]; schedules: ScheduleEvent[] }> = {}
    for (const todo of props.todos) {
      const key = getDateKey(todo.deadline)
      if (!key) continue
      ;(map[key] ??= { todos: [], schedules: [] }).todos.push(todo)
    }
    for (const ev of props.schedules) {
      if (!ev.date) continue
      ;(map[ev.date] ??= { todos: [], schedules: [] }).schedules.push(ev)
    }
    return map
  })

  const selectedDayTodos = computed(() => dayMap.value[selectedDayKey.value]?.todos ?? [])
  const selectedDaySchedules = computed(() => dayMap.value[selectedDayKey.value]?.schedules ?? [])
  const hasSelectedItems = computed(
    () => selectedDayTodos.value.length > 0 || selectedDaySchedules.value.length > 0
  )

  // 格内事件条：待办/日程各携带原对象，点击打开右栏对应详情
  interface CellEvent {
    key: string
    kind: 'todo' | 'event'
    text: string
    todo?: WorkbenchTodo
    schedule?: ScheduleEvent
  }

  // 某日在格内展示的事件（待办 + 日程合并，截断到 MAX_CELL_EVENTS）
  function cellEvents(day: string): CellEvent[] {
    const entry = dayMap.value[day]
    if (!entry) return []
    const list: CellEvent[] = []
    for (const todo of entry.todos) {
      list.push({ key: 'todo-' + todo.id, kind: 'todo', text: todo.content, todo })
    }
    for (const ev of entry.schedules) {
      list.push({ key: 'ev-' + ev.id, kind: 'event', text: ev.title, schedule: ev })
    }
    return list.slice(0, MAX_CELL_EVENTS)
  }

  // 某日超出展示上限的事件数
  function cellOverflow(day: string) {
    const entry = dayMap.value[day]
    if (!entry) return 0
    return Math.max(0, entry.todos.length + entry.schedules.length - MAX_CELL_EVENTS)
  }

  function selectDay(day: string) {
    selectedDate.value = new Date(day + 'T00:00:00')
  }

  /** 选中待办，在右栏内联展示详情（格子内点击时阻止冒泡，避免同时触发选中日期） */
  function openTodo(todo: WorkbenchTodo, event?: MouseEvent) {
    event?.stopPropagation()
    active.value = { kind: 'todo', id: todo.id }
  }

  /** 选中日程，在右栏内联展示详情（同样阻止冒泡） */
  function openSchedule(ev: ScheduleEvent, event?: MouseEvent) {
    event?.stopPropagation()
    active.value = { kind: 'schedule', id: ev.id }
  }

  /** 格内事件条点击分发：待办/日程各开对应详情 */
  function onCellEventClick(ev: CellEvent, event: MouseEvent) {
    if (ev.kind === 'todo' && ev.todo) openTodo(ev.todo, event)
    else if (ev.kind === 'event' && ev.schedule) openSchedule(ev.schedule, event)
  }

  /** 详情内「查看详情」/日程「查看详情」：跳转到关联业务 */
  function handleTodoGo(path: string) {
    if (path) emit('go', path)
  }

  /** 拜访待办「查看拜访」：上抛父级打开拜访详情抽屉 */
  function handleTodoFeedback(todo: WorkbenchTodo) {
    emit('todo-feedback', todo)
  }

  function formatEventTime(ev: ScheduleEvent) {
    if (ev.startTime && ev.endTime) return `${ev.startTime}-${ev.endTime}`
    return ev.startTime || '全天'
  }

  function cellDayNumber(day: string) {
    return Number(day.slice(8))
  }

  function toDateKey(date: Date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const d = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${d}`
  }
</script>

<style lang="scss" scoped src="./workbench-calendar-full.scss"></style>
