<!-- 上传审核页签：查看材料审核记录，管理员处理待审核材料 -->
<template>
  <div class="audit-tab">
    <!-- 工具栏：状态筛选 + 名称搜索 -->
    <div class="tab-toolbar">
      <ElSelect
        fit-input-width
        filterable
        v-model="filterStatus"
        placeholder="审核状态"
        clearable
        class="toolbar-select"
        @change="handleSearch"
      >
        <ElOption label="已通过" value="已通过" />
        <ElOption label="待审核" value="待审核" />
        <ElOption label="已驳回" value="已驳回" />
        <ElOption label="已撤回" value="已撤回" />
      </ElSelect>
      <ElInput
        v-model="filterName"
        placeholder="输入材料名称搜索"
        clearable
        class="toolbar-search"
        @keyup.enter="handleSearch"
        @clear="handleSearch"
      >
        <template #append>
          <ElButton :icon="Search" @click="handleSearch" />
        </template>
      </ElInput>
    </div>

    <!-- 审核记录表：列表列走配置驱动，审核状态和操作走插槽 -->
    <div class="table-container">
      <DynamicTable
        menu="bidding"
        sub-page="bidding_material"
        sub-module="material_audit_column"
        :data="tableData as unknown as Record<string, unknown>[]"
        :data-loading="loading"
        height="100%"
        :action-width="280"
        empty-text="暂无符合条件的审核记录"
      >
        <template #col:auditStatus="{ row }">
          <ElTag :type="auditStatusTagType(row.auditStatus)" size="small" disable-transitions>
            {{ row.auditStatus }}
          </ElTag>
        </template>
        <!-- 查看详情对所有状态开放；只有待审核记录显示通过/驳回；
             已驳回、已撤回：上传人本人可编辑，删除对所有人开放（删除进回收站，与系统规则一致） -->
        <template #actions="{ row }">
          <ElButton link type="primary" @click="handleDetails(row as BiddingMaterial)">
            查看详情
          </ElButton>
          <template v-if="canAudit && row.auditStatus === '待审核'">
            <ElButton link type="success" @click="handleApprove(row as BiddingMaterial)"
              >通过</ElButton
            >
            <ElButton link type="danger" @click="handleReject(row as BiddingMaterial)"
              >驳回</ElButton
            >
          </template>
          <!-- 上传人本人：待审核可撤回；已驳回、已撤回可重新提交（编号不变） -->
          <ElButton
            v-if="canSubmit && isMine(row as BiddingMaterial) && row.auditStatus === '待审核'"
            link
            type="warning"
            @click="handleWithdraw(row as BiddingMaterial)"
            >撤回</ElButton
          >
          <ElButton
            v-if="canSubmit && isMine(row as BiddingMaterial) && isResubmittable(row.auditStatus)"
            link
            type="primary"
            @click="handleResubmit(row as BiddingMaterial)"
            >重新提交</ElButton
          >
          <!-- 编辑与重新提交同口径：仅上传人本人可改已驳回、已撤回材料 -->
          <ElButton
            v-if="canEdit && isMine(row as BiddingMaterial) && isResubmittable(row.auditStatus)"
            link
            type="primary"
            @click="handleEdit(row as BiddingMaterial)"
            >编辑</ElButton
          >
          <ElButton
            v-if="canDelete && isResubmittable(row.auditStatus)"
            link
            type="danger"
            @click="handleDelete(row as BiddingMaterial)"
            >删除</ElButton
          >
        </template>
      </DynamicTable>
    </div>

    <!-- 分页 -->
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

    <!-- 上传材料详情：上传人本人可就地编辑已驳回、已撤回材料（名称/分类/说明），其余情况只读 -->
    <AssetDetailDrawer
      v-model="detailVisible"
      v-model:edit-mode="detailEditMode"
      title="上传材料详情"
      :field-location="{
        menu: 'bidding',
        subPage: 'bidding_material',
        subModule: 'material_detail'
      }"
      :entity="(detailTarget as unknown as Record<string, unknown>) || undefined"
      :attachments="detailAttachments"
      :editable="
        canEdit &&
        !!detailTarget &&
        isMine(detailTarget) &&
        isResubmittable(detailTarget.auditStatus)
      "
      :saving="detailEditRef?.submitting"
      @save="detailEditRef?.submit()"
    >
      <template #detail:categoryName="{ entity }">{{ entity.categoryName || '-' }}</template>
      <template #detail:fileSize="{ entity }">{{ entity.fileSize }}</template>
      <template #edit>
        <MaterialInfoEdit
          v-if="detailEditMode"
          ref="detailEditRef"
          :material="detailTarget"
          :categories="categories"
          @success="handleEditSuccess"
        />
      </template>
    </AssetDetailDrawer>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Search } from '@element-plus/icons-vue'
  import {
    getAuditList,
    auditMaterial,
    withdrawMaterialAudit,
    resubmitMaterialAudit,
    deleteMaterial,
    getCategoryList,
    type BiddingMaterial,
    type MaterialAuditStatus,
    type MaterialCategory
  } from '@/api/biddingMaterial'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import AssetDetailDrawer, {
    type DetailAttachment
  } from '@/components/AssetDetailDrawer/index.vue'
  import MaterialInfoEdit from './MaterialInfoEdit.vue'
  import { getMaterialFileNames } from './materialLibrary'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'MaterialAuditTab' })

  // 按钮权限：撤回、重新提交与上传同口径（bidding:material:add），编辑、删除各按对应按钮判定
  const { hasAuth } = useAuth()
  const canSubmit = computed(() => hasAuth('bidding:material:add'))
  const canEdit = computed(() => hasAuth('bidding:material:edit'))
  const canDelete = computed(() => hasAuth('bidding:material:delete'))

  // 材料审核按钮由角色权限控制，超管始终拥有权限；currentUserId 用于识别上传人本人（撤回、重新提交）
  const props = defineProps<{ canAudit: boolean; currentUserId: number | null }>()

  const emit = defineEmits<{
    /** 审核动作完成后通知父组件刷新其他页签 */
    (e: 'changed'): void
  }>()

  const loading = ref(false)
  const tableData = ref<BiddingMaterial[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterName = ref('')
  const filterStatus = ref<MaterialAuditStatus | ''>('')
  const detailVisible = ref(false)
  const detailTarget = ref<BiddingMaterial | null>(null)
  const detailAttachments = computed<DetailAttachment[]>(() => {
    if (!detailTarget.value) return []
    const files = getMaterialFileNames(detailTarget.value)
    return files.map((fileName, index) => ({
      label: files.length > 1 ? `附件${index + 1}` : '材料文件',
      fileName
    }))
  })

  function auditStatusTagType(status: MaterialAuditStatus) {
    if (status === '已通过') return 'success'
    if (status === '已驳回') return 'danger'
    if (status === '已撤回') return 'info'
    return 'warning'
  }

  function handleDetails(row: BiddingMaterial) {
    detailTarget.value = row
    detailEditMode.value = false
    detailVisible.value = true
  }

  // 已驳回、已撤回材料编辑：复用知识库的材料编辑表单，分类选项打开时现取
  const detailEditMode = ref(false)
  const detailEditRef = ref<InstanceType<typeof MaterialInfoEdit>>()
  const categories = ref<MaterialCategory[]>([])

  /** 拉取材料分类（供编辑表单的所属分类下拉） */
  async function loadCategories() {
    try {
      const { data } = await getCategoryList()
      categories.value = data || []
    } catch {
      categories.value = []
    }
  }

  // 抽屉自带的「编辑」按钮不经过 handleEdit，进入编辑态时分类还没取过就补取
  watch(detailEditMode, (editing) => {
    if (editing && !categories.value.length) loadCategories()
  })

  /** 打开已驳回、已撤回材料的详情并直接进入编辑态 */
  async function handleEdit(row: BiddingMaterial) {
    await loadCategories()
    detailTarget.value = row
    detailEditMode.value = true
    detailVisible.value = true
  }

  /** 编辑保存成功：刷新详情、退出编辑态、刷新列表 */
  function handleEditSuccess(updated: BiddingMaterial) {
    detailTarget.value = updated
    detailEditMode.value = false
    fetchList()
    emit('changed')
  }

  /** 删除已驳回/已撤回材料（软删除进回收站），确认文案与知识库删除一致 */
  async function handleDelete(row: BiddingMaterial) {
    try {
      await ElMessageBox.confirm(
        `确定删除材料「${row.materialName}」吗？删除后可在回收站恢复。`,
        '提示',
        { type: 'warning' }
      )
      await deleteMaterial(row.id)
      ElMessage.success('已移入回收站')
      fetchList()
      emit('changed')
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  /** 拉取上传审核记录 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getAuditList({
        auditStatus: filterStatus.value || undefined,
        name: filterName.value || undefined,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取审核记录失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  /** 审核通过 */
  async function handleApprove(row: BiddingMaterial) {
    try {
      await ElMessageBox.confirm(`确定通过材料「${row.materialName}」吗？`, '审核通过', {
        type: 'success'
      })
      await auditMaterial(row.id, { pass: true })
      ElMessage.success('已通过审核')
      fetchList()
      emit('changed')
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '操作失败')
    }
  }

  /** 驳回理由长度上限，与审批意见一致 */
  const REJECT_REMARK_MAX_LENGTH = 200

  /** 驳回理由校验：必填，长度不超过上限 */
  function validateRejectRemark(value: string | null) {
    const text = value?.trim() || ''
    if (!text) return '驳回理由不能为空'
    if (text.length > REJECT_REMARK_MAX_LENGTH) return `不能超过 ${REJECT_REMARK_MAX_LENGTH} 字`
    return true
  }

  /** 审核驳回（必须填写理由，不超过 200 字） */
  async function handleReject(row: BiddingMaterial) {
    try {
      const { value } = await ElMessageBox.prompt('请填写驳回理由', '驳回材料', {
        inputType: 'textarea',
        inputPlaceholder: '请输入驳回理由',
        inputValidator: validateRejectRemark
      })
      await auditMaterial(row.id, { pass: false, auditRemark: value.trim() })
      ElMessage.success('已驳回')
      fetchList()
      emit('changed')
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '操作失败')
    }
  }

  /** 已驳回、已撤回的材料可编辑后重新提交 */
  function isResubmittable(status: unknown) {
    return status === '已驳回' || status === '已撤回'
  }

  /** 是否上传人本人：只按人员档案编号认人，缺编号一律不算 */
  function isMine(row: BiddingMaterial) {
    return (
      props.currentUserId != null &&
      row.uploaderId != null &&
      Number(row.uploaderId) === Number(props.currentUserId)
    )
  }

  /** 上传人撤回待审核材料 */
  async function handleWithdraw(row: BiddingMaterial) {
    try {
      await ElMessageBox.confirm(`确定撤回材料「${row.materialName}」的审核吗？`, '撤回审核', {
        type: 'warning'
      })
      await withdrawMaterialAudit(row.id)
      ElMessage.success('已撤回')
      fetchList()
      emit('changed')
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '撤回失败')
    }
  }

  /** 上传人重新提交已驳回、已撤回材料（编号不变，重新进入审核） */
  async function handleResubmit(row: BiddingMaterial) {
    try {
      await ElMessageBox.confirm(
        `确定重新提交材料「${row.materialName}」吗？提交后审核完成前不可修改、删除。`,
        '重新提交',
        { type: 'info' }
      )
      await resubmitMaterialAudit(row.id)
      ElMessage.success('已重新提交审核')
      fetchList()
      emit('changed')
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '提交失败')
    }
  }

  // 由父组件在页签激活时调用
  defineExpose({ fetchList })
</script>

<style lang="scss" scoped>
  .audit-tab {
    display: flex;
    flex-direction: column;
    height: 100%;

    .tab-toolbar {
      display: flex;
      flex-shrink: 0;
      gap: 12px;
      align-items: center;
      margin-bottom: 16px;

      // ElSelect 默认 width:100%，不限宽会挤占搜索框
      .toolbar-select {
        width: 180px;
      }

      .toolbar-search {
        width: 260px;
      }
    }

    .table-container {
      flex: 1;
      overflow: hidden;
    }

    .pagination-container {
      display: flex;
      flex-shrink: 0;
      justify-content: flex-end;
      margin-top: 16px;
    }
  }
</style>
