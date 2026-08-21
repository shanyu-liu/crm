<!-- 上传审核页签：展示待审核/已驳回材料，管理员逐条通过或驳回（驳回须填理由） -->
<template>
  <div class="audit-tab">
    <!-- 工具栏：状态筛选 + 名称搜索 -->
    <div class="tab-toolbar">
      <ElSelect fit-input-width filterable v-model="filterStatus" placeholder="审核状态" clearable @change="handleSearch">
        <ElOption label="待审核" value="待审核" />
        <ElOption label="已驳回" value="已驳回" />
      </ElSelect>
      <ElInput
        v-model="filterName"
        placeholder="输入材料名称搜索"
        clearable
        class="toolbar-search"
        @keyup.enter="handleSearch"
        @clear="handleSearch"
      >
        <template #append>
          <ElButton :icon="Search" @click="handleSearch" />
        </template>
      </ElInput>
    </div>

    <!-- 待审核表格：列表列走配置驱动,auditStatus条件色/auditRemark兜底走插槽,操作走#actions -->
    <div class="table-container">
      <DynamicTable
        menu="bidding"
        sub-page="bidding_material"
        sub-module="material_audit_column"
        :data="tableData as unknown as Record<string, unknown>[]"
        :data-loading="loading"
        height="100%"
        :action-width="150"
        empty-text="暂无待审核材料"
      >
        <template #col:auditStatus="{ row }">
          <ElTag :type="row.auditStatus === '已驳回' ? 'danger' : 'warning'" size="small" disable-transitions>
            {{ row.auditStatus }}
          </ElTag>
        </template>
        <template #actions="{ row }">
          <ElButton link type="success" @click="handleApprove(row as BiddingMaterial)"
            >通过</ElButton
          >
          <ElButton link type="danger" @click="handleReject(row as BiddingMaterial)">驳回</ElButton>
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
  import { Search } from '@element-plus/icons-vue'
  import {
    getAuditList,
    auditMaterial,
    type BiddingMaterial,
    type MaterialAuditStatus
  } from '@/api/biddingMaterial'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'

  defineOptions({ name: 'MaterialAuditTab' })

  const emit = defineEmits<{
    /** 审核动作完成后通知父组件刷新其他页签 */
    (e: 'changed'): void
  }>()

  const loading = ref(false)
  const tableData = ref<BiddingMaterial[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterName = ref('')
  const filterStatus = ref<MaterialAuditStatus | ''>('')

  /** 拉取待审核队列 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getAuditList({
        auditStatus: filterStatus.value || undefined,
        name: filterName.value || undefined,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取待审核材料失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  /** 审核通过 */
  async function handleApprove(row: BiddingMaterial) {
    try {
      await ElMessageBox.confirm(`确定通过材料"${row.name}"吗？`, '审核通过', { type: 'success' })
      await auditMaterial(row.id, { pass: true })
      ElMessage.success('已通过审核')
      fetchList()
      emit('changed')
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '操作失败')
    }
  }

  /** 审核驳回（必须填写理由） */
  async function handleReject(row: BiddingMaterial) {
    try {
      const { value } = await ElMessageBox.prompt('请填写驳回理由', '驳回材料', {
        inputType: 'textarea',
        inputPlaceholder: '请输入驳回理由',
        inputValidator: (v) => (v && v.trim() ? true : '驳回理由不能为空')
      })
      await auditMaterial(row.id, { pass: false, auditRemark: value.trim() })
      ElMessage.success('已驳回')
      fetchList()
      emit('changed')
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '操作失败')
    }
  }

  // 由父组件在页签激活时调用
  defineExpose({ fetchList })
</script>

<style lang="scss" scoped>
  .audit-tab {
    height: 100%;
    display: flex;
    flex-direction: column;

    .tab-toolbar {
      flex-shrink: 0;
      margin-bottom: 16px;
      display: flex;
      align-items: center;
      gap: 12px;

      .toolbar-search {
        width: 260px;
      }
    }

    .table-container {
      flex: 1;
      overflow: hidden;
    }

    .pagination-container {
      display: flex;
      justify-content: flex-end;
      margin-top: 16px;
      flex-shrink: 0;
    }
  }
</style>

