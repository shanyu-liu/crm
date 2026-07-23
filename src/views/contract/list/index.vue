<!-- 合同列表页面：合同CRUD、详情（含收款计划、发票记录）、审批流程 -->
<template>
  <div class="contract-list">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <ElForm :model="filterForm" :inline="true" class="filter-form">
        <ElFormItem label="合同编号">
          <ElInput v-model="filterForm.code" placeholder="输入合同编号" clearable />
        </ElFormItem>
        <ElFormItem label="合同名称">
          <ElInput v-model="filterForm.name" placeholder="输入合同名称" clearable />
        </ElFormItem>
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.customerName" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem label="合同状态">
          <ElSelect v-model="filterForm.status" placeholder="请选择" clearable>
            <ElOption v-for="s in STATUS_OPTIONS" :key="s" :label="s" :value="s" />
          </ElSelect>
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
          <ElButton type="primary" :icon="Plus" @click="handleAdd">新增合同</ElButton>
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
          empty-text="暂无合同数据"
        >
          <ElTableColumn
            v-if="isVisible('code')"
            prop="code"
            label="合同编号"
            width="140"
            show-overflow-tooltip
          />
          <ElTableColumn prop="name" label="合同名称" min-width="220" show-overflow-tooltip>
            <template #default="{ row }">
              <ElButton link type="primary" @click="handleViewDetail(row as Contract)">{{
                row.name
              }}</ElButton>
            </template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('contractType')"
            prop="contractType"
            label="合同类型"
            width="110"
            align="center"
          >
            <template #default="{ row }">{{ CONTRACT_TYPE_MAP[row.contractType] || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('renewFlag')"
            prop="renewFlag"
            label="合同新续"
            width="100"
            align="center"
          >
            <template #default="{ row }">{{ row.renewFlag || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('customerName')"
            prop="customerName"
            label="客户名称"
            min-width="180"
            show-overflow-tooltip
          />
          <ElTableColumn
            v-if="isVisible('amount')"
            prop="amount"
            label="合同金额(万元)"
            width="130"
            align="right"
          >
            <template #default="{ row }">{{ row.amount.toLocaleString() }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('grossProfit')"
            prop="grossProfit"
            label="预估毛利(万元)"
            width="130"
            align="right"
          >
            <template #default="{ row }">{{ row.grossProfit ?? '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('signDate')"
            prop="signDate"
            label="签订日期"
            width="120"
            align="center"
          />
          <ElTableColumn
            v-if="isVisible('effectiveDate')"
            prop="effectiveDate"
            label="生效日期"
            width="120"
            align="center"
          >
            <template #default="{ row }">{{ row.effectiveDate || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('expiryDate')"
            prop="expiryDate"
            label="到期日期"
            width="120"
            align="center"
          />
          <ElTableColumn
            v-if="isVisible('renewMode')"
            prop="renewMode"
            label="续签方式"
            width="110"
            align="center"
          >
            <template #default="{ row }">{{ row.renewMode || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('deliveryCategory')"
            prop="deliveryCategory"
            label="交付业务类别"
            min-width="140"
            show-overflow-tooltip
          >
            <template #default="{ row }">{{ row.deliveryCategory || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('legalReview')"
            prop="legalReview"
            label="是否法务审核"
            width="120"
            align="center"
          >
            <template #default="{ row }">{{ row.legalReview ? '是' : '否' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('archiveOriginal')"
            prop="archiveOriginal"
            label="是否原件归档"
            width="120"
            align="center"
          >
            <template #default="{ row }">{{ row.archiveOriginal || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('status')"
            prop="status"
            label="合同状态"
            width="100"
            align="center"
          >
            <template #default="{ row }">
              <ElTag :type="statusTagMap[row.status]" size="small" disable-transitions>{{
                row.status
              }}</ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn v-if="isVisible('ownerName')" prop="ownerName" label="负责人" width="110" />
          <ElTableColumn
            label="操作"
            width="240"
            align="center"
            fixed="right"
            :resizable="false"
          >
            <template #default="{ row }">
              <ElButton link type="primary" @click="handleViewDetail(row as Contract)"
                >详情</ElButton
              >
              <ElButton link type="primary" @click="openHistory(row as Contract)">操作日志</ElButton>
              <ElButton link type="danger" @click="handleDelete(row as Contract)">删除</ElButton>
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

    <!-- 详情抽屉（含收款计划、发票记录、续签/顺延） -->
    <ContractDetail v-model:open="detailVisible" :contract-id="currentId" @refresh="fetchList" />
    <!-- 新增合同弹窗：本页面弹出起拟，不跳转独立页面 -->
    <ContractCreateDialog v-model:open="createVisible" @success="fetchList" />
    <!-- 操作日志抽屉：展示当前合同的全流程操作日志 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="contract"
      :entity-id="historyId"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Search, Plus } from '@element-plus/icons-vue'
  import { getContractList, deleteContract, type Contract } from '@/api/contract'
  import ContractDetail from './components/ContractDetail.vue'
  import ContractCreateDialog from './components/ContractCreateDialog.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useColumnSettings } from '@/composables/useColumnSettings'

  defineOptions({ name: 'ContractList' })

  const STATUS_OPTIONS = ['草稿', '审批中', '已生效', '已到期', '已终止']
  const statusTagMap: Record<string, 'info' | 'warning' | 'success' | 'danger'> = {
    草稿: 'info',
    审批中: 'warning',
    已生效: 'success',
    已到期: 'info',
    已终止: 'danger'
  }
  // 合同类型枚举（与详情保持一致）
  const CONTRACT_TYPE_MAP: Record<number, string> = {
    1: '框架合同',
    2: '商务合同',
    3: '战略合同',
    4: '常规合同',
    5: '子合同',
    6: '备忘录',
    7: '终止合同'
  }

  // 列显示配置：重要字段默认显示，其余默认隐藏
  const { checkList, isVisible, reset: resetColumns } = useColumnSettings('contract-list', [
    { prop: 'code', label: '合同编号', defaultVisible: true },
    { prop: 'contractType', label: '合同类型', defaultVisible: false },
    { prop: 'renewFlag', label: '合同新续', defaultVisible: false },
    { prop: 'customerName', label: '客户名称', defaultVisible: true },
    { prop: 'amount', label: '合同金额(万元)', defaultVisible: true },
    { prop: 'grossProfit', label: '预估毛利(万元)', defaultVisible: false },
    { prop: 'signDate', label: '签订日期', defaultVisible: true },
    { prop: 'effectiveDate', label: '生效日期', defaultVisible: false },
    { prop: 'expiryDate', label: '到期日期', defaultVisible: true },
    { prop: 'renewMode', label: '续签方式', defaultVisible: false },
    { prop: 'deliveryCategory', label: '交付业务类别', defaultVisible: false },
    { prop: 'legalReview', label: '是否法务审核', defaultVisible: false },
    { prop: 'archiveOriginal', label: '是否原件归档', defaultVisible: false },
    { prop: 'status', label: '合同状态', defaultVisible: true },
    { prop: 'ownerName', label: '负责人', defaultVisible: true }
  ])

  const loading = ref(false)
  const tableData = ref<Contract[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({ code: '', name: '', customerName: '', status: '' })

  const detailVisible = ref(false)
  const currentId = ref<number | null>(null)
  const createVisible = ref(false)
  // 操作日志抽屉状态
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getContractList({
        code: filterForm.code || undefined,
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        status: filterForm.status || undefined,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取合同列表失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, { code: '', name: '', customerName: '', status: '' })
    handleSearch()
  }

  // 新增合同：本页面弹出起拟弹窗，不跳转独立页面
  function handleAdd() {
    createVisible.value = true
  }

  function handleViewDetail(row: Contract) {
    currentId.value = row.id
    detailVisible.value = true
  }

  // 打开操作日志抽屉
  function openHistory(row: Contract) {
    historyId.value = row.id
    historyVisible.value = true
  }

  async function handleDelete(row: Contract) {
    try {
      await ElMessageBox.confirm(`确定删除合同"${row.name}"吗？删除后将无法恢复`, '提示', {
        type: 'warning'
      })
      await deleteContract(row.id)
      ElMessage.success('删除成功')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  onMounted(fetchList)
</script>

<style lang="scss" scoped>
  .contract-list {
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
