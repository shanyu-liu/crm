<!-- 招投标待立项页面：招投标专员的专属工作台，展示分配给本人待创建项目的立项任务，可就地创建招投标项目 -->
<template>
  <div class="pending-init">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="商机编号">
          <ElInput v-model="filterForm.code" placeholder="输入商机编号" clearable />
        </ElFormItem>
        <ElFormItem label="商机名称">
          <RemoteNameSelect
            v-model="filterForm.name"
            :fetcher="searchPendingInitOpportunityNames"
            placeholder="请选择商机名称"
          />
        </ElFormItem>
        <ElFormItem label="所属客户">
          <CustomerNameSelect v-model="filterForm.customerName" />
        </ElFormItem>
        <ElFormItem label="立项分配状态">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.biddingAssignStatus"
            placeholder="全部"
            clearable
            style="width: 140px"
          >
            <ElOption label="已分配" value="已分配" />
            <ElOption label="已立项" value="已立项" />
          </ElSelect>
        </ElFormItem>
      </FilterBar>
    </ElCard>
    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <!-- 工具栏按钮按 bidding:pending-init:* 按钮权限显隐 -->
        <ElButton
          v-if="hasAuth('bidding:pending-init:export')"
          :icon="Document"
          :loading="exporting"
          @click="handleExport"
          >{{ exporting && progressText ? progressText : '导出 Excel' }}</ElButton
        >
        <span v-if="hasAuth('bidding:pending-init:field-config')">
          <ColumnSettings v-model="checkList" @reset="resetColumns" />
        </span>
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列复用「招投标/立项分配/列表列」编排位置，与立项分配页数据同源 -->
        <DynamicTable
          menu="bidding"
          sub-page="bidding_assign"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :tag-maps="listTagMaps"
          :hidden-codes="hiddenCodes"
          height="100%"
          empty-text="暂无待立项的立项任务"
          :action-width="280"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 商机名称：有详情权限时点击打开与商机管理页一致的详情抽屉，否则纯文本 -->
          <template #col:name="{ row }">
            <ElButton v-if="canDetail" link type="primary" @click="openDetail(row as Opportunity)">
              {{ row.name || '-' }}
            </ElButton>
            <span v-else>{{ row.name || '-' }}</span>
          </template>
          <!-- 立项状态：已分配 warning（待创建项目）/ 已立项 success（已创建项目） -->
          <template #col:biddingAssignStatus="{ row }">
            <ElTag
              :type="row.biddingAssignStatus === '已立项' ? 'success' : 'warning'"
              size="small"
              disable-transitions
            >
              {{ row.biddingAssignStatus || '已分配' }}
            </ElTag>
          </template>
          <!-- 立项名称：已立项行显示可点击项目名，点击就地弹出该项目详情抽屉；未立项显示 - -->
          <template #col:biddingName="{ row }">
            <ElButton
              v-if="row.biddingId != null && canDetail"
              link
              type="primary"
              @click="viewBidding(row as Opportunity)"
              >{{ row.biddingName || '查看项目' }}</ElButton
            >
            <span v-else-if="row.biddingId != null">{{ row.biddingName || '-' }}</span>
            <span v-else>-</span>
          </template>
          <!-- 候选列「商机来源」（数据键 source）：码值转中文名 -->
          <template #col:source="{ row }">{{ sourceMap[row.source as number] || '-' }}</template>
          <!-- 候选列「项目类型」：多值枚举拼接为中文名 -->
          <template #col:businessTypes="{ row }">{{
            mapMultiLabels(BUSINESS_TYPE_OPTIONS, row.businessTypes as number[])
          }}</template>
          <!-- 候选列「项目服务/施工地点」：无同名数据键，从支撑型/紧密型两组地点派生 -->
          <template #col:businessRegions="{ row }">{{
            formatRegionsText(row as Opportunity)
          }}</template>
          <!-- 候选列「招投标项目」：显示关联招投标项目名称，可打开项目详情；不显示招标公示链接 -->
          <template #col:relatedTenderUrl="{ row }">
            <ElButton
              v-if="row.biddingId != null && canDetail"
              link
              type="primary"
              @click="viewBidding(row as Opportunity)"
              >{{ row.biddingName || '查看项目' }}</ElButton
            >
            <span v-else-if="row.biddingId != null">{{ row.biddingName || '-' }}</span>
            <span v-else>-</span>
          </template>
          <!-- 操作列：已分配且无草稿→创建项目 / 已分配且有草稿→继续编辑项目 / 已立项→查看项目；操作日志全态可看 -->
          <!-- 按 bidding:pending-init:* 逐项显隐；三种状态互斥，各自独立判断，避免无权限时落入 v-else 分支 -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton v-if="canDetail" link type="primary" @click="openDetail(row as Opportunity)"
              >详情</ElButton
            >
            <ElButton
              v-if="canAdd && row.biddingAssignStatus !== '已立项' && row.biddingId == null"
              link
              type="primary"
              @click="openCreate(row as Opportunity)"
              >创建招投标项目</ElButton
            >
            <!-- 已保存草稿未提交立项审批：打开该草稿项目，在详情里编辑并提交 -->
            <ElButton
              v-if="canDetail && row.biddingAssignStatus !== '已立项' && row.biddingId != null"
              link
              type="primary"
              @click="viewBidding(row as Opportunity)"
              >继续编辑项目</ElButton
            >
            <ElButton
              v-if="canDetail && row.biddingAssignStatus === '已立项'"
              link
              type="primary"
              @click="viewBidding(row as Opportunity)"
              >查看项目</ElButton
            >
            <AuditLogButton
              v-if="hasAuth('bidding:pending-init:audit-log')"
              entity-type="opportunity"
              :entity-id="(row as Opportunity).id"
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
    <!-- 创建招投标项目弹窗：携来源商机预填，提交后商机回写「已立项」并保留在本列表 -->
    <BiddingForm
      v-model:open="createVisible"
      :prefill="biddingPrefill"
      @success="handleCreateSuccess"
      @closed="handleCreateClosed"
    />

    <!-- 商机详情抽屉（复用商机管理详情，信息一致） -->
    <OpportunityDetail
      v-model:open="detailVisible"
      :opportunity-id="detailId"
      @refresh="fetchList"
    />

    <!-- 招投标项目详情抽屉：已立项行就地查看转化出的项目，不跳转招投标列表 -->
    <BiddingDetail
      v-model:open="biddingDetailVisible"
      :bidding-id="biddingDetailId"
      @refresh="fetchList"
    />
  </div>
