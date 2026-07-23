<!-- 招投标列表页面：项目筛选、列表、增删改、详情、项目合并 -->
<template>
  <div class="bidding-list">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <ElForm :model="filterForm" :inline="true" class="filter-form">
        <ElFormItem label="项目名称">
          <ElInput v-model="filterForm.name" placeholder="输入项目名称" clearable />
        </ElFormItem>
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.customerName" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem label="招标单位">
          <ElInput v-model="filterForm.bidUnit" placeholder="输入招标单位" clearable />
        </ElFormItem>
        <ElFormItem label="负责人">
          <ElInput v-model="filterForm.ownerName" placeholder="输入负责人" clearable />
        </ElFormItem>
        <ElFormItem label="投标状态">
          <ElSelect v-model="filterForm.status" placeholder="请选择" clearable>
            <ElOption
              v-for="s in STATUS_OPTIONS"
              :key="s.value"
              :label="s.label"
              :value="s.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="立项方式">
          <ElSelect v-model="filterForm.createType" placeholder="请选择" clearable>
            <ElOption label="商机转化" value="商机转化" />
            <ElOption label="独立新建" value="独立新建" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="投标截止时间">
          <ElDatePicker
            v-model="filterForm.deadlineRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
          />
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
          <ElButton type="primary" :icon="Plus" @click="handleAdd">新增招投标</ElButton>
          <ElButton plain :icon="Connection" @click="openMerge">项目合并</ElButton>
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
          empty-text="暂无招投标项目数据"
        >
          <ElTableColumn prop="name" label="项目名称" min-width="220" show-overflow-tooltip>
            <template #default="{ row }">
              <ElButton link type="primary" @click="handleViewDetail(row as Bidding)">{{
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
            v-if="isVisible('bidUnit')"
            prop="bidUnit"
            label="招标单位"
            min-width="180"
            show-overflow-tooltip
          />
          <ElTableColumn
            v-if="isVisible('createType')"
            prop="createType"
            label="立项方式"
            width="100"
            align="center"
          />
          <ElTableColumn
            v-if="isVisible('status')"
            prop="status"
            label="投标状态"
            width="100"
            align="center"
          >
            <template #default="{ row }">
              <ElTag :type="statusTagMap[row.status]?.tagType" size="small" disable-transitions>
                {{ statusTagMap[row.status]?.label || row.status }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('budget')"
            prop="budget"
            label="项目预算(万元)"
            width="130"
            align="right"
          >
            <template #default="{ row }">{{
              row.budget ? row.budget.toLocaleString() : '-'
            }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('projectType')"
            prop="projectType"
            label="项目类型"
            width="130"
            align="center"
          >
            <template #default="{ row }">{{ row.projectType || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('region')"
            prop="region"
            label="项目所在区域"
            width="120"
            align="center"
          >
            <template #default="{ row }">{{ row.region || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('customerCategory')"
            prop="customerCategory"
            label="客户大类"
            width="120"
            align="center"
          >
            <template #default="{ row }">{{ row.customerCategory || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('marketOwner')"
            prop="marketOwner"
            label="市场负责人"
            width="110"
            align="center"
          >
            <template #default="{ row }">{{ row.marketOwner || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('bidDeadline')"
            prop="bidDeadline"
            label="投标截止时间"
            width="170"
            align="center"
          >
            <template #default="{ row }">
              <span :class="{ 'warning-text': isDeadlineNear(row.bidDeadline) }">{{
                row.bidDeadline
              }}</span>
            </template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('openTime')"
            prop="openTime"
            label="开标时间"
            width="170"
            align="center"
          >
            <template #default="{ row }">{{ row.openTime || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('announceTime')"
            prop="announceTime"
            label="招标公告发布时间"
            width="150"
            align="center"
          >
            <template #default="{ row }">{{ row.announceTime || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('description')"
            prop="description"
            label="项目描述"
            min-width="180"
            show-overflow-tooltip
          >
            <template #default="{ row }">{{ row.description || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn v-if="isVisible('ownerName')" prop="ownerName" label="负责人" width="110" />
          <ElTableColumn
            v-if="isVisible('createTime')"
            prop="createTime"
            label="创建时间"
            width="160"
            align="center"
          />
          <ElTableColumn
            v-if="isVisible('updateTime')"
            prop="updateTime"
            label="更新时间"
            width="160"
            align="center"
          />
          <ElTableColumn
            label="操作"
            width="240"
            align="center"
            fixed="right"
            :resizable="false"
          >
            <template #default="{ row }">
              <ElButton link type="primary" @click="handleViewDetail(row as Bidding)"
                >详情</ElButton
              >
              <ElButton link type="primary" @click="openHistory(row as Bidding)"
                >操作日志</ElButton
              >
              <ElButton link type="danger" @click="handleDelete(row as Bidding)">删除</ElButton>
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

    <!-- 新增弹窗（商机转化立项时携带预填数据） -->
    <BiddingForm
      v-model:open="formVisible"
      :prefill="biddingPrefill"
      @success="handleFormSuccess"
      @closed="handleFormClosed"
    />
    <!-- 详情抽屉 -->
    <BiddingDetail v-model:open="detailVisible" :bidding-id="currentId" @refresh="fetchList" />

    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="bidding"
      :entity-id="historyId"
    />

    <!-- 项目合并弹窗 -->
    <ElDialog v-model="mergeVisible" title="项目合并" width="560px" @closed="resetMerge">
      <ElForm label-width="100px">
        <ElFormItem label="主项目">
          <ElSelect
            v-model="mergeMainId"
            filterable
            placeholder="选择保留的主项目"
            style="width: 100%"
          >
            <ElOption v-for="b in mergeCandidates" :key="b.id" :label="b.name" :value="b.id" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="待合并项目">
          <ElSelect
            v-model="mergeTargetIds"
            multiple
            filterable
            placeholder="选择合并到主项目的项目"
            style="width: 100%"
          >
            <ElOption
              v-for="b in mergeCandidates"
              :key="b.id"
              :label="b.name"
              :value="b.id"
              :disabled="b.id === mergeMainId"
            />
          </ElSelect>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="mergeVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="mergeLoading" @click="handleMerge">确定</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Search, Plus, Connection } from '@element-plus/icons-vue'
  import { getBiddingList, deleteBidding, mergeBiddings, type Bidding } from '@/api/bidding'
  import { getOpportunityDetail } from '@/api/opportunity'
  import BiddingForm from './components/BiddingForm.vue'
  import BiddingDetail from './components/BiddingDetail.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useColumnSettings } from '@/composables/useColumnSettings'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'
  import { STATUS_OPTIONS, statusTagMap } from './constants'

  defineOptions({ name: 'BiddingList' })

  // 列显示配置：重要字段默认显示，其余默认隐藏，用户可自行勾选
  const { checkList, isVisible, reset: resetColumns } = useColumnSettings('bidding-list', [
    { prop: 'customerName', label: '客户名称', defaultVisible: true },
    { prop: 'bidUnit', label: '招标单位', defaultVisible: true },
    { prop: 'createType', label: '立项方式', defaultVisible: true },
    { prop: 'status', label: '投标状态', defaultVisible: true },
    { prop: 'projectType', label: '项目类型', defaultVisible: false },
    { prop: 'region', label: '项目所在区域', defaultVisible: false },
    { prop: 'customerCategory', label: '客户大类', defaultVisible: false },
    { prop: 'marketOwner', label: '市场负责人', defaultVisible: false },
    { prop: 'budget', label: '项目预算(万元)', defaultVisible: true },
    { prop: 'bidDeadline', label: '投标截止时间', defaultVisible: true },
    { prop: 'openTime', label: '开标时间', defaultVisible: false },
    { prop: 'announceTime', label: '招标公告发布时间', defaultVisible: false },
    { prop: 'description', label: '项目描述', defaultVisible: false },
    { prop: 'ownerName', label: '负责人', defaultVisible: true },
    { prop: 'createTime', label: '创建时间', defaultVisible: true },
    { prop: 'updateTime', label: '更新时间', defaultVisible: false }
  ])

  const loading = ref(false)
  const tableData = ref<Bidding[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    name: '',
    customerName: '',
    bidUnit: '',
    ownerName: '',
    status: undefined as string | undefined,
    createType: '',
    deadlineRange: undefined as [string, string] | undefined
  })

  const route = useRoute()
  const router = useRouter()
  const formVisible = ref(false)
  const detailVisible = ref(false)
  const currentId = ref<number | null>(null)
  // 商机转化立项预填数据：由待办跳转携带 opportunityId 时加载
  interface BiddingPrefill {
    opportunityId: number
    name?: string
    customerId?: number | null
    customerName?: string
    budget?: number | null
    description?: string
  }
  const biddingPrefill = ref<BiddingPrefill | null>(null)

  // 项目合并
  const mergeVisible = ref(false)
  const mergeLoading = ref(false)
  const mergeCandidates = ref<Bidding[]>([])
  const mergeMainId = ref<number | undefined>(undefined)
  const mergeTargetIds = ref<number[]>([])

  /** 判断距投标截止时间是否≤3天 */
  function isDeadlineNear(deadline: string) {
    if (!deadline) return false
    const diff = new Date(deadline).getTime() - Date.now()
    return diff > 0 && diff <= 3 * 24 * 3600 * 1000
  }

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getBiddingList({
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        bidUnit: filterForm.bidUnit || undefined,
        ownerName: filterForm.ownerName || undefined,
        status: filterForm.status,
        createType: filterForm.createType || undefined,
        bidDeadlineStart: filterForm.deadlineRange?.[0] || undefined,
        bidDeadlineEnd: filterForm.deadlineRange?.[1] || undefined,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取招投标项目失败')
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
      name: '',
      customerName: '',
      bidUnit: '',
      ownerName: '',
      status: undefined,
      createType: '',
      deadlineRange: undefined
    })
    handleSearch()
  }

  function handleAdd() {
    // 手动新增：清空预填，走独立新建
    biddingPrefill.value = null
    formVisible.value = true
  }

  /**
   * 从商机转化立项：按 opportunityId 拉取商机详情，预填新建表单并打开弹窗
   * @param opportunityId 来源商机 ID（由待办跳转 query 携带）
   */
  async function openConvertForm(opportunityId: number) {
    // 注意：此处仅原型 mock 直接信任 URL query 的 opportunityId。真实后端 POST /admin/crm/bidding/add
    // （携带 opportunityId 时）必须从会话/Token 校验当前登录人是否为该商机的立项负责人，防止越权代建。
    try {
      const { data } = await getOpportunityDetail(opportunityId)
      if (!data) {
        ElMessage.error('来源商机不存在')
        return
      }
      biddingPrefill.value = {
        opportunityId,
        name: data.name,
        customerId: data.customerId,
        customerName: data.customerName,
        budget: data.budget,
        description: data.description || ''
      }
      formVisible.value = true
    } catch (error: any) {
      ElMessage.error(error.message || '加载来源商机失败')
    }
  }

  /** 新建成功后刷新列表 */
  function handleFormSuccess() {
    fetchList()
  }

  /** 弹窗关闭后（无论提交或取消）清除商机转化立项的预填与 URL query，避免刷新重复弹出 */
  function handleFormClosed() {
    if (biddingPrefill.value) {
      biddingPrefill.value = null
      if (route.query.opportunityId) router.replace({ query: {} })
    }
  }

  function handleViewDetail(row: Bidding) {
    currentId.value = row.id
    detailVisible.value = true
  }

  // 操作日志抽屉
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)
  function openHistory(row: Bidding) {
    historyId.value = row.id
    historyVisible.value = true
  }

  async function handleDelete(row: Bidding) {
    try {
      await ElMessageBox.confirm(`确定删除招投标项目"${row.name}"吗？删除后将无法恢复`, '提示', {
        type: 'warning'
      })
      await deleteBidding(row.id)
      ElMessage.success('删除成功')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  async function openMerge() {
    mergeVisible.value = true
    const { data } = await getBiddingList({ page: 1, pageSize: 100 })
    mergeCandidates.value = data?.list || []
  }

  async function handleMerge() {
    if (!mergeMainId.value || !mergeTargetIds.value.length) {
      ElMessage.warning('请选择主项目和待合并项目')
      return
    }
    try {
      mergeLoading.value = true
      const { data } = await mergeBiddings(mergeMainId.value, mergeTargetIds.value)
      ElMessage.success(`项目合并成功，共合并${data?.count ?? mergeTargetIds.value.length}条数据`)
      mergeVisible.value = false
      fetchList()
    } catch (error: any) {
      ElMessage.error(error.message || '合并失败')
    } finally {
      mergeLoading.value = false
    }
  }

  function resetMerge() {
    mergeMainId.value = undefined
    mergeTargetIds.value = []
  }

  onMounted(() => {
    fetchList()
    // 待办跳转携带 opportunityId 时，自动打开商机转化立项表单
    const oppId = Number(route.query.opportunityId)
    if (oppId) openConvertForm(oppId)
  })
</script>

<style lang="scss" scoped>
  .bidding-list {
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
          gap: 12px;
        }
      }

      .table-container {
        flex: 1;
        overflow: hidden;
      }

      .warning-text {
        color: var(--el-color-warning);
        font-weight: 600;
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
