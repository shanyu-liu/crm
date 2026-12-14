<!-- 爬虫线索审核页面：待审核线索筛选、列表、标记有效/无效、批量审核 -->
<template>
  <div class="clue-crawler-audit">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <!-- 筛选项及命中关键词候选加载见 ClueCrawlerFilterFields -->
        <ClueCrawlerFilterFields :form="filterForm" @search="handleSearch" />
      </FilterBar>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <!-- 工具栏按钮按 clue:crawler-audit:* 按钮权限显隐，两个批量按钮共用 batch-audit -->
        <template v-if="hasAuth('clue:crawler-audit:batch-audit')">
          <ElButton type="primary" plain :disabled="!selectedIds.length" @click="handleBatchValid">
            批量标记有效
          </ElButton>
          <ElButton
            type="warning"
            plain
            :disabled="!selectedIds.length"
            @click="handleBatchInvalid"
          >
            批量标记无效
          </ElButton>
        </template>
        <ElButton
          v-if="hasAuth('clue:crawler-audit:export')"
          :icon="Download"
          :loading="exporting"
          @click="handleExport"
          >{{ exporting && progressText ? progressText : '导出 Excel' }}</ElButton
        >
        <ColumnSettings
          v-if="hasAuth('clue:crawler-audit:field-config')"
          v-model="checkList"
          @reset="resetColumns"
        />
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列由「爬虫线索审核/列表列」编排决定；多选带selectable，customerUnitName链接/地区派生走插槽，auditStatus走tagMaps -->
        <DynamicTable
          menu="clue"
          sub-page="clue_crawler_audit"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          height="100%"
          empty-text="暂无待审核线索数据"
          selection
          :selection-width="50"
          :selectable="(row) => (row as unknown as Clue).auditStatus === 1"
          :tag-maps="auditTagMaps"
          :action-width="320"
          @selection-change="handleSelectionChange"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 客户单位：有详情权限时为链接跳详情，否则纯文本 -->
          <template #col:customerUnitName="{ row }">
            <ElButton
              v-if="hasAuth('clue:crawler-audit:detail')"
              link
              type="primary"
              @click="handleViewDetail(row as Clue)"
              >{{ row.customerUnitName || '-' }}</ElButton
            >
            <span v-else>{{ row.customerUnitName || '-' }}</span>
          </template>
          <!-- 地区：regionPath 数组 → 省市文本 -->
          <template #col:regionPath="{ row }">{{ formatClueRegion(row.regionPath) }}</template>
          <!-- 操作列：行内按钮全无权限时不提供插槽，整列隐藏；三个审核按钮共用 audit -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton
              v-if="hasAuth('clue:crawler-audit:detail')"
              link
              type="primary"
              @click="handleViewDetail(row as Clue)"
              >详情</ElButton
            >
            <template v-if="(row as Clue).auditStatus === 1 && hasAuth('clue:crawler-audit:audit')">
              <ElButton link type="success" @click="handleMarkValid(row as Clue)"
                >标记有效</ElButton
              >
              <ElButton link type="danger" @click="handleMarkInvalid(row as Clue)"
                >标记无效</ElButton
              >
            </template>
            <ElButton
              v-if="(row as Clue).auditStatus === 3 && hasAuth('clue:crawler-audit:audit')"
              link
              type="success"
              @click="handleRemarkValid(row as Clue)"
              >重新标记有效</ElButton
            >
            <AuditLogButton
              v-if="hasAuth('clue:crawler-audit:audit-log')"
              entity-type="clue"
              :entity-id="(row as Clue).id"
            />
          </template>
        </DynamicTable>
      </div>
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
    </ElCard>

    <!-- 标记无效弹窗 -->
    <ElDrawer
      v-model="invalidVisible"
      :title="invalidBatchMode ? `批量标记无效（${selectedIds.length}条）` : '标记无效'"
      size="1600px"
      @closed="resetInvalidForm"
    >
      <ElForm ref="invalidFormRef" :model="invalidForm" :rules="invalidRules" label-width="90px">
        <ElFormItem label="无效原因" prop="invalidReason">
          <ElInput
            v-model="invalidForm.invalidReason"
            type="textarea"
            :rows="3"
            maxlength="500"
            show-word-limit
            placeholder="请填写无效原因"
          />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="invalidVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitLoading" @click="handleSubmitInvalid"
          >确定</ElButton
        >
      </template>
    </ElDrawer>

    <!-- 线索详情抽屉 -->
    <ClueDetailDrawer
      v-model:open="detailVisible"
      :clue-id="currentId"
      hide-convert
      @converted="fetchList"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, onMounted } from 'vue'
  import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
  import { Download } from '@element-plus/icons-vue'
  import {
    getClueCrawlerAuditList,
    markClueValid,
    markClueInvalid,
    remarkClueValid,
    batchClueAudit,
    clueAuditStatusMap,
    clueValidStatusMap,
    clueAssignStatusMap,
    formatClueRegion,
    type Clue
  } from '@/api/clue'
  import { gradeTagMap } from '@/api/customer'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { useClueDerivedExport } from '../list/exportConfig'
  import { showClueBatchResult } from '../list/clueBatchResult'
  import { createClueCrawlerFilterForm, buildClueCrawlerQuery } from './filterQuery'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import ClueCrawlerFilterFields from './components/ClueCrawlerFilterFields.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import ClueDetailDrawer from '../list/components/ClueDetailDrawer.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'ClueCrawlerAudit' })

  // 按钮权限：超管恒有全部权限，其余按登录人角色授权的 clue:crawler-audit:* 判定
  const { hasAuth } = useAuth()

  /** 行内是否至少有一个按钮有权限；全无时不提供操作列插槽，整列隐藏 */
  const hasAnyRowAction = computed(() =>
    ['detail', 'audit', 'audit-log'].some((a) => hasAuth(`clue:crawler-audit:${a}`))
  )

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('clue-crawler-audit')

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }
  // 列表已加载的列（含候选列），导出主表列由此派生
  const listColumns = ref<PlacementFieldItem[]>([])

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  // 审核状态标签色映射，喂给 DynamicTable tagMaps（auditStatus 列走引擎 tag 渲染）
  // validStatus/assignStatus 为候选列（本列表未编排，由「字段配置」勾出），无映射会显示码值
  const auditTagMaps = {
    auditStatus: clueAuditStatusMap,
    validStatus: clueValidStatusMap,
    assignStatus: clueAssignStatusMap,
    customerGrade: gradeTagMap
  }

  const loading = ref(false)
  const tableData = ref<Clue[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive(createClueCrawlerFilterForm())
  const selectedIds = ref<number[]>([])

  // 详情抽屉
  const detailVisible = ref(false)
  const currentId = ref<number | null>(null)

  // 标记无效弹窗（单条/批量共用）
  const invalidVisible = ref(false)
  const submitLoading = ref(false)
  const invalidFormRef = ref<FormInstance>()
  const invalidTargetId = ref<number | null>(null)
  const invalidBatchMode = ref(false)
  const invalidForm = reactive({
    /** 无效原因：自由填写（原下拉枚举 + 说明双字段已合并） */
    invalidReason: ''
  })
  const invalidRules: FormRules = {
    invalidReason: [{ required: true, message: '请填写无效原因', trigger: 'blur' }]
  }

  /** 拉取待审核线索列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getClueCrawlerAuditList({
        ...buildClueCrawlerQuery(filterForm),
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取待审核线索失败')
    } finally {
      loading.value = false
    }
  }

  // 导出：主表列与列表列一模一样（字段/顺序/表头/显隐），复用线索模块统一导出工厂
  const { exporting, progressText, handleExport } = useClueDerivedExport({
    fetchAll: () =>
      fetchAllPages((p) => getClueCrawlerAuditList({ ...buildClueCrawlerQuery(filterForm), ...p })),
    fileName: '爬虫线索审核',
    source: { listColumns, hiddenCodes, tagMaps: auditTagMaps, rawSource: true }
  })

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, createClueCrawlerFilterForm())
    handleSearch()
  }

  // 仅待审核线索可参与批量操作，已审核的选中也不纳入（引擎回传泛型行，转回 Clue）
  function handleSelectionChange(rows: Record<string, unknown>[]) {
    selectedIds.value = (rows as unknown as Clue[])
      .filter((r) => r.auditStatus === 1)
      .map((r) => r.id)
  }

  /** 查看线索详情 */
  function handleViewDetail(row: Clue) {
    currentId.value = row.id
    detailVisible.value = true
  }

  /** 标记有效（转入公海池） */
  async function handleMarkValid(row: Clue) {
    try {
      await ElMessageBox.confirm(
        '确认该线索有效吗？系统将按线索分配规则的地域配置自动分配负责人，未命中的转入公海池。',
        '提示',
        {
          type: 'warning'
        }
      )
      await markClueValid(row.id)
      ElMessage.success('已标记为有效')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '操作失败')
    }
  }

  /** 打开单条标记无效弹窗 */
  function handleMarkInvalid(row: Clue) {
    invalidBatchMode.value = false
    invalidTargetId.value = row.id
    invalidVisible.value = true
  }

  /** 重新标记有效：无效线索恢复为有效并转入公海池 */
  async function handleRemarkValid(row: Clue) {
    try {
      await ElMessageBox.confirm(
        `确认将线索「${row.customerUnitName || '-'}」重新标记为有效吗？系统将按线索分配规则的地域配置自动分配负责人，未命中的转入公海池。`,
        '提示',
        { type: 'warning' }
      )
      await remarkClueValid(row.id)
      ElMessage.success('已重新标记为有效')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '操作失败')
    }
  }

  /** 打开批量标记无效弹窗 */
  function handleBatchInvalid() {
    if (!selectedIds.value.length) return
    invalidBatchMode.value = true
    invalidTargetId.value = null
    invalidVisible.value = true
  }

  /** 提交标记无效（单条/批量共用） */
  async function handleSubmitInvalid() {
    // 表单校验未通过由表单自身提示，不进入下方的接口失败兜底
    const valid = await invalidFormRef.value?.validate().catch(() => false)
    if (!valid) return
    try {
      submitLoading.value = true
      const payload = { invalidReason: invalidForm.invalidReason }
      if (invalidBatchMode.value) {
        const { data } = await batchClueAudit(selectedIds.value, 'invalid', payload)
        showClueBatchResult(data, '标记无效')
      } else {
        await markClueInvalid(invalidTargetId.value!, payload)
        ElMessage.success('已标记为无效')
      }
      invalidVisible.value = false
      fetchList()
    } catch (error: any) {
      // 接口失败无错误信息时给兜底提示
      ElMessage.error(error?.message || '操作失败')
    } finally {
      submitLoading.value = false
    }
  }

  function resetInvalidForm() {
    invalidFormRef.value?.resetFields()
    invalidTargetId.value = null
    invalidBatchMode.value = false
    Object.assign(invalidForm, { invalidReason: '' })
  }

  /** 批量标记有效 */
  async function handleBatchValid() {
    if (!selectedIds.value.length) return
    try {
      await ElMessageBox.confirm(
        `确认将选中的 ${selectedIds.value.length} 条线索标记为有效吗？系统将按线索分配规则的地域配置自动分配负责人，未命中的转入公海池。`,
        '提示',
        { type: 'warning' }
      )
      const { data } = await batchClueAudit(selectedIds.value, 'valid')
      showClueBatchResult(data, '标记有效')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '批量操作失败')
    }
  }

  onMounted(fetchList)
</script>

<style lang="scss" scoped>
  .clue-crawler-audit {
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
        margin-bottom: 12px;
        flex-shrink: 0;
        display: flex;
        gap: 8px;
        justify-content: flex-end;
      }

      .table-container {
        flex: 1;
        overflow: hidden;
      }

      .pagination-container {
        display: flex;
        justify-content: flex-end;
        margin-top: 16px;
        flex-shrink: 0;
      }
    }
  }
</style>
