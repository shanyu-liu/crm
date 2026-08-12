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
      <div class="table-header">
        <ElButton :icon="Document" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列由「立项分配/列表列」编排决定；分配状态默认值+条件色标签走插槽 -->
        <DynamicTable
          menu="bidding"
          sub-page="bidding_assign"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          height="100%"
          empty-text="暂无待分配的商机转招投标记录"
          :action-width="250"
        >
          <!-- 分配状态：默认「待分配」，已分配 success / 待分配 warning -->
          <template #col:biddingAssignStatus="{ row }">
            <ElTag
              :type="(row.biddingAssignStatus || '待分配') === '已分配' ? 'success' : 'warning'"
              size="small"
              disable-transitions
            >
              {{ row.biddingAssignStatus || '待分配' }}
            </ElTag>
          </template>
          <!-- 操作列 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="openDetail(row as Opportunity)">查看详情</ElButton>
            <ElButton link type="primary" @click="openAssign(row as Opportunity)">
              {{ (row.biddingAssignStatus || '待分配') === '已分配' ? '改派' : '指定立项人' }}
            </ElButton>
            <ElButton link type="primary" @click="openHistory(row as Opportunity)">分配历史</ElButton>
          </template>
        </DynamicTable>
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
  import { Search, Document } from '@element-plus/icons-vue'
  import {
    getBiddingAssignList,
    assignBiddingOwner,
    getBiddingAssignHistory,
    stageTagMap,
    sourceMap,
    leadLevelTagMap,
    mapMultiLabels,
    formatRegionsText,
    invalidReasonMap,
    assignStatusMap,
    BUSINESS_TYPE_OPTIONS,
    type Opportunity,
    type BiddingAssignRecord
  } from '@/api/opportunity'
  import { getUserList } from '@/api/organization'
  import OpportunityDetail from '@/views/opportunity/list/components/OpportunityDetail.vue'
  import { useExcelExport } from '@/composables/useExcelExport'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'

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

  // 导出主表列：补全 Opportunity 全部字段（枚举/多选转中文），该接口直接返回全量数组
  const exportColumns = [
    { prop: 'id', label: '商机ID' },
    { prop: 'name', label: '商机名称' },
    { prop: 'customerName', label: '客户单位' },
    { prop: 'contactName', label: '联系人姓名' },
    { prop: 'contactPhone', label: '联系人电话' },
    { prop: 'contactAddress', label: '联系地址' },
    { prop: 'businessRegion', label: '业务区域' },
    { prop: 'industryLine', label: '所属行业线' },
    {
      prop: 'stage',
      label: '商机状态',
      formatter: (v: unknown) => stageTagMap[v as number]?.label || '-'
    },
    {
      prop: 'source',
      label: '线索来源渠道',
      formatter: (v: unknown) => sourceMap[v as number] || '-'
    },
    {
      prop: 'leadLevel',
      label: '线索等级',
      formatter: (v: unknown) => leadLevelTagMap[v as string]?.label || '-'
    },
    {
      prop: 'businessTypes',
      label: '项目类型',
      formatter: (_v: unknown, row: Record<string, unknown>) =>
        mapMultiLabels(BUSINESS_TYPE_OPTIONS, row.businessTypes as number[]) || '-'
    },
    { prop: 'budget', label: '商机金额(万元)' },
    { prop: 'leadObtainDate', label: '线索获取日期' },
    {
      prop: 'businessRegions',
      label: '项目服务/施工地点',
      formatter: (_v: unknown, row: Record<string, unknown>) =>
        formatRegionsText(row as Partial<Opportunity>)
    },
    { prop: 'relatedTenderUrl', label: '关联招标公示' },
    { prop: 'ownerName', label: '招投标负责人', formatter: (v: unknown) => (v as string) || '公海池' },
    { prop: 'deptName', label: '分配部门' },
    { prop: 'creatorName', label: '创建人' },
    {
      prop: 'assignStatus',
      label: '分配状态',
      formatter: (v: unknown) => assignStatusMap[v as number]?.label || '-'
    },
    { prop: 'biddingAssigneeName', label: '立项负责人' },
    {
      prop: 'biddingAssignStatus',
      label: '立项分配状态',
      formatter: (v: unknown) => (v as string) || '待分配'
    },
    {
      prop: 'invalidReason',
      label: '无效原因',
      formatter: (v: unknown) => (v == null ? '' : invalidReasonMap[v as number] || '-')
    },
    { prop: 'invalidReasonDesc', label: '无效原因说明' },
    { prop: 'crawlerPlatform', label: '爬取平台' },
    { prop: 'crawlerKeywords', label: '爬取关键词' },
    { prop: 'nextFollowTime', label: '下次跟进' },
    { prop: 'createTime', label: '创建时间' },
    { prop: 'updateTime', label: '更新时间' }
  ]
  // 立项分配历史明细的主记录关联列：商机ID + 商机名称
  const assignParentColumns = [
    { prop: 'id', label: '商机ID' },
    { prop: 'name', label: '商机名称' }
  ]
  const { exporting, progressText, handleExport } = useExcelExport<Opportunity>({
    fetchAll: async () => {
      const { data } = await getBiddingAssignList({
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        biddingAssignStatus: filterForm.biddingAssignStatus || undefined
      })
      return data || []
    },
    columns: exportColumns,
    fileName: '招投标立项分配',
    mainSheetName: '立项分配',
    detailSheets: [
      {
        name: '立项分配历史',
        fetch: async (row) => {
          const { data } = await getBiddingAssignHistory(row.id)
          return (data || []) as unknown as Record<string, unknown>[]
        },
        parentColumns: assignParentColumns,
        columns: [
          { prop: 'assigneeName', label: '立项负责人' },
          { prop: 'remark', label: '分配说明' },
          { prop: 'operator', label: '操作人' },
          { prop: 'createTime', label: '分配时间' }
        ]
      }
    ]
  })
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

      .table-header {
        flex-shrink: 0;
        margin-bottom: 16px;
        display: flex;
        justify-content: flex-end;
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
