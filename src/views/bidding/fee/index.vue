<!-- 投标费用管理页面：费用申请、费用延期申请、用印申请三大功能 -->
<template>
  <div class="bidding-fee">
    <ElCard shadow="never" class="main-card">
      <ElTabs v-model="activeTab">
        <!-- 费用管理 -->
        <ElTabPane label="费用管理" name="fee">
          <div class="toolbar">
            <ElForm :model="feeFilter" :inline="true" class="filter-form">
              <ElFormItem label="项目名称">
                <ElInput v-model="feeFilter.biddingName" placeholder="输入项目名称" clearable />
              </ElFormItem>
              <ElFormItem label="费用类型">
                <ElSelect
                  v-model="feeFilter.feeType"
                  placeholder="全部"
                  clearable
                  style="width: 160px"
                >
                  <ElOption v-for="t in FEE_TYPES" :key="t" :label="t" :value="t" />
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="费用状态">
                <ElSelect
                  v-model="feeFilter.status"
                  placeholder="全部"
                  clearable
                  style="width: 140px"
                >
                  <ElOption v-for="s in FEE_STATUS" :key="s" :label="s" :value="s" />
                </ElSelect>
              </ElFormItem>
              <ElFormItem>
                <ElButton type="primary" :icon="Search" @click="fetchFees">搜索</ElButton>
                <ElButton @click="resetFeeFilter">重置</ElButton>
              </ElFormItem>
            </ElForm>
            <!-- 费用申请统一在招投标项目详情内发起，此处仅做费用查询与维护 -->
            <ElTag type="info" effect="plain">费用申请请前往对应招投标项目详情发起</ElTag>
          </div>
          <ElTable v-loading="feeLoading" :data="feeList" border stripe empty-text="暂无费用记录">
            <ElTableColumn
              prop="biddingName"
              label="关联项目"
              min-width="200"
              show-overflow-tooltip
            />
            <ElTableColumn prop="feeType" label="费用类型" width="120" />
            <ElTableColumn prop="amount" label="费用金额(元)" width="130" align="right">
              <template #default="{ row }">{{ row.amount.toLocaleString() }}</template>
            </ElTableColumn>
            <ElTableColumn prop="currentDueDate" label="当前到期日" width="120" align="center">
              <template #default="{ row }">{{ row.currentDueDate || '-' }}</template>
            </ElTableColumn>
            <ElTableColumn prop="status" label="费用状态" width="100" align="center">
              <template #default="{ row }">
                <ElTag :type="feeStatusTag(row.status)" size="small" disable-transitions>{{
                  row.status
                }}</ElTag>
              </template>
            </ElTableColumn>
            <ElTableColumn prop="applicant" label="申请人" width="110" />
            <ElTableColumn label="操作" width="260" align="center" fixed="right">
              <template #default="{ row }">
                <ElButton
                  v-if="isBondFee(row.feeType)"
                  link
                  type="primary"
                  @click="openExtension(row as BiddingFee)"
                >
                  延期申请
                </ElButton>
                <ElButton link type="primary" @click="editFee(row as BiddingFee)">编辑</ElButton>
                <ElButton link type="primary" @click="openHistory(row as BiddingFee)"
                  >操作日志</ElButton
                >
                <ElButton link type="danger" @click="removeFee(row as BiddingFee)">删除</ElButton>
              </template>
            </ElTableColumn>
          </ElTable>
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
            <ElForm :model="sealFilter" :inline="true" class="filter-form">
              <ElFormItem label="审批状态">
                <ElSelect
                  v-model="sealFilter.status"
                  placeholder="全部"
                  clearable
                  style="width: 140px"
                >
                  <ElOption v-for="s in SEAL_STATUS" :key="s" :label="s" :value="s" />
                </ElSelect>
              </ElFormItem>
              <ElFormItem>
                <ElButton type="primary" :icon="Search" @click="fetchSeals">搜索</ElButton>
                <ElButton @click="resetSealFilter">重置</ElButton>
              </ElFormItem>
            </ElForm>
            <ElButton type="primary" :icon="Plus" @click="openSealForm">发起用印申请</ElButton>
          </div>
          <ElTable v-loading="sealLoading" :data="sealList" border stripe empty-text="暂无用印申请">
            <ElTableColumn
              prop="biddingName"
              label="关联项目"
              min-width="200"
              show-overflow-tooltip
            />
            <ElTableColumn prop="sealType" label="用印类型" width="110" />
            <ElTableColumn prop="copies" label="份数" width="80" align="center" />
            <ElTableColumn prop="reason" label="用印事由" min-width="220" show-overflow-tooltip />
            <ElTableColumn prop="status" label="审批状态" width="110" align="center">
              <template #default="{ row }">
                <ElTag :type="sealStatusTag(row.status)" size="small" disable-transitions>{{
                  row.status
                }}</ElTag>
              </template>
            </ElTableColumn>
            <ElTableColumn prop="applyTime" label="申请时间" width="170" align="center" />
          </ElTable>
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

    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="biddingFee"
      :entity-id="historyId"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Search, Plus } from '@element-plus/icons-vue'
  import { getFeeList, deleteFee, getSealList, type BiddingFee } from '@/api/biddingFee'
  import FeeForm from './components/FeeForm.vue'
  import ExtensionDialog from './components/ExtensionDialog.vue'
  import SealForm from './components/SealForm.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'

  defineOptions({ name: 'BiddingFee' })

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

  function resetFeeFilter() {
    Object.assign(feeFilter, { biddingName: '', feeType: '', status: '' })
    feePage.page = 1
    fetchFees()
  }

  // 费用表单
  const feeFormVisible = ref(false)
  const currentFee = ref<BiddingFee | null>(null)

  // 操作日志抽屉
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)
  function openHistory(row: BiddingFee) {
    historyId.value = row.id
    historyVisible.value = true
  }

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

  function resetSealFilter() {
    sealFilter.status = ''
    sealPage.page = 1
    fetchSeals()
  }
  function openSealForm() {
    sealFormVisible.value = true
  }

  onMounted(() => {
    fetchFees()
    fetchSeals()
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

      .filter-form {
        @include responsiveFilterForm();
      }
    }

    .pager {
      display: flex;
      justify-content: flex-end;
      margin-top: 16px;
    }
  }
</style>
