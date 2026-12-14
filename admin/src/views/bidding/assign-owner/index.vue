<!-- 招投标立项分配页面：商机转招投标后进入本列表，由拥有立项分配权限的招投标中心人员指定投标负责人，投标负责人据此创建招投标项目，操作日志留存 -->
<template>
  <div class="assign-owner">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <!-- 筛选项见 AssignOwnerFilterFields -->
        <AssignOwnerFilterFields :form="filterForm" />
      </FilterBar>
    </ElCard>
    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <!-- 工具栏按钮按 bidding:assign-owner:* 按钮权限显隐 -->
        <ElButton
          v-if="hasAuth('bidding:assign-owner:export')"
          :icon="Document"
          :loading="exporting"
          @click="handleExport"
          >{{ exporting && progressText ? progressText : '导出 Excel' }}</ElButton
        >
        <span v-if="hasAuth('bidding:assign-owner:field-config')">
          <ColumnSettings v-model="checkList" @reset="resetColumns" />
        </span>
        <ElButton
          v-if="canBatchAssign"
          type="primary"
          :disabled="selectedRows.length === 0"
          @click="openBatchAssign"
        >
          批量指定{{ selectedRows.length ? `（${selectedRows.length}）` : '' }}
        </ElButton>
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列由「立项分配/列表列」编排决定；分配状态默认值+条件色标签走插槽 -->
        <DynamicTable
          ref="tableRef"
          menu="bidding"
          sub-page="bidding_assign"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :tag-maps="listTagMaps"
          :hidden-codes="hiddenCodes"
          height="100%"
          empty-text="暂无待分配的商机转招投标记录"
          :action-width="250"
          :selection="canBatchAssign"
          :selectable="isRowSelectable"
          @selection-change="handleSelectionChange"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 商机名称：有详情权限时点击打开与商机管理页一致的详情抽屉，否则纯文本 -->
          <template #col:name="{ row }">
            <ElButton v-if="canDetail" link type="primary" @click="openDetail(row as Opportunity)">
              {{ row.name || '-' }}
            </ElButton>
            <span v-else>{{ row.name || '-' }}</span>
          </template>
          <!-- 分配状态：待分配 warning，已分配 primary，已立项 success -->
          <template #col:biddingAssignStatus="{ row }">
            <ElTag
              :type="
                row.biddingAssignStatus === '已立项'
                  ? 'success'
                  : row.biddingAssignStatus === '已分配'
                    ? 'primary'
                    : 'warning'
              "
              size="small"
              disable-transitions
            >
              {{ row.biddingAssignStatus || '待分配' }}
            </ElTag>
          </template>
          <!-- 立项名称：已立项行显示可点击项目名，点击就地弹出该项目详情抽屉；未立项显示 - -->
          <template #col:biddingName="{ row }">
            <ElButton
              v-if="row.biddingId != null && canDetail"
              link
              type="primary"
              @click="viewBidding(row as Opportunity)"
              >{{ row.biddingName || '查看项目' }}</ElButton
            >
            <span v-else-if="row.biddingId != null">{{ row.biddingName || '-' }}</span>
            <span v-else>-</span>
          </template>
          <!-- 候选列「商机来源」（数据键 source）：码值转中文名 -->
          <template #col:source="{ row }">{{ sourceMap[row.source as number] || '-' }}</template>
          <!-- 候选列「项目类型」：多值枚举拼接为中文名 -->
          <template #col:businessTypes="{ row }">{{
            mapMultiLabels(BUSINESS_TYPE_OPTIONS, row.businessTypes as number[])
          }}</template>
          <!-- 候选列「项目服务/施工地点」：无同名数据键，从支撑型/紧密型两组地点派生 -->
          <template #col:businessRegions="{ row }">{{
            formatRegionsText(row as Opportunity)
          }}</template>
          <!-- 候选列「招投标项目」：显示关联招投标项目名称，可打开项目详情；不显示招标公示链接 -->
          <template #col:relatedTenderUrl="{ row }">
            <ElButton
              v-if="row.biddingId != null && canDetail"
              link
              type="primary"
              @click="viewBidding(row as Opportunity)"
              >{{ row.biddingName || '查看项目' }}</ElButton
            >
            <span v-else-if="row.biddingId != null">{{ row.biddingName || '-' }}</span>
            <span v-else>-</span>
          </template>
          <!-- 操作列：已立项为终态，只给「查看项目」（按 detail）；待分配/已分配给「指定立项人/改派」（按 assign）。
               行内按钮全无权限时不提供插槽，整列隐藏 -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton v-if="canDetail" link type="primary" @click="openDetail(row as Opportunity)"
              >详情</ElButton
            >
            <template v-if="(row.biddingAssignStatus || '待分配') === '已立项'">
              <ElButton
                v-if="canDetail"
                link
                type="primary"
                @click="viewBidding(row as Opportunity)"
                >查看项目</ElButton
              >
            </template>
            <ElButton
              v-else-if="hasAuth('bidding:assign-owner:assign')"
              link
              type="primary"
              @click="openAssign(row as Opportunity)"
            >
              {{ (row.biddingAssignStatus || '待分配') === '已分配' ? '改派' : '指定立项人' }}
            </ElButton>
            <AuditLogButton
              v-if="hasAuth('bidding:assign-owner:audit-log')"
              entity-type="opportunity"
              :entity-id="(row as Opportunity).id"
            />
          </template>
        </DynamicTable>
      </div>
      <div class="pagination-wrap">
        <ElPagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :total="pagination.total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="fetchList"
          @size-change="handleSizeChange"
        />
      </div>
    </ElCard>
    <!-- 分配/改派弹窗 -->
    <ElDrawer v-model="assignVisible" :title="assignTitle" size="1600px" @closed="resetAssignForm">
      <ElForm ref="assignFormRef" :model="assignForm" :rules="assignRules" label-width="100px">
        <ElFormItem :label="isBatch ? '已选商机' : '商机名称'">
          <span>{{ isBatch ? `共 ${selectedRows.length} 条商机` : currentRow?.name }}</span>
        </ElFormItem>
        <ElFormItem label="投标负责人" prop="assigneeId">
          <ElSelect
            fit-input-width
            v-model="assignForm.assigneeId"
            filterable
            placeholder="请选择投标负责人"
            style="width: 100%"
          >
            <ElOption
              v-for="u in userOptions"
              :key="u.id"
              :label="personOptionLabel(u)"
              :value="u.id"
            />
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
    batchAssignBiddingOwner,
    stageTagMap,
    leadLevelTagMap,
    assignStatusMap,
    sourceMap,
    mapMultiLabels,
    formatRegionsText,
    BUSINESS_TYPE_OPTIONS,
    type Opportunity
  } from '@/api/opportunity'
  import FilterBar from '@/components/FilterBar/index.vue'
  import AssignOwnerFilterFields from './components/AssignOwnerFilterFields.vue'
  import { createAssignOwnerFilterForm, buildAssignOwnerQuery } from './filterQuery'
  import { useAuth } from '@/composables/useAuth'
  import { getUserList } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { personOptionLabel } from '@/utils/importPerson'
  import OpportunityDetail from '@/views/opportunity/list/components/OpportunityDetail.vue'
  import BiddingDetail from '@/views/bidding/list/components/BiddingDetail.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import { useAssignOwnerExport } from './useAssignOwnerExport'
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

  // 列表已加载的列（含候选列）：导出列由此派生，与列表字段/顺序一致
  const listColumns = ref<PlacementFieldItem[]>([])

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  // tag 列配色映射：三项均为候选列（本位置未编排，由「字段配置」勾出），无映射会显示码值
  const listTagMaps = {
    stage: stageTagMap,
    leadLevel: leadLevelTagMap,
    assignStatus: assignStatusMap
  }

  const loading = ref(false)
  const tableData = ref<Opportunity[]>([])
  // 筛选表单：字段定义、初始值与查询参数组装见 filterQuery.ts
  const filterForm = reactive(createAssignOwnerFilterForm())

  // 按钮权限：超管恒有全部权限，其余按登录人角色授权的 bidding:assign-owner:* 判定
  const { hasAuth } = useAuth()
  // 详情覆盖商机详情、「查看项目」与项目名称链接
  const canDetail = computed(() => hasAuth('bidding:assign-owner:detail'))
  // 无批量指定权限时同时隐藏多选列
  const canBatchAssign = computed(() => hasAuth('bidding:assign-owner:batch-assign'))

  /** 行内是否至少有一个按钮有权限；全无时不提供操作列插槽，整列隐藏 */
  const hasAnyRowAction = computed(() =>
    ['detail', 'assign', 'audit-log'].some((a) => hasAuth(`bidding:assign-owner:${a}`))
  )

  // 投标负责人候选：只列启用人员（停用人员不能被指定，服务端同样校验）
  const userOptions = ref<Array<{ id: number; name: string; code?: string }>>([])

  async function loadUsers() {
    try {
      const users = await fetchAllPages((p) => getUserList({ status: 1, ...p }))
      userOptions.value = users.map((u: any) => ({ id: u.id, name: u.name, code: u.code || '' }))
    } catch {
      userOptions.value = []
    }
  }

  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })

  /** 筛选条件：列表查询与导出共用，空值不传 */
  const buildQuery = () => buildAssignOwnerQuery(filterForm)

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getBiddingAssignList({
        ...buildQuery(),
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      const list = data?.list || []
      const total = data?.pagination?.total || 0
      // 筛选后把末页数据处理完（分配/立项后不再满足筛选），当前页会越界成空页：回退到最后一页重新拉取
      const lastPage = Math.max(1, Math.ceil(total / pagination.pageSize))
      if (list.length === 0 && pagination.page > lastPage) {
        pagination.page = lastPage
        await fetchList()
        return
      }
      tableData.value = list
      pagination.total = total
    } catch (error: any) {
      ElMessage.error(error.message || '获取待分配商机失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, createAssignOwnerFilterForm())
    handleSearch()
  }

  function handleSizeChange() {
    pagination.page = 1
    fetchList()
  }

  // 导出：列与明细表定义见 useAssignOwnerExport.ts，按当前筛选与列表显示列导出
  const { exporting, progressText, handleExport } = useAssignOwnerExport({
    query: buildQuery,
    columns: () => listColumns.value,
    hiddenCodes: () => hiddenCodes.value,
    tagMaps: listTagMaps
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

  // 批量指定：已立项为终态不可勾选，待分配/已分配可混选（已分配行即批量改派）
  const tableRef = ref<{ clearSelection: () => void } | null>(null)
  const selectedRows = ref<Opportunity[]>([])
  const isBatch = ref(false)
  const assignTitle = computed(() => {
    if (isBatch.value) return '批量指定投标负责人'
    return isReassign.value ? '改派投标负责人' : '指定投标负责人'
  })

  function isRowSelectable(row: Record<string, unknown>): boolean {
    return (row.biddingAssignStatus || '待分配') !== '已立项'
  }

  function handleSelectionChange(rows: Record<string, unknown>[]) {
    selectedRows.value = rows as unknown as Opportunity[]
  }

  function openAssign(row: Opportunity) {
    isBatch.value = false
    currentRow.value = row
    isReassign.value = (row.biddingAssignStatus || '待分配') === '已分配'
    assignVisible.value = true
  }

  function openBatchAssign() {
    if (selectedRows.value.length === 0) {
      ElMessage.warning('请先勾选要指定的商机')
      return
    }
    isBatch.value = true
    currentRow.value = null
    isReassign.value = false
    assignVisible.value = true
  }

  async function handleAssign() {
    if (assignForm.assigneeId === undefined) {
      await assignFormRef.value?.validate().catch(() => undefined)
      return
    }
    if (!isBatch.value && !currentRow.value) return
    try {
      await assignFormRef.value?.validate()
      assignSubmitting.value = true
      const assignee = userOptions.value.find((u) => u.id === assignForm.assigneeId)
      if (isBatch.value) {
        const ids = selectedRows.value.map((r) => r.id)
        await batchAssignBiddingOwner({
          opportunityIds: ids,
          assigneeId: assignForm.assigneeId,
          assigneeName: assignee?.name || '',
          remark: assignForm.remark
        })
        ElMessage.success(`已指定 ${ids.length} 条商机`)
      } else if (currentRow.value) {
        await assignBiddingOwner({
          opportunityId: currentRow.value.id,
          assigneeId: assignForm.assigneeId,
          assigneeName: assignee?.name || '',
          remark: assignForm.remark
        })
        ElMessage.success(isReassign.value ? '改派成功' : '分配成功')
      }
      assignVisible.value = false
      // 分配成功后清空勾选态，避免旧行对象残留导致重复指定
      tableRef.value?.clearSelection()
      selectedRows.value = []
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
    // 关闭动画结束后再复位批量态，避免成功清空勾选后闪现「共 0 条商机」
    isBatch.value = false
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
  @use '@/assets/styles/mixin.scss' as *;

  .assign-owner {
    // 卡片框架与表格区撑满见公共 mixin；本页另有工具栏与 .pagination-wrap 分页容器
    @include listPageLayout;

    .table-card {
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

      .pagination-wrap {
        display: flex;
        flex-shrink: 0;
        justify-content: flex-end;
        margin-top: 16px;
      }
    }
  }
</style>
