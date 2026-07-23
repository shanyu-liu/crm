<!-- 招投标项目详情抽屉：按模块分标签展示（基本信息/招标文件/投标文件/投标结果/开标复盘/投标费用） -->
<template>
  <ElDrawer v-model="visible" title="招投标项目详情" size="1000px">
    <div v-loading="loading" class="detail-wrap">
      <template v-if="detail">
        <ElTabs v-model="activeTab" class="detail-tabs">
          <!-- 基本信息 -->
          <ElTabPane label="基本信息" name="basic">
            <div class="block-header">
              <span class="block-title">项目信息</span>
              <!-- 只读态显示操作日志/编辑，编辑态显示保存/取消 -->
              <div v-if="!editMode">
                <ElButton link type="primary" @click="openHistory('bidding')">操作日志</ElButton>
                <ElButton link type="primary" @click="editMode = true">编辑</ElButton>
              </div>
              <div v-else>
                <ElButton link @click="editMode = false">取消</ElButton>
                <ElButton link type="primary" :loading="editRef?.submitting" @click="handleSave"
                  >保存</ElButton
                >
              </div>
            </div>
            <!-- 编辑态：复用统一编辑表单 -->
            <BiddingInfoEdit
              v-if="editMode"
              ref="editRef"
              :edit-data="detail"
              @success="handleBasicSaved"
            />
            <ElDescriptions v-else :column="2" border>
              <ElDescriptionsItem label="项目名称">{{ detail.name }}</ElDescriptionsItem>
              <ElDescriptionsItem label="客户名称">{{ detail.customerName }}</ElDescriptionsItem>
              <ElDescriptionsItem label="招标单位">{{ detail.bidUnit }}</ElDescriptionsItem>
              <ElDescriptionsItem label="项目预算(万元)">{{
                detail.budget ?? '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="投标截止时间">{{ detail.bidDeadline }}</ElDescriptionsItem>
              <ElDescriptionsItem label="开标时间">{{ detail.openTime || '-' }}</ElDescriptionsItem>
              <ElDescriptionsItem label="立项方式">{{ detail.createType }}</ElDescriptionsItem>
              <ElDescriptionsItem label="投标状态">
                <ElTag
                  :type="statusTagMap[detail.status]?.tagType"
                  size="small"
                  disable-transitions
                >
                  {{ statusTagMap[detail.status]?.label || detail.status }}
                </ElTag>
              </ElDescriptionsItem>
              <ElDescriptionsItem label="负责人">{{ detail.ownerName }}</ElDescriptionsItem>
              <ElDescriptionsItem label="项目类型">{{ detail.projectType || '-' }}</ElDescriptionsItem>
              <ElDescriptionsItem label="客户大类">{{
                detail.customerCategory || '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="项目所在区域">{{ detail.region || '-' }}</ElDescriptionsItem>
              <ElDescriptionsItem label="市场负责人">{{ detail.marketOwner || '-' }}</ElDescriptionsItem>
              <ElDescriptionsItem label="招标公告发布时间">{{
                detail.announceTime || '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="创建时间">{{ detail.createTime || '-' }}</ElDescriptionsItem>
              <ElDescriptionsItem label="更新时间">{{ detail.updateTime || '-' }}</ElDescriptionsItem>
              <ElDescriptionsItem
                v-if="detail.status === '已废标' || detail.status === '已流标'"
                label="废标/流标原因"
                :span="2"
                >{{ detail.failReason || '-' }}</ElDescriptionsItem
              >
              <ElDescriptionsItem label="项目描述" :span="2">{{
                detail.description || '-'
              }}</ElDescriptionsItem>
            </ElDescriptions>
          </ElTabPane>
          <!-- 招标文件 -->
          <ElTabPane label="招标文件" name="document">
            <DocumentTab ref="documentTabRef" :bidding-id="biddingId">
              <!-- 操作日志按钮注入子组件区块头右侧，与上传按钮同行 -->
              <template #header-extra>
                <ElButton link type="primary" @click="openHistory('biddingDocument')"
                  >操作日志</ElButton
                >
              </template>
            </DocumentTab>
          </ElTabPane>

          <!-- 投标文件 -->
          <ElTabPane label="投标文件" name="bidFile">
            <BidFileTab ref="bidFileTabRef" :bidding-id="biddingId" />
          </ElTabPane>

          <!-- 标书管理：标书制作 + 标书审核 -->
          <ElTabPane label="标书管理" name="bidDocument">
            <BidDocumentTab
              ref="bidDocumentTabRef"
              :bidding-id="biddingId"
              :preset-bidding="presetBidding"
            />
          </ElTabPane>

          <!-- 开标结果 -->
          <ElTabPane label="开标结果" name="result">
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
            <ElDescriptions v-if="hasResult" :column="2" border>
              <ElDescriptionsItem label="开标结果">
                <ElTag
                  :type="statusTagMap[detail.status]?.tagType"
                  size="small"
                  disable-transitions
                >
                  {{ statusTagMap[detail.status]?.label || detail.status }}
                </ElTag>
              </ElDescriptionsItem>
              <ElDescriptionsItem label="开标时间">{{
                detail.openResult?.openTime || detail.openTime || '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="开标地点">{{
                detail.openResult?.openPlace || '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="我司投标报价">{{
                detail.openResult?.ourQuote != null ? detail.openResult.ourQuote + ' 万元' : '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="我司排名">{{ detail.winRank ?? '-' }}</ElDescriptionsItem>
              <ElDescriptionsItem label="我司得分">{{ detail.score ?? '-' }}</ElDescriptionsItem>
              <ElDescriptionsItem label="中标单位">{{
                detail.openResult?.winnerUnit || '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="中标金额">{{
                detail.winAmount ? detail.winAmount + ' 万元' : '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="参与单位" :span="2">{{
                detail.openResult?.participants || '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="中标候选人名单" :span="2">{{
                detail.openResult?.candidateList || '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="结果公示时间">{{
                detail.openResult?.publishTime || '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="公示链接/附件">{{
                detail.openResult?.publishLink || '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="结果录入人">{{
                detail.openResult?.recorder || '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="最后更新时间">{{
                detail.openResult?.updateTime || '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem
                v-if="detail.status === '已废标' || detail.status === '已流标'"
                label="废标/未中标原因"
                :span="2"
                >{{ detail.failReason || detail.resultRemark || '-' }}</ElDescriptionsItem
              >
              <ElDescriptionsItem label="备注" :span="2">{{
                detail.openResult?.remark || detail.resultRemark || '-'
              }}</ElDescriptionsItem>
            </ElDescriptions>
            <ElEmpty v-else description="暂未登记开标结果" :image-size="60" />

            <!-- 未中标/废标归因：仅在结果为未中标或废标时展示 -->
            <div v-if="showAttribution" class="sub-block">
              <div class="sub-header">
                <span class="sub-title">未中标/废标归因</span>
                <ElButton link type="primary" @click="attributionVisible = true">
                  {{ detail.attribution ? '编辑归因' : '登记归因' }}
                </ElButton>
              </div>
              <ElDescriptions v-if="detail.attribution" :column="1" border size="small">
                <ElDescriptionsItem label="归因类型">
                  {{ detail.attribution.types.join('、') || '-' }}
                </ElDescriptionsItem>
                <ElDescriptionsItem label="详细原因">{{
                  detail.attribution.reason || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="改进建议">{{
                  detail.attribution.suggestion || '-'
                }}</ElDescriptionsItem>
              </ElDescriptions>
              <ElEmpty v-else description="暂未登记归因分析" :image-size="60" />
            </div>

            <!-- 竞对信息：只读展示，通过"竞对管理"弹窗增删 -->
            <div class="sub-block">
              <div class="sub-header">
                <span class="sub-title">竞对信息</span>
                <div class="sub-header-actions">
                  <ElButton link type="primary" @click="openHistory('biddingCompetitor')"
                    >操作日志</ElButton
                  >
                  <ElButton link type="primary" @click="competitorVisible = true"
                    >竞对管理</ElButton
                  >
                </div>
              </div>
              <ElTable :data="competitors" border size="small" empty-text="暂无竞对信息">
                <ElTableColumn
                  prop="company"
                  label="投标公司"
                  min-width="160"
                  show-overflow-tooltip
                />
                <ElTableColumn prop="quote" label="报价(万元)" width="110" align="right">
                  <template #default="{ row }">{{ row.quote ?? '-' }}</template>
                </ElTableColumn>
                <ElTableColumn prop="score" label="得分" width="80" align="center">
                  <template #default="{ row }">{{ row.score ?? '-' }}</template>
                </ElTableColumn>
                <ElTableColumn prop="rank" label="排名" width="70" align="center">
                  <template #default="{ row }">{{ row.rank ?? '-' }}</template>
                </ElTableColumn>
                <ElTableColumn prop="isWin" label="是否中标" width="90" align="center">
                  <template #default="{ row }">
                    <ElTag :type="row.isWin ? 'success' : 'info'" size="small" disable-transitions>
                      {{ row.isWin ? '中标' : '未中标' }}
                    </ElTag>
                  </template>
                </ElTableColumn>
              </ElTable>
            </div>
          </ElTabPane>
          <!-- 开标复盘：开标质疑 + 投标复盘，拆分为独立子组件 -->
          <ElTabPane label="开标复盘" name="review">
            <ReviewTab ref="reviewTabRef" :bidding-id="biddingId" :preset-bidding="presetBidding">
              <!-- 操作日志按钮注入子组件区块头右侧，与登记质疑按钮同行 -->
              <template #header-extra>
                <ElButton link type="primary" @click="openHistory('biddingReview')"
                  >操作日志</ElButton
                >
              </template>
            </ReviewTab>
          </ElTabPane>

          <!-- 投标费用 -->
          <ElTabPane label="投标费用" name="fee">
            <div class="block-header">
              <span class="block-title">费用记录</span>
              <ElButton link type="primary" @click="feeFormVisible = true">申请费用</ElButton>
            </div>
            <ElTable :data="fees" border size="small" empty-text="暂无费用记录">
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
              <ElTableColumn prop="applicant" label="申请人" min-width="110" />
            </ElTable>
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
  import { statusTagMap, SUBMITTED_STATUSES } from '../constants'
  import ResultForm from './ResultForm.vue'
  import AttributionForm from './AttributionForm.vue'
  import CompetitorManageDialog from './CompetitorManageDialog.vue'
  import ReviewTab from './ReviewTab.vue'
  import DocumentTab from './DocumentTab.vue'
  import BidFileTab from './BidFileTab.vue'
  import BiddingInfoEdit from './BiddingInfoEdit.vue'
  import BidDocumentTab from './BidDocumentTab.vue'
  import FeeForm from '@/views/bidding/fee/components/FeeForm.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'

  defineOptions({ name: 'BiddingDetail' })

  const props = defineProps<{ open: boolean; biddingId: number | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; refresh: [] }>()

  const visible = ref(false)
  const loading = ref(false)
  const activeTab = ref('basic')
  const detail = ref<Bidding | null>(null)
  const editMode = ref(false)
  const editRef = ref<InstanceType<typeof BiddingInfoEdit>>()
  const documentTabRef = ref<InstanceType<typeof DocumentTab> | null>(null)
  const bidFileTabRef = ref<InstanceType<typeof BidFileTab> | null>(null)
  const competitors = ref<Competitor[]>([])
  const resultVisible = ref(false)
  const attributionVisible = ref(false)
  const competitorVisible = ref(false)
  const reviewTabRef = ref<InstanceType<typeof ReviewTab> | null>(null)
  const bidDocumentTabRef = ref<InstanceType<typeof BidDocumentTab> | null>(null)
  const fees = ref<BiddingFee[]>([])
  const feeFormVisible = ref(false)
  // 操作日志抽屉可见性 + 当前查看的模块实体类型（4 个 Tab 共用一个抽屉，entityId 统一用 biddingId）
  const historyVisible = ref(false)
  const historyType = ref('bidding')

  /** 打开操作日志抽屉，按来源 Tab 切换模块实体类型 */
  function openHistory(type: string) {
    historyType.value = type
    historyVisible.value = true
  }

  // 传给费用/复盘弹窗的预设项目，锁定关联项目不可更改
  const presetBidding = computed(() =>
    detail.value ? { id: detail.value.id, name: detail.value.name } : null
  )
  // 已投标及之后才允许登记结果
  const canRegister = computed(() =>
    SUBMITTED_STATUSES.includes((detail.value?.status ?? '') as any)
  )
  // 已进入结果态（已中标/已废标/已流标）时视为已有结果
  const hasResult = computed(() =>
    ['已中标', '已废标', '已流标'].includes(detail.value?.status ?? '')
  )
  // 已废标或已流标时展示归因入口
  const showAttribution = computed(
    () => detail.value?.status === '已废标' || detail.value?.status === '已流标'
  )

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
        activeTab.value = 'basic'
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
      loadCompetitors()
      // DocumentTab/ReviewTab/BidFileTab 内部已监听 biddingId 自动加载，仅重开同一项目时主动刷新
      if (props.biddingId === lastLoadedId) {
        reviewTabRef.value?.reload()
        documentTabRef.value?.reload()
        bidFileTabRef.value?.reload()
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
    height: 100%;

    .detail-tabs {
      height: 100%;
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
