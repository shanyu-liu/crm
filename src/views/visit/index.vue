<!-- 客户拜访管理页面：筛选、列表、新增/编辑、查看详情、删除 -->
<template>
  <div class="visit-record">
    <ElCard shadow="never" class="filter-card">
      <ElForm :model="filterForm" :inline="true" class="filter-form">
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.customerName" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem label="申请人">
          <ElInput v-model="filterForm.applicant" placeholder="输入申请人" clearable />
        </ElFormItem>
        <ElFormItem label="拜访方式">
          <ElSelect v-model="filterForm.visitMethod" placeholder="请选择" clearable>
            <ElOption v-for="m in VISIT_METHOD_OPTIONS" :key="m" :label="m" :value="m" />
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
        <ElFormItem>
          <ElButton type="primary" :icon="Search" @click="handleSearch">搜索</ElButton>
          <ElButton @click="handleReset">重置</ElButton>
        </ElFormItem>
      </ElForm>
    </ElCard>

    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <div class="header-left">
          <ElButton type="primary" :icon="Plus" @click="handleAdd">新增拜访</ElButton>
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
          empty-text="暂无拜访记录"
        >
          <ElTableColumn prop="visitDate" label="拜访日期" width="110" align="center" />
          <ElTableColumn
            v-if="isVisible('applicant')"
            prop="applicant"
            label="申请人"
            width="90"
          />
          <ElTableColumn
            v-if="isVisible('applicantDept')"
            prop="applicantDept"
            label="申请部门"
            min-width="110"
            show-overflow-tooltip
          />
          <ElTableColumn
            prop="customerName"
            label="客户名称"
            min-width="180"
            show-overflow-tooltip
          />
          <ElTableColumn
            v-if="isVisible('parentCustomer')"
            prop="parentCustomer"
            label="上级客户"
            min-width="150"
            show-overflow-tooltip
          >
            <template #default="{ row }">{{ row.parentCustomer || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('subCustomers')"
            prop="subCustomers"
            label="下级客户"
            min-width="150"
            show-overflow-tooltip
          >
            <template #default="{ row }">{{ row.subCustomers || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('customerGrade')"
            prop="customerGrade"
            label="客户等级"
            width="90"
            align="center"
          >
            <template #default="{ row }">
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
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('keyContact')"
            prop="keyContact"
            label="客户关键人"
            width="100"
            show-overflow-tooltip
          />
          <ElTableColumn
            v-if="isVisible('contactDept')"
            prop="contactDept"
            label="所在部门"
            min-width="120"
            show-overflow-tooltip
          />
          <ElTableColumn
            v-if="isVisible('jobLevel')"
            prop="jobLevel"
            label="职务层级"
            width="90"
            align="center"
          />
          <ElTableColumn
            v-if="isVisible('visitMethod')"
            prop="visitMethod"
            label="拜访方式"
            width="100"
            align="center"
          />
          <ElTableColumn
            v-if="isVisible('communication')"
            prop="communication"
            label="沟通内容"
            min-width="200"
            show-overflow-tooltip
          />
          <ElTableColumn
            v-if="isVisible('createTime')"
            prop="createTime"
            label="创建时间"
            width="160"
            align="center"
          >
            <template #default="{ row }">{{ row.createTime || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn v-if="isVisible('attachments')" label="附件" width="80" align="center">
            <template #default="{ row }">{{ row.attachments?.length || 0 }} 个</template>
          </ElTableColumn>
          <ElTableColumn v-if="isVisible('todoList')" label="TO DO清单" width="100" align="center">
            <template #default="{ row }">{{ row.todoList?.length || 0 }} 项</template>
          </ElTableColumn>
          <ElTableColumn
            label="操作"
            width="230"
            align="center"
            fixed="right"
            :resizable="false"
          >
            <template #default="{ row }">
              <ElButton link type="primary" @click="handleView(row as Visit)">详情</ElButton>
              <ElButton link type="primary" @click="openHistory(row as Visit)">操作日志</ElButton>
              <ElButton link type="danger" @click="handleDelete(row as Visit)">删除</ElButton>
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

    <VisitFormDialog v-model:open="formVisible" @success="fetchList" />
    <VisitDetailDialog v-model:open="detailVisible" :record="currentRecord" @success="fetchList" />

    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer v-model:open="historyVisible" entity-type="visit" :entity-id="historyId" />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Search, Plus } from '@element-plus/icons-vue'
  import {
    getVisitList,
    deleteVisit,
    VISIT_METHOD_OPTIONS,
    type Visit
  } from '@/api/visit'
  import { gradeTagMap } from '@/api/customer'
  import VisitFormDialog from './components/VisitFormDialog.vue'
  import VisitDetailDialog from './components/VisitDetailDialog.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useColumnSettings } from '@/composables/useColumnSettings'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'

  defineOptions({ name: 'VisitRecord' })

  // 列显示配置：拜访日期/客户名称为固定关键列不纳入配置，其余可勾选
  const { checkList, isVisible, reset: resetColumns } = useColumnSettings('visit-list', [
    { prop: 'applicant', label: '申请人', defaultVisible: true },
    { prop: 'applicantDept', label: '申请部门', defaultVisible: true },
    { prop: 'parentCustomer', label: '上级客户', defaultVisible: true },
    { prop: 'subCustomers', label: '下级客户', defaultVisible: true },
    { prop: 'customerGrade', label: '客户等级', defaultVisible: true },
    { prop: 'keyContact', label: '客户关键人', defaultVisible: true },
    { prop: 'contactDept', label: '所在部门', defaultVisible: true },
    { prop: 'jobLevel', label: '职务层级', defaultVisible: true },
    { prop: 'visitMethod', label: '拜访方式', defaultVisible: true },
    { prop: 'communication', label: '沟通内容', defaultVisible: true },
    { prop: 'createTime', label: '创建时间', defaultVisible: false },
    { prop: 'attachments', label: '附件', defaultVisible: true },
    { prop: 'todoList', label: 'TO DO清单', defaultVisible: true }
  ])

  const loading = ref(false)
  const tableData = ref<Visit[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    customerName: '',
    applicant: '',
    visitMethod: '',
    dateRange: [] as string[]
  })

  const formVisible = ref(false)
  const detailVisible = ref(false)
  const currentRecord = ref<Visit | null>(null)

  // 操作日志抽屉
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)
  function openHistory(row: Visit) {
    historyId.value = row.id
    historyVisible.value = true
  }

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getVisitList({
        customerName: filterForm.customerName || undefined,
        applicant: filterForm.applicant || undefined,
        visitMethod: filterForm.visitMethod || undefined,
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

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, { customerName: '', applicant: '', visitMethod: '', dateRange: [] })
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

  onMounted(fetchList)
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

      .pagination-container {
        display: flex;
        justify-content: flex-end;
        margin-top: 16px;
        flex-shrink: 0;
      }
    }
  }
</style>
