<!-- 商机列表页面：商机的筛选、列表、增删改、跟进、转招投标入口 -->
<template>
  <div class="opportunity-list">
    <!-- 状态 Tab：进行中(活跃商机) / 已作废(stage=8)，切换即重置分页并按状态拉取 -->
    <ElTabs v-model="activeTab" class="stage-tabs" @tab-change="handleTabChange">
      <ElTabPane label="进行中" name="active" />
      <ElTabPane label="已作废" name="void" />
    </ElTabs>
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="商机编号">
          <ElInput v-model="filterForm.code" placeholder="输入商机编号" clearable />
        </ElFormItem>
        <ElFormItem label="商机名称">
          <ElInput v-model="filterForm.name" placeholder="输入商机名称" clearable />
        </ElFormItem>
        <ElFormItem label="所属客户">
          <ElSelect
            v-model="filterForm.customerName"
            placeholder="请选择所属客户"
            filterable
            clearable
            fit-input-width
            no-match-text="暂无匹配客户"
          >
            <ElOption v-for="name in customerNameOptions" :key="name" :label="name" :value="name" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="商机状态">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.stage"
            placeholder="请选择"
            clearable
          >
            <ElOption v-for="s in STAGE_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="商机来源">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.source"
            placeholder="请选择"
            clearable
          >
            <ElOption
              v-for="s in SOURCE_FILTER_OPTIONS"
              :key="s.value"
              :label="s.label"
              :value="s.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="转化状态">
          <ElSelect v-model="filterForm.convertStatus" placeholder="请选择" clearable>
            <ElOption
              v-for="(label, value) in convertStatusMap"
              :key="value"
              :label="label"
              :value="value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="商机等级">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.leadLevel"
            placeholder="请选择"
            clearable
          >
            <ElOption
              v-for="l in LEAD_LEVEL_OPTIONS"
              :key="l.value"
              :label="l.label"
              :value="l.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="负责人">
          <ElSelect
            fit-input-width
            v-model="filterForm.ownerId"
            placeholder="请选择"
            filterable
            clearable
          >
            <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="创建人">
          <ElSelect
            fit-input-width
            v-model="filterForm.creatorId"
            placeholder="请选择"
            filterable
            clearable
          >
            <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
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
      <div class="table-header">
        <!-- 新增/导入仅进行中 Tab 可用，作废 Tab 为归档只读视图 -->
        <ElButton v-if="activeTab === 'active'" :icon="Upload" @click="importVisible = true"
          >批量导入</ElButton
        >
        <ElButton :icon="Download" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
        <ElButton v-if="activeTab === 'active'" type="primary" :icon="Plus" @click="handleAdd"
          >新增商机</ElButton
        >
      </div>

      <div class="table-container">
        <!-- 配置驱动列表：列/顺序/表头/列宽均来自「商机列表-列表列」编排，实时同步 -->
        <DynamicTable
          menu="opportunity"
          sub-page="opportunity_list"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :tag-maps="listTagMaps"
          :hidden-codes="hiddenCodes"
          :action-width="300"
          height="100%"
          empty-text="暂无商机数据"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- name 列：可点跳商机详情（链接非配置可表达，走列插槽逃生舱） -->
          <template #col:name="{ row }">
            <ElButton link type="primary" @click="openDetail((row as Opportunity).id)">{{
              row.name
            }}</ElButton>
          </template>
          <!-- 招投标项目列展示立项后的项目名称；公告链接属于 relatedTenderUrl 的原始语义，不在此列显示 -->
          <template #col:relatedTenderUrl="{ row }">{{ row.biddingName || '-' }}</template>
          <!-- source 列：商机来源枚举映射为文案 -->
          <template #col:source="{ row }">{{ sourceMap[row.source] || '-' }}</template>
          <template #col:convertStatus="{ row }">
            <ElTag
              v-if="row.convertStatus"
              class="business-status-tag"
              :style="getBusinessStatusTagStyle(businessStatusTagColor(convertStatusMap[row.convertStatus]))"
              size="small"
              disable-transitions
            >
              {{ convertStatusMap[row.convertStatus] || '-' }}
            </ElTag>
            <span v-else>-</span>
          </template>
          <!-- leadLevel 列：有值且命中映射才渲染带色标签，否则占位「-」 -->
          <template #col:leadLevel="{ row }">
            <ElTag
              v-if="row.leadLevel && leadLevelTagMap[row.leadLevel]"
              class="business-status-tag"
              :type="leadLevelTagMap[row.leadLevel].tagType"
              :style="getBusinessStatusTagStyle(businessStatusTagColor(leadLevelTagMap[row.leadLevel].label))"
              size="small"
              disable-transitions
            >
              {{ leadLevelTagMap[row.leadLevel].label }}
            </ElTag>
            <span v-else>-</span>
          </template>
          <!-- businessTypes 列：多值枚举拼接为文案 -->
          <template #col:businessTypes="{ row }">{{
            mapMultiLabels(BUSINESS_TYPE_OPTIONS, row.businessTypes)
          }}</template>
          <!-- ownerName 列：负责人为空时兜底「公海池」（区别于通用「-」） -->
          <template #col:ownerName="{ row }">{{ row.ownerName || '公海池' }}</template>
          <!-- nextFollowTime 列：逾期时红色高亮 -->
          <template #col:nextFollowTime="{ row }">
            <span :class="{ 'overdue-text': isOverdue(row.nextFollowTime) }">
              {{ row.nextFollowTime || '-' }}
            </span>
          </template>
          <!-- voidReason 列为自由文本，走引擎默认渲染（空值由引擎统一显示 -），无需插槽 -->

          <!-- 尾部操作列：按钮左对齐补位由 DynamicTable 统一容器处理（条件按钮缺失时后续按钮向前补位） -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="openDetail((row as Opportunity).id)"
              >详情</ElButton
            >
            <ElButton
              v-if="activeTab === 'active' && canAdjustStage(row as Opportunity)"
              link
              type="warning"
              @click="handleAdjustStage(row as Opportunity)"
            >
              调整状态
            </ElButton>
            <ElButton
              v-if="activeTab === 'active' && (row as Opportunity).stage === 3"
              link
              :type="(row as Opportunity).convertStatus === 'pending' ? 'warning' : 'success'"
              :disabled="(row as Opportunity).convertStatus === 'pending'"
              @click="handleConvert(row as Opportunity)"
            >
              {{
                (row as Opportunity).convertStatus === 'pending'
                  ? '审批中'
                  : (row as Opportunity).convertStatus === 'rejected'
                    ? '重新提交审批'
                    : '提交转招投标审批'
              }}
            </ElButton>

            <ElButton
              v-if="activeTab === 'void'"
              link
              type="success"
              @click="handleRestore(row as Opportunity)"
            >
              恢复
            </ElButton>
            <AuditLogButton entity-type="opportunity" :entity-id="(row as Opportunity).id" />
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

    <!-- 新增弹窗 -->
    <OpportunityForm v-model:open="formVisible" @success="fetchList" />
    <!-- 批量导入对话框 -->
    <ImportDialog
      v-model="importVisible"
      object-name="商机"
      :fields="OPPORTUNITY_IMPORT_FIELDS"
      :preload="preloadOpportunityRefs"
      :enrich="enrichOpportunityRow"
      :submit-row="submitOpportunityRow"
      @success="fetchList"
    />
    <!-- 详情抽屉（跟进/审批流程） -->
    <OpportunityDetail
      v-model:open="detailVisible"
      :opportunity-id="currentId"
      @refresh="fetchList"
    />
    <!-- 状态调整弹窗 -->
    <StageAdjustForm
      v-model:open="stageVisible"
      :opportunity-id="currentId"
      :current-stage="currentStage"
      @success="fetchList"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted, onActivated, computed } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Download, Upload } from '@element-plus/icons-vue'
  import { businessStatusTagColor, getBusinessStatusTagStyle } from '@/utils/businessStatusTag'
  import {
    getOpportunityList,
    getVoidOpportunityList,
    restoreOpportunity,
    convertToBidding,
    STAGE_OPTIONS,
    SOURCE_FILTER_OPTIONS,
    sourceMap,
    convertStatusMap,
    LEAD_LEVEL_OPTIONS,
    leadLevelTagMap,
    stageTagMap,
    assignStatusMap,
    mapMultiLabels,
    BUSINESS_TYPE_OPTIONS,
    type Opportunity
  } from '@/api/opportunity'
  import { VOID_ONLY_COLUMNS, isOverdue } from './listHelpers'
  import OpportunityForm from './components/OpportunityForm.vue'
  import ImportDialog from '@/components/ImportDialog/index.vue'
  import {
    OPPORTUNITY_IMPORT_FIELDS,
    preloadOpportunityRefs,
    enrichOpportunityRow,
    submitOpportunityRow
  } from './importConfig'
  import OpportunityDetail from './components/OpportunityDetail.vue'
  import StageAdjustForm from './components/StageAdjustForm.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { getUserList } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { useOpportunityExport, OPP_LIST_SLOT_CODES } from './exportConfig'

  defineOptions({ name: 'OpportunityList' })

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('opportunity-list')

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }
  const listColumns = ref<PlacementFieldItem[]>([]) // 列表已加载的列，导出主表列由此派生

  // 运行时隐藏的列 dictCode：未勾选项 + 当前 Tab 不适用的列，传给 DynamicTable 过滤
  const hiddenCodes = computed(() => {
    const unchecked = checkList.value.filter((c) => !c.checked).map((c) => c.prop)
    return activeTab.value === 'void' ? unchecked : [...unchecked, ...VOID_ONLY_COLUMNS]
  })

  // tag 列配色映射：状态/线索等级标签沿用页面既有色彩规则，注入 DynamicTable 渲染带色标签
  // 注：leadLevel 有「空值占位 -」的条件渲染，仍走列插槽，此处仅供 stage 使用
  const listTagMaps = {
    stage: stageTagMap,
    // assignStatus 为候选列（本列表未编排，由「字段配置」勾出），无映射会显示码值
    assignStatus: assignStatusMap
  }

  const loading = ref(false)
  const tableData = ref<Opportunity[]>([])
  // 下拉仅使用商机数据中实际出现过的客户名称，不读取客户档案全量选项
  const customerNameOptions = ref<string[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  // 状态 Tab：active=进行中(活跃商机) / void=已作废(stage=8)
  const activeTab = ref<'active' | 'void'>('active')
  const filterForm = reactive({
    code: '',
    name: '',
    customerName: '',
    stage: undefined as number | undefined,
    source: undefined as number | undefined,
    convertStatus: undefined as string | undefined,
    leadLevel: undefined as string | undefined,
    ownerId: undefined as number | undefined,
    creatorId: undefined as number | undefined,
    dateRange: [] as string[],
    recentFollowDateRange: [] as string[]
  })

  /** 切换状态 Tab：重置分页与筛选后按新状态拉取 */
  function handleTabChange() {
    Object.assign(filterForm, {
      code: '',
      name: '',
      customerName: '',
      stage: undefined,
      source: undefined,
      convertStatus: undefined,
      leadLevel: undefined,
      ownerId: undefined,
      creatorId: undefined,
      dateRange: [],
      recentFollowDateRange: []
    })
    pagination.page = 1
    fetchList()
  }

  /** 恢复作废商机（还原作废前阶段，二次确认） */
  async function handleRestore(row: Opportunity) {
    try {
      await ElMessageBox.confirm(`确定恢复作废商机「${row.name}」吗？`, '提示', { type: 'warning' })
      await restoreOpportunity(row.id)
      ElMessage.success('已恢复')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') {
        ElMessage.error(error.message || '恢复失败')
      }
    }
  }

  // 负责人/创建人筛选下拉的人员选项
  interface UserOption {
    id: number
    name: string
  }
  const userOptions = ref<UserOption[]>([])

  /** 加载人员选项，供负责人、创建人筛选使用 */
  async function loadUsers() {
    try {
      const list = await fetchAllPages((p) => getUserList(p))
      userOptions.value = list.map((u: any) => ({ id: u.id, name: u.name }))
    } catch {
      userOptions.value = []
    }
  }

  const formVisible = ref(false)
  const detailVisible = ref(false)
  const stageVisible = ref(false)
  const importVisible = ref(false)
  const currentId = ref<number | null>(null)
  const currentStage = ref<number>(1)

  /** 转招投标(4)与作废(8)状态不支持手动调整 */
  function canAdjustStage(row: Opportunity) {
    return row.stage !== 4 && row.stage !== 8
  }

  /** 打开状态调整弹窗 */
  function handleAdjustStage(row: Opportunity) {
    currentId.value = row.id
    currentStage.value = row.stage
    stageVisible.value = true
  }

  async function fetchList() {
    loading.value = true
    try {
      const query = {
        code: filterForm.code || undefined,
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        stage: filterForm.stage,
        source: filterForm.source,
        convertStatus: filterForm.convertStatus,
        leadLevel: filterForm.leadLevel,
        ownerId: filterForm.ownerId,
        creatorId: filterForm.creatorId,
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
        recentFollowStartTime: filterForm.recentFollowDateRange?.[0],
        recentFollowEndTime: filterForm.recentFollowDateRange?.[1],
        page: pagination.page,
        pageSize: pagination.pageSize
      }
      // Tab 决定数据源：进行中走主列表，已作废走作废列表接口
      const { data } =
        activeTab.value === 'void'
          ? await getVoidOpportunityList(query)
          : await getOpportunityList(query)
      tableData.value = data?.list || []
      const names = tableData.value
        .map((item) => item.customerName?.trim())
        .filter((name): name is string => Boolean(name))
      customerNameOptions.value = Array.from(
        new Set([...customerNameOptions.value, ...names, filterForm.customerName].filter(Boolean))
      ).sort((a, b) => a.localeCompare(b, 'zh-CN'))
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取商机列表失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  // 导出：主表列与列表列一模一样（字段/顺序/表头/显隐）+ 明细 Sheet，配置见 exportConfig.ts
  const { exporting, progressText, handleExport } = useOpportunityExport(
    filterForm,
    { listColumns, hiddenCodes, tagMaps: listTagMaps, slotCodes: OPP_LIST_SLOT_CODES },
    () => activeTab.value === 'void'
  )
  function handleReset() {
    Object.assign(filterForm, {
      code: '',
      name: '',
      customerName: '',
      stage: undefined,
      source: undefined,
      convertStatus: undefined,
      leadLevel: undefined,
      ownerId: undefined,
      creatorId: undefined,
      dateRange: [],
      recentFollowDateRange: []
    })
    handleSearch()
  }

  function handleAdd() {
    formVisible.value = true
  }

  function openDetail(id: number | null) {
    if (id == null) return
    currentId.value = id
    detailVisible.value = true
  }

  async function handleConvert(row: Opportunity) {
    try {
      await ElMessageBox.confirm(`确认将商机"${row.name}"转为招投标项目吗？`, '提示', {
        type: 'warning'
      })
      await convertToBidding(row.id)
      ElMessage.success('已提交转招投标审批')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '转招投标失败')
    }
  }

  const route = useRoute()
  const router = useRouter()

  onMounted(() => {
    loadUsers()
    fetchList()
  })

  /**
   * 消费外部页面携带的 detailId，自动打开对应商机详情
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
  .opportunity-list {
    @include listPageLayout;

    // 状态 Tab：紧贴顶部，去掉默认下边距，与筛选卡片间距由外层 gap 统一
    .stage-tabs {
      flex-shrink: 0;

      :deep(.el-tabs__header) {
        margin-bottom: 0;
      }
    }

    .table-card {
      .table-header {
        flex-shrink: 0;
        margin-bottom: 16px;
        display: flex;
        justify-content: flex-end;
        align-items: center;
        gap: 12px;
      }

      .overdue-text {
        color: var(--el-color-danger);
      }
    }
  }
</style>
