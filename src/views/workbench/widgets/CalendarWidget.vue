<!-- 日历挂件：月视图打点（待办只读 + 日程可编辑），选中某日查看明细并增删改日程 -->
<template>
  <div class="calendar-widget annot-workbench-index-field-calendar-widget">
    <div class="cal-toolbar">
      <span class="cal-hint">待办<i class="dot todo" />｜日程<i class="dot event" /></span>
      <ElButton type="primary" size="small" plain @click="openAdd">新增日程</ElButton>
    </div>

    <div class="cal-body">
      <ElCalendar v-model="selectedDate" class="mini-calendar">
        <template #date-cell="{ data }">
          <div class="cell" :class="{ selected: data.isSelected }" @click="selectDay(data.day)">
            <span class="cell-day">{{ cellDayNumber(data.day) }}</span>
            <span class="cell-dots">
              <i v-if="dayMap[data.day]?.todos.length" class="dot todo" />
              <i v-if="dayMap[data.day]?.schedules.length" class="dot event" />
            </span>
          </div>
        </template>
      </ElCalendar>
    </div>

    <!-- 选中日明细 -->
    <div class="cal-detail">
      <h4 class="detail-title">{{ selectedDayKey }} 安排</h4>
      <ElScrollbar v-if="hasSelectedItems" class="detail-scroll">
        <!-- 待办（只读，点击跳转） -->
        <div
          v-for="todo in selectedDayTodos"
          :key="'todo-' + todo.id"
          class="detail-item todo"
          @click="goTodo(todo.path)"
        >
          <span class="tag-dot todo" />
          <span class="item-text ellipsis">{{ todo.content }}</span>
          <span class="item-time">{{ todo.deadline.slice(11) || '待办' }}</span>
        </div>
        <!-- 日程（可编辑/删除） -->
        <div v-for="ev in selectedDaySchedules" :key="'ev-' + ev.id" class="detail-item event">
          <span class="tag-dot event" />
          <span class="item-text ellipsis">{{ ev.title }}</span>
          <span class="item-time">{{ formatEventTime(ev) }}</span>
          <span class="item-ops">
            <button type="button" title="编辑" @click="openEdit(ev)">
              <ElIcon><Edit /></ElIcon>
            </button>
            <button type="button" title="删除" @click="confirmDelete(ev)">
              <ElIcon><Delete /></ElIcon>
            </button>
          </span>
        </div>
      </ElScrollbar>
      <ElEmpty v-else description="当日暂无安排" :image-size="60" />
    </div>

    <ScheduleEventDialog
      v-model:open="dialogOpen"
      :event="editingEvent"
      :default-date="selectedDayKey"
      @success="loadSchedules"
    />
  </div>
</template>

