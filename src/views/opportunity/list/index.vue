<!-- 商机列表页面：商机的筛选、列表、增删改、跟进、转招投标入口 -->
<template>
  <div class="opportunity-list">
    <!-- 状态 Tab：进行中(活跃商机) / 已作废(stage=8)，切换即重置分页并按状态拉取 -->
    <ElTabs v-model="activeTab" class="stage-tabs" @tab-change="handleTabChange">
      <ElTabPane label="进行中" name="active" />
      <ElTabPane label="已作废" name="void" />
    </ElTabs>
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card annot-oppo-list-filter-main">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="商机名称">
          <ElInput v-model="filterForm.name" placeholder="输入商机名称" clearable />
        </ElFormItem>
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.customerName" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem label="商机状态">
          <ElSelect fit-input-width filterable v-model="filterForm.stage" placeholder="请选择" clearable>
            <ElOption v-for="s in STAGE_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="商机来源">
          <ElSelect fit-input-width filterable v-model="filterForm.source" placeholder="请选择" clearable>
            <ElOption
              v-for="s in SOURCE_FILTER_OPTIONS"
              :key="s.value"
              :label="s.label"
              :value="s.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="线索等级">
          <ElSelect fit-input-width filterable v-model="filterForm.leadLevel" placeholder="请选择" clearable>
            <ElOption
              v-for="l in LEAD_LEVEL_OPTIONS"
              :key="l.value"
              :label="l.label"
              :value="l.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="负责人">
          <ElSelect fit-input-width v-model="filterForm.ownerId" placeholder="请选择" filterable clearable>
            <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="创建人">
          <ElSelect fit-input-width v-model="filterForm.creatorId" placeholder="请选择" filterable clearable>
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
      </FilterBar>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <!-- 新增/导入仅进行中 Tab 可用，作废 Tab 为归档只读视图 -->
        <ElButton
          v-if="activeTab === 'active'"
          type="primary"
          :icon="Plus"
          class="annot-oppo-list-action-add"
          @click="handleAdd"
          >新增商机</ElButton
        >
        <ElButton v-if="activeTab === 'active'" :icon="Upload" @click="importVisible = true"
          >批量导入</ElButton
        >
        <ElButton :icon="Download" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
      </div>

      <div class="table-container">
        <!-- 配置驱动列表：列/顺序/表头/列宽均来自「商机列表-列表列」编排，实时同步 -->
        <DynamicTable
          class="annot-oppo-list-field-list"
          menu="opportunity"
          sub-page="opportunity_list"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :tag-maps="listTagMaps"
          :hidden-codes="hiddenCodes"
          :action-width="280"
          height="100%"
          empty-text="暂无商机数据"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- name 列：可点跳商机详情（链接非配置可表达，走列插槽逃生舱） -->
          <template #col:name="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Opportunity)">{{
              row.name
            }}</ElButton>
          </template>
          <!-- source 列：商机来源枚举映射为文案 -->
          <template #col:source="{ row }">{{ sourceMap[row.source] || '-' }}</template>
          <!-- leadLevel 列：有值且命中映射才渲染带色标签，否则占位「-」 -->
          <template #col:leadLevel="{ row }">
            <ElTag
              v-if="row.leadLevel && leadLevelTagMap[row.leadLevel]"
              :type="leadLevelTagMap[row.leadLevel].tagType"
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
          <!-- 尾部操作列：按钮左对齐补位由 DynamicTable 统一容器处理（条件按钮缺失时后续按钮向前补位） -->
          <template #actions="{ row }">
            <ElButton
              link
              type="primary"
              class="annot-oppo-list-action-edit"
              @click="handleViewDetail(row as Opportunity)"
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
              type="success"
              class="annot-oppo-list-action-convert"
              @click="handleConvert(row as Opportunity)"
            >
              转招投标
            </ElButton>
            <!-- 作废 Tab：恢复商机（还原作废前阶段） -->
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
    <!-- 详情抽屉（跟进/成本测算） -->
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
  import { ref, reactive, onMounted, computed } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Download, Upload } from '@element-plus/icons-vue'
  import {
    getOpportunityList,
    getVoidOpportunityList,
    restoreOpportunity,
    convertToBidding,
    STAGE_OPTIONS,
    SOURCE_FILTER_OPTIONS,
    sourceMap,
    LEAD_LEVEL_OPTIONS,
    leadLevelTagMap,
    stageTagMap,
    mapMultiLabels,
    BUSINESS_TYPE_OPTIONS,
    type Opportunity
  } from '@/api/opportunity'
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
  import { useOpportunityExport } from './exportConfig'

  defineOptions({ name: 'OpportunityList' })

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const { checkList, syncColumns, reset: resetColumns } = useDynamicColumnSettings('opportunity-list')

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[]) {
    syncColumns(columns)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  // tag 列配色映射：状态/线索等级标签沿用页面既有色彩规则，注入 DynamicTable 渲染带色标签
  // 注：leadLevel 有「空值占位 -」的条件渲染，仍走列插槽，此处仅供 stage 使用
  const listTagMaps = {
    stage: stageTagMap
  }

  const loading = ref(false)
  const tableData = ref<Opportunity[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  // 状态 Tab：active=进行中(活跃商机) / void=已作废(stage=8)
  const activeTab = ref<'active' | 'void'>('active')
  const filterForm = reactive({
    name: '',
    customerName: '',
    stage: undefined as number | undefined,
    source: undefined as number | undefined,
    leadLevel: undefined as string | undefined,
    ownerId: undefined as number | undefined,
    creatorId: undefined as number | undefined,
    dateRange: [] as string[]
  })

  /** 切换状态 Tab：重置分页与筛选后按新状态拉取 */
  function handleTabChange() {
    Object.assign(filterForm, {
      name: '',
      customerName: '',
      stage: undefined,
      source: undefined,
      leadLevel: undefined,
      ownerId: undefined,
      creatorId: undefined,
      dateRange: []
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
      const { data } = await getUserList({ page: 1, pageSize: 100 })
      userOptions.value = (data?.list || []).map((u: any) => ({ id: u.id, name: u.name }))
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

  /** 转招投标(4)与无效(8)状态不支持手动调整 */
  function canAdjustStage(row: Opportunity) {
    return row.stage !== 4 && row.stage !== 8
  }

  /** 打开状态调整弹窗 */
  function handleAdjustStage(row: Opportunity) {
    currentId.value = row.id
    currentStage.value = row.stage
    stageVisible.value = true
  }

  /** 判断下次跟进时间是否逾期 */
  function isOverdue(time: string | null) {
    return !!time && new Date(time).getTime() < Date.now()
  }

  async function fetchList() {
    loading.value = true
    try {
      const query = {
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        stage: filterForm.stage,
        source: filterForm.source,
        leadLevel: filterForm.leadLevel,
        ownerId: filterForm.ownerId,
        creatorId: filterForm.creatorId,
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
        page: pagination.page,
        pageSize: pagination.pageSize
      }
      // Tab 决定数据源：进行中走主列表，已作废走作废列表接口
      const { data } =
        activeTab.value === 'void'
          ? await getVoidOpportunityList(query)
          : await getOpportunityList(query)
      tableData.value = data?.list || []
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

  // 导出：封装于 useOpportunityExport（格式化/固定列/动态主体列/Excel 编排见 exportConfig.ts）
  const { exporting, progressText, handleExport, loadExportColumns } = useOpportunityExport(
    filterForm,
    () => activeTab.value === 'void'
  )
  function handleReset() {
    Object.assign(filterForm, {
      name: '',
      customerName: '',
      stage: undefined,
      source: undefined,
      leadLevel: undefined,
      ownerId: undefined,
      creatorId: undefined,
      dateRange: []
    })
    handleSearch()
  }

  function handleAdd() {
    formVisible.value = true
  }

  function handleViewDetail(row: Opportunity) {
    currentId.value = row.id
    detailVisible.value = true
  }

  async function handleConvert(row: Opportunity) {
    try {
      await ElMessageBox.confirm(`确认将商机"${row.name}"转为招投标项目吗？`, '提示', {
        type: 'warning'
      })
      await convertToBidding(row.id)
      ElMessage.success('已转为招投标项目')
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
    loadExportColumns()
    // 支持从客户详情等外部页面携带 detailId 跳转，自动打开对应商机详情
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
