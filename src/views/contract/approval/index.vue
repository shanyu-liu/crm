<!-- 合同审批页面：待审批列表、审批操作（通过/退回）、审批历史查看 -->
<template>
  <div class="contract-approval">
    <ElCard shadow="never" class="filter-card">
      <ElForm :model="filterForm" :inline="true" class="filter-form">
        <ElFormItem label="合同名称">
          <ElInput v-model="filterForm.contractName" placeholder="输入合同名称" clearable />
        </ElFormItem>
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.customerName" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem>
          <ElButton type="primary" :icon="Search" @click="handleSearch">搜索</ElButton>
          <ElButton @click="handleReset">重置</ElButton>
        </ElFormItem>
      </ElForm>
    </ElCard>

    <ElCard shadow="never" class="table-card">
      <div class="table-container">
        <ElTable
          v-loading="loading"
          :data="tableData"
          border
          stripe
          height="100%"
          empty-text="暂无待审批合同"
        >
          <ElTableColumn prop="contractCode" label="合同编号" width="140" show-overflow-tooltip />
          <ElTableColumn
            prop="contractName"
            label="合同名称"
            min-width="220"
            show-overflow-tooltip
          />
          <ElTableColumn
            prop="customerName"
            label="客户名称"
            min-width="180"
            show-overflow-tooltip
          />
          <ElTableColumn prop="amount" label="合同金额(万元)" width="130" align="right">
            <template #default="{ row }">{{ row.amount.toLocaleString() }}</template>
          </ElTableColumn>
          <ElTableColumn prop="initiator" label="发起人" width="110" />
          <ElTableColumn prop="initiateTime" label="发起时间" width="160" align="center" />
          <ElTableColumn prop="currentNode" label="当前审批节点" width="120" align="center">
            <template #default="{ row }">
              <ElTag size="small" disable-transitions>{{ row.currentNode }}</ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn label="操作" width="220" align="center" fixed="right">
            <template #default="{ row }">
              <ElButton link type="success" @click="openApprove(row as ApprovalTask, '通过')"
                >通过</ElButton
              >
              <ElButton link type="danger" @click="openApprove(row as ApprovalTask, '退回')"
                >退回</ElButton
              >
              <ElButton link type="primary" @click="openHistory(row as ApprovalTask)"
                >审批历史</ElButton
              >
            </template>
          </ElTableColumn>
        </ElTable>
      </div>
      <div class="pagination-container">
        <ElPagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :total="pagination.total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next"
          @size-change="fetchList"
          @current-change="fetchList"
        />
      </div>
    </ElCard>

    <!-- 审批操作弹窗 -->
    <ElDialog
      v-model="approveVisible"
      :title="`审批 - ${approveResult}`"
      width="520px"
      @closed="resetApprove"
    >
      <ElForm ref="approveFormRef" :model="approveForm" :rules="approveRules" label-width="90px">
        <ElFormItem label="审批意见" prop="comment">
          <ElInput
            v-model="approveForm.comment"
            type="textarea"
            :rows="4"
            maxlength="500"
            show-word-limit
            :placeholder="approveResult === '退回' ? '退回时必须填写审批意见' : '选填审批意见'"
          />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="approveVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitting" @click="submitApprove"
          >确定{{ approveResult }}</ElButton
        >
      </template>
    </ElDialog>

    <!-- 审批历史弹窗 -->
    <ElDialog v-model="historyVisible" title="审批流转历史" width="640px">
      <ElTable :data="historyList" border size="small" empty-text="暂无审批记录">
        <ElTableColumn prop="seq" label="序号" width="60" align="center" />
        <ElTableColumn prop="node" label="审批节点" width="110" align="center" />
        <ElTableColumn prop="approver" label="审批人" width="110">
          <template #default="{ row }">{{ row.approver || '-' }}</template>
        </ElTableColumn>
        <ElTableColumn prop="result" label="审批结果" width="100" align="center">
          <template #default="{ row }">
            <ElTag :type="historyTag(row.result)" size="small" disable-transitions>{{
              row.result
            }}</ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="comment" label="审批意见" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">{{ row.comment || '-' }}</template>
        </ElTableColumn>
        <ElTableColumn prop="approveTime" label="审批时间" width="160" align="center">
          <template #default="{ row }">{{ row.approveTime || '-' }}</template>
        </ElTableColumn>
      </ElTable>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { Search } from '@element-plus/icons-vue'
  import {
    getApprovalList,
    handleApproval,
    getApprovalHistory,
    type ApprovalTask,
    type ApprovalHistory
  } from '@/api/contractFlow'

  defineOptions({ name: 'ContractApproval' })

  function historyTag(result: string): 'success' | 'danger' | 'info' {
    if (result === '通过') return 'success'
    if (result === '退回') return 'danger'
    return 'info'
  }

  const loading = ref(false)
  const tableData = ref<ApprovalTask[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({ contractName: '', customerName: '' })

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getApprovalList({
        contractName: filterForm.contractName || undefined,
        customerName: filterForm.customerName || undefined,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取待审批列表失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }
  function handleReset() {
    Object.assign(filterForm, { contractName: '', customerName: '' })
    handleSearch()
  }

  // 审批操作
  const approveVisible = ref(false)
  const submitting = ref(false)
  const approveResult = ref<'通过' | '退回'>('通过')
  const currentTask = ref<ApprovalTask | null>(null)
  const approveFormRef = ref<FormInstance>()
  const approveForm = reactive({ comment: '' })
  const approveRules: FormRules = {
    comment: [
      {
        validator: (_r, value, cb) => {
          if (approveResult.value === '退回' && !value?.trim()) {
            cb(new Error('退回时必须填写审批意见'))
          } else {
            cb()
          }
        },
        trigger: 'blur'
      }
    ]
  }

  function openApprove(row: ApprovalTask, result: '通过' | '退回') {
    currentTask.value = row
    approveResult.value = result
    approveVisible.value = true
  }

  async function submitApprove() {
    if (!currentTask.value) return
    try {
      await approveFormRef.value?.validate()
      submitting.value = true
      await handleApproval(currentTask.value.id, {
        result: approveResult.value,
        comment: approveForm.comment || undefined
      })
      ElMessage.success(approveResult.value === '通过' ? '审批通过' : '已退回')
      approveVisible.value = false
      fetchList()
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  function resetApprove() {
    approveForm.comment = ''
    approveFormRef.value?.clearValidate()
  }

  // 审批历史
  const historyVisible = ref(false)
  const historyList = ref<ApprovalHistory[]>([])

  async function openHistory(row: ApprovalTask) {
    historyVisible.value = true
    try {
      const { data } = await getApprovalHistory(row.contractId)
      historyList.value = data || []
    } catch {
      historyList.value = []
    }
  }

  onMounted(fetchList)
</script>

<style lang="scss" scoped>
  .contract-approval {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;

    .filter-card {
      flex-shrink: 0;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;

      :deep(.el-card__body) {
        padding: 12px 20px;
      }

      .filter-form {
        @include responsiveFilterForm();
      }
    }

    .table-card {
      flex: 1;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      flex-direction: column;

      :deep(.el-card__body) {
        padding: 20px;
        height: 100%;
        display: flex;
        flex-direction: column;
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
  }
</style>
