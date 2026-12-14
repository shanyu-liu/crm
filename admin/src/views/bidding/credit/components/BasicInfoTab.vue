<!-- 企业基础信息页签：投标主体基础信息登记，列表 + 新增/编辑/删除 -->
<template>
  <div class="tab-wrap">
    <div class="tab-toolbar">
      <ElInput
        v-model="filterName"
        placeholder="按档案编号/公司名称筛选"
        clearable
        :prefix-icon="Search"
        style="width: 240px"
        @input="handleFilter"
      />
      <div class="toolbar-actions">
        <!-- 工具栏按钮按 bidding:credit:* 按钮权限显隐（与资质证照页签共用一组） -->
        <ElButton
          v-if="canDownload"
          plain
          type="primary"
          :icon="Download"
          :disabled="!selectedRows.length"
          @click="handleBatchDownload"
          >批量下载{{ selectedRows.length ? `(${selectedRows.length})` : '' }}</ElButton
        >
        <ElButton
          v-if="hasAuth('bidding:credit:export')"
          :icon="Document"
          :loading="exporting"
          @click="handleExport"
          >导出 Excel</ElButton
        >
        <ElButton
          v-if="hasAuth('bidding:credit:add')"
          type="primary"
          :icon="Plus"
          @click="handleAdd"
          >新增投标主体</ElButton
        >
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
        :selection="canDownload"
        :selection-width="46"
        :action-width="270"
        empty-text="暂无数据"
        @selection-change="(rows) => handleSelectionChange(rows as unknown as CreditBasic[])"
        @columns-loaded="(cols) => (listColumns = cols)"
      >
        <!-- 行内按钮按 bidding:credit:* 逐个显隐，全无权限时整列隐藏 -->
        <template v-if="hasAnyRowAction" #actions="{ row }">
          <ElButton v-if="canDetail" link type="primary" @click="handleDetail(row as CreditBasic)"
            >详情</ElButton
          >
          <ElButton
            v-if="hasAuth('bidding:credit:delete')"
            link
            type="danger"
            @click="handleDelete(row as CreditBasic)"
            >删除</ElButton
          >
          <AuditLogButton
            v-if="hasAuth('bidding:credit:audit-log')"
            entity-type="creditBasic"
            :entity-id="(row as CreditBasic).id"
          />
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

    <!-- 新增投标主体弹窗（编辑已迁入详情抽屉就地编辑） -->
    <ElDrawer v-model="dialogVisible" title="新增投标主体" size="1600px">
      <!-- 配置驱动表单子组件：v-if 保证每次打开重新挂载，触发清空 -->
      <CreditBasicInfoEdit
        v-if="dialogVisible"
        ref="addRef"
        :edit-data="null"
        @success="handleAdded"
      />
      <template #footer>
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="addRef?.submitting" @click="handleAddSubmit"
          >确定</ElButton
        >
      </template>
    </ElDrawer>

    <!-- 详情抽屉（含基本信息就地编辑） -->
    <AssetDetailDrawer
      v-model="detailVisible"
      v-model:edit-mode="detailEditMode"
      :title="detailTitle"
      :field-location="{
        menu: 'bidding',
        subPage: 'bidding_credit',
        subModule: 'credit_basic_detail'
      }"
      :entity="detailEntity as unknown as Record<string, unknown>"
      :table-configs="detailTableConfigs"
      :attachments="detailAttachments"
      :download-disabled-reason="canDownload ? '' : NO_DOWNLOAD_TIP"
      :editable="hasAuth('bidding:credit:edit')"
      :saving="detailEditRef?.submitting"
      @save="handleDetailSave"
    >
      <!-- 编辑态：复用统一编辑表单 -->
      <template #edit>
        <CreditBasicInfoEdit
          v-if="detailEditMode"
          ref="detailEditRef"
          :edit-data="detailEntity"
          @success="handleDetailSaved"
        />
      </template>
    </AssetDetailDrawer>
  </div>
</template>

