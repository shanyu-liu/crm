<!-- 待分配商机页面：展示指派给当前登录人待其二次分配的商机，支持单条/批量分配 -->
<template>
  <div class="pending-assign">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <ElForm
        :model="filterForm"
        :inline="true"
        class="filter-form annot-pending-assign-filter-main"
      >
        <ElFormItem label="商机名称">
          <ElInput v-model="filterForm.name" placeholder="输入商机名称" clearable />
        </ElFormItem>
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.customerName" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem label="创建人">
          <ElSelect v-model="filterForm.creatorId" placeholder="请选择" filterable clearable>
            <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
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
        <div class="header-left">
          <ElButton
            type="primary"
            :icon="Promotion"
            :disabled="selectedRows.length === 0"
            class="annot-pending-assign-action-batch-assign"
            @click="handleBatchAssign"
          >
            批量分配
          </ElButton>
          <span class="selected-tip">已选 {{ selectedRows.length }} 项</span>
        </div>
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
      </div>

      <div class="table-container">
        <ElTable
          v-loading="loading"
          :data="tableData"
          border
          stripe
          height="100%"
          style="width: 100%"
          empty-text="暂无待分配商机"
          class="annot-pending-assign-field-list"
          @selection-change="handleSelectionChange"
        >
          <ElTableColumn type="selection" width="50" />
          <ElTableColumn prop="name" label="商机名称" min-width="220" show-overflow-tooltip>
            <template #default="{ row }">
              <ElButton link type="primary" @click="handleViewDetail(row as Opportunity)">{{
                row.name
              }}</ElButton>
            </template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('customerName')"
            prop="customerName"
            label="客户名称"
            min-width="180"
            show-overflow-tooltip
          />
          <ElTableColumn
            v-if="isVisible('stage')"
            prop="stage"
            label="商机状态"
            width="100"
            align="center"
          >
            <template #default="{ row }">
              <ElTag :type="stageTagMap[row.stage]?.tagType" size="small" disable-transitions>
                {{ stageTagMap[row.stage]?.label }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('source')"
            prop="source"
            label="商机来源"
            width="110"
            align="center"
          >
            <template #default="{ row }">{{ sourceMap[row.source] || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('projectType')"
            prop="projectType"
            label="项目性质"
            width="100"
            align="center"
          >
            <template #default="{ row }">{{ projectTypeMap[row.projectType] || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('budget')"
            prop="budget"
            label="预算(万元)"
            width="110"
            align="right"
          >
            <template #default="{ row }">{{ row.budget?.toLocaleString() ?? '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('projectCycle')"
            prop="projectCycle"
            label="项目周期"
            width="100"
            align="center"
          >
            <template #default="{ row }">{{
              row.projectCycle ? row.projectCycle + ' 个月' : '-'
            }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('expectedCloseDate')"
            prop="expectedCloseDate"
            label="预计签约时间"
            width="120"
            align="center"
          />
          <ElTableColumn v-if="isVisible('ownerName')" prop="ownerName" label="负责人" width="110">
            <template #default="{ row }">{{ row.ownerName || '公海池' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('creatorName')"
            prop="creatorName"
            label="创建人"
            width="110"
          >
            <template #default="{ row }">{{ row.creatorName || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('nextFollowTime')"
            prop="nextFollowTime"
            label="下次跟进"
            width="160"
            align="center"
          >
            <template #default="{ row }">
              <span :class="{ 'overdue-text': isOverdue(row.nextFollowTime) }">
                {{ row.nextFollowTime || '-' }}
              </span>
            </template>
          </ElTableColumn>
          <ElTableColumn label="操作" width="140" align="center" fixed="right">
            <template #default="{ row }">
              <span class="annot-pending-assign-action-row-ops">
                <ElButton link type="primary" @click="handleViewDetail(row as Opportunity)"
                  >详情</ElButton
                >
                <ElButton link type="primary" @click="handleAssign(row as Opportunity)"
                  >分配</ElButton
                >
              </span>
            </template>
          </ElTableColumn>
        </ElTable>
      </div>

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
    </ElCard>

    <!-- 分配弹窗 -->
    <AssignDialog
      v-model:open="assignVisible"
      :ids="assignIds"
      :first-name="assignFirstName"
      :user-options="userOptions"
      @success="handleAssignSuccess"
    />
    <!-- 详情抽屉：仅基本信息+编辑+操作日志，不含成本测算与跟进记录 -->
    <PendingAssignDetailDrawer
      v-model:open="detailVisible"
      :opportunity-id="currentId"
      @refresh="fetchList"
    />
  </div>
