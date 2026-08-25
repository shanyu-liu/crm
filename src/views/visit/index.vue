<!-- 客户拜访管理页面：筛选、列表、新增/编辑、查看详情、删除 -->
<template>
  <div class="visit-record">
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.customerName" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem label="申请人">
          <ElInput v-model="filterForm.applicant" placeholder="输入申请人" clearable />
        </ElFormItem>
        <ElFormItem label="申请部门">
          <ElInput v-model="filterForm.applicantDept" placeholder="输入申请部门" clearable />
        </ElFormItem>
        <ElFormItem label="拜访方式">
          <ElSelect fit-input-width filterable v-model="filterForm.visitMethod" placeholder="请选择" clearable>
            <ElOption v-for="m in VISIT_METHOD_OPTIONS" :key="m" :label="m" :value="m" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="客户等级">
          <ElSelect fit-input-width filterable v-model="filterForm.customerGrade" placeholder="请选择" clearable>
            <ElOption v-for="g in GRADE_OPTIONS" :key="g.value" :label="g.label" :value="g.value" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="职务层级">
          <ElSelect fit-input-width filterable v-model="filterForm.jobLevel" placeholder="请选择" clearable>
            <ElOption v-for="j in JOB_LEVEL_OPTIONS" :key="j" :label="j" :value="j" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="拜访日期">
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

    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <ElButton :icon="Download" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
        <ElButton :icon="Upload" @click="importVisible = true">批量导入</ElButton>
        <ElButton type="primary" :icon="Plus" @click="handleAdd">新增拜访</ElButton>
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
      </div>

      <div class="table-container">
        <!-- 配置驱动列表：列由「拜访记录/列表列」编排决定；等级/附件/待办派生列走插槽，列显隐走 hiddenCodes -->
        <DynamicTable
          menu="customer"
          sub-page="visit_record"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          height="100%"
          empty-text="暂无拜访记录"
          :action-width="230"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 客户等级：有值带色 tag、空值纯文本 '-' -->
          <template #col:customerGrade="{ row }">
            <ElTag
              v-if="row.customerGrade"
              :type="gradeTagMap[row.customerGrade]?.tagType || 'info'"
              size="small"
              disable-transitions
            >
              {{ gradeTagMap[row.customerGrade]?.label || row.customerGrade }}
            </ElTag>
            <span v-else>-</span>
          </template>
          <!-- 附件：计数派生 -->
          <template #col:attachments="{ row }">{{ row.attachments?.length || 0 }} 个</template>
          <!-- 待办：计数派生 -->
          <template #col:todoList="{ row }">{{ row.todoList?.length || 0 }} 项</template>
          <!-- 操作列 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleView(row as Visit)">详情</ElButton>
            <AuditLogButton entity-type="visit" :entity-id="(row as Visit).id" />
            <ElButton link type="danger" @click="handleDelete(row as Visit)">删除</ElButton>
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

    <VisitFormDialog v-model:open="formVisible" @success="fetchList" />
    <VisitDetailDrawer v-model:open="detailVisible" :record="currentRecord" @success="fetchList" />
    <!-- 批量导入对话框 -->
    <ImportDialog
      v-model="importVisible"
      object-name="拜访记录"
      :fields="VISIT_IMPORT_FIELDS"
      :preload="preloadVisitRefs"
      :enrich="enrichVisitRow"
      :submit-row="submitVisitRow"
      @success="fetchList"
    />

  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, onMounted } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Download, Upload } from '@element-plus/icons-vue'
  import {
    getVisitList,
    getVisitDetail,
    deleteVisit,
    VISIT_METHOD_OPTIONS,
    JOB_LEVEL_OPTIONS,
    type Visit
  } from '@/api/visit'
  import { gradeTagMap, GRADE_OPTIONS } from '@/api/customer'
  import { useVisitExport } from './exportConfig'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import VisitFormDialog from './components/VisitFormDialog.vue'
  import VisitDetailDrawer from './components/VisitDetailDrawer.vue'
  import ImportDialog from '@/components/ImportDialog/index.vue'
  import {
    VISIT_IMPORT_FIELDS,
    preloadVisitRefs,
    enrichVisitRow,
    submitVisitRow
  } from './importConfig'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'

  defineOptions({ name: 'VisitRecord' })

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const { checkList, syncColumns, reset: resetColumns } = useDynamicColumnSettings('visit-list')

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[]) {
    syncColumns(columns)
  }

  // 未勾选的列 dictCode，透传 DynamicTable 运行时隐藏（叠加在编排配置之上，不改配置）
  const hiddenCodes = computed(() =>
    checkList.value.filter((c) => !c.checked).map((c) => c.prop)
  )

  const loading = ref(false)
  const tableData = ref<Visit[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    customerName: '',
    applicant: '',
    applicantDept: '',
    visitMethod: '',
    customerGrade: undefined as 'A' | 'B' | 'C' | undefined,
    jobLevel: '',
    dateRange: [] as string[]
  })

  const formVisible = ref(false)
  const detailVisible = ref(false)
  const importVisible = ref(false)
  const currentRecord = ref<Visit | null>(null)


  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getVisitList({
        customerName: filterForm.customerName || undefined,
        applicant: filterForm.applicant || undefined,
        applicantDept: filterForm.applicantDept || undefined,
        visitMethod: filterForm.visitMethod || undefined,
        customerGrade: filterForm.customerGrade,
        jobLevel: filterForm.jobLevel || undefined,
        startDate: filterForm.dateRange?.[0],
        endDate: filterForm.dateRange?.[1],
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取拜访记录失败')
    } finally {
      loading.value = false
    }
  }

  // 导出：主体列跟随「拜访记录/拜访基本信息」编排增删，前后固定系统列，配置见 exportConfig.ts；
  // 附件/待办各成一个 Sheet，通过拜访编号+客户名称关联主表
  const { exporting, progressText, handleExport, loadExportColumns } = useVisitExport(filterForm)

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, {
      customerName: '',
      applicant: '',
      applicantDept: '',
      visitMethod: '',
      customerGrade: undefined,
      jobLevel: '',
      dateRange: []
    })
    handleSearch()
  }

  function handleAdd() {
    formVisible.value = true
  }

  function handleView(row: Visit) {
    currentRecord.value = row
    detailVisible.value = true
  }

  async function handleDelete(row: Visit) {
    try {
      await ElMessageBox.confirm(`确定删除该拜访记录吗？`, '提示', { type: 'warning' })
      await deleteVisit(row.id)
      ElMessage.success('删除成功')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  const route = useRoute()
  const router = useRouter()

  onMounted(async () => {
    fetchList()
    // 拉取配置驱动的导出主体列（跟随基本信息编排）
    loadExportColumns()
    // 支持从客户详情等外部页面携带 detailId 跳转，按 id 拉取详情并打开抽屉
    const detailId = Number(route.query.detailId)
    if (detailId) {
      // 消费后立即清除 query，避免刷新页面重复弹出详情
      router.replace({ query: {} })
      try {
        const { data } = await getVisitDetail(detailId)
        if (data) {
          currentRecord.value = data
          detailVisible.value = true
        }
      } catch (error: any) {
        ElMessage.error(error.message || '获取拜访记录失败')
      }
    }
  })
</script>

<style lang="scss" scoped>
  .visit-record {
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

      .pagination-container {
        display: flex;
        justify-content: flex-end;
        margin-top: 16px;
        flex-shrink: 0;
      }
    }
  }
</style>