</template>
<script setup lang="ts">
  // 招投标待立项：招投标专员查看分配给本人（已分配态）的立项任务，就地创建招投标项目
  import { ref, reactive, onMounted, computed } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Document } from '@element-plus/icons-vue'
  import {
    getBiddingPendingInitList,
    getBiddingAssignHistory,
    stageTagMap,
    leadLevelTagMap,
    assignStatusMap,
    sourceMap,
    mapMultiLabels,
    formatRegionsText,
    BUSINESS_TYPE_OPTIONS,
    type Opportunity
  } from '@/api/opportunity'
  import FilterBar from '@/components/FilterBar/index.vue'
  import { useAuth } from '@/composables/useAuth'
  import CustomerNameSelect from '@/components/business/CustomerNameSelect/index.vue'
  import RemoteNameSelect from '@/components/business/RemoteNameSelect/index.vue'
  import { searchPendingInitOpportunityNames } from '@/components/business/RemoteNameSelect/sources'
  import { fetchAllPages } from '@/utils/http/pagination'
  import OpportunityDetail from '@/views/opportunity/list/components/OpportunityDetail.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import BiddingForm from '@/views/bidding/list/components/BiddingForm.vue'
  import BiddingDetail from '@/views/bidding/list/components/BiddingDetail.vue'
  import {
    buildBiddingPrefill,
    type BiddingPrefillPayload
  } from '@/views/bidding/shared/biddingPrefill'
  import {
    buildAssignExportFormatters,
    assignParentColumns
  } from '@/views/bidding/shared/assignExportColumns'
  import { useExcelExport } from '@/composables/useExcelExport'
  import { listToExportColumns } from '@/components/DynamicForm/exportColumns'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'

  defineOptions({ name: 'BiddingPendingInit' })

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（复用立项分配位置）
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('bidding-pending-init')

  // 列表已加载的列（含候选列）：导出列由此派生，与列表字段/顺序一致
  const listColumns = ref<PlacementFieldItem[]>([])

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  // tag 列配色映射：三项均为候选列（本位置未编排，由「字段配置」勾出），无映射会显示码值
  const listTagMaps = {
    stage: stageTagMap,
    leadLevel: leadLevelTagMap,
    assignStatus: assignStatusMap
  }

  const loading = ref(false)
  const tableData = ref<Opportunity[]>([])
  const filterForm = reactive({ code: '', name: '', customerName: '', biddingAssignStatus: '' })

  // 按钮权限：超管恒有全部权限，其余按登录人角色授权的 bidding:pending-init:* 判定
  const { hasAuth } = useAuth()
  // 详情覆盖商机详情、「继续编辑项目」「查看项目」与项目名称链接；打开后的招投标详情内部按 bidding:list:* 判定
  const canDetail = computed(() => hasAuth('bidding:pending-init:detail'))
  // 创建招投标项目
  const canAdd = computed(() => hasAuth('bidding:pending-init:add'))

  /** 行内是否至少有一个按钮有权限；全无时不提供操作列插槽，整列隐藏 */
  const hasAnyRowAction = computed(() =>
    ['detail', 'add', 'audit-log'].some((a) => hasAuth(`bidding:pending-init:${a}`))
  )

  // 统一构造查询入参，供列表与导出共用；只看本人任务由服务端按登录会话过滤，不传当前人
  function buildQuery() {
    return {
      code: filterForm.code || undefined,
      name: filterForm.name || undefined,
      customerName: filterForm.customerName || undefined,
      biddingAssignStatus: filterForm.biddingAssignStatus || undefined
    }
  }

  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getBiddingPendingInitList({
        ...buildQuery(),
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      const list = data?.list || []
      const total = data?.pagination?.total || 0
      // 筛选后把末页数据处理完（分配/立项后不再满足筛选），当前页会越界成空页：回退到最后一页重新拉取
      const lastPage = Math.max(1, Math.ceil(total / pagination.pageSize))
      if (list.length === 0 && pagination.page > lastPage) {
        pagination.page = lastPage
        await fetchList()
        return
      }
      tableData.value = list
      pagination.total = total
    } catch (error: any) {
      ElMessage.error(error.message || '获取待立项任务失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, { code: '', name: '', customerName: '', biddingAssignStatus: '' })
    handleSearch()
  }

  function handleSizeChange() {
    pagination.page = 1
    fetchList()
  }

  // 导出：主表列 = 列表当前显示的列（formatter 对齐本页插槽，空状态兜底「已分配」）；接口分页，按当前筛选翻页拉全量
  const exportFormatters = buildAssignExportFormatters('已分配')
  const { exporting, progressText, handleExport } = useExcelExport<Opportunity>({
    fetchAll: () => fetchAllPages((p) => getBiddingPendingInitList({ ...buildQuery(), ...p })),
    columns: () =>
      listToExportColumns(listColumns.value, hiddenCodes.value, exportFormatters, listTagMaps),
    fileName: '招投标待立项',
    mainSheetName: '待立项',
    detailSheets: [
      {
        name: '立项分配说明',
        fetch: async (row) => {
          const { data } = await getBiddingAssignHistory(row.id)
          return (data || []) as unknown as Record<string, unknown>[]
        },
        parentColumns: assignParentColumns,
        columns: [
          { prop: 'assigneeName', label: '投标负责人' },
          { prop: 'remark', label: '分配说明' },
          { prop: 'operator', label: '操作人' },
          { prop: 'createTime', label: '分配时间' }
        ]
      }
    ]
  })

  // 创建招投标项目：打开预填表单（携来源商机 ID/名称/金额/行业线）
  const createVisible = ref(false)
  const biddingPrefill = ref<BiddingPrefillPayload | null>(null)

  function openCreate(row: Opportunity) {
    // 预填含续标推导：商机由「合同到期」线索转来时自动带出原合同（见 buildBiddingPrefill）
    biddingPrefill.value = buildBiddingPrefill(row)
    createVisible.value = true
  }

  /** 创建成功：商机关联项目 ID；提交立项审批的转为「已立项」，仅保存草稿的保持「已分配」并显示「继续编辑项目」 */
  function handleCreateSuccess() {
    fetchList()
  }

  /** 弹窗关闭后清除预填，避免下次误带旧数据 */
  function handleCreateClosed() {
    biddingPrefill.value = null
  }

  // 商机详情抽屉
  const detailVisible = ref(false)
  const detailId = ref<number | null>(null)

  function openDetail(row: Opportunity) {
    detailId.value = row.id
    detailVisible.value = true
  }

  // 招投标项目详情抽屉：已立项行就地查看，不跳转招投标列表
  const biddingDetailVisible = ref(false)
  const biddingDetailId = ref<number | null>(null)

  /** 查看已立项行转化出的招投标项目：就地弹出项目详情抽屉 */
  function viewBidding(row: Opportunity) {
    if (row.biddingId == null) {
      ElMessage.warning('未找到关联的招投标项目')
      return
    }
    biddingDetailId.value = row.biddingId
    biddingDetailVisible.value = true
  }

  onMounted(() => {
    fetchList()
  })
</script>

<style lang="scss" scoped>
  .pending-init {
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

      .pagination-wrap {
        display: flex;
        flex-shrink: 0;
        justify-content: flex-end;
        margin-top: 16px;
      }
    }
  }
</style>
