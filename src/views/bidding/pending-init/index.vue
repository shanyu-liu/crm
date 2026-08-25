<!-- 招投标待立项页面：招投标专员的专属工作台，展示分配给本人待创建项目的立项任务，可就地创建招投标项目 -->
<template>
  <div class="pending-init">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="商机名称">
          <ElInput v-model="filterForm.name" placeholder="输入商机名称" clearable />
        </ElFormItem>
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.customerName" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem label="立项状态">
          <ElSelect fit-input-width filterable
            v-model="filterForm.biddingAssignStatus"
            placeholder="全部"
            clearable
            style="width: 140px"
          >
            <ElOption label="已分配" value="已分配" />
            <ElOption label="已立项" value="已立项" />
          </ElSelect>
        </ElFormItem>
      </FilterBar>
    </ElCard>
    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <ElButton :icon="Document" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列复用「招投标/立项分配/列表列」编排位置，与立项分配页数据同源 -->
        <DynamicTable
          menu="bidding"
          sub-page="bidding_assign"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          height="100%"
          empty-text="暂无待立项的立项任务"
          :action-width="280"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 立项状态：已分配 warning（待创建项目）/ 已立项 success（已创建项目） -->
          <template #col:biddingAssignStatus="{ row }">
            <ElTag
              :type="row.biddingAssignStatus === '已立项' ? 'success' : 'warning'"
              size="small"
              disable-transitions
            >
              {{ row.biddingAssignStatus || '已分配' }}
            </ElTag>
          </template>
          <!-- 立项名称：已立项行显示可点击项目名，点击就地弹出该项目详情抽屉；未立项显示 - -->
          <template #col:biddingName="{ row }">
            <ElButton
              v-if="row.biddingId != null"
              link
              type="primary"
              @click="viewBidding(row as Opportunity)"
              >{{ row.biddingName || '查看项目' }}</ElButton
            >
            <span v-else>-</span>
          </template>
          <!-- 操作列：已分配→创建项目 / 已立项→查看项目；操作日志全态可看 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="openDetail(row as Opportunity)"
              >查看详情</ElButton
            >
            <ElButton
              v-if="row.biddingAssignStatus !== '已立项'"
              link
              type="primary"
              @click="openCreate(row as Opportunity)"
              >创建招投标项目</ElButton
            >
            <ElButton v-else link type="primary" @click="viewBidding(row as Opportunity)"
              >查看项目</ElButton
            >
            <AuditLogButton entity-type="opportunity" :entity-id="(row as Opportunity).id" />
          </template>
        </DynamicTable>
      </div>
    </ElCard>
    <!-- 创建招投标项目弹窗：携来源商机预填，提交后商机回写「已立项」并保留在本列表 -->
    <BiddingForm
      v-model:open="createVisible"
      :prefill="biddingPrefill"
      @success="handleCreateSuccess"
      @closed="handleCreateClosed"
    />


    <!-- 商机详情抽屉（复用商机管理详情，信息一致） -->
    <OpportunityDetail
      v-model:open="detailVisible"
      :opportunity-id="detailId"
      @refresh="fetchList"
    />

    <!-- 招投标项目详情抽屉：已立项行就地查看转化出的项目，不跳转招投标列表 -->
    <BiddingDetail
      v-model:open="biddingDetailVisible"
      :bidding-id="biddingDetailId"
      @refresh="fetchList"
    />
  </div>