<script setup lang="ts">
  // 日历挂件：合并待办与日程两个数据源按日期打点，选中日展示明细
  import { computed, onMounted, ref } from 'vue'
  import { useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Delete, Edit } from '@element-plus/icons-vue'
  import { getReminderList, type Reminder } from '@/api/reminder'
  import { getScheduleList, deleteSchedule } from '@/api/schedule'
  import type { ScheduleEvent } from '@/types/workbench-widget'
  import { getDateKey } from '../workbench'
  import ScheduleEventDialog from '../components/ScheduleEventDialog.vue'

  const router = useRouter()

  const selectedDate = ref(new Date())
  const dialogOpen = ref(false)
  const editingEvent = ref<ScheduleEvent | null>(null)

  // 打点数据源
  const todos = ref<Array<{ id: number; content: string; deadline: string; path: string }>>([])
  const schedules = ref<ScheduleEvent[]>([])

  // 选中日期键 YYYY-MM-DD
  const selectedDayKey = computed(() => toDateKey(selectedDate.value))

  // 按日期归组，供日历格打点与明细查询
  const dayMap = computed(() => {
    const map: Record<string, { todos: typeof todos.value; schedules: ScheduleEvent[] }> = {}
    for (const todo of todos.value) {
      const key = getDateKey(todo.deadline)
      if (!key) continue
      ;(map[key] ??= { todos: [], schedules: [] }).todos.push(todo)
    }
    for (const ev of schedules.value) {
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

  async function loadTodos() {
    try {
      const { data } = await getReminderList({ status: 1 })
      todos.value = (data || []).map((r: Reminder) => ({
        id: r.id,
        content: r.content,
        deadline: r.deadline,
        path: r.path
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

  function selectDay(day: string) {
    // ElCalendar 的 data.day 为 YYYY-MM-DD，转 Date 同步 v-model
    selectedDate.value = new Date(day + 'T00:00:00')
  }

  function openAdd() {
    editingEvent.value = null
    dialogOpen.value = true
  }

  function openEdit(ev: ScheduleEvent) {
    editingEvent.value = ev
    dialogOpen.value = true
  }

  async function confirmDelete(ev: ScheduleEvent) {
    try {
      await ElMessageBox.confirm(`确定删除日程「${ev.title}」吗？`, '删除确认', {
        type: 'warning',
        confirmButtonText: '删除',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    try {
      await deleteSchedule(ev.id)
      ElMessage.success('日程已删除')
      loadSchedules()
    } catch {
      ElMessage.error('删除失败，请稍后重试')
    }
  }

  function goTodo(path: string) {
    if (path) router.push(path)
  }

  function formatEventTime(ev: ScheduleEvent) {
    if (ev.startTime && ev.endTime) return `${ev.startTime}-${ev.endTime}`
    return ev.startTime || '全天'
  }

  // 日历格显示的日号（day 为 YYYY-MM-DD）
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

<style lang="scss" scoped>
  .calendar-widget {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
    min-height: 0;

    // 公用打点样式
    .dot {
      display: inline-block;
      width: 6px;
      height: 6px;
      margin: 0 2px;
      vertical-align: middle;
      border-radius: 50%;

      &.todo {
        background: var(--el-color-warning);
      }

      &.event {
        background: var(--el-color-primary);
      }
    }

    .cal-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;

      .cal-hint {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }

    .cal-body {
      flex-shrink: 0;
    }

    // 精简日历：压缩内边距适配挂件尺寸
    .mini-calendar {
      --el-calendar-cell-width: auto;

      :deep(.el-calendar__header) {
        padding: 6px 0;
      }

      :deep(.el-calendar__body) {
        padding: 0;
      }

      :deep(.el-calendar-table .el-calendar-day) {
        height: auto;
        min-height: 36px;
        padding: 2px;
      }

      .cell {
        display: flex;
        flex-direction: column;
        align-items: center;
        height: 100%;

        .cell-day {
          font-size: 12px;
        }

        .cell-dots {
          height: 8px;
          line-height: 8px;
        }

        &.selected .cell-day {
          font-weight: 600;
          color: var(--el-color-primary);
        }
      }
    }

    .cal-detail {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      padding-top: 8px;
      border-top: 1px solid var(--el-border-color-lighter);

      :deep(.el-empty) {
        margin: auto;
      }

      .detail-title {
        margin: 0 0 8px;
        font-size: 13px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }

      .detail-scroll {
        flex: 1;
        min-height: 0;
      }

      .detail-item {
        display: flex;
        gap: 8px;
        align-items: center;
        padding: 7px 8px;
        font-size: 12px;
        border-radius: 6px;

        & + .detail-item {
          margin-top: 4px;
        }

        &:hover {
          background: var(--el-fill-color-light);
        }

        &.todo {
          cursor: pointer;
        }

        .tag-dot {
          flex-shrink: 0;
          width: 6px;
          height: 6px;
          border-radius: 50%;

          &.todo {
            background: var(--el-color-warning);
          }

          &.event {
            background: var(--el-color-primary);
          }
        }

        .item-text {
          flex: 1;
          min-width: 0;
          color: var(--el-text-color-primary);
        }

        .ellipsis {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .item-time {
          flex-shrink: 0;
          color: var(--el-text-color-secondary);
        }

        .item-ops {
          display: flex;
          gap: 4px;
          flex-shrink: 0;

          button {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 22px;
            height: 22px;
            color: var(--el-text-color-secondary);
            cursor: pointer;
            background: transparent;
            border: 0;
            border-radius: 4px;

            &:hover {
              color: var(--el-color-primary);
              background: var(--el-fill-color);
            }
          }
        }
      }
    }
  }
</style>
