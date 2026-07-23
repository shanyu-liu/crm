<!-- 招投标立项分配页面：商机转招投标后进入本列表，招投标负责人指定下属去创建招投标项目，分配历史留存 -->
<template>
  <div class="assign-owner">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <ElForm :model="filterForm" :inline="true" class="filter-form">
        <ElFormItem label="商机名称">
          <ElInput v-model="filterForm.name" placeholder="输入商机名称" clearable />
        </ElFormItem>
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.customerName" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem label="分配状态">
          <ElSelect
            v-model="filterForm.biddingAssignStatus"
            placeholder="全部"
            clearable
            style="width: 140px"
          >
            <ElOption label="待分配" value="待分配" />
            <ElOption label="已分配" value="已分配" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem>
          <ElButton type="primary" :icon="Search" @click="handleSearch">搜索</ElButton>
          <ElButton @click="handleReset">重置</ElButton>
        </ElFormItem>
      </ElForm>
    </ElCard>
    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-container">
        <ElTable
          v-loading="loading"
          :data="tableData"
          border
          stripe
          height="100%"
          style="width: 100%"
          empty-text="暂无待分配的商机转招投标记录"
        >
          <ElTableColumn prop="name" label="商机名称" min-width="220" show-overflow-tooltip />
          <ElTableColumn prop="customerName" label="客户名称" min-width="180" show-overflow-tooltip />
          <ElTableColumn prop="budget" label="项目预算(万元)" width="130" align="right">
            <template #default="{ row }">{{ row.budget ?? '-' }}</template>
          </ElTableColumn>
          <ElTableColumn prop="ownerName" label="招投标负责人" width="120" />
          <ElTableColumn prop="biddingAssigneeName" label="立项负责人" width="120">
            <template #default="{ row }">{{ row.biddingAssigneeName || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn prop="biddingAssignStatus" label="分配状态" width="100" align="center">
            <template #default="{ row }">
              <ElTag
                :type="(row.biddingAssignStatus || '待分配') === '已分配' ? 'success' : 'warning'"
                size="small"
                disable-transitions
              >
                {{ row.biddingAssignStatus || '待分配' }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn prop="updateTime" label="转化时间" width="160" align="center" />
          <ElTableColumn label="操作" width="250" align="center" fixed="right">
            <template #default="{ row }">
              <ElButton link type="primary" @click="openDetail(row as Opportunity)">查看详情</ElButton>
              <ElButton link type="primary" @click="openAssign(row as Opportunity)">
                {{ (row.biddingAssignStatus || '待分配') === '已分配' ? '改派' : '指定立项人' }}
              </ElButton>
              <ElButton link type="primary" @click="openHistory(row as Opportunity)">分配历史</ElButton>
            </template>
          </ElTableColumn>
        </ElTable>
      </div>
    </ElCard>
    <!-- 分配/改派弹窗 -->
    <ElDialog
      v-model="assignVisible"
      :title="isReassign ? '改派立项负责人' : '指定立项负责人'"
      width="520px"
      @closed="resetAssignForm"
    >
      <ElForm ref="assignFormRef" :model="assignForm" :rules="assignRules" label-width="100px">
        <ElFormItem label="商机名称">
          <span>{{ currentRow?.name }}</span>
        </ElFormItem>
        <ElFormItem label="立项负责人" prop="assigneeId">
          <ElSelect
            v-model="assignForm.assigneeId"
            filterable
            placeholder="请选择立项负责人"
            style="width: 100%"
          >
            <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="分配说明">
          <ElInput
            v-model="assignForm.remark"
            type="textarea"
            :rows="3"
            maxlength="500"
            placeholder="请输入分配说明"
          />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="assignVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="assignSubmitting" @click="handleAssign">确定</ElButton>
      </template>
    </ElDialog>

    <!-- 分配历史弹窗 -->
    <ElDialog v-model="historyVisible" title="立项负责人分配历史" width="600px">
      <ElTimeline v-if="historyRecords.length">
        <ElTimelineItem
          v-for="record in historyRecords"
          :key="record.id"
          :timestamp="record.createTime"
          placement="top"
        >
          <div class="history-item">
            <span class="history-owner">分配给：{{ record.assigneeName }}</span>
          </div>
          <div class="history-remark">说明：{{ record.remark || '-' }}</div>
          <div class="history-operator">操作人：{{ record.operator }}</div>
        </ElTimelineItem>
      </ElTimeline>
      <ElEmpty v-else description="暂无分配记录" :image-size="60" />
    </ElDialog>

    <!-- 商机详情抽屉（复用商机管理详情，信息一致） -->
    <OpportunityDetail v-model:open="detailVisible" :opportunity-id="detailId" @refresh="fetchList" />
  </div>
</template>
<script setup lang="ts">
  // 招投标立项分配：已转招投标的商机在此指定/改派立项负责人，分配后生成下属立项待办
  import { ref, reactive, onMounted } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { Search } from '@element-plus/icons-vue'
  import {
    getBiddingAssignList,
    assignBiddingOwner,
    getBiddingAssignHistory,
    type Opportunity,
    type BiddingAssignRecord
  } from '@/api/opportunity'
  import { getUserList } from '@/api/organization'
  import OpportunityDetail from '@/views/opportunity/list/components/OpportunityDetail.vue'

  defineOptions({ name: 'BiddingAssignOwner' })

  const loading = ref(false)
  const tableData = ref<Opportunity[]>([])
  const filterForm = reactive({ name: '', customerName: '', biddingAssignStatus: '' })

  // 立项负责人候选（用户列表）
  const userOptions = ref<Array<{ id: number; name: string }>>([])

  async function loadUsers() {
    try {
      const { data } = await getUserList({ page: 1, pageSize: 100 })
      userOptions.value = (data?.list || []).map((u: any) => ({ id: u.id, name: u.name }))
    } catch {
      userOptions.value = []
    }
  }

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getBiddingAssignList({
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        biddingAssignStatus: filterForm.biddingAssignStatus || undefined
      })
      tableData.value = data || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取待分配商机失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, { name: '', customerName: '', biddingAssignStatus: '' })
    fetchList()
  }
  // 分配/改派弹窗
  const assignVisible = ref(false)
  const assignSubmitting = ref(false)
  const isReassign = ref(false)
  const currentRow = ref<Opportunity | null>(null)
  const assignFormRef = ref<FormInstance>()
  const assignForm = reactive({ assigneeId: undefined as number | undefined, remark: '' })
  const assignRules: FormRules = {
    assigneeId: [{ required: true, message: '请选择立项负责人', trigger: 'change' }]
  }

  function openAssign(row: Opportunity) {
    currentRow.value = row
    isReassign.value = (row.biddingAssignStatus || '待分配') === '已分配'
    assignVisible.value = true
  }

  async function handleAssign() {
    if (!currentRow.value || assignForm.assigneeId === undefined) return
    try {
      await assignFormRef.value?.validate()
      assignSubmitting.value = true
      const assignee = userOptions.value.find((u) => u.id === assignForm.assigneeId)
      await assignBiddingOwner({
        opportunityId: currentRow.value.id,
        assigneeId: assignForm.assigneeId,
        assigneeName: assignee?.name || '',
        remark: assignForm.remark
      })
      ElMessage.success(isReassign.value ? '改派成功' : '分配成功')
      assignVisible.value = false
      fetchList()
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      assignSubmitting.value = false
    }
  }

  function resetAssignForm() {
    assignFormRef.value?.resetFields()
    Object.assign(assignForm, { assigneeId: undefined, remark: '' })
  }

  // 商机详情抽屉
  const detailVisible = ref(false)
  const detailId = ref<number | null>(null)

  function openDetail(row: Opportunity) {
    detailId.value = row.id
    detailVisible.value = true
  }

  // 分配历史弹窗
  const historyVisible = ref(false)
  const historyRecords = ref<BiddingAssignRecord[]>([])

  async function openHistory(row: Opportunity) {
    historyVisible.value = true
    historyRecords.value = []
    try {
      const { data } = await getBiddingAssignHistory(row.id)
      historyRecords.value = data || []
    } catch {
      historyRecords.value = []
    }
  }

  onMounted(() => {
    loadUsers()
    fetchList()
  })
</script>

<style lang="scss" scoped>
  .assign-owner {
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
    }

    .history-item {
      .history-owner {
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
    }

    .history-remark {
      margin: 4px 0;
      color: var(--el-text-color-regular);
    }

    .history-operator {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }
  }
</style>
