<!-- 资质与证照页签：按投标主体归集证照（左主体右证照），证照状态按有效期自动判定并标签展示 -->
<template>
  <div class="license-layout">
    <!-- 左侧按公司归集：选中主体驱动右侧证照表 -->
    <div class="layout-aside">
      <LicenseSubjectList
        ref="subjectListRef"
        v-model="filterSubjectId"
        @update:model-value="handleFilter"
      />
    </div>
    <div class="tab-wrap layout-main">
      <div class="tab-toolbar">
        <div class="toolbar-filters">
          <!-- 证照类型：一二级级联筛选，checkStrictly 允许选一级大类（匹配其下全部）；值为编码 -->
          <ElCascader
            filterable
            v-model="filterType"
            :options="licenseTypeTree"
            :props="{ checkStrictly: true, expandTrigger: 'hover', emitPath: false }"
            placeholder="按证照类型筛选"
            clearable
            style="width: 220px"
            @change="handleFilter"
          />
        </div>
        <div class="toolbar-actions">
          <!-- 工具栏按钮按 bidding:credit:* 按钮权限显隐（与企业基础信息页签共用一组） -->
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
            >新增证照</ElButton
          >
        </div>
      </div>
      <div class="tab-table">
        <!-- 证照列表：列表列走配置驱动,含多选,licenseStatus条件色/时间兜底走插槽,操作走#actions；
             选中具体主体时隐藏归属主体两列（左侧已选定，列内容恒为同一值） -->
        <DynamicTable
          menu="bidding"
          sub-page="bidding_credit"
          sub-module="license_list_column"
          :data="list as unknown as Record<string, unknown>[]"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          height="100%"
          :selection="canDownload"
          :selection-width="46"
          :action-width="320"
          empty-text="暂无数据"
          @selection-change="(rows) => handleSelectionChange(rows as unknown as CreditLicense[])"
          @columns-loaded="(cols) => (listColumns = cols)"
        >
          <!-- 证照类型存编码，显示按字典派生的名称 -->
          <template #col:licenseType="{ row }">{{ row.licenseTypeName || '-' }}</template>
          <template #col:licenseStatus="{ row }">
            <ElTag
              :type="statusTagMap[row.licenseStatus as string] || 'info'"
              size="small"
              disable-transitions
              >{{ row.licenseStatus }}</ElTag
            >
          </template>
          <!-- 行内按钮按 bidding:credit:* 逐个显隐，全无权限时整列隐藏 -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton
              v-if="canDetail"
              link
              type="primary"
              @click="handleDetail(row as CreditLicense)"
              >详情</ElButton
            >
            <ElButton
              v-if="hasAuth('bidding:credit:edit')"
              link
              type="primary"
              @click="handleEdit(row as CreditLicense)"
              >编辑</ElButton
            >
            <ElButton
              v-if="hasAuth('bidding:credit:borrow')"
              link
              type="primary"
              @click="handleBorrow(row as CreditLicense)"
              >借阅</ElButton
            >
            <ElButton
              v-if="hasAuth('bidding:credit:delete')"
              link
              type="danger"
              @click="handleDelete(row as CreditLicense)"
              >删除</ElButton
            >
            <AuditLogButton
              v-if="hasAuth('bidding:credit:audit-log')"
              entity-type="creditLicense"
              :entity-id="(row as CreditLicense).id"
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
    </div>

    <ElDrawer v-model="dialogVisible" :title="isEditing ? '编辑证照' : '新增证照'" size="1600px">
      <!-- 配置驱动表单子组件：v-if 保证每次打开重新挂载，触发按 editData 回填/清空 -->
      <CreditLicenseEdit
        v-if="dialogVisible"
        ref="editRef"
        :edit-data="editData"
        :subject-options="subjectOptions"
        :default-subject-id="filterSubjectId"
        @success="handleSaved"
      />
      <template #footer>
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="editRef?.submitting" @click="handleSubmit"
          >确定</ElButton
        >
      </template>
    </ElDrawer>

    <AssetDetailDrawer
      v-model="detailVisible"
      :title="detailTitle"
      :field-location="{
        menu: 'bidding',
        subPage: 'bidding_credit',
        subModule: 'credit_license_detail'
      }"
      :entity="detailEntity as unknown as Record<string, unknown>"
      :attachments="detailAttachments"
      :download-disabled-reason="downloadDisabledReason"
    />

    <!-- 借阅申请：审批在工作台处理，记录见本库「借阅记录」页签 -->
    <BorrowApplyDialog
      v-model="borrowVisible"
      target-type="license"
      :target-id="borrowTarget?.id ?? null"
      :target-name="borrowTarget?.licenseName ?? ''"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, computed } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Download, Document } from '@element-plus/icons-vue'
  import { getLicenseList, deleteLicense, type CreditLicense } from '@/api/enterpriseCredit'
  import { useCreditLicenseExport } from '../exportConfig'
  import CreditLicenseEdit from './CreditLicenseEdit.vue'
  import LicenseSubjectList from './LicenseSubjectList.vue'
  import BorrowApplyDialog from '@/views/bidding/material/components/BorrowApplyDialog.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import { loadLicenseTypeTree, type LicenseTypeOption } from '../licenseTypeTree'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import AssetDetailDrawer from '@/components/AssetDetailDrawer/index.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import { useCreditList } from '../useCreditList'
  import { useCreditAssets } from '../useCreditAssets'
  import { useAuth } from '@/composables/useAuth'

  defineProps<{ subjectOptions: { id: number; name: string }[] }>()

  // 按钮权限：超管恒有全部权限，其余按登录人角色授权的 bidding:credit:* 判定（与企业基础信息页签共用一组）
  const { hasAuth } = useAuth()
  const canDetail = computed(() => hasAuth('bidding:credit:detail'))
  // 下载覆盖批量下载与详情内附件下载；无权限时同时隐藏多选列
  const canDownload = computed(() => hasAuth('bidding:credit:download'))
  const NO_DOWNLOAD_TIP = '无下载权限，请联系管理员'

  /** 行内是否至少有一个按钮有权限；全无时不提供操作列插槽，整列隐藏 */
  const hasAnyRowAction = computed(() =>
    ['detail', 'edit', 'borrow', 'delete', 'audit-log'].some((a) => hasAuth(`bidding:credit:${a}`))
  )

  const statusTagMap: Record<string, 'success' | 'warning' | 'danger' | 'info'> = {
    有效: 'success',
    已过期: 'danger'
  }

  // 当前选中主体：undefined = 全部主体
  const filterSubjectId = ref<number | undefined>(undefined)
  const subjectListRef = ref<InstanceType<typeof LicenseSubjectList>>()
  // 选中具体主体时隐藏归属主体两列
  const hiddenCodes = computed(() =>
    filterSubjectId.value === undefined ? [] : ['subjectName', 'subjectCode']
  )
  // 证照类型级联筛选：值为字典项编码，清空时为 null
  const filterType = ref<string | null>(null)
  // 证照类型层级树：值为编码，与编辑表单同源
  const licenseTypeTree = ref<LicenseTypeOption[]>([])
  const { loading, list, pagination, fetchList } = useCreditList<CreditLicense>((p) =>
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

  // 列表已加载的列：供导出使用，导出列与列表列一模一样
  const listColumns = ref<PlacementFieldItem[]>([])

  // 导出：主表列跟随列表列，按当前筛选拉全量
  const { exporting, handleExport } = useCreditLicenseExport(
    () => ({
      subjectId: filterSubjectId.value,
      licenseType: filterType.value || undefined
    }),
    listColumns
  )

  // 多选批量下载 + 查看详情
  const {
    selectedRows,
    handleSelectionChange,
    handleBatchDownload,
    detailVisible,
    detailTitle,
    detailAttachments,
    openDetail
  } = useCreditAssets<CreditLicense>(
    (row) => [row.licenseFile],
    // 借阅未通过或不在借阅期内的证照不下载（管理员由接口派生为 true）
    (row) => row.canDownload !== false
  )

  // 下载权限提示：预览不受限（借阅前可先预览），下载须借阅
  const ACCESS_DENIED_TIP = '需本人借阅审批通过且在借阅期内方可下载（借阅审批在工作台处理）'

  // 借阅申请
  const borrowVisible = ref(false)
  const borrowTarget = ref<CreditLicense | null>(null)
  function handleBorrow(row: CreditLicense) {
    borrowTarget.value = row
    borrowVisible.value = true
  }

  // 配置驱动详情：字段区由「证照详情字段」编排位置驱动，此处只提供数据源实体
  const detailEntity = ref<CreditLicense | null>(null)

  /** 详情附件下载：无下载按钮权限时优先提示，其次按借阅状态判定 */
  const downloadDisabledReason = computed(() => {
    if (!canDownload.value) return NO_DOWNLOAD_TIP
    return detailEntity.value?.canDownload === false ? ACCESS_DENIED_TIP : ''
  })

  function handleDetail(row: CreditLicense) {
    // 详情只读展示：证照类型字段换成名称（存的是编码）
    detailEntity.value = { ...row, licenseType: row.licenseTypeName || row.licenseType }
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
  /** 证照增删改后：同时刷新证照表与左侧主体计数 */
  function refreshAll() {
    fetchList()
    subjectListRef.value?.refresh()
  }
  async function handleDelete(row: CreditLicense) {
    try {
      await ElMessageBox.confirm(`确定删除证照「${row.licenseName}」吗？`, '提示', {
        type: 'warning'
      })
      await deleteLicense(row.id)
      ElMessage.success('删除成功')
      refreshAll()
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
    refreshAll()
  }

  fetchList()
  // 拉取证照类型层级树，供筛选级联（与编辑表单同源字典 licenseType）
  loadLicenseTypeTree().then((tree) => {
    licenseTypeTree.value = tree
  })
</script>

<style lang="scss" scoped>
  @use '../creditTab';

  // 左主体右证照布局
  .license-layout {
    display: flex;
    gap: 16px;
    height: 100%;

    .layout-aside {
      flex-shrink: 0;
      // 280px 可容纳常见公司全称（约 16 个汉字），更长的截断并悬停看全称
      width: 280px;
      padding-right: 16px;
      border-right: 1px solid var(--el-border-color-lighter);
    }

    .layout-main {
      flex: 1;
      min-width: 0;
    }
  }

  .toolbar-filters {
    display: flex;
    gap: 12px;
  }

  .toolbar-actions {
    display: flex;
    flex-shrink: 0;
    gap: 12px;
  }
</style>
