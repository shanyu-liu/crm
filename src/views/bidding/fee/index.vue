<!-- 投标费用管理页面：费用申请、费用延期申请、用印申请三大功能 -->
<template>
  <div class="bidding-fee">
    <ElCard shadow="never" class="main-card">
      <ElTabs v-model="activeTab">
        <!-- 费用管理 -->
        <ElTabPane label="费用管理" name="fee">
          <div class="toolbar">
            <FilterBar :model="feeFilter" @search="searchFees" @reset="resetFeeFilter">
              <ElFormItem label="项目名称">
                <ElInput v-model="feeFilter.biddingName" placeholder="输入项目名称" clearable />
              </ElFormItem>
              <ElFormItem label="费用类型">
                <ElSelect fit-input-width filterable
                  v-model="feeFilter.feeType"
                  placeholder="全部"
                  clearable
                  style="width: 160px"
                >
                  <ElOption v-for="t in FEE_TYPES" :key="t" :label="t" :value="t" />
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="费用状态">
                <ElSelect fit-input-width filterable
                  v-model="feeFilter.status"
                  placeholder="全部"
                  clearable
                  style="width: 140px"
                >
                  <ElOption v-for="s in FEE_STATUS" :key="s" :label="s" :value="s" />
                </ElSelect>
              </ElFormItem>
            </FilterBar>
            <!-- 费用申请统一在招投标项目详情内发起，此处仅做费用查询与维护 -->
            <div class="toolbar-actions">
              <ElTag type="info" effect="plain">费用申请请前往对应招投标项目详情发起</ElTag>
              <ElButton :icon="Document" :loading="feeExporting" @click="handleFeeExport">{{
                feeExporting && feeProgressText ? feeProgressText : '导出 Excel'
              }}</ElButton>
              <ColumnSettings v-model="feeCheckList" @reset="resetFeeColumns" />
            </div>
          </div>
          <!-- 配置驱动费用表：列由「投标费用/费用列表列」编排决定；status/操作走插槽，amount 走引擎千分位 -->
          <DynamicTable
            menu="bidding"
            sub-page="bidding_fee"
            sub-module="fee_list_column"
            :data="feeList"
            :data-loading="feeLoading"
            :hidden-codes="feeHiddenCodes"
            empty-text="暂无费用记录"
            :action-width="260"
            @columns-loaded="onFeeColumnsLoaded"
          >
            <!-- 费用状态：色由 feeStatusTag 映射，文案为原值 -->
            <template #col:status="{ row }">
              <ElTag :type="feeStatusTag(row.status)" size="small" disable-transitions>{{
                row.status
              }}</ElTag>
            </template>
            <!-- 操作列 -->
            <template #actions="{ row }">
              <ElButton
                v-if="isBondFee(row.feeType)"
                link
                type="primary"
                @click="openExtension(row as BiddingFee)"
              >
                延期申请
              </ElButton>
              <ElButton link type="primary" @click="editFee(row as BiddingFee)">编辑</ElButton>
              <AuditLogButton entity-type="biddingFee" :entity-id="(row as BiddingFee).id" />
              <ElButton link type="danger" @click="removeFee(row as BiddingFee)">删除</ElButton>
            </template>
          </DynamicTable>
          <div class="pager">
            <ElPagination
              v-model:current-page="feePage.page"
              v-model:page-size="feePage.pageSize"
              :total="feePage.total"
              :page-sizes="[10, 20, 50]"
              layout="total, sizes, prev, pager, next"
              @size-change="fetchFees"
              @current-change="fetchFees"
            />
          </div>
        </ElTabPane>

        <!-- 用印申请 -->
        <ElTabPane label="用印申请" name="seal">
          <div class="toolbar">
            <FilterBar :model="sealFilter" @search="searchSeals" @reset="resetSealFilter">
              <ElFormItem label="审批状态">
                <ElSelect fit-input-width filterable
                  v-model="sealFilter.status"
                  placeholder="全部"
                  clearable
                  style="width: 140px"
                >
                  <ElOption v-for="s in SEAL_STATUS" :key="s" :label="s" :value="s" />
                </ElSelect>
              </ElFormItem>
            </FilterBar>
            <div class="toolbar-actions">
              <ElButton :icon="Document" :loading="sealExporting" @click="handleSealExport">{{
                sealExporting && sealProgressText ? sealProgressText : '导出 Excel'
              }}</ElButton>
              <ElButton type="primary" :icon="Plus" @click="openSealForm">发起用印申请</ElButton>
              <ColumnSettings v-model="sealCheckList" @reset="resetSealColumns" />
            </div>
          </div>
          <!-- 配置驱动用印表：列由「投标费用/用印列表列」编排决定；status/操作走插槽 -->
          <DynamicTable
            menu="bidding"
            sub-page="bidding_fee"
            sub-module="seal_list_column"
            :data="sealList"
            :data-loading="sealLoading"
            :hidden-codes="sealHiddenCodes"
            empty-text="暂无用印申请"
            :action-width="120"
            @columns-loaded="onSealColumnsLoaded"
          >
            <!-- 审批状态：色由 sealStatusTag 映射，文案为原值 -->
            <template #col:status="{ row }">
              <ElTag :type="sealStatusTag(row.status)" size="small" disable-transitions>{{
                row.status
              }}</ElTag>
            </template>
            <!-- 操作列 -->
            <template #actions="{ row }">
              <AuditLogButton entity-type="sealApply" :entity-id="row.id as number" />
            </template>
          </DynamicTable>
          <div class="pager">
            <ElPagination
              v-model:current-page="sealPage.page"
              v-model:page-size="sealPage.pageSize"
              :total="sealPage.total"
              :page-sizes="[10, 20, 50]"
              layout="total, sizes, prev, pager, next"
              @size-change="fetchSeals"
              @current-change="fetchSeals"
            />
          </div>
        </ElTabPane>
      </ElTabs>
    </ElCard>

    <!-- 弹窗 -->
    <FeeForm v-model:open="feeFormVisible" :edit-data="currentFee" @success="fetchFees" />
    <ExtensionDialog v-model:open="extVisible" :fee="currentFee" @success="fetchFees" />
    <SealForm v-model:open="sealFormVisible" @success="fetchSeals" />

  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, onMounted } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Document } from '@element-plus/icons-vue'
  import {
    getFeeList,
    deleteFee,
    getSealList,
    type BiddingFee
  } from '@/api/biddingFee'
  import FilterBar from '@/components/FilterBar/index.vue'
  import { useFeeExport, useSealExport } from './exportConfig'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import FeeForm from './components/FeeForm.vue'
  import ExtensionDialog from './components/ExtensionDialog.vue'
  import SealForm from './components/SealForm.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'

  defineOptions({ name: 'BiddingFee' })

  // 费用表列显示配置：勾选清单由费用表编排列动态构建（最全且以编排为准）
  const {
    checkList: feeCheckList,
    syncColumns: syncFeeColumns,
    reset: resetFeeColumns
  } = useDynamicColumnSettings('bidding-fee-list')
  // 用印表列显示配置：独立于费用表
  const {
    checkList: sealCheckList,
    syncColumns: syncSealColumns,
    reset: resetSealColumns
  } = useDynamicColumnSettings('bidding-seal-list')

  /** 费用表配置列加载完成：构建费用表「字段配置」勾选清单 */
  function onFeeColumnsLoaded(columns: PlacementFieldItem[]) {
    syncFeeColumns(columns)
  }
  /** 用印表配置列加载完成：构建用印表「字段配置」勾选清单 */
  function onSealColumnsLoaded(columns: PlacementFieldItem[]) {
    syncSealColumns(columns)
  }

  // 各表未勾选项 → 运行时隐藏列 dictCode，透传对应 DynamicTable
  const feeHiddenCodes = computed(() =>
    feeCheckList.value.filter((c) => !c.checked).map((c) => c.prop)
  )
  const sealHiddenCodes = computed(() =>
    sealCheckList.value.filter((c) => !c.checked).map((c) => c.prop)
  )

  // 费用类型与状态枚举（与 SRS 3.4.2-E 一致）
  const FEE_TYPES = ['投标报名费', '投标保证金', '投标代理费', '履约保证金']
  const FEE_STATUS = ['已缴纳', '履约中', '已申请延期', '已回款', '已核销', '已逾期']
  const SEAL_STATUS = ['审批中', '已通过', '已驳回']
  // 保证金类费用才可发起延期申请
  const isBondFee = (type: string) => type === '投标保证金' || type === '履约保证金'

  const activeTab = ref('fee')

  // 费用状态标签色
  function feeStatusTag(status: string): 'info' | 'warning' | 'success' | 'primary' | 'danger' {
    const map: Record<string, 'info' | 'warning' | 'success' | 'primary' | 'danger'> = {
      已缴纳: 'primary',
      履约中: 'warning',
      已申请延期: 'warning',
      已回款: 'success',
      已核销: 'info',
      已逾期: 'danger'
    }
    return map[status] || 'info'
  }
  function sealStatusTag(status: string): 'info' | 'success' | 'danger' {
    const map: Record<string, 'info' | 'success' | 'danger'> = {
      审批中: 'info',
      已通过: 'success',
      已驳回: 'danger'
    }
    return map[status] || 'info'
  }

  // 费用列表
  const feeLoading = ref(false)
  const feeList = ref<BiddingFee[]>([])
  const feePage = reactive({ page: 1, pageSize: 20, total: 0 })
  const feeFilter = reactive({ biddingName: '', feeType: '', status: '' })

  async function fetchFees() {
    feeLoading.value = true
    try {
      const { data } = await getFeeList({
        biddingName: feeFilter.biddingName || undefined,
        feeType: feeFilter.feeType || undefined,
        status: feeFilter.status || undefined,
        page: feePage.page,
        pageSize: feePage.pageSize
      })
      feeList.value = data?.list || []
      feePage.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取费用列表失败')
    } finally {
      feeLoading.value = false
    }
  }

  /** 费用筛选查询：先回到第 1 页再查，避免停在旧页码上查出空表 */
  function searchFees() {
    feePage.page = 1
    fetchFees()
  }

  function resetFeeFilter() {
    Object.assign(feeFilter, { biddingName: '', feeType: '', status: '' })
    feePage.page = 1
    fetchFees()
  }

  const {
    exporting: feeExporting,
    progressText: feeProgressText,
    handleExport: handleFeeExport,
    loadExportColumns: loadFeeExportColumns
  } = useFeeExport(feeFilter)

  // 费用表单
  const feeFormVisible = ref(false)
  const currentFee = ref<BiddingFee | null>(null)

  function editFee(row: BiddingFee) {
    currentFee.value = row
    feeFormVisible.value = true
  }
  async function removeFee(row: BiddingFee) {
    try {
      await ElMessageBox.confirm(`确定删除「${row.feeType}」费用记录吗？`, '提示', {
        type: 'warning'
      })
      await deleteFee(row.id)
      ElMessage.success('删除成功')
      fetchFees()
    } catch (error: any) {
      if (error !== 'cancel' && error?.message) ElMessage.error(error.message)
    }
  }

  // 延期申请
  const extVisible = ref(false)
  function openExtension(row: BiddingFee) {
    currentFee.value = row
    extVisible.value = true
  }

  // 用印申请
  const sealLoading = ref(false)
  const sealList = ref<any[]>([])
  const sealPage = reactive({ page: 1, pageSize: 20, total: 0 })
  const sealFilter = reactive({ status: '' })
  const sealFormVisible = ref(false)

  async function fetchSeals() {
    sealLoading.value = true
    try {
      const { data } = await getSealList({
        status: sealFilter.status || undefined,
        page: sealPage.page,
        pageSize: sealPage.pageSize
      })
      sealList.value = data?.list || []
      sealPage.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取用印申请失败')
    } finally {
      sealLoading.value = false
    }
  }

  /** 用印筛选查询：先回到第 1 页再查，避免停在旧页码上查出空表 */
  function searchSeals() {
    sealPage.page = 1
    fetchSeals()
  }

  function resetSealFilter() {
    sealFilter.status = ''
    sealPage.page = 1
    fetchSeals()
  }
  function openSealForm() {
    sealFormVisible.value = true
  }

  // 用印申请导出：配置驱动主体列(跟随 seal_form 编排增删) + 固定前后列(无一对多子明细)
  const {
    exporting: sealExporting,
    progressText: sealProgressText,
    handleExport: handleSealExport,
    loadExportColumns: loadSealExportColumns
  } = useSealExport(() => sealFilter.status)

  onMounted(() => {
    fetchFees()
    fetchSeals()
    // 拉取配置驱动的导出主体列(跟随 fee_form/seal_form 编排)
    loadFeeExportColumns()
    loadSealExportColumns()
  })
</script>

<style lang="scss" scoped>
  .bidding-fee {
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

      // FilterBar 占据剩余宽度，与右侧业务操作区并排
      .filter-bar {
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
  }
</style>
