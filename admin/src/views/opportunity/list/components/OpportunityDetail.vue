<!-- 商机详情抽屉：基本信息、跟进记录时间轴及审批流程 -->
<template>
  <ElDrawer class="crm-detail-drawer" v-model="visible" title="商机详情" size="1600px">
    <div
      v-loading="loading"
      class="detail-wrap detail-split"
      :class="{ 'detail-split--expanded': basicInfoExpanded }"
    >
      <template v-if="detail">
        <!-- 信息区：限高内部滚动，避免字段多时把下方 Tab 顶出可视区（基线见 app.scss 的 .detail-split） -->
        <div class="detail-split__info">
          <!-- 基本信息 -->
          <DetailSection title="基本信息">
            <!-- 只读态显示编辑/操作日志（日志入口统一排在最后），编辑态显示保存/取消 -->
            <template #actions>
              <ElButton link type="primary" @click="basicInfoExpanded = !basicInfoExpanded">{{
                basicInfoExpanded ? '收起' : '展开'
              }}</ElButton>
              <template v-if="!editMode">
                <!-- 编辑口径见 useOpportunityDetailPermission：公海商机不分入口仅超管可编辑 -->
                <ElButton v-if="canEdit" link type="primary" @click="editMode = true"
                  >编辑</ElButton
                >
                <!-- 作废 / 恢复：与列表行内同口径（已转招投标、已作废、转招投标审批中不可作废） -->
                <ElButton v-if="!viewOnly && canVoid" link type="danger" @click="voidVisible = true"
                  >作废</ElButton
                >
                <ElButton v-if="!viewOnly && canRestore" link type="success" @click="handleRestore"
                  >恢复</ElButton
                >
                <AuditLogButton v-if="canLog" entity-type="opportunity" :entity-id="viewingId" />
              </template>
              <template v-else>
                <ElButton link @click="editMode = false">取消</ElButton>
                <ElButton link type="primary" :loading="editRef?.submitting" @click="handleSave"
                  >保存</ElButton
                >
              </template>
            </template>
            <!-- 编辑态：复用统一编辑表单 -->
            <OpportunityInfoEdit
              v-if="editMode"
              ref="editRef"
              :edit-data="detail"
              @success="handleSaved"
            />
            <DynamicDetail
              presentation="summary"
              v-else
              menu="opportunity"
              sub-page="opportunity_detail"
              sub-module="basic_info"
              :entity="detail || {}"
              :column="3"
              :value-maps="detailValueMaps"
            >
              <!-- 派生/格式化/不规则渲染字段(顺序由编排决定，插槽仅提供渲染) -->
              <template #detail:customerId="{ entity }">{{ entity.customerName || '-' }}</template>
              <template #detail:attachments="{ entity }">
                <span>{{ attachmentNames(entity.attachments) }}</span>
              </template>
              <template #detail:budget="{ entity }">{{
                entity.budget?.toLocaleString() ?? '-'
              }}</template>
              <template #detail:businessTypes="{ entity }">{{
                mapMultiLabels(BUSINESS_TYPE_OPTIONS, entity.businessTypes)
              }}</template>
              <template #detail:relatedTenderUrl>
                <ElButton
                  v-if="relatedBiddingLink && hasAuth('bidding:list:detail')"
                  link
                  type="primary"
                  @click="viewRelatedBidding(relatedBiddingLink.id)"
                  >{{ relatedBiddingLink.label }}</ElButton
                >
                <!-- 无招投标详情权限时降级为纯文本 -->
                <span v-else-if="relatedBiddingLink">{{ relatedBiddingLink.label }}</span>
                <span v-else>{{ detail?.relatedTenderUrl || '-' }}</span>
              </template>
              <template #detail:leadLevel="{ entity }">
                <ElTag
                  v-if="entity.leadLevel && leadLevelTagMap[entity.leadLevel]"
                  :type="leadLevelTagMap[entity.leadLevel].tagType"
                  size="small"
                  disable-transitions
                >
                  {{ leadLevelTagMap[entity.leadLevel].label }}
                </ElTag>
                <span v-else>-</span>
              </template>
              <!-- 尾部固定：条件字段(来源线索)+系统字段(ID/负责人/时间/状态)，不参与编排 -->
              <template #append>
                <ElDescriptionsItem v-if="hasOpportunitySourceClue(detail)" label="来源线索">
                  <ElButton
                    v-if="detail?.sourceClueId"
                    link
                    type="primary"
                    @click="viewSourceClue(detail.sourceClueId)"
                    >{{ sourceClueDisplay(detail) }}</ElButton
                  >
                  <span v-else>{{ sourceClueDisplay(detail) }}</span>
                </ElDescriptionsItem>
                <!-- 来源线索编号：与上一项成对，按 sourceClueId 反查线索业务编号派生 -->
                <ElDescriptionsItem v-if="hasOpportunitySourceClue(detail)" label="来源线索编号">{{
                  detail?.sourceClueCode || '-'
                }}</ElDescriptionsItem>
                <!-- 溯源实体：合同到期线索转化而来，关联原始合同，可点击跳合同列表并打开详情 -->
                <ElDescriptionsItem
                  v-if="hasOpportunitySourceRef(detail) && detail?.sourceRefType === 3"
                  label="关联合同"
                >
                  <ElButton
                    v-if="detail?.sourceRefId && hasAuth('contract:list:detail')"
                    link
                    type="primary"
                    @click="viewSourceRef(3, detail.sourceRefId)"
                    >{{ formatSourceRefLabel('合同') }}</ElButton
                  >
                  <!-- 无合同详情权限时降级为纯文本 -->
                  <span v-else-if="detail?.sourceRefId">{{ formatSourceRefLabel('合同') }}</span>
                  <span v-else>-</span>
                </ElDescriptionsItem>
                <!-- 溯源实体：投标未中标线索转化而来，关联原始招投标项目，可点击跳招投标列表并打开详情 -->
                <ElDescriptionsItem
                  v-else-if="hasOpportunitySourceRef(detail) && detail?.sourceRefType === 4"
                  label="关联招投标项目"
                >
                  <ElButton
                    v-if="detail?.sourceRefId && hasAuth('bidding:list:detail')"
                    link
                    type="primary"
                    @click="viewSourceRef(4, detail.sourceRefId)"
                    >{{ formatSourceRefLabel('项目') }}</ElButton
                  >
                  <!-- 无招投标详情权限时降级为纯文本 -->
                  <span v-else-if="detail?.sourceRefId">{{ formatSourceRefLabel('项目') }}</span>
                  <span v-else>-</span>
                </ElDescriptionsItem>
                <ElDescriptionsItem label="商机编号">{{ detail?.code }}</ElDescriptionsItem>
                <!-- 客户编号：与编排区的客户名称成对，按 customerId 反查客户档案 code 派生。
                   同 code 一样是只读派生值故走 #append——basic_info 位置与编辑表单共用，
                   加进编排会在表单里多出不可编辑却可见的字段 -->
                <ElDescriptionsItem label="客户编号">{{
                  detail?.customerCode || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="负责人">{{
                  detail?.ownerName || (detail?.assignStatus === 1 ? '待分配' : '公海池')
                }}</ElDescriptionsItem>
                <!-- 负责人工号：与上一项成对，按 ownerId 反查用户档案 code 派生（待分配/公海池为空） -->
                <ElDescriptionsItem label="负责人工号">{{
                  detail?.ownerCode || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="创建人">{{
                  detail?.creatorName || '-'
                }}</ElDescriptionsItem>
                <!-- 创建人工号：与上一项成对，按 creatorId 反查用户档案 code 派生 -->
                <ElDescriptionsItem label="创建人工号">{{
                  detail?.creatorCode || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="创建时间">{{
                  detail?.createTime || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="更新时间">{{
                  detail?.updateTime || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="商机状态">
                  <ElTag
                    class="business-status-tag"
                    :type="stageTagMap[detail?.stage]?.tagType"
                    :style="getBusinessStatusTagStyle(stageTagMap[detail?.stage]?.color)"
                    size="small"
                    disable-transitions
                  >
                    {{ stageTagMap[detail?.stage]?.label }}
                  </ElTag>
                </ElDescriptionsItem>
                <ElDescriptionsItem label="转化状态">
                  <ElTag
                    v-if="detail?.convertStatus && convertStatusMap[detail.convertStatus]"
                    class="business-status-tag"
                    :style="
                      getBusinessStatusTagStyle(
                        businessStatusTagColor(convertStatusMap[detail.convertStatus])
                      )
                    "
                    size="small"
                    disable-transitions
                  >
                    {{ convertStatusMap[detail.convertStatus] }}
                  </ElTag>
                  <!-- 无值显示「-」，与列表同口径 -->
                  <span v-else>-</span>
                </ElDescriptionsItem>
                <!-- 已作废商机（stage=8）补充作废原因 -->
                <ElDescriptionsItem v-if="detail?.stage === 8" label="作废原因">{{
                  detail?.voidReason || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="下次跟进">
                  <span :class="{ 'overdue-text': isOverdue(detail?.nextFollowTime ?? null) }">
                    {{ detail?.nextFollowTime || '-' }}
                  </span>
                </ElDescriptionsItem>
                <!-- 项目类型联动字段组：与录入组件同字段/顺序/标签（见 projectFieldRows） -->
                <ElDescriptionsItem
                  v-for="r in projectFieldRows(detail)"
                  :key="r.label"
                  :label="r.label"
                  :span="r.wide ? 2 : 1"
                >
                  {{ r.value }}
                  <AttachmentListView v-if="r.file" :model-value="r.file" />
                </ElDescriptionsItem>
              </template>
            </DynamicDetail>
          </DetailSection>
        </div>

        <!-- 关联业务选项卡：固定常驻在信息区下方 -->
        <ElTabs v-if="!basicInfoExpanded" v-model="activeTab" class="detail-split__tabs">
          <!-- 跟进记录：时间轴形态，操作栏由本页统一渲染 -->
          <ElTabPane :label="`跟进记录 (${followList.length})`" name="follow">
            <div class="tab-header">
              <ElButton
                v-if="!viewOnly && canWriteFollow"
                link
                type="primary"
                :icon="Plus"
                @click="followVisible = true"
                >添加跟进记录</ElButton
              >
              <AuditLogButton
                v-if="canLog"
                entity-type="opportunityFollow"
                :entity-id="viewingId"
              />
            </div>
            <FollowTimelineSection :list="followList" />
          </ElTabPane>

          <!-- 审批流程：独立展示本商机的审批流，为后续接入审批流系统预留 -->
          <ElTabPane :label="`审批流程 (${approvalCount})`" name="approval">
            <!-- 审批只在工作台审批中心处理，详情仅查看审批流程 -->
            <ApprovalFlow
              ref="approvalFlowRef"
              entity-type="opportunity"
              :entity-id="detail.id ?? null"
              hide-handle
              @count-change="approvalCount = $event"
              @handled="handleApprovalHandled"
            />
          </ElTabPane>
        </ElTabs>
      </template>
    </div>

    <!-- 添加跟进记录弹窗 -->
    <FollowForm v-model:open="followVisible" :opportunity-id="viewingId" @success="handleUpdated" />
    <!-- 来源线索详情抽屉：查看本商机由哪个线索转化而来 -->
    <ClueDetailDrawer v-model:open="clueDetailVisible" :clue-id="sourceClueId" />
    <BiddingDetail v-model:open="biddingDetailVisible" :bidding-id="biddingDetailId" />
    <!-- 溯源合同详情抽屉：叠加在商机详情上，关闭后回到当前商机 -->
    <ContractDetail v-model:open="sourceContractVisible" :contract-id="sourceContractId" />
    <!-- 作废：复用状态调整弹窗并预选作废(8)，成功后刷新详情并通知父级列表 -->
    <StageAdjustForm
      v-model:open="voidVisible"
      :opportunity-id="viewingId"
      :current-stage="detail?.stage ?? 1"
      :initial-stage="8"
      @success="handleUpdated"
    />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { businessStatusTagColor, getBusinessStatusTagStyle } from '@/utils/businessStatusTag'
  import { ElMessage } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import {
    getOpportunityDetail,
    getFollowList,
    sourceMap,
    convertStatusMap,
    leadLevelTagMap,
    stageTagMap,
    mapMultiLabels,
    BUSINESS_TYPE_OPTIONS,
    type Opportunity,
    type FollowRecord
  } from '@/api/opportunity'
  import { projectFieldRows } from '../../components/projectFieldRows'
  import { formatRefLabel } from '@/utils/businessCode'
  import FollowForm from './FollowForm.vue'
  import StageAdjustForm from './StageAdjustForm.vue'
  import OpportunityInfoEdit from './OpportunityInfoEdit.vue'
  import FollowTimelineSection from './FollowTimelineSection.vue'
  import { isOverdue } from '../listHelpers'
  import { restoreOpportunityWithConfirm } from '../opportunityVoid'
  import { useOpportunityDetailPermission } from '../useOpportunityDetailPermission'
  import { useAuth } from '@/composables/useAuth'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import ApprovalFlow from '@/components/business/ApprovalFlow/index.vue'
  import {
    hasOpportunitySourceClue,
    sourceClueDisplay,
    hasOpportunitySourceRef
  } from '@/views/opportunity/components/opportunityTrace'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import ClueDetailDrawer from '@/views/clue/list/components/ClueDetailDrawer.vue'
  import BiddingDetail from '@/views/bidding/list/components/BiddingDetail.vue'
  import ContractDetail from '@/views/contract/list/components/ContractDetail.vue'
  import { getOpportunityBiddingLink } from '@/views/opportunity/components/opportunityBiddingLink'

  defineOptions({ name: 'OpportunityDetail' })

  const props = withDefaults(
    defineProps<{
      open: boolean
      opportunityId: number | null
      readonly?: boolean
      // 只读模式下仍允许超管编辑基本信息（公海池入口使用）
      superAdminEditable?: boolean
      initialTab?: string
    }>(),
    { readonly: false, superAdminEditable: false, initialTab: 'follow' }
  )
  const emit = defineEmits<{ 'update:open': [value: boolean]; refresh: [] }>()

  // 跨模块打开合同详情按合同列表的 detail 权限判定
  const { hasAuth } = useAuth()

  const visible = ref(false)
  const basicInfoExpanded = ref(false)
  const loading = ref(false)
  // 基本信息下方默认展示跟进记录
  const activeTab = ref('follow')

  function attachmentNames(value: unknown): string {
    return Array.isArray(value)
      ? value
          .map((file: any) => file?.name)
          .filter(Boolean)
          .join('、') || '-'
      : '-'
  }

  // 当前查看的商机，供详情和跟进共用
  const viewingId = ref<number | null>(null)
  const detail = ref<Opportunity | null>(null)
  const followList = ref<FollowRecord[]>([])
  const followVisible = ref(false)
  // 审批流条数（ApprovalFlow 上报），用于「审批流程」区块标题括号数字
  const approvalCount = ref(0)
  const approvalFlowRef = ref<InstanceType<typeof ApprovalFlow>>()
  const editMode = ref(false)
  const editRef = ref<InstanceType<typeof OpportunityInfoEdit>>()
  // 来源线索详情抽屉可见性 + 当前查看的线索 ID
  const clueDetailVisible = ref(false)
  const sourceClueId = ref<number | null>(null)
  const biddingDetailVisible = ref(false)
  const biddingDetailId = ref<number | null>(null)
  // 溯源合同（合同到期生成的商机）叠开详情
  const sourceContractVisible = ref(false)
  const sourceContractId = ref<number | null>(null)
  const relatedBiddingLink = computed(() =>
    detail.value ? getOpportunityBiddingLink(detail.value) : null
  )
  // 只读、编辑、添加跟进、作废的显示口径（与服务端拦截同口径）
  const { viewOnly, canEdit, canWriteFollow, canVoid, canRestore, canLog } =
    useOpportunityDetailPermission(detail, {
      readonly: () => props.readonly,
      superAdminEditable: () => props.superAdminEditable
    })
  // 作废弹窗开关
  const voidVisible = ref(false)

  /** 查看本商机的来源线索详情 */
  function viewSourceClue(id: number) {
    sourceClueId.value = id
    clueDetailVisible.value = true
  }

  /** 溯源实体展示文本：与线索列表/详情同源，统一输出「名称（编号）」，编号快照缺失时回落主键 */
  function formatSourceRefLabel(typeLabel: string) {
    return formatRefLabel(
      {
        id: detail.value?.sourceRefId,
        code: detail.value?.sourceRefCode,
        name: detail.value?.sourceRefName
      },
      typeLabel
    )
  }

  /** 查看溯源实体：合同到期(3)叠开合同详情、投标未中标(4)叠开招投标详情，关闭后回到本商机 */
  function viewSourceRef(refType: number, refId: number) {
    if (!refId) return
    if (refType === 3) {
      // 无合同详情权限时兜底不打开
      if (!hasAuth('contract:list:detail')) return
      sourceContractId.value = refId
      sourceContractVisible.value = true
    } else {
      viewRelatedBidding(refId)
    }
  }

  /** 查看招投标项目（立项转化或投标未中标溯源）：叠开招投标详情抽屉，关闭后回到当前商机 */
  function viewRelatedBidding(biddingId: number) {
    // 无招投标详情权限时兜底不打开
    if (!hasAuth('bidding:list:detail')) return
    biddingDetailId.value = biddingId
    biddingDetailVisible.value = true
  }

  // 配置驱动详情：编码→文案映射(商机来源)，商机等级/招标链接等不规则渲染走 #detail 插槽
  const detailValueMaps = computed(() => ({ source: sourceMap }))

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val && props.opportunityId) {
        viewingId.value = props.opportunityId
        activeTab.value = props.initialTab
        editMode.value = false
        basicInfoExpanded.value = false
        loadDetail()
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function loadDetail() {
    if (!viewingId.value) return
    loading.value = true
    try {
      const [detailRes, followRes] = await Promise.all([
        getOpportunityDetail(viewingId.value),
        getFollowList(viewingId.value)
      ])
      detail.value = detailRes.data
      followList.value = followRes.data || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取商机详情失败')
    } finally {
      loading.value = false
    }
  }

  /** 跟进提交后刷新详情与父列表 */
  function handleUpdated() {
    loadDetail()
    emit('refresh')
  }

  /** 恢复作废商机：与列表行内「恢复」共用确认与提示，成功后刷新详情与父列表 */
  async function handleRestore() {
    if (detail.value && (await restoreOpportunityWithConfirm(detail.value))) handleUpdated()
  }

  /** 审批流内就地处理后刷新商机详情、审批流和工作台统计 */
  function handleApprovalHandled() {
    loadDetail()
    approvalFlowRef.value?.reload()
    emit('refresh')
  }

  /** 点击保存：触发子表单提交 */
  async function handleSave() {
    await editRef.value?.submit()
  }

  /** 基本信息编辑保存成功：回到只读态、重新加载详情、通知父级刷新 */
  function handleSaved() {
    editMode.value = false
    loadDetail()
    emit('refresh')
  }
</script>

<style lang="scss" scoped>
  // 布局（信息区限高滚动 + Tab 区占满）由全局 .detail-split 提供，此处只留业务样式
  .detail-wrap {
    .overdue-text {
      color: var(--el-color-danger);
    }

    // Tab 内操作栏：按钮右对齐（形态同合同详情，标题由 Tab 标签承担故不再重复）
    .tab-header {
      display: flex;
      gap: 8px;
      justify-content: flex-end;
      margin-bottom: 12px;
    }
  }

  .detail-split--expanded .detail-split__info {
    flex: 1;
    min-height: 0;
    max-height: none;
  }
</style>