</template>
<script setup lang="ts">
  import { ref, reactive, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Search, Promotion } from '@element-plus/icons-vue'
  import {
    getPendingAssignList,
    sourceMap,
    stageTagMap,
    projectTypeMap,
    type Opportunity
  } from '@/api/opportunity'
  import { getUserList } from '@/api/organization'
  import { useUserStore } from '@/store/modules/user'
  import AssignDialog from './components/AssignDialog.vue'
  import PendingAssignDetailDrawer from './components/PendingAssignDetailDrawer.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useColumnSettings } from '@/composables/useColumnSettings'

  defineOptions({ name: 'OpportunityPendingAssign' })

  interface UserOption {
    id: number
    name: string
  }

  const userStore = useUserStore()

  // 列显示配置：与商机列表保持一致（重要字段默认显示，其余默认隐藏）
  const {
    checkList,
    isVisible,
    reset: resetColumns
  } = useColumnSettings('opportunity-pending-assign', [
    { prop: 'customerName', label: '客户名称', defaultVisible: true },
    { prop: 'stage', label: '商机状态', defaultVisible: true },
    { prop: 'source', label: '商机来源', defaultVisible: true },
    { prop: 'projectType', label: '项目性质', defaultVisible: false },
    { prop: 'budget', label: '预算(万元)', defaultVisible: true },
    { prop: 'projectCycle', label: '项目周期', defaultVisible: false },
    { prop: 'expectedCloseDate', label: '预计签约时间', defaultVisible: true },
    { prop: 'ownerName', label: '负责人', defaultVisible: true },
    { prop: 'creatorName', label: '创建人', defaultVisible: true },
    { prop: 'nextFollowTime', label: '下次跟进', defaultVisible: true }
  ])

  const loading = ref(false)
  const tableData = ref<Opportunity[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    name: '',
    customerName: '',
    creatorId: undefined as number | undefined
  })

  const userOptions = ref<UserOption[]>([])
  const selectedRows = ref<Opportunity[]>([])

  // 分配弹窗状态
  const assignVisible = ref(false)
  const assignIds = ref<number[]>([])
  const assignFirstName = ref('')

  // 详情抽屉状态
  const detailVisible = ref(false)
  const currentId = ref<number | null>(null)

  /** 打开商机详情抽屉 */
  function handleViewDetail(row: Opportunity) {
    currentId.value = row.id
    detailVisible.value = true
  }

  /** 判断下次跟进时间是否逾期 */
  function isOverdue(time: string | null) {
    return !!time && new Date(time).getTime() < Date.now()
  }

  /** 加载可分配的负责人选项 */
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
      const { data } = await getPendingAssignList({
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        creatorId: filterForm.creatorId,
        // 按当前登录人过滤：仅看指派给自己待处理的商机
        currentUserId: userStore.getUserInfo.id ?? undefined,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取待分配商机失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, { name: '', customerName: '', creatorId: undefined })
    handleSearch()
  }

  /** 表格多选变化 */
  function handleSelectionChange(rows: Opportunity[]) {
    selectedRows.value = rows
  }

  /** 单条分配 */
  function handleAssign(row: Opportunity) {
    assignIds.value = [row.id]
    assignFirstName.value = row.name
    assignVisible.value = true
  }

  /** 批量分配 */
  function handleBatchAssign() {
    if (selectedRows.value.length === 0) {
      ElMessage.warning('请先选择要分配的商机')
      return
    }
    assignIds.value = selectedRows.value.map((r) => r.id)
    assignFirstName.value = selectedRows.value[0]?.name || ''
    assignVisible.value = true
  }

  /** 分配成功后刷新列表 */
  function handleAssignSuccess() {
    fetchList()
  }

  onMounted(() => {
    loadUsers()
    fetchList()
  })
</script>

<style lang="scss" scoped>
  .pending-assign {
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
        justify-content: space-between;
        align-items: center;

        .header-left {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .selected-tip {
          font-size: 13px;
          color: var(--el-text-color-secondary);
        }
      }

      .overdue-text {
        color: var(--el-color-danger);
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
