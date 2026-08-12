<!-- 商机列表页面：商机的筛选、列表、增删改、跟进、转招投标入口 -->
<template>
  <div class="opportunity-list">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card annot-oppo-list-filter-main">
      <ElForm :model="filterForm" :inline="true" class="filter-form">
        <ElFormItem label="商机名称">
          <ElInput v-model="filterForm.name" placeholder="输入商机名称" clearable />
        </ElFormItem>
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.customerName" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem label="商机状态">
          <ElSelect v-model="filterForm.stage" placeholder="请选择" clearable>
            <ElOption v-for="s in STAGE_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="线索来源渠道">
          <ElSelect v-model="filterForm.source" placeholder="请选择" clearable>
            <ElOption
              v-for="s in SOURCE_FILTER_OPTIONS"
              :key="s.value"
              :label="s.label"
              :value="s.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="线索等级">
          <ElSelect v-model="filterForm.leadLevel" placeholder="请选择" clearable>
            <ElOption
              v-for="l in LEAD_LEVEL_OPTIONS"
              :key="l.value"
              :label="l.label"
              :value="l.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="负责人">
          <ElSelect v-model="filterForm.ownerId" placeholder="请选择" filterable clearable>
            <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="创建人">
          <ElSelect v-model="filterForm.creatorId" placeholder="请选择" filterable clearable>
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
        <ElFormItem>
          <ElButton type="primary" :icon="Search" @click="handleSearch">搜索</ElButton>
          <ElButton @click="handleReset">重置</ElButton>
        </ElFormItem>
      </ElForm>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <ElButton
          type="primary"
          :icon="Plus"
          class="annot-oppo-list-action-add"
          @click="handleAdd"
          >新增商机</ElButton
        >
        <ElButton :icon="Upload" @click="importVisible = true">批量导入</ElButton>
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
        >
          <!-- name 列：可点跳商机详情（链接非配置可表达，走列插槽逃生舱） -->
          <template #col:name="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Opportunity)">{{
              row.name
            }}</ElButton>
          </template>
          <!-- source 列：线索来源渠道枚举映射为文案 -->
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
          <!-- 尾部操作列：详情/调整状态(条件)/转招投标(条件)/删除，不参与编排 -->
          <template #actions="{ row }">
            <ElButton
              link
              type="primary"
              class="annot-oppo-list-action-edit"
              @click="handleViewDetail(row as Opportunity)"
              >详情</ElButton
            >
            <ElButton
              v-if="canAdjustStage(row as Opportunity)"
              link
              type="warning"
              @click="handleAdjustStage(row as Opportunity)"
            >
              调整状态
            </ElButton>
            <ElButton
              v-if="(row as Opportunity).stage === 3"
              link
              type="success"
              class="annot-oppo-list-action-convert"
              @click="handleConvert(row as Opportunity)"
            >
              转招投标
            </ElButton>
            <ElButton
              link
              type="danger"
              class="annot-oppo-list-action-delete"
              @click="handleDelete(row as Opportunity)"
              >删除</ElButton
            >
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
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Search, Plus, Download, Upload } from '@element-plus/icons-vue'
  import {
    getOpportunityList,
    deleteOpportunity,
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
  import { useColumnSettings } from '@/composables/useColumnSettings'
  import { getUserList } from '@/api/organization'
  import { useOpportunityExport } from './exportConfig'

  defineOptions({ name: 'OpportunityList' })

  // 列显示配置：重要字段默认显示，其余默认隐藏（运行时显隐，叠加在编排配置列之上）
  const { checkList, reset: resetColumns } = useColumnSettings('opportunity-list', [
    { prop: 'id', label: '商机ID', defaultVisible: true },
    { prop: 'customerName', label: '客户单位', defaultVisible: true },
    { prop: 'stage', label: '商机状态', defaultVisible: true },
    { prop: 'source', label: '线索来源渠道', defaultVisible: true },
    { prop: 'leadLevel', label: '线索等级', defaultVisible: true },
    { prop: 'businessTypes', label: '项目类型', defaultVisible: false },
    { prop: 'budget', label: '商机金额(万元)', defaultVisible: true },
    { prop: 'ownerName', label: '负责人', defaultVisible: true },
    { prop: 'creatorName', label: '创建人', defaultVisible: true },
    { prop: 'nextFollowTime', label: '下次跟进', defaultVisible: true },
    { prop: 'createTime', label: '创建时间', defaultVisible: true },
    { prop: 'updateTime', label: '更新时间', defaultVisible: true }
  ])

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
      const { data } = await getOpportunityList({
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
      })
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
  const { exporting, progressText, handleExport, loadExportColumns } =
    useOpportunityExport(filterForm)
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

  async function handleDelete(row: Opportunity) {
    try {
      await ElMessageBox.confirm(`确定删除商机"${row.name}"吗？删除后将无法恢复`, '提示', {
        type: 'warning'
      })
      await deleteOpportunity(row.id)
      ElMessage.success('删除成功')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  onMounted(() => {
    loadUsers()
    fetchList()
    loadExportColumns()
  })
</script>

<style lang="scss" scoped>
  .opportunity-list {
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

      .overdue-text {
        color: var(--el-color-danger);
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
