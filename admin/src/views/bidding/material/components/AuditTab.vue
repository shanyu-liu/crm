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
        :action-width="230"
        empty-text="暂无符合条件的审核记录"
      >
        <template #col:auditStatus="{ row }">
          <ElTag :type="auditStatusTagType(row.auditStatus)" size="small" disable-transitions>
            {{ row.auditStatus }}
          </ElTag>
        </template>
        <!-- 查看详情对所有状态开放；只有待审核记录显示通过/驳回操作 -->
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

    <AssetDetailDrawer
      v-model="detailVisible"
      title="上传材料详情"
      :field-location="{
        menu: 'bidding',
        subPage: 'bidding_material',
        subModule: 'material_detail'
      }"
      :entity="(detailTarget as unknown as Record<string, unknown>) || undefined"
      :attachments="detailAttachments"
    >
      <template #detail:categoryName="{ entity }">{{ entity.categoryName || '-' }}</template>
      <template #detail:fileSize="{ entity }">{{ entity.fileSize }}</template>
    </AssetDetailDrawer>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Search } from '@element-plus/icons-vue'
  import {
    getAuditList,
    auditMaterial,
    type BiddingMaterial,
    type MaterialAuditStatus
  } from '@/api/biddingMaterial'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import AssetDetailDrawer, {
    type DetailAttachment
  } from '@/components/AssetDetailDrawer/index.vue'
  import { getMaterialFileNames } from './materialLibrary'

  defineOptions({ name: 'MaterialAuditTab' })

  // 材料审核按钮由角色权限控制，超管始终拥有权限
  defineProps<{ canAudit: boolean }>()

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
    return 'warning'
  }

  function handleDetails(row: BiddingMaterial) {
    detailTarget.value = row
    detailVisible.value = true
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
      await ElMessageBox.confirm(`确定通过材料"${row.materialName}"吗？`, '审核通过', {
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

  /** 审核驳回（必须填写理由） */
  async function handleReject(row: BiddingMaterial) {
    try {
      const { value } = await ElMessageBox.prompt('请填写驳回理由', '驳回材料', {
        inputType: 'textarea',
        inputPlaceholder: '请输入驳回理由',
        inputValidator: (v) => (v && v.trim() ? true : '驳回理由不能为空')
      })
      await auditMaterial(row.id, { pass: false, auditRemark: value.trim() })
      ElMessage.success('已驳回')
      fetchList()
      emit('changed')
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '操作失败')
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
