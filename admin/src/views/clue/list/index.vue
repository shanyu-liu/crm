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
        <!-- 筛选项拆至 ClueListFilterFields，负责人/创建人候选由组件自取 -->
        <ClueListFilterFields :form="filterForm" />
      </FilterBar>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-toolbar">
        <!-- 新增/导入仅有效 Tab 可用，作废 Tab 为归档只读视图；各按钮再按 clue:list:* 按钮权限显隐 -->
        <ElButton
          v-if="activeTab === 'active' && hasAuth('clue:list:import')"
          :icon="Upload"
          @click="importVisible = true"
          >批量导入</ElButton
        >
        <ElButton
          v-if="hasAuth('clue:list:export')"
          :icon="Download"
          :loading="exporting"
          @click="handleExport"
          >{{ exporting && progressText ? progressText : '导出 Excel' }}</ElButton
        >
        <ColumnSettings
          v-if="hasAuth('clue:list:field-config')"
          v-model="checkList"
          @reset="resetColumns"
        />
        <ElButton
          v-if="activeTab === 'active' && hasAuth('clue:list:add')"
          type="primary"
          :icon="Plus"
          @click="openCreate"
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
          <!-- 客户单位：有详情权限时为链接跳详情，否则纯文本 -->
          <template #col:customerUnitName="{ row }">
            <ElButton
              v-if="hasAuth('clue:list:detail')"
              link
              type="primary"
              @click="handleViewDetail(row as Clue)"
              >{{ row.customerUnitName || '-' }}</ElButton
            >
            <span v-else>{{ row.customerUnitName || '-' }}</span>
          </template>
          <!-- 地区：由 regionPath 数组派生 -->
          <template #col:regionPath="{ row }">{{ formatClueRegion(row.regionPath) }}</template>
          <!-- 线索来源：按 sourceType 枚举展示（爬虫统一显示"爬虫线索"，不细分平台） -->
          <template #col:source="{ row }">{{ sourceTypeMap[row.sourceType] || '-' }}</template>
          <!-- 关联来源：合同到期→合同编号/名称，投标未中标→项目编号/名称，可点击跳转对应详情 -->
          <template #col:sourceRef="{ row }">
            <ElButton
              v-if="canViewSourceRef(row as Clue)"
              link
              type="primary"
              @click="handleViewSourceRef(row as Clue)"
              >{{ formatSourceRef(row as Clue) }}</ElButton
            >
            <!-- 无目标模块详情权限时降级为纯文本 -->
            <span v-else>{{ formatSourceRef(row as Clue) }}</span>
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
          <!-- 操作列：有效 Tab 显示转商机/作废；作废 Tab 只留详情/恢复/日志；当前 Tab 行内按钮全无权限时不提供插槽，整列隐藏 -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton
              v-if="hasAuth('clue:list:detail')"
              link
              type="primary"
              @click="handleViewDetail(row as Clue)"
              >详情</ElButton
            >
            <ElButton
              v-if="activeTab === 'active' && hasAuth('clue:list:convert')"
              link
              type="success"
              :disabled="clueConvertButtonState(row as Clue).disabled"
              :loading="convertingId === row.id"
              @click="handleConvert(row as Clue)"
              >{{ clueConvertButtonState(row as Clue).text }}</ElButton
            >
            <!-- 作废 Tab 显示「恢复有效」，有效 Tab 显示「作废」（替代删除，已转商机不可作废） -->
            <ElButton
              v-if="activeTab === 'void' && hasAuth('clue:list:restore')"
              link
              type="success"
              @click="handleRestore(row as Clue)"
              >恢复有效</ElButton
            >
            <ElButton
              v-if="activeTab === 'active' && hasAuth('clue:list:void')"
              link
              type="danger"
              :disabled="row.converted || isClueConvertLocked(row)"
              @click="handleVoid(row as Clue)"
              >作废</ElButton
            >
            <AuditLogButton
              v-if="hasAuth('clue:list:audit-log')"
              entity-type="clue"
              :entity-id="(row as Clue).id"
            />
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
    <!-- 作废抽屉：填写作废原因后作废线索（替代删除） -->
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
    restoreClue,
    formatClueRegion,
    clueValidStatusMap,
    clueAssignStatusMap,
    clueAuditStatusMap,
    sourceTypeMap,
    clueConvertStateOf,
    type Clue
  } from '@/api/clue'
  import { isClueConvertLocked } from '@/utils/convertApproval'
  import { gradeTagMap } from '@/api/customer'
  import { formatRefLabel } from '@/utils/businessCode'
  import { useClueExport } from './exportConfig'
  import { createClueFilterForm, buildClueListQuery } from './filterQuery'
  import { clueConvertButtonState, useClueConvert } from './components/useClueConvert'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import ClueListFilterFields from './components/ClueListFilterFields.vue'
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
  import { useAuth } from '@/composables/useAuth'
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

  const router = useRouter()
  const route = useRoute()

  const loading = ref(false)
  const tableData = ref<Clue[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  // 有效性 Tab：active=有效(validStatus=1) / void=已作废(validStatus=2)
  const activeTab = ref<'active' | 'void'>('active')

  // 按钮权限：超管恒有全部权限，其余按登录人角色授权的 clue:list:* 判定
  const { hasAuth } = useAuth()

  /** 当前 Tab 行内是否至少有一个按钮有权限；全无时不提供操作列插槽，整列隐藏 */
  const hasAnyRowAction = computed(() => {
    const tabActions = activeTab.value === 'active' ? ['convert', 'void'] : ['restore']
    return ['detail', 'audit-log', ...tabActions].some((a) => hasAuth(`clue:list:${a}`))
  })
  // 筛选表单：初始值、重置、切 Tab 共用 createClueFilterForm，新增筛选项只改 filterQuery.ts 一处
  const filterForm = reactive(createClueFilterForm())

  /** 当前 Tab 对应的有效性：有效 Tab 传 1、作废 Tab 传 2 */
  function currentValidStatus() {
    return activeTab.value === 'void' ? 2 : 1
  }

  /** 切换有效性 Tab：重置分页与筛选后按新有效性拉取 */
  function handleTabChange() {
    Object.assign(filterForm, createClueFilterForm())
    pagination.page = 1
    fetchList()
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

  /** 关联来源列展示文本：仅合同到期(3)/投标未中标(4)有溯源，其余来源类型无关联可展示 */
  function formatSourceRef(row: Clue) {
    if (row.sourceType !== 3 && row.sourceType !== 4) return '-'
    return formatRefLabel(
      { id: row.sourceRefId, code: row.sourceRefCode, name: row.sourceRefName },
      row.sourceType === 3 ? '合同' : '项目'
    )
  }

  /** 关联来源是否可点击：须有溯源 id，且有目标模块（合同/招投标）的详情权限 */
  function canViewSourceRef(row: Clue) {
    if (!row.sourceRefId) return false
    if (row.sourceType === 3) return hasAuth('contract:list:detail')
    if (row.sourceType === 4) return hasAuth('bidding:list:detail')
    return false
  }

  /** 在当前线索列表中打开关联合同或项目详情 */
  function handleViewSourceRef(row: Clue) {
    // 无目标模块详情权限时兜底不打开
    if (!canViewSourceRef(row)) return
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
        ...buildClueListQuery(filterForm, currentValidStatus()),
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取线索列表失败')
    } finally {
      loading.value = false
    }
  }

  // 导出：主表列为列表全部列（含字段配置中隐藏的列与候选列，顺序/表头同列表）+ 跟进记录 Sheet，配置见 exportConfig.ts
  const exportSource = { listColumns, hiddenCodes, tagMaps: listTagMaps }
  const { exporting, progressText, handleExport } = useClueExport(
    filterForm,
    exportSource,
    currentValidStatus
  )

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, createClueFilterForm())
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

  // 作废抽屉：填作废原因作废线索（替代删除），表单逻辑在 ClueVoidDrawer 内
  const voidVisible = ref(false)
  const voidTargetId = ref<number | null>(null)

  /** 打开作废抽屉 */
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

  // 负责人/创建人候选由 ClueListFilterFields 自行加载
  onMounted(() => {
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
