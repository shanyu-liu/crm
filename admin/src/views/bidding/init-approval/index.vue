<!-- 招投标立项审批：审批人处理分配给本人的立项审批单（两节点串行），全部审批记录供查询回溯 -->
<template>
  <div class="init-approval">
    <!-- 视图 Tab：待本人审批为默认视图，切换即重置分页重新拉取 -->
    <ElTabs v-model="viewMode" class="view-tabs" @tab-change="handleSearch">
      <ElTabPane label="待本人审批" name="mine" />
      <ElTabPane label="全部审批记录" name="all" />
    </ElTabs>
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="项目编号">
          <ElInput v-model="filterForm.biddingCode" placeholder="输入项目编号" clearable />
        </ElFormItem>
        <ElFormItem label="项目名称">
          <RemoteNameSelect
            v-model="filterForm.biddingName"
            :fetcher="searchBiddingNames"
            placeholder="请选择项目名称"
          />
        </ElFormItem>
        <ElFormItem label="审批状态">
          <ElSelect
            v-model="filterForm.status"
            fit-input-width
            filterable
            placeholder="全部"
            clearable
            style="width: 140px"
          >
            <ElOption v-for="s in APPROVAL_STATUSES" :key="s" :label="s" :value="s" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="提交人">
          <RemotePersonSelect v-model="filterForm.submitterId" placeholder="请选择提交人" />
        </ElFormItem>
        <ElFormItem label="提交时间">
          <ElDatePicker
            v-model="dateRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
          />
        </ElFormItem>
      </FilterBar>
    </ElCard>
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <span>
          <ColumnSettings v-model="checkList" @reset="resetColumns" />
        </span>
      </div>
      <div class="table-container">
        <DynamicTable
          menu="bidding"
          sub-page="bidding_init_approval"
          sub-module="approval_list_column"
          :data="tableData"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          height="100%"
          :empty-text="viewMode === 'mine' ? '暂无待本人审批的立项' : '暂无立项审批记录'"
          :action-width="160"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 项目名称：就地打开招投标项目详情，不跳转列表 -->
          <template #col:biddingName="{ row }">
            <ElButton
              link
              type="primary"
              @click="viewBidding((row as BiddingInitApproval).biddingId)"
              >{{ row.biddingName || '查看项目' }}</ElButton
            >
          </template>
          <!-- 审批状态：已提交 primary / 审批中 warning / 审批通过 success / 已驳回 danger -->
          <template #col:status="{ row }">
            <ApprovalStatusBadge :status="row.status" />
          </template>
          <template #col:currentNode="{ row }">{{ row.currentNode || '-' }}</template>
          <template #col:currentApprover="{ row }">{{ row.currentApprover || '-' }}</template>
          <template #actions="{ row }">
            <ElButton link type="primary" @click="openHandle(row as BiddingInitApproval)">{{
              isMyActiveNode(row as BiddingInitApproval) ? '审批' : '查看'
            }}</ElButton>
            <AuditLogButton
              entity-type="bidding"
              :entity-id="(row as BiddingInitApproval).biddingId"
            />
          </template>
        </DynamicTable>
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
    <!-- 审批处理抽屉：当前节点审批人可作结论，其他人只读查看 -->
    <InitApprovalDrawer
      v-model:open="handleVisible"
      :approval="currentApproval"
      :current-user-id="currentUserId"
      @success="fetchList"
      @view-bidding="viewBidding"
    />
    <!-- 招投标项目详情抽屉：就地查看所属项目 -->
    <BiddingDetail
      v-model:open="biddingDetailVisible"
      :bidding-id="biddingDetailId"
      @refresh="fetchList"
    />
  </div>
</template>
<script setup lang="ts">
  import { ref, reactive, computed, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import { getInitApprovalList, type BiddingInitApproval } from '@/api/biddingInitApproval'
  import FilterBar from '@/components/FilterBar/index.vue'
  import RemoteNameSelect from '@/components/business/RemoteNameSelect/index.vue'
  import RemotePersonSelect from '@/components/business/RemotePersonSelect/index.vue'
  import { searchBiddingNames } from '@/components/business/RemoteNameSelect/sources'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import { useUserStore } from '@/store/modules/user'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import BiddingDetail from '@/views/bidding/list/components/BiddingDetail.vue'
  import InitApprovalDrawer from './components/InitApprovalDrawer.vue'

  defineOptions({ name: 'BiddingInitApproval' })

  /** 审批单状态（不含待提交：草稿尚未生成审批单） */
  const APPROVAL_STATUSES = ['已提交', '审批中', '审批通过', '已驳回']
  const SUPER_ADMIN_ID = 1

  // 当前登录人：判定「待本人审批」与处理权限（真实后端从会话解析，不信任前端）
  const userStore = useUserStore()
  const currentUserId = computed(() => userStore.info.id ?? null)

  const viewMode = ref<'mine' | 'all'>('mine')
  const loading = ref(false)
  const tableData = ref<BiddingInitApproval[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  // 提交人存人员档案编号（D83），未选为 null
  const filterForm = reactive({
    biddingCode: '',
    biddingName: '',
    status: '',
    submitterId: null as number | null
  })
  const dateRange = ref<[string, string] | null>(null)

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('bidding-init-approval')

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    syncColumns(columns, candidateCodes)
  }

  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getInitApprovalList({
        biddingCode: filterForm.biddingCode || undefined,
        biddingName: filterForm.biddingName || undefined,
        status: filterForm.status || undefined,
        submitterId: filterForm.submitterId ?? undefined,
        startTime: dateRange.value?.[0] || undefined,
        endTime: dateRange.value?.[1] || undefined,
        pendingMine: viewMode.value === 'mine' ? 1 : undefined,
        operatorId: currentUserId.value ?? undefined,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取立项审批列表失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, { biddingCode: '', biddingName: '', status: '', submitterId: null })
    dateRange.value = null
    handleSearch()
  }

  function handleSizeChange() {
    pagination.page = 1
    fetchList()
  }

  /** 登录人能否处理本行（决定操作列是「审批」还是「查看」）：当前节点审批人或超级管理员 */
  function isMyActiveNode(row: BiddingInitApproval) {
    if (row.currentApproverId == null) return false
    return row.currentApproverId === currentUserId.value || currentUserId.value === SUPER_ADMIN_ID
  }

  const handleVisible = ref(false)
  const currentApproval = ref<BiddingInitApproval | null>(null)
  const biddingDetailVisible = ref(false)
  const biddingDetailId = ref<number | null>(null)

  function openHandle(row: BiddingInitApproval) {
    currentApproval.value = row
    handleVisible.value = true
  }

  /** 就地打开招投标项目详情 */
  function viewBidding(biddingId: number) {
    biddingDetailId.value = biddingId
    biddingDetailVisible.value = true
  }

  onMounted(fetchList)
</script>
<style lang="scss" scoped>
  @use '@/assets/styles/mixin.scss' as *;

  .init-approval {
    @include listPageLayout;

    /* 视图 Tab：紧贴顶部，去除默认下边距（与其余列表页 Tab 一致） */
    .view-tabs {
      flex-shrink: 0;

      :deep(.el-tabs__header) {
        margin-bottom: 0;
      }
    }

    .table-header {
      display: flex;
      flex-shrink: 0;
      gap: 12px;
      align-items: center;
      justify-content: flex-end;
      margin-bottom: 16px;
    }

    .pagination-wrap {
      display: flex;
      flex-shrink: 0;
      justify-content: flex-end;
      margin-top: 16px;
    }
  }
</style>
