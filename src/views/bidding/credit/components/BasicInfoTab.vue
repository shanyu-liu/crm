<!-- 企业基础信息页签：投标主体基础信息登记，列表 + 新增/编辑/删除 -->
<template>
  <div class="tab-wrap">
    <div class="tab-toolbar">
      <ElInput
        v-model="filterName"
        placeholder="按公司名称筛选"
        clearable
        :prefix-icon="Search"
        style="width: 240px"
        @input="handleFilter"
      />
      <div class="toolbar-actions">
        <ElButton
          plain
          type="primary"
          :icon="Download"
          :disabled="!selectedRows.length"
          @click="handleBatchDownload"
          >批量下载{{ selectedRows.length ? `(${selectedRows.length})` : '' }}</ElButton
        >
        <ElButton :icon="Document" :loading="exporting" @click="handleExport">导出 Excel</ElButton>
        <ElButton type="primary" :icon="Plus" @click="handleAdd">新增投标主体</ElButton>
      </div>
    </div>
    <div class="tab-table">
      <!-- 投标主体列表：列表列走配置驱动,含多选,createTime空值走引擎'-',操作走#actions -->
      <DynamicTable
        menu="bidding"
        sub-page="bidding_credit"
        sub-module="basic_list_column"
        :data="list as unknown as Record<string, unknown>[]"
        :data-loading="loading"
        height="100%"
        selection
        :selection-width="46"
        :action-width="270"
        empty-text="暂无数据"
        @selection-change="(rows) => handleSelectionChange(rows as unknown as CreditBasic[])"
      >
        <template #actions="{ row }">
          <ElButton link type="primary" @click="handleDetail(row as CreditBasic)">详情</ElButton>
          <ElButton link type="primary" @click="handleEdit(row as CreditBasic)">编辑</ElButton>
          <ElButton link type="primary" @click="openHistory((row as CreditBasic).id)"
            >操作日志</ElButton
          >
          <ElButton link type="danger" @click="handleDelete(row as CreditBasic)">删除</ElButton>
        </template>
      </DynamicTable>
    </div>
    <div class="tab-pager">
      <ElPagination
        v-model:current-page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :total="pagination.total"
        :page-sizes="[10, 20, 50]"
        layout="total, sizes, prev, pager, next"
        @size-change="fetchList"
        @current-change="fetchList"
      />
    </div>

    <ElDialog
      v-model="dialogVisible"
      :title="isEditing ? '编辑投标主体' : '新增投标主体'"
      width="760px"
    >
      <!-- 配置驱动表单子组件：v-if 保证每次打开重新挂载，触发按 editData 回填/清空 -->
      <CreditBasicInfoEdit
        v-if="dialogVisible"
        ref="editRef"
        :edit-data="editData"
        @success="handleSaved"
      />
      <template #footer>
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="editRef?.submitting" @click="handleSubmit">确定</ElButton>
      </template>
    </ElDialog>

    <AssetDetailDrawer
      v-model="detailVisible"
      :title="detailTitle"
      :field-location="{ menu: 'bidding', subPage: 'bidding_credit', subModule: 'credit_basic_detail' }"
      :entity="detailEntity as unknown as Record<string, unknown>"
      :table-configs="detailTableConfigs"
      :attachments="detailAttachments"
    />

    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="creditBasic"
      :entity-id="historyId"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, computed } from 'vue'
  import { useDebounceFn } from '@vueuse/core'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Search, Download, Document } from '@element-plus/icons-vue'
  import {
    getBasicList,
    deleteBasic,
    type CreditBasic
  } from '@/api/enterpriseCredit'
  import { useCreditBasicExport } from '../exportConfig'
  import CreditBasicInfoEdit from './CreditBasicInfoEdit.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import AssetDetailDrawer from '@/components/AssetDetailDrawer/index.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'
  import { useCreditList } from '../useCreditList'
  import { useCreditAssets } from '../useCreditAssets'

  const filterName = ref('')

  // 操作日志抽屉
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)
  /** 打开某条记录的操作日志 */
  function openHistory(id: number) {
    historyId.value = id
    historyVisible.value = true
  }
  const { loading, list, pagination, fetchList } = useCreditList<CreditBasic>((p) =>
    getBasicList({ companyName: filterName.value || undefined, ...p })
  )

  // 导出：配置驱动主体列(跟随 credit_basic 编排增删)，按当前筛选拉全量
  const { exporting, handleExport, loadExportColumns } = useCreditBasicExport(() => filterName.value)
  const handleFilter = useDebounceFn(() => {
    pagination.page = 1
    fetchList()
  }, 300)

  // 多选批量下载 + 查看详情
  const {
    selectedRows,
    handleSelectionChange,
    handleBatchDownload,
    detailVisible,
    detailTitle,
    detailAttachments,
    openDetail
  } = useCreditAssets<CreditBasic>((row) => [row.licenseFile, row.leaseFile, row.introFile])

  // 配置驱动详情：字段区/子表列由「投标主体详情字段」等编排位置驱动，此处只提供数据源实体
  const detailEntity = ref<CreditBasic | null>(null)
  // 明细子表配置：列走编排（分支机构/财务信息列位置），仅提供标题+位置+行数据+导出名
  const detailTableConfigs = computed(() => {
    const row = detailEntity.value
    if (!row) return []
    return [
      {
        title: '分支机构',
        location: {
          menu: 'bidding',
          subPage: 'bidding_credit',
          subModule: 'credit_basic_branch_column'
        },
        rows: (row.branches || []) as unknown as Record<string, unknown>[],
        exportFileName: `${row.companyName}-分支机构`
      },
      {
        title: '财务信息',
        location: {
          menu: 'bidding',
          subPage: 'bidding_credit',
          subModule: 'credit_basic_finance_column'
        },
        rows: (row.finances || []) as unknown as Record<string, unknown>[],
        exportFileName: `${row.companyName}-财务信息`
      }
    ]
  })

  function handleDetail(row: CreditBasic) {
    detailEntity.value = row
    // openDetail 复用抽屉标题/附件状态与显隐；字段与子表改由配置驱动，fields 传空占位
    openDetail({
      title: `投标主体详情 - ${row.companyName}`,
      fields: [],
      attachments: [
        { label: '营业执照', fileName: row.licenseFile },
        { label: '租赁地址合同', fileName: row.leaseFile },
        { label: '公司简介', fileName: row.introFile }
      ]
    })
  }

  const dialogVisible = ref(false)
  const isEditing = ref(false)
  // 当前编辑的投标主体（新增为 null）；传给配置驱动子组件回填
  const editData = ref<CreditBasic | null>(null)
  const editRef = ref<InstanceType<typeof CreditBasicInfoEdit>>()

  function handleAdd() {
    isEditing.value = false
    editData.value = null
    dialogVisible.value = true
  }
  function handleEdit(row: CreditBasic) {
    isEditing.value = true
    editData.value = row
    dialogVisible.value = true
  }
  async function handleDelete(row: CreditBasic) {
    try {
      await ElMessageBox.confirm(`确定删除投标主体"${row.companyName}"吗？`, '提示', {
        type: 'warning'
      })
      await deleteBasic(row.id)
      ElMessage.success('删除成功')
      fetchList()
    } catch (e: any) {
      if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '删除失败')
    }
  }
  /** 触发子组件提交 */
  function handleSubmit() {
    editRef.value?.submit()
  }
  /** 子组件保存成功：关闭弹窗并刷新列表 */
  function handleSaved() {
    dialogVisible.value = false
    fetchList()
  }

  fetchList()
  // 拉取配置驱动的导出主体列(跟随 credit_basic 编排)
  loadExportColumns()
</script>

<style lang="scss" scoped>
  @use '../creditTab.scss';
  .toolbar-actions {
    display: flex;
    gap: 12px;
  }
</style>
