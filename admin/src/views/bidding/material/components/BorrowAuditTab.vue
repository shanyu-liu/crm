<!-- 证照借阅记录页签（企业资信库使用；标书材料不设借阅）；审批在工作台处理，
     此处只查看申请详情，本人借阅期内的记录可直接下载证照扫描件 -->
<template>
  <div class="borrow-audit-tab">
    <!-- 工具栏：状态筛选 -->
    <div class="tab-toolbar">
      <ElSelect
        fit-input-width
        filterable
        v-model="filterStatus"
        placeholder="借阅状态"
        clearable
        class="toolbar-select"
        @change="handleSearch"
      >
        <ElOption label="待审批" value="待审批" />
        <ElOption label="已借出" value="已借出" />
        <ElOption label="已驳回" value="已驳回" />
        <ElOption label="已撤回" value="已撤回" />
      </ElSelect>
    </div>

    <!-- 借阅申请表格 -->
    <div class="table-container">
      <!-- 借阅申请表：列表列走配置驱动,使用时间虚拟列/status条件色/approveRemark兜底走插槽,操作走#actions -->
      <DynamicTable
        menu="bidding"
        sub-page="bidding_material"
        sub-module="borrow_audit_column"
        :data="tableData as unknown as Record<string, unknown>[]"
        :data-loading="loading"
        height="100%"
        :action-width="150"
        empty-text="暂无借阅记录"
      >
        <template #col:useDate="{ row }">{{ row.startDate }} 至 {{ row.endDate }}</template>
        <template #col:status="{ row }">
          <ApprovalStatusBadge :status="row.status" />
        </template>
        <!-- 驳回理由只对已驳回记录有意义；撤回说明在「查看申请」里展示 -->
        <template #col:approveRemark="{ row }">{{
          (row.status === '已驳回' && row.approveRemark) || '-'
        }}</template>
        <template #actions="{ row }">
          <ElButton link type="primary" @click="openDetail(row as MaterialBorrow)"
            >查看申请</ElButton
          >
          <!-- 下载：服务端按本条记录派生 canDownload（本人申请+已借出+借阅期内，管理员豁免） -->
          <ElButton
            v-if="(row as MaterialBorrow).canDownload && (row as MaterialBorrow).files?.length"
            link
            type="primary"
            @click="handleDownload(row as MaterialBorrow)"
            >下载</ElButton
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

    <BorrowDetailDrawer v-model:open="detailVisible" :borrow="detailTarget" />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive } from 'vue'
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'
  import { ElMessage } from 'element-plus'
  import {
    getBorrowList,
    type MaterialBorrow,
    type BorrowStatus,
    type BorrowTargetType
  } from '@/api/biddingMaterial'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import { downloadFile, batchDownloadFiles } from '@/utils/fileAsset'
  import BorrowDetailDrawer from './BorrowDetailDrawer.vue'

  defineOptions({ name: 'MaterialBorrowAuditTab' })

  // targetType：宿主页固定借阅类型（目前仅企业资信库的证照借阅）
  const props = defineProps<{ targetType?: BorrowTargetType }>()

  const loading = ref(false)
  const tableData = ref<MaterialBorrow[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterStatus = ref<BorrowStatus | ''>('')

  /** 拉取借阅申请列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getBorrowList({
        status: filterStatus.value || undefined,
        targetType: props.targetType,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取借阅记录失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  // 查看申请详情
  const detailVisible = ref(false)
  const detailTarget = ref<MaterialBorrow | null>(null)
  function openDetail(row: MaterialBorrow) {
    detailTarget.value = row
    detailVisible.value = true
  }

  /** 下载借阅材料：单文件直接下，多附件批量下 */
  async function handleDownload(row: MaterialBorrow) {
    const files = row.files || []
    if (files.length === 1) {
      downloadFile(files[0])
      return
    }
    const count = await batchDownloadFiles(files)
    ElMessage.success(`已开始下载 ${count} 个附件`)
  }

  // 由父组件在页签激活时调用
  defineExpose({ fetchList })
</script>

<style lang="scss" scoped>
  .borrow-audit-tab {
    display: flex;
    flex-direction: column;
    height: 100%;

    .tab-toolbar {
      display: flex;
      flex-shrink: 0;
      gap: 12px;
      align-items: center;
      margin-bottom: 16px;

      // ElSelect 默认 width:100%，不限宽会在 flex 工具栏里铺满整行
      .toolbar-select {
        width: 180px;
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
