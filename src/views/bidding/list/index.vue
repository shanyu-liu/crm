<!-- 招投标列表页面：项目筛选、列表、增删改、详情 -->
<template>
  <div class="bidding-list">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <ElForm :model="filterForm" :inline="true" class="filter-form">
        <ElFormItem label="项目名称">
          <ElInput v-model="filterForm.name" placeholder="输入项目名称" clearable />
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
        <ElButton :icon="Download" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
        <ElButton type="primary" :icon="Plus" @click="handleAdd">新增招投标</ElButton>
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
      </div>

      <div class="table-container">
        <!-- 配置驱动列表：列/顺序/表头/列宽均来自「招投标列表-列表列」编排，实时同步 -->
        <DynamicTable
          menu="bidding"
          sub-page="bidding_list"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :tag-maps="listTagMaps"
          :hidden-codes="hiddenCodes"
          :action-width="310"
          height="100%"
          empty-text="暂无招投标项目数据"
        >
          <!-- name 列：可点跳招投标详情（链接非配置可表达，走列插槽逃生舱） -->
          <template #col:name="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Bidding)">{{
              row.name
            }}</ElButton>
          </template>
          <!-- budget 列：0 也视为空显示「-」（业务特殊逻辑，区别于引擎 amount 的 0→"0"） -->
          <template #col:budget="{ row }">{{
            row.budget ? row.budget.toLocaleString() : '-'
          }}</template>
          <!-- bidDeadline 列：距截止≤3天时橙色高亮 -->
          <template #col:bidDeadline="{ row }">
            <span :class="{ 'warning-text': isDeadlineNear(row.bidDeadline) }">{{
              row.bidDeadline
            }}</span>
          </template>
          <!-- 尾部操作列：详情/调整状态(仅流程态)/操作日志/删除，不参与编排 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Bidding)">详情</ElButton>
            <!-- 调整状态：仅流程态（待审核/已立项/编标中/标书审核中/标书定稿等）显示，结果态经「开标结果」登记变更 -->
            <ElButton
              v-if="canAdjustStatus(row as Bidding)"
              link
              type="warning"
              @click="openStatusDialog(row as Bidding)"
              >调整状态</ElButton
            >
            <ElButton link type="primary" @click="openHistory(row as Bidding)">操作日志</ElButton>
            <ElButton link type="danger" @click="handleDelete(row as Bidding)">删除</ElButton>
          </template>
        </DynamicTable>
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

    <!-- 调整状态弹窗：仅流程态项目可用 -->
    <AdjustStatusDialog v-model:open="statusVisible" :bidding="statusRow" @success="fetchList" />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted, computed } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Search, Plus, Download } from '@element-plus/icons-vue'
  import { getBiddingList, deleteBidding, type Bidding } from '@/api/bidding'
  import { useBiddingExport } from './exportConfig'
  import { getOpportunityDetail } from '@/api/opportunity'
  import BiddingForm from './components/BiddingForm.vue'
  import BiddingDetail from './components/BiddingDetail.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import { useColumnSettings } from '@/composables/useColumnSettings'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'
  import AdjustStatusDialog from './components/AdjustStatusDialog.vue'
  import { STATUS_OPTIONS, statusTagMap, SUBMITTED_STATUSES, type BiddingStatus } from './constants'

  defineOptions({ name: 'BiddingList' })

  // 列显示配置：重要字段默认显示，其余默认隐藏，用户可自行勾选
  const { checkList, reset: resetColumns } = useColumnSettings('bidding-list', [
    { prop: 'id', label: '招投标ID', defaultVisible: true },
    { prop: 'bidUnit', label: '招标单位', defaultVisible: true },
    { prop: 'createType', label: '立项方式', defaultVisible: true },
    { prop: 'status', label: '投标状态', defaultVisible: true },
    { prop: 'projectType', label: '项目类型', defaultVisible: false },
    { prop: 'region', label: '项目所在区域', defaultVisible: false },
    { prop: 'marketOwner', label: '市场负责人', defaultVisible: false },
    { prop: 'budget', label: '项目预算(万元)', defaultVisible: true },
    { prop: 'bidDeadline', label: '投标截止时间', defaultVisible: true },
    { prop: 'openTime', label: '开标时间', defaultVisible: false },
    { prop: 'announceTime', label: '招标公告发布时间', defaultVisible: false },
    { prop: 'industryLine', label: '行业线', defaultVisible: false },
    { prop: 'ownerName', label: '负责人', defaultVisible: true },
    { prop: 'createTime', label: '创建时间', defaultVisible: true },
    { prop: 'updateTime', label: '更新时间', defaultVisible: false }
  ])

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  // tag 列配色映射：投标状态标签沿用页面既有色彩规则，注入 DynamicTable 渲染带色标签
  const listTagMaps = {
    status: statusTagMap
  }

  const loading = ref(false)
  const tableData = ref<Bidding[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    name: '',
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
    budget?: number | null
    /** 从来源商机带出的行业线 */
    industryLine?: string
  }
  const biddingPrefill = ref<BiddingPrefill | null>(null)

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

  // 导出：主体列跟随「招投标详情/基本信息」编排增删，前后固定系统列，配置见 exportConfig.ts；
  // 一对多明细（招标文件/竞对/评审/质疑）各成一个 Sheet，通过项目ID+名称关联主表
  const { exporting, progressText, handleExport, loadExportColumns } = useBiddingExport(filterForm)

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, {
      name: '',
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
        budget: data.budget,
        // 行业线从来源商机带出，招投标表单可再手动调整
        industryLine: data.industryLine || ''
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

  // 调整状态：仅流程态（未进入已投标及之后终态）项目可手动切换，结果态经开标结果登记变更
  // 弹窗提交逻辑在 AdjustStatusDialog 组件内，父组件仅负责按钮显示与打开
  const statusVisible = ref(false)
  const statusRow = ref<Bidding | null>(null)

  /** 是否允许手动调整状态：未进入已投标及之后阶段才可调整 */
  function canAdjustStatus(row: Bidding) {
    return !SUBMITTED_STATUSES.includes(row.status as BiddingStatus)
  }

  function openStatusDialog(row: Bidding) {
    statusRow.value = row
    statusVisible.value = true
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

  onMounted(() => {
    fetchList()
    // 拉取配置驱动的导出主体列（跟随基本信息编排）
    loadExportColumns()
    // 待办跳转携带 opportunityId 时，自动打开商机转化立项表单
    const oppId = Number(route.query.opportunityId)
    if (oppId) openConvertForm(oppId)
    // 支持从线索详情等外部页面携带 detailId 跳转，自动打开对应招投标项目详情
    const detailId = Number(route.query.detailId)
    if (detailId) {
      currentId.value = detailId
      detailVisible.value = true
      // 消费后清除 query，避免刷新页面重复弹出详情
      router.replace({ query: {} })
    }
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
        justify-content: flex-end;
        align-items: center;
        gap: 12px;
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