<script setup lang="ts">
  import { ref, computed } from 'vue'
  import { useDebounceFn } from '@vueuse/core'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Search, Download, Document } from '@element-plus/icons-vue'
  import { getBasicList, deleteBasic, type CreditBasic } from '@/api/enterpriseCredit'
  import { useCreditBasicExport } from '../exportConfig'
  import CreditBasicInfoEdit from './CreditBasicInfoEdit.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import AssetDetailDrawer from '@/components/AssetDetailDrawer/index.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { useCreditList } from '../useCreditList'
  import { useCreditAssets } from '../useCreditAssets'
  import { useAuth } from '@/composables/useAuth'

  const filterName = ref('')

  // 按钮权限：超管恒有全部权限，其余按登录人角色授权的 bidding:credit:* 判定（与资质证照页签共用一组）
  const { hasAuth } = useAuth()
  const canDetail = computed(() => hasAuth('bidding:credit:detail'))
  // 下载覆盖批量下载与详情内附件下载；无权限时同时隐藏多选列
  const canDownload = computed(() => hasAuth('bidding:credit:download'))
  const NO_DOWNLOAD_TIP = '无下载权限，请联系管理员'

  /** 行内是否至少有一个按钮有权限；全无时不提供操作列插槽，整列隐藏 */
  const hasAnyRowAction = computed(() =>
    ['detail', 'delete', 'audit-log'].some((a) => hasAuth(`bidding:credit:${a}`))
  )

  const { loading, list, pagination, fetchList } = useCreditList<CreditBasic>((p) =>
    getBasicList({ companyName: filterName.value || undefined, ...p })
  )

  // 列表已加载的列：供导出使用，导出列与列表列一模一样
  const listColumns = ref<PlacementFieldItem[]>([])

  // 导出：主表列跟随列表列，按当前筛选拉全量
  const { exporting, handleExport } = useCreditBasicExport(() => filterName.value, listColumns)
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

  /** 由主体数据装配详情附件清单：三项基础附件 + 各年度财务的审计报告与完税证明（按年度标注） */
  function buildDetailAttachments(row: CreditBasic) {
    const financeFiles = (row.finances || []).flatMap((f) => [
      { label: `${f.year || '-'}年度近三年审计报告`, fileName: f.auditReportFile },
      { label: `${f.year || '-'}年度完税证明`, fileName: f.taxCertFile }
    ])
    return [
      { label: '营业执照', fileName: row.licenseFile },
      { label: '租赁地址合同', fileName: row.leaseFile },
      { label: '公司简介', fileName: row.introFile },
      ...financeFiles
    ]
  }

  function handleDetail(row: CreditBasic) {
    detailEntity.value = row
    detailEditMode.value = false
    // openDetail 复用抽屉标题/附件状态与显隐；字段与子表改由配置驱动，fields 传空占位
    openDetail({
      title: `投标主体详情 - ${row.companyName}`,
      fields: [],
      attachments: buildDetailAttachments(row)
    })
  }

  // 新增弹窗
  const dialogVisible = ref(false)
  const addRef = ref<InstanceType<typeof CreditBasicInfoEdit>>()
  // 详情内就地编辑
  const detailEditMode = ref(false)
  const detailEditRef = ref<InstanceType<typeof CreditBasicInfoEdit>>()

  function handleAdd() {
    dialogVisible.value = true
  }
  async function handleDelete(row: CreditBasic) {
    try {
      await ElMessageBox.confirm(`确定删除投标主体「${row.companyName}」吗？`, '提示', {
        type: 'warning'
      })
      await deleteBasic(row.id)
      ElMessage.success('删除成功')
      fetchList()
    } catch (e: any) {
      if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '删除失败')
    }
  }
  /** 新增弹窗：触发子组件提交 */
  function handleAddSubmit() {
    addRef.value?.submit()
  }
  /** 新增保存成功：关闭弹窗并刷新列表 */
  function handleAdded() {
    dialogVisible.value = false
    fetchList()
  }

  /** 详情就地编辑：触发子组件提交 */
  function handleDetailSave() {
    detailEditRef.value?.submit()
  }
  /** 详情就地编辑保存成功：更新详情实体与附件、退出编辑态、刷新列表 */
  function handleDetailSaved(saved: CreditBasic) {
    detailEntity.value = saved
    detailAttachments.value = buildDetailAttachments(saved)
    detailEditMode.value = false
    fetchList()
  }

  fetchList()
</script>

<style lang="scss" scoped>
  @use '../creditTab.scss';
  .toolbar-actions {
    display: flex;
    gap: 12px;
  }
</style>
