<!-- 档案归档页面：归档记录查询、归档申请、归档确认、批量OCR识别 -->
<template>
  <div class="contract-archive">
    <ElCard shadow="never" class="main-card">
      <ElTabs v-model="activeTab">
        <!-- 归档记录 -->
        <ElTabPane label="归档记录" name="list">
          <div class="toolbar">
            <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
              <ElFormItem label="合同编号">
                <ElInput v-model="filterForm.contractCode" placeholder="输入合同编号" clearable />
              </ElFormItem>
              <ElFormItem label="合同名称">
                <ElInput v-model="filterForm.contractName" placeholder="输入合同名称" clearable />
              </ElFormItem>
              <ElFormItem label="客户名称">
                <ElInput v-model="filterForm.customerName" placeholder="输入客户名称" clearable />
              </ElFormItem>
              <ElFormItem label="归档人">
                <ElInput v-model="filterForm.archivist" placeholder="输入归档人" clearable />
              </ElFormItem>
              <ElFormItem label="归档状态">
                <ElSelect fit-input-width filterable v-model="filterForm.status" placeholder="全部" clearable>
                  <ElOption label="待归档" value="待归档" />
                  <ElOption label="已归档" value="已归档" />
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="申请时间">
                <ElDatePicker
                  v-model="filterForm.dateRange"
                  type="daterange"
                  range-separator="至"
                  start-placeholder="开始日期"
                  end-placeholder="结束日期"
                  value-format="YYYY-MM-DD"
                  clearable
                />
              </ElFormItem>
            </FilterBar>
            <div class="toolbar-actions">
              <ElButton :icon="Download" :loading="exporting" @click="handleExport">{{
                exporting && progressText ? progressText : '导出 Excel'
              }}</ElButton>
              <ElButton type="primary" :icon="Plus" @click="openApply">发起归档申请</ElButton>
              <ColumnSettings v-model="checkList" @reset="resetColumns" />
            </div>
          </div>
          <!-- 配置驱动列表：列由「合同归档/列表列」编排决定；status 条件色标签走插槽 -->
          <DynamicTable
            menu="contract"
            sub-page="contract_archive"
            sub-module="list_column"
            :data="tableData"
            :data-loading="loading"
            :hidden-codes="hiddenCodes"
            empty-text="暂无归档记录"
            :action-width="190"
            @columns-loaded="onColumnsLoaded"
          >
            <!-- 归档状态：已归档 success / 待归档 warning -->
            <template #col:status="{ row }">
              <ElTag
                :type="row.status === '已归档' ? 'success' : 'warning'"
                size="small"
                disable-transitions
              >
                {{ row.status }}
              </ElTag>
            </template>
            <!-- 操作列 -->
            <template #actions="{ row }">
              <ElButton
                v-if="row.status === '待归档'"
                link
                type="primary"
                @click="openConfirm(row as ArchiveRecord)"
              >
                归档确认
              </ElButton>
              <AuditLogButton entity-type="contract" :entity-id="(row as ArchiveRecord).contractId" />
            </template>
          </DynamicTable>
          <div class="pager">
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
        </ElTabPane>

        <!-- 批量识别 -->
        <ElTabPane label="批量识别" name="batch">
          <div class="batch-panel">
            <ElAlert
              title="上传多份纸质合同扫描件，系统自动OCR识别合同编号并匹配电子合同"
              type="info"
              :closable="false"
              show-icon
            />
            <div class="batch-input">
              <div class="batch-label">扫描件文件名（每行一个）</div>
              <ElInput
                v-model="batchText"
                type="textarea"
                :rows="6"
                placeholder="例如：&#10;HT-202606-0001-2扫描件.pdf&#10;HT-202605-0003-1扫描件.pdf"
              />
              <ElButton
                type="primary"
                :loading="batchLoading"
                :disabled="!batchText.trim()"
                @click="runBatch"
              >
                开始批量识别
              </ElButton>
            </div>
            <div v-if="batchResult" class="batch-result">
              <ElDescriptions :column="3" border>
                <ElDescriptionsItem label="识别成功"
                  >{{ batchResult.recognized }} 份</ElDescriptionsItem
                >
                <ElDescriptionsItem label="匹配成功"
                  >{{ batchResult.matched }} 份</ElDescriptionsItem
                >
                <ElDescriptionsItem label="匹配失败"
                  >{{ batchResult.failed.length }} 份</ElDescriptionsItem
                >
              </ElDescriptions>
              <div v-if="batchResult.failed.length" class="failed-list">
                <div class="failed-title">匹配失败明细（需人工处理）：</div>
                <ElTag v-for="f in batchResult.failed" :key="f" type="danger" class="failed-tag">{{
                  f
                }}</ElTag>
              </div>
            </div>
          </div>
        </ElTabPane>
      </ElTabs>
    </ElCard>

    <ArchiveApplyDialog v-model:open="applyVisible" @success="fetchList" />
    <ArchiveConfirmDialog
      v-model:open="confirmVisible"
      :record="currentRecord"
      @success="fetchList"
    />

  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted, computed } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Plus, Download } from '@element-plus/icons-vue'
  import {
    getArchiveList,
    batchRecognize,
    type ArchiveRecord
  } from '@/api/contractFlow'
  import { useArchiveExport } from './exportConfig'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import ArchiveApplyDialog from './components/ArchiveApplyDialog.vue'
  import ArchiveConfirmDialog from './components/ArchiveConfirmDialog.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'

  defineOptions({ name: 'ContractArchive' })

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const { checkList, syncColumns, reset: resetColumns } = useDynamicColumnSettings('contract-archive')

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[]) {
    syncColumns(columns)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  const activeTab = ref('list')

  const loading = ref(false)
  const tableData = ref<ArchiveRecord[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    contractCode: '',
    contractName: '',
    customerName: '',
    archivist: '',
    status: '',
    // 申请时间范围 [起, 止]，daterange 组件绑定
    dateRange: undefined as [string, string] | undefined
  })

  /** 构造查询参数：列表与导出共用，避免筛选项两处维护漂移 */
  function buildQuery() {
    return {
      contractCode: filterForm.contractCode || undefined,
      contractName: filterForm.contractName || undefined,
      customerName: filterForm.customerName || undefined,
      archivist: filterForm.archivist || undefined,
      status: filterForm.status || undefined,
      startTime: filterForm.dateRange?.[0],
      endTime: filterForm.dateRange?.[1]
    }
  }

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getArchiveList({
        ...buildQuery(),
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取归档记录失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }
  function handleReset() {
    Object.assign(filterForm, {
      contractCode: '',
      contractName: '',
      customerName: '',
      archivist: '',
      status: '',
      dateRange: undefined
    })
    handleSearch()
  }

  // 导出：配置驱动主体列(跟随「合同管理/归档记录信息」编排),审批历史子表随附
  const { exporting, progressText, handleExport, loadExportColumns } = useArchiveExport(async () => {
    const { data } = await getArchiveList({ ...buildQuery(), page: 1, pageSize: 99999 })
    return data?.list || []
  })

  // 归档申请
  const applyVisible = ref(false)
  function openApply() {
    applyVisible.value = true
  }

  // 归档确认
  const confirmVisible = ref(false)
  const currentRecord = ref<ArchiveRecord | null>(null)
  function openConfirm(row: ArchiveRecord) {
    currentRecord.value = row
    confirmVisible.value = true
  }

  // 批量识别
  const batchText = ref('')
  const batchLoading = ref(false)
  const batchResult = ref<{ recognized: number; matched: number; failed: string[] } | null>(null)

  async function runBatch() {
    const fileNames = batchText.value
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
    if (!fileNames.length) return
    batchLoading.value = true
    try {
      const { data } = await batchRecognize({ fileNames })
      batchResult.value = data || null
      ElMessage.success('批量识别完成')
      fetchList()
    } catch (error: any) {
      ElMessage.error(error.message || '批量识别失败')
    } finally {
      batchLoading.value = false
    }
  }

  onMounted(() => {
    fetchList()
    loadExportColumns()
  })
</script>

<style lang="scss" scoped>
  .contract-archive {
    height: 100%;

    .main-card {
      height: 100%;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;

      :deep(.el-card__body) {
        padding: 16px 20px;
      }
    }

    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      margin-bottom: 12px;
      flex-wrap: wrap;

      // 筛选栏占满剩余宽度（FilterBar 内部含自适应栅格与操作区），操作按钮组靠右
      > .filter-bar {
        flex: 1;
        min-width: 0;
      }

      .toolbar-actions {
        display: flex;
        align-items: center;
        gap: 12px;
      }
    }

    .pager {
      display: flex;
      justify-content: flex-end;
      margin-top: 16px;
    }

    .batch-panel {
      max-width: 640px;
      display: flex;
      flex-direction: column;
      gap: 16px;

      .batch-input {
        display: flex;
        flex-direction: column;
        gap: 12px;

        .batch-label {
          font-size: 14px;
          color: var(--el-text-color-primary);
        }
      }

      .batch-result {
        margin-top: 8px;

        .failed-list {
          margin-top: 12px;

          .failed-title {
            font-size: 13px;
            color: var(--el-color-danger);
            margin-bottom: 8px;
          }

          .failed-tag {
            margin: 0 8px 8px 0;
          }
        }
      }
    }
  }
</style>
