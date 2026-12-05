<!-- 线索列表页：爬虫抓取与手工录入的线索统一管理，支持筛选、录入、查看、删除 -->
<template>
  <div class="clue-list">
    <!-- 有效性 Tab：进行中(有效) / 已作废(无效)，切换即重置分页并按有效性过滤拉取 -->
    <ElTabs v-model="activeTab" class="valid-tabs" @tab-change="handleTabChange">
      <ElTabPane label="有效线索" name="active" />
      <ElTabPane label="已作废" name="void" />
    </ElTabs>
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="线索编号">
          <ElInput v-model="filterForm.code" placeholder="输入线索编号" clearable />
        </ElFormItem>
        <ElFormItem label="所属客户">
          <ElInput v-model="filterForm.customerUnitName" placeholder="输入所属客户" clearable />
        </ElFormItem>
        <ElFormItem label="所属客户">
          <ElSelect
            v-model="filterForm.customerUnitName"
            placeholder="请选择所属客户"
            clearable
            filterable
            remote
            :remote-method="filterCustomerUnits"
          >
            <ElOption v-for="name in customerUnitOptions" :key="name" :label="name" :value="name" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="联系人姓名"
          ><ElInput v-model="filterForm.contactName" placeholder="输入联系人姓名" clearable
        /></ElFormItem>
        <ElFormItem label="联系人电话"
          ><ElInput v-model="filterForm.contactPhone" placeholder="输入联系人电话" clearable
        /></ElFormItem>
        <ElFormItem label="联系人地址"
          ><ElInput v-model="filterForm.contactAddress" placeholder="输入联系人地址" clearable
        /></ElFormItem>
        <ElFormItem label="线索来源">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.sourceType"
            placeholder="请选择"
            clearable
          >
            <ElOption
              v-for="opt in CLUE_SOURCE_TYPE_OPTIONS"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="转化状态">
          <ElSelect
            fit-input-width
            v-model="filterForm.convertState"
            placeholder="请选择"
            clearable
          >
            <ElOption
              v-for="opt in CLUE_CONVERT_STATE_OPTIONS"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="负责人">
          <ElSelect
            fit-input-width
            v-model="filterForm.ownerId"
            placeholder="请选择"
            clearable
            filterable
          >
            <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="创建人">
          <ElSelect
            fit-input-width
            v-model="filterForm.creatorName"
            placeholder="请选择"
            clearable
            filterable
          >
            <ElOption v-for="name in creatorOptions" :key="name" :label="name" :value="name" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="创建时间">
          <ElDatePicker
            v-model="filterForm.dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
          />
        </ElFormItem>
        <ElFormItem label="最近跟进时间">
          <ElDatePicker
            v-model="filterForm.recentFollowDateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
          />
        </ElFormItem>
      </FilterBar>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-toolbar">
        <!-- 新增/导入仅有效 Tab 可用，作废 Tab 为归档只读视图 -->
        <ElButton v-if="activeTab === 'active'" :icon="Upload" @click="importVisible = true"
          >批量导入</ElButton
        >
        <ElButton :icon="Download" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
        <ElButton v-if="activeTab === 'active'" type="primary" :icon="Plus" @click="openCreate"
          >新增线索</ElButton
        >
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列由「线索列表/列表列」编排决定；派生列(地区/转化状态)与链接列走插槽 -->
        <DynamicTable
          menu="clue"
          sub-page="clue_list"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          :tag-maps="listTagMaps"
          height="100%"
          empty-text="暂无线索"
          :action-width="360"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 客户单位：链接跳详情 -->
          <template #col:customerUnitName="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Clue)">{{
              row.customerUnitName || '-'
            }}</ElButton>
          </template>
          <!-- 地区：由 regionPath 数组派生 -->
          <template #col:regionPath="{ row }">{{ formatClueRegion(row.regionPath) }}</template>
          <!-- 线索来源：按 sourceType 枚举展示（爬虫统一显示"爬虫线索"，不细分平台） -->
          <template #col:source="{ row }">{{ sourceTypeMap[row.sourceType] || '-' }}</template>
          <!-- 关联来源：合同到期→合同编号/名称，投标未中标→项目编号/名称，可点击跳转对应详情 -->
          <template #col:sourceRef="{ row }">
            <ElButton
              v-if="(row.sourceType === 3 || row.sourceType === 4) && row.sourceRefId"
              link
              type="primary"
              @click="handleViewSourceRef(row as Clue)"
              >{{ formatSourceRef(row as Clue) }}</ElButton
            >
            <span v-else>-</span>
          </template>
          <!-- 转化状态：已转商机 / 转商机审批中 / 转商机已驳回 / 未转化 -->
          <template #col:convertStatus="{ row }">
            <ApprovalStatusBadge
              v-if="clueConvertStateOf(row as Clue)"
              :status="clueConvertStateOf(row as Clue)!.label"
              :label="clueConvertStateOf(row as Clue)!.label"
            />
            <ApprovalStatusBadge v-else status="未转化" />
          </template>
          <!-- 关联商机：已转商机的线索展示「商机名称（编号）」，可点击跳商机详情 -->
          <template #col:convertedOpportunity="{ row }">
            <ElButton
              v-if="row.convertedOpportunityId"
              link
              type="primary"
              @click="handleViewConvertedOpportunity(row as Clue)"
              >{{ formatConvertedOpportunity(row as Clue) }}</ElButton
            >
            <span v-else>-</span>
          </template>
          <!-- 操作列：有效 Tab 显示转商机/标记作废；作废 Tab 只留详情/恢复/日志 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Clue)">详情</ElButton>
            <ElButton
              v-if="activeTab === 'active'"
              link
              type="success"
              :disabled="
                row.converted ||
                row.convertApprovalStatus === '审批中' ||
                row.convertSubmittable === false
              "
              :loading="convertingId === row.id"
              @click="handleConvert(row as Clue)"
              >{{ convertButtonText(row as Clue) }}</ElButton
            >
            <!-- 作废 Tab 显示「恢复有效」，有效 Tab 显示「标记作废」（替代删除，已转商机不可作废） -->
            <ElButton
              v-if="activeTab === 'void'"
              link
              type="success"
              @click="handleRestore(row as Clue)"
              >恢复有效</ElButton
            >
            <ElButton
              v-else
              link
              type="danger"
              :disabled="row.converted || row.convertApprovalStatus === '审批中'"
              @click="handleVoid(row as Clue)"
              >标记作废</ElButton
            >
            <AuditLogButton entity-type="clue" :entity-id="(row as Clue).id" />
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

    <!-- 手工录入弹窗：仅新增（编辑已迁入详情抽屉就地编辑） -->
    <ClueForm v-model:open="formVisible" @success="handleFormSuccess" />
    <!-- 线索详情抽屉 -->
    <ClueDetailDrawer v-model:open="detailVisible" :clue-id="currentId" @converted="fetchList" />
    <!-- 转商机补选客户单位抽屉（线索未关联客户单位时弹出） -->
    <ConvertToOppDialog
      v-model:open="dialogVisible"
      :clue="targetClue"
      :loading="confirming"
      @confirm="confirmConvert"
    >
      <template #source-detail="{ open, clueId, setOpen }">
        <ClueSourceDetailDrawer :open="open" :clue-id="clueId" @update:open="setOpen" />
      </template>
    </ConvertToOppDialog>
    <OpportunityDetail
      v-model:open="opportunityDetailVisible"
      :opportunity-id="opportunityDetailId"
    />
    <BiddingDetail v-model:open="biddingDetailVisible" :bidding-id="biddingDetailId" />
    <ContractDetail v-model:open="contractDetailVisible" :contract-id="contractDetailId" />
    <!-- 标记作废抽屉：填写无效原因后作废线索（替代删除） -->
    <ClueVoidDrawer v-model="voidVisible" :clue-id="voidTargetId" @success="fetchList" />
    <!-- 批量导入对话框 -->
    <ImportDialog
      v-model="importVisible"
      object-name="线索"
      :fields="CLUE_IMPORT_FIELDS"
      :preload="preloadClueRefs"
      :enrich="enrichClueRow"
      :submit-row="submitClueRow"
      @success="handleImportSuccess"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, onMounted, onActivated } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Download, Upload } from '@element-plus/icons-vue'
  import {
    getClueList,
    getClueCreatorOptions,
    restoreClue,
    formatClueRegion,
    clueValidStatusMap,
    clueAssignStatusMap,
    clueAuditStatusMap,
    sourceTypeMap,
    CLUE_SOURCE_TYPE_OPTIONS,
    CLUE_CONVERT_STATE_OPTIONS,
    clueConvertStateOf,
    type Clue,
    type ClueConvertState
  } from '@/api/clue'
  import { gradeTagMap } from '@/api/customer'
  import { getUserList } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { formatRefLabel } from '@/utils/businessCode'
  import { useClueExport } from './exportConfig'
  import { useClueConvert } from './components/useClueConvert'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import ClueForm from './components/ClueForm.vue'
  import ClueDetailDrawer from './components/ClueDetailDrawer.vue'
  import OpportunityDetail from '@/views/opportunity/list/components/OpportunityDetail.vue'
  import BiddingDetail from '@/views/bidding/list/components/BiddingDetail.vue'
  import ContractDetail from '@/views/contract/list/components/ContractDetail.vue'
  import ConvertToOppDialog from './components/ConvertToOppDialog.vue'
  import ClueSourceDetailDrawer from './components/ClueSourceDetailDrawer.vue'
  import ClueVoidDrawer from './components/ClueVoidDrawer.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ImportDialog from '@/components/ImportDialog/index.vue'
  import { CLUE_IMPORT_FIELDS, preloadClueRefs, enrichClueRow, submitClueRow } from './importConfig'

  defineOptions({ name: 'ClueList' })

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const { checkList, syncColumns, reset: resetColumns } = useDynamicColumnSettings('clue-list')

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }
  // 列表已加载的列（含候选列），导出主表列由此派生
  const listColumns = ref<PlacementFieldItem[]>([])

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  interface UserOption {
    id: number
    name: string
  }

  const router = useRouter()
  const route = useRoute()

  const loading = ref(false)
  const tableData = ref<Clue[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  // 有效性 Tab：active=有效(validStatus=1) / void=已作废(validStatus=2)
  const activeTab = ref<'active' | 'void'>('active')
  const filterForm = reactive({
    code: '',
    customerUnitName: '',
    contactName: '',
    contactPhone: '',
    contactAddress: '',
    sourceType: undefined as number | undefined,
    convertState: undefined as ClueConvertState | undefined,
    ownerId: undefined as number | undefined,
    creatorName: undefined as string | undefined,
    // 创建时间范围 [开始, 结束]，YYYY-MM-DD
    dateRange: undefined as [string, string] | undefined,
    // 最近跟进时间范围 [开始, 结束]，YYYY-MM-DD
    recentFollowDateRange: undefined as [string, string] | undefined
  })

  /** 切换有效性 Tab：重置分页与筛选后按新有效性拉取 */
  function handleTabChange() {
    Object.assign(filterForm, {
      code: '',
      customerUnitName: '',
      contactName: '',
      contactPhone: '',
      contactAddress: '',
      sourceType: undefined,
      convertState: undefined,
      ownerId: undefined,
      creatorName: undefined,
      dateRange: undefined,
      recentFollowDateRange: undefined
    })
    pagination.page = 1
    fetchList()
  }
  const userOptions = ref<UserOption[]>([])
  // 创建人筛选选项（从现有线索去重，含「系统爬虫」「系统」等非人员账户）
  const creatorOptions = ref<string[]>([])
  const customerUnitOptions = ref<string[]>([])
  function filterCustomerUnits(query: string) {
    const all = Array.from(
      new Set(tableData.value.map((item) => item.customerUnitName).filter(Boolean))
    )
    customerUnitOptions.value = query ? all.filter((name) => name.includes(query)) : all
  }

  // 配置驱动表格标签配色：有效性状态(validStatus)列走 tagMaps
  const listTagMaps = {
    customerGrade: gradeTagMap,
    validStatus: clueValidStatusMap,
    // 两项为候选列（本列表未编排，由「字段配置」勾出），无映射会显示码值
    assignStatus: clueAssignStatusMap,
    auditStatus: clueAuditStatusMap
  }

  // 录入弹窗 / 详情抽屉 / 批量导入
  const formVisible = ref(false)
  const detailVisible = ref(false)
  const importVisible = ref(false)
  const currentId = ref<number | null>(null)
  const opportunityDetailVisible = ref(false)
  const opportunityDetailId = ref<number | null>(null)
  const biddingDetailVisible = ref(false)
  const biddingDetailId = ref<number | null>(null)
  const contractDetailVisible = ref(false)
  const contractDetailId = ref<number | null>(null)

  /** 批量导入结束后刷新列表 */
  function handleImportSuccess() {
    fetchList()
  }

  /** 加载负责人下拉选项 */
  async function loadUsers() {
    try {
      const list = await fetchAllPages((p) => getUserList(p))
      userOptions.value = list.map((u: any) => ({ id: u.id, name: u.name }))
    } catch {
      userOptions.value = []
    }
  }

  /** 加载创建人筛选下拉选项（从现有线索去重） */
  async function loadCreators() {
    try {
      const { data } = await getClueCreatorOptions()
      creatorOptions.value = data || []
    } catch {
      creatorOptions.value = []
    }
  }

  /** 关联来源列展示文本：仅合同到期(3)/投标未中标(4)有溯源，其余来源类型无关联可展示 */
  function formatSourceRef(row: Clue) {
    if (row.sourceType !== 3 && row.sourceType !== 4) return '-'
    return formatRefLabel(
      { id: row.sourceRefId, code: row.sourceRefCode, name: row.sourceRefName },
      row.sourceType === 3 ? '合同' : '项目'
    )
  }

  /** 在当前线索列表中打开关联合同或项目详情 */
  function handleViewSourceRef(row: Clue) {
    if (!row.sourceRefId) return
    if (row.sourceType === 4) {
      biddingDetailId.value = row.sourceRefId
      biddingDetailVisible.value = true
      return
    }
    contractDetailId.value = row.sourceRefId
    contractDetailVisible.value = true
  }

  /** 关联商机列展示文本：已转商机的线索显示「商机名称（SJ-编号）」，未转化无关联可展示 */
  function formatConvertedOpportunity(row: Clue) {
    return formatRefLabel(
      {
        id: row.convertedOpportunityId,
        code: row.convertedOpportunityCode || '',
        name: row.convertedOpportunityName || ''
      },
      '商机'
    )
  }

  /** 点击关联商机跳转商机列表，带 detailId 自动打开该商机详情 */
  function handleViewConvertedOpportunity(row: Clue) {
    if (!row.convertedOpportunityId) return
    opportunityDetailId.value = row.convertedOpportunityId
    opportunityDetailVisible.value = true
  }

  /** 拉取线索列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getClueList({
        code: filterForm.code || undefined,
        customerUnitName: filterForm.customerUnitName || undefined,
        contactName: filterForm.contactName || undefined,
        contactPhone: filterForm.contactPhone || undefined,
        contactAddress: filterForm.contactAddress || undefined,
        sourceType: filterForm.sourceType,
        convertState: filterForm.convertState,
        // Tab 决定有效性：有效 Tab 传 1、作废 Tab 传 2
        validStatus: activeTab.value === 'void' ? 2 : 1,
        ownerId: filterForm.ownerId,
        creatorName: filterForm.creatorName || undefined,
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
        recentFollowStartTime: filterForm.recentFollowDateRange?.[0],
        recentFollowEndTime: filterForm.recentFollowDateRange?.[1],
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      customerUnitOptions.value = Array.from(
        new Set(tableData.value.map((item) => item.customerUnitName).filter(Boolean))
      )
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取线索列表失败')
    } finally {
      loading.value = false
    }
  }

  // 导出：主表列与列表列一模一样（字段/顺序/表头/显隐）+ 跟进记录 Sheet，配置见 exportConfig.ts
  const exportSource = { listColumns, hiddenCodes, tagMaps: listTagMaps }
  const { exporting, progressText, handleExport } = useClueExport(filterForm, exportSource, () =>
    activeTab.value === 'void' ? 2 : 1
  )

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, {
      code: '',
      customerUnitName: '',
      contactName: '',
      contactPhone: '',
      contactAddress: '',
      sourceType: undefined,
      convertState: undefined,
      ownerId: undefined,
      creatorName: undefined,
      dateRange: undefined,
      recentFollowDateRange: undefined
    })
    handleSearch()
  }

  /** 打开手工录入弹窗（仅新增） */
  function openCreate() {
    formVisible.value = true
  }

  /** 录入成功后刷新列表 */
  function handleFormSuccess() {
    fetchList()
  }

  /** 查看线索详情 */
  function handleViewDetail(row: Clue) {
    currentId.value = row.id
    detailVisible.value = true
  }

  // 转商机：提交转商机审批，已关联客户单位直接提交，未关联则打开补选弹窗（逻辑统一在 composable）
  const { dialogVisible, targetClue, convertingId, confirming, handleConvert, confirmConvert } =
    useClueConvert(fetchList)

  /** 转商机按钮文案：随转化状态切换，驳回后可重新提交 */
  function convertButtonText(row: Clue) {
    if (row.converted) return '已转商机'
    if (row.convertApprovalStatus === '审批中') return '审批中'
    if (row.convertApprovalStatus === '已驳回') return '重新提交'
    return '转商机'
  }

  // 标记作废抽屉：填无效原因作废线索（替代删除），表单逻辑在 ClueVoidDrawer 内
  const voidVisible = ref(false)
  const voidTargetId = ref<number | null>(null)

  /** 打开标记作废抽屉 */
  function handleVoid(row: Clue) {
    voidTargetId.value = row.id
    voidVisible.value = true
  }

  /** 恢复线索有效（二次确认） */
  async function handleRestore(row: Clue) {
    try {
      await ElMessageBox.confirm(
        `确定将线索「${row.customerUnitName || '-'}」恢复为有效吗？`,
        '提示',
        {
          type: 'warning'
        }
      )
      await restoreClue(row.id)
      ElMessage.success('已恢复有效')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') {
        ElMessage.error(error.message || '恢复失败')
      }
    }
  }

  onMounted(() => {
    loadUsers()
    loadCreators()
    fetchList()
  })

  /**
   * 消费外部页面携带的 detailId，自动打开对应线索详情
   * 挂 onActivated 而非 onMounted：本页 keepAlive，二次跳入不会重新挂载，detailId 会没人消费；
   * onActivated 在首次挂载与每次激活都会触发
   */
  onActivated(() => {
    const detailId = Number(route.query.detailId)
    if (!detailId) return
    currentId.value = detailId
    detailVisible.value = true
    // 消费后清除 query，避免刷新页面重复弹出详情
    router.replace({ query: {} })
  })
</script>

<style lang="scss" scoped>
  .clue-list {
    @include listPageLayout;

    // 有效性 Tab：紧贴顶部，去掉默认下边距，与筛选卡片间距由外层 gap 统一
    .valid-tabs {
      flex-shrink: 0;

      :deep(.el-tabs__header) {
        margin-bottom: 0;
      }
    }

    .table-card {
      .table-toolbar {
        margin-bottom: 12px;
        flex-shrink: 0;
        display: flex;
        justify-content: flex-end;
        gap: 12px;

        // flex 容器下清除 Element 相邻按钮默认 margin，间距统一由 gap 控制
        :deep(.el-button + .el-button) {
          margin-left: 0;
        }
      }
    }
  }
</style>
