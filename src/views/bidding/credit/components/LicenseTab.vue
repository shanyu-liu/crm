<!-- 资质与证照页签：证照维护，证照状态按有效期自动判定并标签展示 -->
<template>
  <div class="tab-wrap">
    <div class="tab-toolbar">
      <div class="toolbar-filters">
        <ElSelect
          v-model="filterSubjectId"
          placeholder="按投标主体筛选"
          clearable
          style="width: 220px"
          @change="handleFilter"
        >
          <ElOption v-for="s in subjectOptions" :key="s.id" :label="s.name" :value="s.id" />
        </ElSelect>
        <ElSelect
          v-model="filterType"
          placeholder="按证照类型筛选"
          clearable
          style="width: 180px"
          @change="handleFilter"
        >
          <ElOption v-for="t in LICENSE_TYPES" :key="t" :label="t" :value="t" />
        </ElSelect>
      </div>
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
        <ElButton type="primary" :icon="Plus" @click="handleAdd">新增证照</ElButton>
      </div>
    </div>
    <div class="tab-table">
      <!-- 证照列表：列表列走配置驱动,含多选,licenseStatus条件色/时间兜底走插槽,操作走#actions -->
      <DynamicTable
        menu="bidding"
        sub-page="bidding_credit"
        sub-module="license_list_column"
        :data="list as unknown as Record<string, unknown>[]"
        :data-loading="loading"
        height="100%"
        selection
        :selection-width="46"
        :action-width="270"
        empty-text="暂无数据"
        @selection-change="(rows) => handleSelectionChange(rows as unknown as CreditLicense[])"
      >
        <template #col:licenseStatus="{ row }">
          <ElTag
            :type="statusTagMap[row.licenseStatus as string] || 'info'"
            size="small"
            disable-transitions
            >{{ row.licenseStatus }}</ElTag
          >
        </template>
        <template #actions="{ row }">
          <ElButton link type="primary" @click="handleDetail(row as CreditLicense)">详情</ElButton>
          <ElButton link type="primary" @click="handleEdit(row as CreditLicense)">编辑</ElButton>
          <ElButton link type="primary" @click="openHistory((row as CreditLicense).id)"
            >操作日志</ElButton
          >
          <ElButton link type="danger" @click="handleDelete(row as CreditLicense)">删除</ElButton>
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

    <ElDialog v-model="dialogVisible" :title="isEditing ? '编辑证照' : '新增证照'" width="720px">
      <!-- 配置驱动表单子组件：v-if 保证每次打开重新挂载，触发按 editData 回填/清空 -->
      <CreditLicenseEdit
        v-if="dialogVisible"
        ref="editRef"
        :edit-data="editData"
        :subject-options="subjectOptions"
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
      :field-location="{ menu: 'bidding', subPage: 'bidding_credit', subModule: 'credit_license_detail' }"
      :entity="detailEntity as unknown as Record<string, unknown>"
      :attachments="detailAttachments"
    />

    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="creditLicense"
      :entity-id="historyId"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Download, Document } from '@element-plus/icons-vue'
  import { getLicenseList, deleteLicense, type CreditLicense } from '@/api/enterpriseCredit'
  import { useCreditLicenseExport } from '../exportConfig'
  import CreditLicenseEdit from './CreditLicenseEdit.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import AssetDetailDrawer from '@/components/AssetDetailDrawer/index.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'
  import { useCreditList } from '../useCreditList'
  import { useCreditAssets } from '../useCreditAssets'

  defineProps<{ subjectOptions: { id: number; name: string }[] }>()

  // 操作日志抽屉
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)
  /** 打开某条记录的操作日志 */
  function openHistory(id: number) {
    historyId.value = id
    historyVisible.value = true
  }

  // 证照类型（对应数据字典 license_type，原型阶段用固定枚举）：供筛选下拉
  const LICENSE_TYPES = ['营业执照', '企业资质证书', '分支机构证照', '安全生产许可证', '其他']
  const statusTagMap: Record<string, 'success' | 'warning' | 'danger' | 'info'> = {
    有效: 'success',
    即将到期: 'warning',
    已过期: 'danger',
    已注销: 'info'
  }

  const filterSubjectId = ref<number | undefined>(undefined)
  const filterType = ref('')
  const { loading, list, pagination, fetchList } = useCreditList<CreditLicense>(
    (p) =>
      getLicenseList({
        subjectId: filterSubjectId.value,
        licenseType: filterType.value || undefined,
        ...p
      })
  )
  function handleFilter() {
    pagination.page = 1
    fetchList()
  }

  // 导出：配置驱动主体列(跟随 credit_license 编排增删)，按当前筛选拉全量
  const { exporting, handleExport, loadExportColumns } = useCreditLicenseExport(() => ({
    subjectId: filterSubjectId.value,
    licenseType: filterType.value
  }))

  // 多选批量下载 + 查看详情
  const {
    selectedRows,
    handleSelectionChange,
    handleBatchDownload,
    detailVisible,
    detailTitle,
    detailAttachments,
    openDetail
  } = useCreditAssets<CreditLicense>((row) => [row.licenseFile])

  // 配置驱动详情：字段区由「证照详情字段」编排位置驱动，此处只提供数据源实体
  const detailEntity = ref<CreditLicense | null>(null)

  function handleDetail(row: CreditLicense) {
    detailEntity.value = row
    // openDetail 复用抽屉标题/附件状态与显隐；字段改由配置驱动，fields 传空占位
    openDetail({
      title: `证照详情 - ${row.licenseName}`,
      fields: [],
      attachments: [{ label: '证照扫描件', fileName: row.licenseFile }]
    })
  }

  // 弹窗：编辑数据 + 子组件引用（配置驱动，表单状态由 CreditLicenseEdit 内部维护）
  const dialogVisible = ref(false)
  const isEditing = ref(false)
  const editData = ref<CreditLicense | null>(null)
  const editRef = ref<InstanceType<typeof CreditLicenseEdit>>()

  /** 新增：清空编辑数据后打开弹窗 */
  function handleAdd() {
    isEditing.value = false
    editData.value = null
    dialogVisible.value = true
  }
  /** 编辑：带入行数据后打开弹窗 */
  function handleEdit(row: CreditLicense) {
    isEditing.value = true
    editData.value = row
    dialogVisible.value = true
  }
  async function handleDelete(row: CreditLicense) {
    try {
      await ElMessageBox.confirm(`确定删除证照"${row.licenseName}"吗？`, '提示', {
        type: 'warning'
      })
      await deleteLicense(row.id)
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
  // 拉取配置驱动的导出主体列(跟随 credit_license 编排)
  loadExportColumns()
</script>

<style lang="scss" scoped>
  @use '../creditTab.scss';
  .toolbar-filters {
    display: flex;
    gap: 12px;
  }
  .toolbar-actions {
    flex-shrink: 0;
    display: flex;
    gap: 12px;
  }
</style>
