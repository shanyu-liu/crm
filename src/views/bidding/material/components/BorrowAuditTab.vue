<!-- 借阅审批页签：展示借阅申请，管理员审批通过（借出）或驳回（须填理由） -->
<template>
  <div class="borrow-audit-tab">
    <!-- 工具栏：状态筛选 -->
    <div class="tab-toolbar">
      <ElSelect fit-input-width filterable v-model="filterStatus" placeholder="借阅状态" clearable @change="handleSearch">
        <ElOption label="待审批" value="待审批" />
        <ElOption label="已借出" value="已借出" />
        <ElOption label="已驳回" value="已驳回" />
      </ElSelect>
    </div>

    <!-- 借阅申请表格 -->
    <div class="table-container">
      <!-- 借阅申请表：列表列走配置驱动,使用时间虚拟列/status条件色/approveRemark兜底走插槽,操作走#actions -->
      <DynamicTable
        menu="bidding"
        sub-page="bidding_material"
        sub-module="borrow_audit_column"
        :data="tableData as unknown as Record<string, unknown>[]"
        :data-loading="loading"
        height="100%"
        :action-width="150"
        empty-text="暂无借阅申请"
      >
        <template #col:useDate="{ row }">{{ row.startDate }} 至 {{ row.endDate }}</template>
        <template #col:status="{ row }">
          <ElTag
            :type="statusTagMap[(row as MaterialBorrow).status]"
            size="small"
            disable-transitions
          >
            {{ row.status }}
          </ElTag>
        </template>
        <template #actions="{ row }">
          <template v-if="row.status === '待审批'">
            <ElButton link type="success" @click="handleApprove(row as MaterialBorrow)"
              >通过</ElButton
            >
            <ElButton link type="danger" @click="handleReject(row as MaterialBorrow)"
              >驳回</ElButton
            >
          </template>
          <span v-else class="text-muted">已处理</span>
        </template>
      </DynamicTable>
    </div>

    <!-- 分页 -->
    <div class="pagination-container">
      <ElPagination
        v-model:current-page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :total="pagination.total"
        :page-sizes="[10, 20, 50, 100]"
        layout="total, sizes, prev, pager, next, jumper"
        @size-change="fetchList"
        @current-change="fetchList"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import {
    getBorrowList,
    approveBorrow,
    type MaterialBorrow,
    type BorrowStatus
  } from '@/api/biddingMaterial'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'

  defineOptions({ name: 'MaterialBorrowAuditTab' })

  type TagType = 'primary' | 'success' | 'warning' | 'danger' | 'info'
  // 借阅状态对应标签颜色
  const statusTagMap: Record<BorrowStatus, TagType> = {
    待审批: 'warning',
    已借出: 'success',
    已驳回: 'danger'
  }

  const loading = ref(false)
  const tableData = ref<MaterialBorrow[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterStatus = ref<BorrowStatus | ''>('')

  /** 拉取借阅申请列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getBorrowList({
        status: filterStatus.value || undefined,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取借阅申请失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  /** 借阅审批通过（借出） */
  async function handleApprove(row: MaterialBorrow) {
    try {
      await ElMessageBox.confirm(
        `确定将"${row.materialName}"借出给${row.applicant}吗？`,
        '借阅审批',
        { type: 'success' }
      )
      await approveBorrow(row.id, { pass: true })
      ElMessage.success('已借出')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '操作失败')
    }
  }

  /** 借阅审批驳回（必须填写理由） */
  async function handleReject(row: MaterialBorrow) {
    try {
      const { value } = await ElMessageBox.prompt('请填写驳回理由', '驳回借阅', {
        inputType: 'textarea',
        inputPlaceholder: '请输入驳回理由',
        inputValidator: (v) => (v && v.trim() ? true : '驳回理由不能为空')
      })
      await approveBorrow(row.id, { pass: false, approveRemark: value.trim() })
      ElMessage.success('已驳回')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '操作失败')
    }
  }

  // 由父组件在页签激活时调用
  defineExpose({ fetchList })
</script>

<style lang="scss" scoped>
  .borrow-audit-tab {
    height: 100%;
    display: flex;
    flex-direction: column;

    .tab-toolbar {
      flex-shrink: 0;
      margin-bottom: 16px;
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .table-container {
      flex: 1;
      overflow: hidden;
    }

    .text-muted {
      color: var(--el-text-color-secondary);
      font-size: 13px;
    }

    .pagination-container {
      display: flex;
      justify-content: flex-end;
      margin-top: 16px;
      flex-shrink: 0;
    }
  }
</style>

