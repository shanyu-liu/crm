<!-- 招投标立项分配页面：商机转招投标后进入本列表，商机负责人指定下属为投标负责人去创建招投标项目，操作日志留存 -->
<template>
  <div class="assign-owner">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="商机名称">
          <ElInput v-model="filterForm.name" placeholder="输入商机名称" clearable />
        </ElFormItem>
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.customerName" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem label="分配状态">
          <ElSelect fit-input-width filterable
            v-model="filterForm.biddingAssignStatus"
            placeholder="全部"
            clearable
            style="width: 140px"
          >
            <ElOption label="待分配" value="待分配" />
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
        <!-- 配置驱动列表：列由「立项分配/列表列」编排决定；分配状态默认值+条件色标签走插槽 -->
        <DynamicTable
          menu="bidding"
          sub-page="bidding_assign"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          height="100%"
          empty-text="暂无待分配的商机转招投标记录"
          :action-width="250"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 分配状态：默认「待分配」，已分配/已立项 success / 待分配 warning -->
          <template #col:biddingAssignStatus="{ row }">
            <ElTag
              :type="(row.biddingAssignStatus || '待分配') === '待分配' ? 'warning' : 'success'"
              size="small"
              disable-transitions
            >
              {{ row.biddingAssignStatus || '待分配' }}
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
          <!-- 操作列：已立项为终态，只给「查看项目」；待分配/已分配给「指定立项人/改派」 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="openDetail(row as Opportunity)"
              >查看详情</ElButton
            >
            <ElButton
              v-if="(row.biddingAssignStatus || '待分配') === '已立项'"
              link
              type="primary"
              @click="viewBidding(row as Opportunity)"
              >查看项目</ElButton
            >
            <ElButton v-else link type="primary" @click="openAssign(row as Opportunity)">
              {{ (row.biddingAssignStatus || '待分配') === '已分配' ? '改派' : '指定立项人' }}
            </ElButton>
            <AuditLogButton entity-type="opportunity" :entity-id="(row as Opportunity).id" />
          </template>
        </DynamicTable>
      </div>
    </ElCard>
    <!-- 分配/改派弹窗 -->
    <ElDrawer
      v-model="assignVisible"
      :title="isReassign ? '改派投标负责人' : '指定投标负责人'"
      size="960px"
      @closed="resetAssignForm"
    >
      <ElForm ref="assignFormRef" :model="assignForm" :rules="assignRules" label-width="100px">
        <ElFormItem label="商机名称">
          <span>{{ currentRow?.name }}</span>
        </ElFormItem>
        <ElFormItem label="投标负责人" prop="assigneeId">
          <ElSelect fit-input-width
            v-model="assignForm.assigneeId"
            filterable
            placeholder="请选择投标负责人"
            style="width: 100%"
          >
            <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="分配说明">
          <ElInput
            v-model="assignForm.remark"
            type="textarea"
            :rows="3"
            maxlength="500"
            placeholder="请输入分配说明"
          />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="assignVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="assignSubmitting" @click="handleAssign">确定</ElButton>
      </template>
    </ElDrawer>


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
  // 招投标立项分配：已转招投标的商机在此指定/改派投标负责人，分配后生成下属立项待办
  import { ref, reactive, onMounted, computed } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { Document } from '@element-plus/icons-vue'
  import {
    getBiddingAssignList,
    assignBiddingOwner,
    getBiddingAssignHistory,
    type Opportunity
  } from '@/api/opportunity'
  import FilterBar from '@/components/FilterBar/index.vue'
  import { getUserList } from '@/api/organization'
  import OpportunityDetail from '@/views/opportunity/list/components/OpportunityDetail.vue'
  import BiddingDetail from '@/views/bidding/list/components/BiddingDetail.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import {
    assignExportColumns,
    assignParentColumns
  } from '@/views/bidding/shared/assignExportColumns'
  import { useExcelExport } from '@/composables/useExcelExport'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'

  defineOptions({ name: 'BiddingAssignOwner' })

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('bidding-assign-owner')

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[]) {
    syncColumns(columns)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  const loading = ref(false)
  const tableData = ref<Opportunity[]>([])
  const filterForm = reactive({ name: '', customerName: '', biddingAssignStatus: '' })

  // 投标负责人候选（用户列表）
  const userOptions = ref<Array<{ id: number; name: string }>>([])

  async function loadUsers() {
    try {
      const { data } = await getUserList({ page: 1, pageSize: 100 })
      userOptions.value = (data?.list || []).map((u: any) => ({ id: u.id, name: u.name }))
    } catch {
      userOptions.value = []
    }
  }

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getBiddingAssignList({
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        biddingAssignStatus: filterForm.biddingAssignStatus || undefined
      })
      tableData.value = data || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取待分配商机失败')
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

  // 导出：主表列 + 明细列定义与待立项页共享（见 shared/assignExportColumns），该接口直接返回全量数组
  const { exporting, progressText, handleExport } = useExcelExport<Opportunity>({
    fetchAll: async () => {
      const { data } = await getBiddingAssignList({
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        biddingAssignStatus: filterForm.biddingAssignStatus || undefined
      })
      return data || []
    },
    columns: assignExportColumns,
    fileName: '招投标立项分配',
    mainSheetName: '立项分配',
    detailSheets: [
      {
        name: '立项分配历史',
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
  // 分配/改派弹窗
  const assignVisible = ref(false)
  const assignSubmitting = ref(false)
  const isReassign = ref(false)
  const currentRow = ref<Opportunity | null>(null)
  const assignFormRef = ref<FormInstance>()
  const assignForm = reactive({ assigneeId: undefined as number | undefined, remark: '' })
  const assignRules: FormRules = {
    assigneeId: [{ required: true, message: '请选择投标负责人', trigger: 'change' }]
  }

  function openAssign(row: Opportunity) {
    currentRow.value = row
    isReassign.value = (row.biddingAssignStatus || '待分配') === '已分配'
    assignVisible.value = true
  }

  async function handleAssign() {
    if (!currentRow.value || assignForm.assigneeId === undefined) return
    try {
      await assignFormRef.value?.validate()
      assignSubmitting.value = true
      const assignee = userOptions.value.find((u) => u.id === assignForm.assigneeId)
      await assignBiddingOwner({
        opportunityId: currentRow.value.id,
        assigneeId: assignForm.assigneeId,
        assigneeName: assignee?.name || '',
        remark: assignForm.remark
      })
      ElMessage.success(isReassign.value ? '改派成功' : '分配成功')
      assignVisible.value = false
      fetchList()
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      assignSubmitting.value = false
    }
  }

  function resetAssignForm() {
    assignFormRef.value?.resetFields()
    Object.assign(assignForm, { assigneeId: undefined, remark: '' })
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
    loadUsers()
    fetchList()
  })
</script>

<style lang="scss" scoped>
  .assign-owner {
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
