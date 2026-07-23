<!-- 任务监控页面：今日执行进度、失败次数、连续失败任务、失败任务列表、执行日志 -->
<template>
  <div class="task-monitor">
    <!-- KPI 概览 -->
    <ElCard shadow="never" class="kpi-card">
      <div class="kpi-grid">
        <div class="kpi-item">
          <div class="kpi-label">今日执行进度</div>
          <div class="kpi-value">
            {{ overview.todayDone }}<span class="kpi-sub">/ {{ overview.todayTotal }}</span>
          </div>
          <ElProgress :percentage="todayPercent" :stroke-width="6" />
        </div>
        <div class="kpi-divider" />
        <div class="kpi-item">
          <div class="kpi-label">近7天失败次数</div>
          <div class="kpi-value" :class="{ 'text-danger': overview.weekFailCount > 0 }">
            {{ overview.weekFailCount }}
          </div>
        </div>
        <div class="kpi-divider" />
        <div class="kpi-item">
          <div class="kpi-label">连续失败任务数</div>
          <div class="kpi-value" :class="{ 'text-danger': overview.continuousFailTasks > 0 }">
            {{ overview.continuousFailTasks }}
          </div>
        </div>
      </div>
    </ElCard>

    <!-- 失败任务列表 -->
    <ElCard shadow="never" class="section-card">
      <template #header><span class="card-title">失败任务（需关注）</span></template>
      <ElTable :data="failedTasks" border size="small" empty-text="暂无失败任务">
        <ElTableColumn prop="taskName" label="任务名称" min-width="160" />
        <ElTableColumn prop="lastFailTime" label="最近失败时间" width="180" align="center" />
        <ElTableColumn prop="continuousFail" label="连续失败次数" width="130" align="center">
          <template #default="{ row }">
            <ElTag
              :type="row.continuousFail >= 3 ? 'danger' : 'warning'"
              size="small"
              disable-transitions
            >
              {{ row.continuousFail }} 次
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="lastError"
          label="最近错误信息"
          min-width="240"
          show-overflow-tooltip
        />
      </ElTable>
    </ElCard>

    <!-- 执行日志 -->
    <ElCard shadow="never" class="section-card">
      <template #header>
        <div class="log-header">
          <span class="card-title">执行日志</span>
          <ElForm :model="filterForm" :inline="true" class="filter-form">
            <ElFormItem label="任务名称">
              <ElInput v-model="filterForm.taskName" placeholder="输入任务名称" clearable />
            </ElFormItem>
            <ElFormItem label="执行结果">
              <ElSelect
                v-model="filterForm.result"
                placeholder="全部"
                clearable
                style="width: 120px"
              >
                <ElOption label="成功" value="成功" />
                <ElOption label="失败" value="失败" />
              </ElSelect>
            </ElFormItem>
            <ElFormItem>
              <ElButton type="primary" :icon="Search" @click="handleSearch">搜索</ElButton>
            </ElFormItem>
          </ElForm>
        </div>
      </template>
      <ElTable v-loading="loading" :data="logList" border size="small" empty-text="暂无执行记录">
        <ElTableColumn prop="taskName" label="任务名称" min-width="150" show-overflow-tooltip />
        <ElTableColumn prop="execTime" label="执行时间" width="180" align="center" />
        <ElTableColumn prop="duration" label="执行时长" width="90" align="center">
          <template #default="{ row }">{{ row.duration }}s</template>
        </ElTableColumn>
        <ElTableColumn prop="hitCount" label="命中数" width="80" align="center" />
        <ElTableColumn prop="result" label="执行结果" width="100" align="center">
          <template #default="{ row }">
            <ElTag
              :type="row.result === '成功' ? 'success' : 'danger'"
              size="small"
              disable-transitions
            >
              {{ row.result }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="affected" label="影响数据" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">{{
            row.affected || (row.error ? row.error : '-')
          }}</template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="100" align="center" fixed="right">
          <template #default="{ row }">
            <ElButton
              v-if="row.result === '失败'"
              link
              type="primary"
              @click="handleRerun(row as TaskLog)"
            >
              重新执行
            </ElButton>
            <span v-else>-</span>
          </template>
        </ElTableColumn>
      </ElTable>
      <div class="pager">
        <ElPagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :total="pagination.total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next"
          @size-change="fetchLogs"
          @current-change="fetchLogs"
        />
      </div>
    </ElCard>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, onMounted } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Search } from '@element-plus/icons-vue'
  import {
    getMonitorOverview,
    getFailedTasks,
    getTaskLogs,
    rerunTask,
    type MonitorOverview,
    type FailedTask,
    type TaskLog
  } from '@/api/taskMonitor'

  defineOptions({ name: 'TaskMonitor' })

  const overview = reactive<MonitorOverview>({
    todayDone: 0,
    todayTotal: 0,
    weekFailCount: 0,
    continuousFailTasks: 0
  })
  const todayPercent = computed(() =>
    overview.todayTotal ? Math.round((overview.todayDone / overview.todayTotal) * 100) : 0
  )

  const failedTasks = ref<FailedTask[]>([])
  const logList = ref<TaskLog[]>([])
  const loading = ref(false)
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({ taskName: '', result: '' })

  async function fetchOverview() {
    try {
      const { data } = await getMonitorOverview()
      if (data) Object.assign(overview, data)
    } catch {
      // 概览加载失败不阻断页面
    }
  }

  async function fetchFailed() {
    try {
      const { data } = await getFailedTasks()
      failedTasks.value = data || []
    } catch {
      failedTasks.value = []
    }
  }

  async function fetchLogs() {
    loading.value = true
    try {
      const { data } = await getTaskLogs({
        taskName: filterForm.taskName || undefined,
        result: filterForm.result || undefined,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      logList.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取执行日志失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchLogs()
  }

  async function handleRerun(row: TaskLog) {
    try {
      await ElMessageBox.confirm(`确认重新执行任务「${row.taskName}」吗？`, '提示', {
        type: 'warning'
      })
      await rerunTask(row.id)
      ElMessage.success('任务已重新执行')
      refreshAll()
    } catch (error: any) {
      if (error !== 'cancel' && error?.message) ElMessage.error(error.message)
    }
  }

  function refreshAll() {
    fetchOverview()
    fetchFailed()
    fetchLogs()
  }

  onMounted(refreshAll)
</script>

<style lang="scss" scoped>
  .task-monitor {
    height: 100%;
    overflow: auto;
    display: flex;
    flex-direction: column;
    gap: 16px;

    .kpi-card,
    .section-card {
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;
    }

    .card-title {
      font-size: 15px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }

    .kpi-grid {
      display: flex;
      align-items: center;

      .kpi-item {
        flex: 1;
        padding: 0 24px;

        .kpi-label {
          font-size: 13px;
          color: var(--el-text-color-secondary);
          margin-bottom: 8px;
        }

        .kpi-value {
          font-size: 28px;
          font-weight: 700;
          color: var(--el-text-color-primary);
          margin-bottom: 8px;

          &.text-danger {
            color: var(--el-color-danger);
          }

          .kpi-sub {
            font-size: 16px;
            font-weight: 400;
            color: var(--el-text-color-secondary);
            margin-left: 4px;
          }
        }
      }

      .kpi-divider {
        width: 1px;
        height: 48px;
        background: var(--el-border-color-lighter);
      }
    }

    .log-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;

      .filter-form {
        display: flex;
        align-items: center;
      }
    }

    .pager {
      display: flex;
      justify-content: flex-end;
      margin-top: 16px;
    }
  }
</style>