</template>
<script setup lang="ts">
  // 招投标待立项：招投标专员查看分配给本人（已分配态）的立项任务，就地创建招投标项目
  import { ref, reactive, onMounted, computed } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Document } from '@element-plus/icons-vue'
  import {
    getBiddingPendingInitList,
    getBiddingAssignHistory,
    type Opportunity
  } from '@/api/opportunity'
  import FilterBar from '@/components/FilterBar/index.vue'
  import { useUserStore } from '@/store/modules/user'
  import OpportunityDetail from '@/views/opportunity/list/components/OpportunityDetail.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import BiddingForm from '@/views/bidding/list/components/BiddingForm.vue'
  import BiddingDetail from '@/views/bidding/list/components/BiddingDetail.vue'
  import {
    assignExportColumns,
    assignParentColumns
  } from '@/views/bidding/shared/assignExportColumns'
  import { useExcelExport } from '@/composables/useExcelExport'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'

  defineOptions({ name: 'BiddingPendingInit' })

  // 当前登录投标负责人 ID：仅拉取分配给本人的立项任务（真实后端应从会话解析，不信任前端）
  const userStore = useUserStore()
  const currentUserId = computed(() => userStore.info.id ?? null)

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（复用立项分配位置）
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('bidding-pending-init')

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[]) {
    syncColumns(columns)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  const loading = ref(false)
  const tableData = ref<Opportunity[]>([])
  const filterForm = reactive({ name: '', customerName: '', biddingAssignStatus: '' })

  // 统一构造查询入参：本页含已分配/已立项两态 + 当前登录人，供列表与导出共用
  function buildQuery() {
    return {
      name: filterForm.name || undefined,
      customerName: filterForm.customerName || undefined,
      biddingAssignStatus: filterForm.biddingAssignStatus || undefined,
      assigneeId: currentUserId.value ?? undefined
    }
  }

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getBiddingPendingInitList(buildQuery())
      tableData.value = data || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取待立项任务失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, { name: '', customerName: '', biddingAssignStatus: '' })
    fetchList()
  }

  // 导出：主表列 + 明细列定义与立项分配页共享（见 shared/assignExportColumns），该接口直接返回全量数组
  const { exporting, progressText, handleExport } = useExcelExport<Opportunity>({
    fetchAll: async () => {
      const { data } = await getBiddingPendingInitList(buildQuery())
      return data || []
    },
    columns: assignExportColumns,
    fileName: '招投标待立项',
    mainSheetName: '待立项',
    detailSheets: [
      {
        name: '立项分配说明',
        fetch: async (row) => {
          const { data } = await getBiddingAssignHistory(row.id)
          return (data || []) as unknown as Record<string, unknown>[]
        },
        parentColumns: assignParentColumns,
        columns: [
          { prop: 'assigneeName', label: '投标负责人' },
          { prop: 'remark', label: '分配说明' },
          { prop: 'operator', label: '操作人' },
          { prop: 'createTime', label: '分配时间' }
        ]
      }
    ]
  })

  // 创建招投标项目：打开预填表单（携来源商机 ID/名称/金额/行业线）
  const createVisible = ref(false)
  const biddingPrefill = ref<{
    opportunityId: number
    name?: string
    budget?: number | null
    industryLine?: string
    opportunityName?: string
  } | null>(null)

  function openCreate(row: Opportunity) {
    biddingPrefill.value = {
      opportunityId: row.id,
      name: row.name,
      budget: row.budget,
      // 行业线从来源商机带出，招投标表单可再手动调整
      industryLine: row.industryLine || '',
      // 来源商机名称：表单内「来源商机」只读区块展示，来源锁定不可改
      opportunityName: row.name
    }
    createVisible.value = true
  }

  /** 创建成功：商机回写「已立项」并关联项目 ID，刷新后行仍保留、状态转为「已立项」 */
  function handleCreateSuccess() {
    fetchList()
  }

  /** 弹窗关闭后清除预填，避免下次误带旧数据 */
  function handleCreateClosed() {
    biddingPrefill.value = null
  }

  // 商机详情抽屉
  const detailVisible = ref(false)
  const detailId = ref<number | null>(null)

  function openDetail(row: Opportunity) {
    detailId.value = row.id
    detailVisible.value = true
  }


  // 招投标项目详情抽屉：已立项行就地查看，不跳转招投标列表
  const biddingDetailVisible = ref(false)
  const biddingDetailId = ref<number | null>(null)

  /** 查看已立项行转化出的招投标项目：就地弹出项目详情抽屉 */
  function viewBidding(row: Opportunity) {
    if (row.biddingId == null) {
      ElMessage.warning('未找到关联的招投标项目')
      return
    }
    biddingDetailId.value = row.biddingId
    biddingDetailVisible.value = true
  }

  onMounted(() => {
    fetchList()
  })
</script>

<style lang="scss" scoped>
  .pending-init {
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
    }
  }
</style>
