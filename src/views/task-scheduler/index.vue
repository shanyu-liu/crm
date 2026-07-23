<!-- 任务调度页面：定时任务列表、状态监控、手动触发、操作日志 -->
<template>
  <div class="task-scheduler">
    <ElCard shadow="never" class="table-card">
      <template #header><span class="card-title">定时任务列表</span></template>
      <ElTable v-loading="loading" :data="tasks" border style="width: 100%">
        <ElTableColumn prop="name" label="任务名称" min-width="180" />
        <ElTableColumn prop="schedule" label="调度规则" width="150" />
        <ElTableColumn prop="lastRunTime" label="上次执行" width="170" align="center" />
        <ElTableColumn prop="nextRunTime" label="下次执行" width="170" align="center" />
        <ElTableColumn prop="status" label="状态" width="100" align="center">
          <template #default="{ row }">
            <ElTag :type="statusTagMap[row.status]" size="small" disable-transitions>{{
              row.status
            }}</ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="240" align="center">
          <template #default="{ row }">
            <ElButton link type="primary" @click="handleRun(row as Task)">立即执行</ElButton>
            <ElButton
              v-if="row.status === '运行中'"
              link
              type="danger"
              @click="handleStop(row as Task)"
              >停止</ElButton
            >
            <ElButton v-else link type="success" @click="handleStart(row as Task)">启动</ElButton>
            <ElButton link type="primary" @click="openHistory(row as Task)">操作日志</ElButton>
          </template>
        </ElTableColumn>
      </ElTable>
    </ElCard>

    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="scheduledTask"
      :entity-id="historyId"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, onMounted } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import {
    getTaskList,
    runTask,
    startTask,
    stopTask,
    type ScheduledTask as Task
  } from '@/api/taskScheduler'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'

  defineOptions({ name: 'TaskScheduler' })

  const statusTagMap: Record<string, 'success' | 'warning' | 'info'> = {
    运行中: 'success',
    已停止: 'info',
    异常: 'warning'
  }

  const loading = ref(false)
  const tasks = ref<Task[]>([])

  // 操作日志抽屉
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)

  /** 打开某任务的操作日志 */
  function openHistory(row: Task) {
    historyId.value = row.id
    historyVisible.value = true
  }

  /** 加载定时任务列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getTaskList()
      tasks.value = data || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取任务列表失败')
    } finally {
      loading.value = false
    }
  }

  async function handleRun(row: Task) {
    try {
      await ElMessageBox.confirm(`确认立即执行任务"${row.name}"吗？`, '提示', { type: 'warning' })
      await runTask(row.id)
      ElMessage.success('任务已触发执行')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '执行失败')
    }
  }

  async function handleStop(row: Task) {
    try {
      await stopTask(row.id)
      ElMessage.success('任务已停止')
      fetchList()
    } catch (error: any) {
      ElMessage.error(error.message || '停止失败')
    }
  }

  async function handleStart(row: Task) {
    try {
      await startTask(row.id)
      ElMessage.success('任务已启动')
      fetchList()
    } catch (error: any) {
      ElMessage.error(error.message || '启动失败')
    }
  }

  onMounted(fetchList)
</script>

<style lang="scss" scoped>
  .task-scheduler {
    height: 100%;
    overflow: auto;

    .table-card {
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;

      .card-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
    }
  }
</style>
