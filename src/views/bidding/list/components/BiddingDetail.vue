<!-- 招投标项目详情抽屉：顶部项目信息块 + 按模块分标签展示（招标文件/标书管理/开标结果/开标复盘/投标费用） -->
<template>
  <ElDrawer v-model="visible" title="招投标项目详情" size="960px">
    <div v-loading="loading" class="detail-wrap">
      <template v-if="detail">
        <!-- 项目信息：顶部独立信息块 -->
        <DetailSection title="项目信息">
          <template #tag>
            <ElTag
              v-if="!editMode"
              :type="statusTagMap[detail.status]?.tagType"
              size="small"
              disable-transitions
            >
              {{ statusTagMap[detail.status]?.label || detail.status }}
            </ElTag>
          </template>
          <!-- 只读态显示操作日志/编辑，编辑态显示保存/取消 -->
          <template #actions>
            <template v-if="!editMode">
              <ElButton link type="primary" @click="openHistory('bidding')">操作日志</ElButton>
              <ElButton link type="primary" @click="editMode = true">编辑</ElButton>
            </template>
            <template v-else>
              <ElButton link @click="editMode = false">取消</ElButton>
              <ElButton link type="primary" :loading="editRef?.submitting" @click="handleSave"
                >保存</ElButton
              >
            </template>
          </template>
          <!-- 编辑态：复用统一编辑表单 -->
          <BiddingInfoEdit
            v-if="editMode"
            ref="editRef"
            :edit-data="detail"
            @success="handleBasicSaved"
          />
          <!-- 只读态：配置驱动，字段与顺序由「招投标详情/基本信息」编排决定 -->
          <DynamicDetail
            v-else
            menu="bidding"
            sub-page="bidding_detail"
            sub-module="basic_info"
            :entity="detail || {}"
            :column="2"
          >
            <!-- 派生/关联字段(顺序由编排决定，插槽仅提供渲染) -->
            <template #detail:ownerId="{ entity }">{{ entity.ownerName || '-' }}</template>
            <template #detail:contractId="{ entity }">{{
              entity.contractId ? contractName || `合同#${entity.contractId}` : '-'
            }}</template>
            <!-- 尾部固定：系统/流程字段(招投标ID/立项方式/时间/废标原因)，不参与编排 -->
            <template #append>
              <ElDescriptionsItem label="招投标ID">{{ detail?.id }}</ElDescriptionsItem>
              <ElDescriptionsItem label="立项方式">
                {{ detail?.createType }}
                <!-- 来源为商机转化且存在关联商机时，提供查看来源商机入口 -->
                <ElButton
                  v-if="detail?.createType === '商机转化' && detail?.opportunityId"
                  link
                  type="primary"
                  @click="openSourceOpportunity"
                  >查看来源商机</ElButton
                >
              </ElDescriptionsItem>
              <ElDescriptionsItem label="创建时间">{{ detail?.createTime || '-' }}</ElDescriptionsItem>
              <ElDescriptionsItem label="更新时间">{{ detail?.updateTime || '-' }}</ElDescriptionsItem>
              <ElDescriptionsItem v-if="isFailStatus" label="废标/流标原因" :span="2">{{
                detail?.failReason || '-'
              }}</ElDescriptionsItem>
            </template>
          </DynamicDetail>
        </DetailSection>

        <!-- 关联模块选项卡 -->
        <ElTabs v-model="activeTab" class="detail-tabs">
          <!-- 招标文件 -->
          <ElTabPane :label="`招标文件 (${documentCount})`" name="document">
            <DocumentTab
              ref="documentTabRef"
              :bidding-id="biddingId"
              @count-change="documentCount = $event"
            >
              <!-- 操作日志按钮注入子组件区块头右侧，与上传按钮同行 -->
              <template #header-extra>
                <ElButton link type="primary" @click="openHistory('biddingDocument')"
                  >操作日志</ElButton
                >
              </template>
            </DocumentTab>
          </ElTabPane>

          <!-- 标书管理：标书上传与制作信息（原「投标文件」已合并至此） -->
          <ElTabPane :label="`标书管理 (${bidDocumentCount})`" name="bidDocument">
            <BidDocumentTab
              ref="bidDocumentTabRef"
              :bidding-id="biddingId"
              :preset-bidding="presetBidding"
              @count-change="bidDocumentCount = $event"
            />
          </ElTabPane>

          <!-- 开标结果 -->
          <ElTabPane :label="`开标结果 (${hasResult ? 1 : 0})`" name="result">
            <!-- 结果录入区：中标/未中标/废标/待定登记 -->
            <div class="block-header">
              <span class="block-title">结果登记</span>
              <div>
                <ElButton link type="primary" @click="openHistory('biddingResult')"
                  >操作日志</ElButton
                >
                <ElButton
                  v-if="canRegister && !hasResult"
                  link
                  type="primary"
                  @click="resultVisible = true"
                >
                  登记结果
                </ElButton>
                <ElButton v-if="hasResult" link type="primary" @click="resultVisible = true"
                  >编辑结果</ElButton
                >
              </div>
            </div>
            <!-- 配置驱动：字段与顺序由「招投标详情/开标结果」编排决定；嵌套/派生值走插槽照原样取 -->
            <DynamicDetail
              v-if="hasResult"
              menu="bidding"
              sub-page="bidding_detail"
              sub-module="result"
              :entity="detail || {}"
              :column="2"
            >
              <template #detail:status="{ entity }">
                <ElTag
                  :type="statusTagMap[entity.status]?.tagType"
                  size="small"
                  disable-transitions
                >
                  {{ statusTagMap[entity.status]?.label || entity.status }}
                </ElTag>
              </template>
              <template #detail:openTime="{ entity }">{{
                entity.openResult?.openTime || entity.openTime || '-'
              }}</template>
              <template #detail:openPlace="{ entity }">{{
                entity.openResult?.openPlace || '-'
              }}</template>
              <template #detail:projectStartTime="{ entity }">{{
                entity.openResult?.projectStartTime || '-'
              }}</template>
              <template #detail:projectEndTime="{ entity }">{{
                entity.openResult?.projectEndTime || '-'
              }}</template>
              <template #detail:ourQuote="{ entity }">{{
                entity.openResult?.ourQuote != null ? entity.openResult.ourQuote + ' 万元' : '-'
              }}</template>
              <template #detail:winRank="{ entity }">{{ entity.winRank ?? '-' }}</template>
              <template #detail:score="{ entity }">{{ entity.score ?? '-' }}</template>
              <template #detail:winnerUnit="{ entity }">{{
                entity.openResult?.winnerUnit || '-'
              }}</template>
              <template #detail:winAmount="{ entity }">{{
                entity.winAmount ? entity.winAmount + ' 万元' : '-'
              }}</template>
              <template #detail:participants="{ entity }">{{
                entity.openResult?.participants || '-'
              }}</template>
              <template #detail:candidateList="{ entity }">{{
                entity.openResult?.candidateList || '-'
              }}</template>
              <template #detail:publishTime="{ entity }">{{
                entity.openResult?.publishTime || '-'
              }}</template>
              <template #detail:publishLink="{ entity }">{{
                entity.openResult?.publishLink || '-'
              }}</template>
              <template #detail:recorder="{ entity }">{{
                entity.openResult?.recorder || '-'
              }}</template>
              <template #detail:updateTime="{ entity }">{{
                entity.openResult?.updateTime || '-'
              }}</template>
              <!-- 尾部：废标/流标原因(条件字段)+备注，不参与编排，保条件展示与相对顺序 -->
              <template #append>
                <ElDescriptionsItem
                  v-if="isFailStatus"
                  label="废标/流标原因"
                  :span="2"
                  >{{ detail?.failReason || detail?.resultRemark || '-' }}</ElDescriptionsItem
                >
                <ElDescriptionsItem label="备注" :span="2">{{
                  detail?.openResult?.remark || detail?.resultRemark || '-'
                }}</ElDescriptionsItem>
              </template>
            </DynamicDetail>
            <ElEmpty v-else description="暂未登记开标结果" :image-size="60" />

            <!-- 未中标/废标归因：仅在结果为未中标或废标时展示 -->
            <div v-if="showAttribution" class="sub-block">
              <div class="sub-header">
                <span class="sub-title">未中标/废标归因</span>
                <ElButton link type="primary" @click="attributionVisible = true">
                  {{ detail.attribution ? '编辑归因' : '登记归因' }}
                </ElButton>
              </div>
              <!-- 配置驱动：字段由「招投标详情/未中标·废标归因」编排决定；值取自 attribution 嵌套走插槽 -->
              <DynamicDetail
                v-if="detail.attribution"
                menu="bidding"
                sub-page="bidding_detail"
                sub-module="result_attribution"
                :entity="detail || {}"
                :column="1"
              >
                <template #detail:attrTypes="{ entity }">{{
                  entity.attribution.types.join('、') || '-'
                }}</template>
                <template #detail:attrReason="{ entity }">{{
                  entity.attribution.reason || '-'
                }}</template>
                <template #detail:attrSuggestion="{ entity }">{{
                  entity.attribution.suggestion || '-'
                }}</template>
              </DynamicDetail>
              <ElEmpty v-else description="暂未登记归因分析" :image-size="60" />
            </div>
          </ElTabPane>
          <!-- 竞对信息：独立一级标签，全程可收集，通过"竞对管理"弹窗增删 -->
          <ElTabPane :label="`竞对信息 (${competitors.length})`" name="competitor">
            <div class="block-header">
              <span class="block-title">竞对信息</span>
              <div>
                <ElButton link type="primary" @click="openHistory('biddingCompetitor')"
                  >操作日志</ElButton
                >
                <ElButton link type="primary" @click="competitorVisible = true">竞对管理</ElButton>
              </div>
            </div>
            <!-- 配置驱动：列由「招投标详情/竞对信息列」编排；quote/score/rank/remark空值走引擎'-'，是否中标派生标签走插槽 -->
            <DynamicTable
              menu="bidding"
              sub-page="bidding_detail"
              sub-module="competitor_column"
              :data="competitors as unknown as Record<string, unknown>[]"
              size="small"
              :stripe="false"
              empty-text="暂无竞对信息"
            >
              <!-- 是否中标：中标 success / 未中标 info -->
              <template #col:isWin="{ row }">
                <ElTag :type="row.isWin ? 'success' : 'info'" size="small" disable-transitions>
                  {{ row.isWin ? '中标' : '未中标' }}
                </ElTag>
              </template>
            </DynamicTable>
          </ElTabPane>

          <!-- 开标复盘：开标质疑 + 投标复盘，拆分为独立子组件 -->
          <ElTabPane :label="`开标复盘 (${reviewCount})`" name="review">
            <ReviewTab
              ref="reviewTabRef"
              :bidding-id="biddingId"
              :preset-bidding="presetBidding"
              @count-change="reviewCount = $event"
            >
              <!-- 操作日志按钮注入子组件区块头右侧，与登记质疑按钮同行 -->
              <template #header-extra>
                <ElButton link type="primary" @click="openHistory('biddingReview')"
                  >操作日志</ElButton
                >
              </template>
            </ReviewTab>
          </ElTabPane>

          <!-- 投标费用 -->
          <ElTabPane :label="`投标费用 (${fees.length})`" name="fee">
            <div class="block-header">
              <span class="block-title">费用记录</span>
              <ElButton link type="primary" @click="feeFormVisible = true">申请费用</ElButton>
            </div>
            <!-- 配置驱动：列由「招投标详情/投标费用列」编排；金额千分位走引擎amount，费用状态条件色走插槽 -->
            <DynamicTable
              menu="bidding"
              sub-page="bidding_detail"
              sub-module="fee_column"
              :data="fees as unknown as Record<string, unknown>[]"
              size="small"
              :stripe="false"
              empty-text="暂无费用记录"
            >
              <!-- 费用状态：按 feeStatusTag 映射色 -->
              <template #col:status="{ row }">
                <ElTag :type="feeStatusTag(row.status)" size="small" disable-transitions>
                  {{ row.status }}
                </ElTag>
              </template>
            </DynamicTable>
          </ElTabPane>

          <!-- 审批流程：独立展示本项目的审批流，为后续接入审批流系统预留 -->
          <ElTabPane label="审批流程" name="approval" lazy>
            <ApprovalFlow entity-type="bidding" :entity-id="detail?.id ?? null" />
          </ElTabPane>
        </ElTabs>
      </template>
    </div>

    <!-- 投标结果登记/编辑弹窗 -->
    <ResultForm
      v-model:open="resultVisible"
      :bidding-id="biddingId"
      :edit-data="detail"
      @success="handleUpdated"
    />
    <!-- 未中标/废标归因登记/编辑弹窗 -->
    <AttributionForm
      v-model:open="attributionVisible"
      :bidding-id="biddingId"
      :edit-data="detail"
      @success="handleUpdated"
    />
    <!-- 竞对信息管理弹窗：增删多条竞对 -->
    <CompetitorManageDialog
      v-model:open="competitorVisible"
      :bidding-id="biddingId"
      @success="loadCompetitors"
    />
    <!-- 费用申请弹窗：锁定当前项目 -->
    <FeeForm
      v-model:open="feeFormVisible"
      :edit-data="null"
      :preset-bidding="presetBidding"
      @success="loadFees"
    />
    <!-- 操作日志抽屉（基本信息/招标文件/投标结果/开标复盘共用，按 historyType 切换实体类型） -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      :entity-type="historyType"
      :entity-id="biddingId"
    />
    <!-- 来源商机详情抽屉：复用商机列表详情组件，展示转化来源商机完整信息 -->
    <OpportunityDetail v-model:open="sourceOppVisible" :opportunity-id="sourceOppId" />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getBiddingDetail,
    getCompetitorList,
    type Bidding,
    type Competitor
  } from '@/api/bidding'
  import { getFeeList, type BiddingFee } from '@/api/biddingFee'
  import { getContractDetail } from '@/api/contract'
  import { statusTagMap, SUBMITTED_STATUSES } from '../constants'
  import ResultForm from './ResultForm.vue'
  import AttributionForm from './AttributionForm.vue'
  import CompetitorManageDialog from './CompetitorManageDialog.vue'
  import ReviewTab from './ReviewTab.vue'
  import DocumentTab from './DocumentTab.vue'
  import BiddingInfoEdit from './BiddingInfoEdit.vue'
  import BidDocumentTab from './BidDocumentTab.vue'
  import FeeForm from '@/views/bidding/fee/components/FeeForm.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import ApprovalFlow from '@/components/business/ApprovalFlow/index.vue'
  import OpportunityDetail from '@/views/opportunity/list/components/OpportunityDetail.vue'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'

  defineOptions({ name: 'BiddingDetail' })

  const props = defineProps<{ open: boolean; biddingId: number | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; refresh: [] }>()

  const visible = ref(false)
  const loading = ref(false)
  const activeTab = ref('document')
  const detail = ref<Bidding | null>(null)
  // 关联合同名称（接口只存 contractId，按需反查展示）
  const contractName = ref('')
  const editMode = ref(false)
  const editRef = ref<InstanceType<typeof BiddingInfoEdit>>()
  const documentTabRef = ref<InstanceType<typeof DocumentTab> | null>(null)
  const competitors = ref<Competitor[]>([])
  const resultVisible = ref(false)
  const attributionVisible = ref(false)
  const competitorVisible = ref(false)
  const reviewTabRef = ref<InstanceType<typeof ReviewTab> | null>(null)
  const bidDocumentTabRef = ref<InstanceType<typeof BidDocumentTab> | null>(null)
  const fees = ref<BiddingFee[]>([])
  const feeFormVisible = ref(false)
  // 各 Tab 条数（子组件上报），用于 Tab 标题括号数字
  const documentCount = ref(0)
  const bidDocumentCount = ref(0)
  const reviewCount = ref(0)
  // 操作日志抽屉可见性 + 当前查看的模块实体类型（4 个 Tab 共用一个抽屉，entityId 统一用 biddingId）
  const historyVisible = ref(false)
  const historyType = ref('bidding')
  // 来源商机详情抽屉可见性 + 当前查看的商机 ID
  const sourceOppVisible = ref(false)
  const sourceOppId = ref<number | null>(null)

  /** 打开操作日志抽屉，按来源 Tab 切换模块实体类型 */
  function openHistory(type: string) {
    historyType.value = type
    historyVisible.value = true
  }

  /** 打开来源商机详情抽屉，展示转化来源商机信息 */
  function openSourceOpportunity() {
    sourceOppId.value = detail.value?.opportunityId ?? null
    sourceOppVisible.value = true
  }

  // 传给费用/复盘弹窗的预设项目，锁定关联项目不可更改
  const presetBidding = computed(() =>
    detail.value ? { id: detail.value.id, name: detail.value.name } : null
  )
  // 已投标及之后才允许登记结果
  const canRegister = computed(() =>
    SUBMITTED_STATUSES.includes((detail.value?.status ?? '') as any)
  )
  // 已进入结果态（已中标/未中标/已流标/已废标）时视为已有结果
  const hasResult = computed(() =>
    ['已中标', '未中标', '已流标', '已废标'].includes(detail.value?.status ?? '')
  )
  // 未中标/已流标/已废标时展示废标原因与归因入口
  const isFailStatus = computed(() =>
    ['未中标', '已流标', '已废标'].includes(detail.value?.status ?? '')
  )
  const showAttribution = isFailStatus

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

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val && props.biddingId) {
        activeTab.value = 'document'
        editMode.value = false
        loadDetail()
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  // 记录上次加载的项目 ID：ReviewTab 内部已监听 biddingId 变化自动加载，
  // 仅当重开同一项目（ID 未变、内部 watch 不触发）时才由父组件主动刷新，避免切换项目时重复请求
  let lastLoadedId: number | null = null

  async function loadDetail() {
    if (!props.biddingId) return
    loading.value = true
    try {
      const detailRes = await getBiddingDetail(props.biddingId)
      detail.value = detailRes.data
      loadContractName()
      loadCompetitors()
      // DocumentTab/ReviewTab/BidDocumentTab 内部已监听 biddingId 自动加载，仅重开同一项目时主动刷新
      if (props.biddingId === lastLoadedId) {
        reviewTabRef.value?.reload()
        documentTabRef.value?.reload()
        bidDocumentTabRef.value?.reload()
      }
      lastLoadedId = props.biddingId
      loadFees()
    } catch (error: any) {
      ElMessage.error(error.message || '获取项目详情失败')
    } finally {
      loading.value = false
    }
  }

  // 按需反查关联合同名称（仅当项目已关联合同时才请求）
  async function loadContractName() {
    const contractId = detail.value?.contractId
    if (!contractId) {
      contractName.value = ''
      return
    }
    try {
      const { data } = await getContractDetail(contractId)
      contractName.value = data?.name || ''
    } catch {
      contractName.value = ''
    }
  }

  // 加载本项目竞对信息
  async function loadCompetitors() {
    if (!props.biddingId) return
    try {
      const { data } = await getCompetitorList(props.biddingId)
      competitors.value = data || []
    } catch {
      competitors.value = []
    }
  }

  // 加载本项目关联的投标费用记录
  async function loadFees() {
    if (!detail.value) return
    try {
      const { data } = await getFeeList({ biddingName: detail.value.name, page: 1, pageSize: 100 })
      fees.value = data?.list || []
    } catch {
      fees.value = []
    }
  }

  function handleUpdated() {
    loadDetail()
    emit('refresh')
  }

  /** 点击保存：触发基本信息子表单提交 */
  async function handleSave() {
    await editRef.value?.submit()
  }

  /** 基本信息编辑保存成功：回到只读态、重新加载详情、通知父级刷新 */
  function handleBasicSaved() {
    editMode.value = false
    loadDetail()
    emit('refresh')
  }
</script>

<style lang="scss" scoped>
  .detail-wrap {
    display: flex;
    flex-direction: column;
    gap: 20px;
    height: 100%;

    .detail-tabs {
      flex: 1;
      min-height: 0;
    }

    // 结果登记/复盘/费用等区块头部：标题 + 右侧操作按钮
    .block-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;

      .block-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
    }

    // 投标结果标签内的子区块（归因、竞对）之间留间距
    .sub-block {
      margin-top: 20px;

      .sub-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;

        .sub-title {
          font-weight: 600;
          color: var(--el-text-color-regular);
        }

        // 竞对信息区块头右侧的操作日志/竞对管理按钮组
        .sub-header-actions {
          display: flex;
          align-items: center;
          gap: 12px;
        }
      }
    }
  }
</style>
