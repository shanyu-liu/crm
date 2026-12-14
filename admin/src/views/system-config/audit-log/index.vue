<!-- 系统操作日志：全系统操作日志汇总（各业务记录的增删改与流转、登录登出、导入导出），按操作人/模块/类型/时间筛选，展开行看字段明细 -->
<template>
  <div class="system-audit-log">
    <!-- 筛选栏 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="操作人">
          <AuditOperatorSelect
            v-model:operator-id="filterForm.operatorId"
            v-model:fixed="filterForm.operatorFixed"
            placeholder="请选择操作人"
          />
        </ElFormItem>
        <ElFormItem label="模块">
          <ElSelect v-model="filterForm.entityType" placeholder="全部模块" clearable filterable>
            <ElOption
              v-for="m in MODULE_OPTIONS"
              :key="m.value"
              :label="m.label"
              :value="m.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="操作类型">
          <ElSelect v-model="filterForm.action" placeholder="全部类型" clearable>
            <ElOption
              v-for="(label, key) in AUDIT_ACTION_LABELS"
              :key="key"
              :label="label"
              :value="key"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="关键字">
          <ElInput v-model="filterForm.keyword" placeholder="记录名称或操作内容" clearable />
        </ElFormItem>
        <ElFormItem label="操作时间">
          <ElDatePicker
            v-model="filterForm.dateRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            clearable
          />
        </ElFormItem>
      </FilterBar>
    </ElCard>

    <!-- 日志列表：展开行看字段级明细 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-container">
        <ElTable
          v-loading="loading"
          :data="tableData"
          row-key="rowKey"
          height="100%"
          empty-text="暂无操作记录"
        >
          <ElTableColumn type="expand" width="48">
            <template #default="{ row }">
              <div class="expand-body">
                <AuditChangeTable v-if="row.changes.length" :changes="row.changes" />
                <span v-else class="expand-empty">本次操作无字段明细</span>
              </div>
            </template>
          </ElTableColumn>
          <ElTableColumn prop="createTime" label="操作时间" width="180" align="center" />
          <ElTableColumn
            prop="operator"
            label="操作人"
            width="140"
            align="center"
            show-overflow-tooltip
          />
          <ElTableColumn
            prop="entityLabel"
            label="模块"
            width="150"
            align="center"
            show-overflow-tooltip
          />
          <ElTableColumn label="操作记录" min-width="260" align="center" show-overflow-tooltip>
            <template #default="{ row }">{{ row.entityName || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn label="操作类型" width="110" align="center">
            <template #default="{ row }">
              <ElTag
                :type="AUDIT_ACTION_TAG[row.action as AuditAction]"
                size="small"
                disable-transitions
              >
                {{ row.actionLabel }}
              </ElTag>
            </template>
          </ElTableColumn>
          <!-- 操作内容是长句摘要，居中会让多行起点参差，故左对齐（有意偏离文本列居中基线） -->
          <ElTableColumn label="操作内容" min-width="260" align="left" show-overflow-tooltip>
            <template #default="{ row }">{{ row.summary || row.actionLabel }}</template>
          </ElTableColumn>
        </ElTable>
      </div>
      <div class="pagination-wrap">
        <ElPagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :total="pagination.total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="fetchList"
          @size-change="handleSizeChange"
        />
      </div>
    </ElCard>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getSystemAuditLogs,
    AUDIT_ACTION_LABELS,
    AUDIT_ACTION_TAG,
    type AuditAction,
    type SystemAuditLog
  } from '@/api/auditLog'
  import { AUDIT_ENTITIES } from '@/config/auditEntities'
  import FilterBar from '@/components/FilterBar/index.vue'
  import AuditOperatorSelect from './components/AuditOperatorSelect.vue'
  import type { AuditFixedOperator } from '@/config/auditOperators'
  import AuditChangeTable from '@/components/OperationHistoryDrawer/AuditChangeTable.vue'

  defineOptions({ name: 'SystemAuditLog' })

  // 模块下拉：取操作日志实体注册表，与各处埋点同一事实来源；
  // 已迁走的模块不列出（3.5.8.6-2），组织与权限类模块保留
  const MODULE_OPTIONS = Object.entries(AUDIT_ENTITIES)
    .filter(([, meta]) => !meta.retired)
    .map(([value, meta]) => ({ value, label: meta.label }))

  // 筛选表单
  const filterForm = reactive({
    // 操作人存人员档案编号（D82），同名两人按工号区分
    operatorId: null as number | null,
    // 固定操作人「系统」「未登录」（D87），与 operatorId 二选一
    operatorFixed: null as AuditFixedOperator | null,
    entityType: '',
    action: '' as AuditAction | '',
    keyword: '',
    dateRange: [] as string[]
  })

  const loading = ref(false)
  const tableData = ref<SystemAuditLog[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })

  /** 拉取当前页日志 */
  async function fetchList() {
    loading.value = true
    try {
      const [startTime, endTime] = filterForm.dateRange || []
      const res = await getSystemAuditLogs({
        operatorId: filterForm.operatorId ?? undefined,
        operatorFixed: filterForm.operatorFixed ?? undefined,
        entityType: filterForm.entityType || undefined,
        action: filterForm.action || undefined,
        keyword: filterForm.keyword.trim() || undefined,
        startTime,
        endTime,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = res.data.list
      pagination.total = res.data.pagination.total
    } catch (error: unknown) {
      ElMessage.error(error instanceof Error ? error.message : '获取操作日志失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, {
      operatorId: null,
      operatorFixed: null,
      entityType: '',
      action: '',
      keyword: '',
      dateRange: []
    })
    handleSearch()
  }

  function handleSizeChange() {
    pagination.page = 1
    fetchList()
  }

  onMounted(fetchList)
</script>

<style lang="scss" scoped>
  @use '@/assets/styles/mixin.scss' as *;

  .system-audit-log {
    @include listPageLayout;

    .expand-body {
      padding: 8px 48px;
    }

    .expand-empty {
      color: var(--el-text-color-secondary);
    }

    .pagination-wrap {
      display: flex;
      flex-shrink: 0;
      justify-content: flex-end;
      margin-top: 16px;
    }
  }
</style>
