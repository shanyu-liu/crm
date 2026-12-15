<!-- 线索详情抽屉：基本信息 + 跟进记录/审批流程页签，支持添加跟进与提交转商机审批 -->
<template>
  <ElDrawer
    class="crm-detail-drawer"
    v-model="visible"
    title="线索详情"
    size="1600px"
    @closed="handleClosed"
  >
    <div
      v-loading="loading"
      class="clue-detail detail-split"
      :class="{ 'detail-split--expanded': basicInfoExpanded }"
    >
      <template v-if="clue">
        <!-- 信息区：限高内部滚动，避免把页签顶下去（基线见 app.scss 的 .detail-split） -->
        <DetailSection title="基本信息" class="detail-split__info">
          <template #tag>
            <!-- 爬虫线索显示审核状态；待审核、审核无效的线索尚未进入分配，不显示分配状态 -->
            <ElTag
              v-if="auditLabel"
              size="small"
              disable-transitions
              class="business-status-tag"
              :style="getBusinessStatusTagStyle(businessStatusTagColor(auditLabel))"
              >{{ `审核：${auditLabel}` }}</ElTag
            >
            <ElTag
              v-if="!clue.auditStatus || clue.auditStatus === 2"
              size="small"
              disable-transitions
              :type="clueAssignStatusMap[clue.assignStatus]?.tagType"
              class="business-status-tag"
              :style="
                getBusinessStatusTagStyle(
                  businessStatusTagColor(clueAssignStatusMap[clue.assignStatus]?.label)
                )
              "
              >{{ clueAssignStatusMap[clue.assignStatus]?.label }}</ElTag
            >
            <ElTag
              v-if="convertState"
              size="small"
              :type="convertState.tagType"
              class="business-status-tag"
              :style="getBusinessStatusTagStyle(businessStatusTagColor(convertState.label))"
              disable-transitions
              >{{ convertState.label }}</ElTag
            >
          </template>
          <!-- 只读态显示转商机/编辑/操作日志（日志入口统一排在最后），编辑态显示保存/取消（编辑与列表口径一致：已转商机、无效或转商机审批中不可编辑；公海线索超管可编辑，其他人认领后才能编辑） -->
          <template #actions>
            <ElButton link type="primary" @click="basicInfoExpanded = !basicInfoExpanded">{{
              basicInfoExpanded ? '收起' : '展开'
            }}</ElButton>
            <template v-if="!editMode">
              <!-- 与列表同口径：有效线索显示，不能转时置灰并用文案说明原因；已作废线索同列表「已作废」页签不显示；公海线索认领后才显示 -->
              <ElButton
                v-if="
                  hasAuth('clue:list:convert') &&
                  !props.workbenchReadonly &&
                  !props.hideConvert &&
                  !inSeaPool &&
                  !readOnlyAccess &&
                  clue.validStatus !== 2
                "
                link
                type="primary"
                :disabled="convertButton.disabled"
                :loading="converting"
                @click="handleConvert(clue)"
                >{{ convertButton.text }}</ElButton
              >
              <ElButton
                v-if="
                  hasAuth('clue:list:edit') &&
                  !props.workbenchReadonly &&
                  !ownerlessReadonly &&
                  !seaEditLocked &&
                  !readOnlyAccess &&
                  !clue.converted &&
                  clue.validStatus !== 2 &&
                  !isClueConvertLocked(clue)
                "
                link
                type="primary"
                @click="editMode = true"
                >编辑</ElButton
              >
              <!-- 作废 / 恢复有效：与列表行内同口径（已转商机、转商机审批中不可作废）；只在负责人跟进入口提供，公海线索认领后才显示 -->
              <ElButton
                v-if="
                  !props.workbenchReadonly &&
                  hasAuth('clue:list:void') &&
                  !props.hideConvert &&
                  !ownerlessReadonly &&
                  !inSeaPool &&
                  !readOnlyAccess &&
                  clue.validStatus !== 2
                "
                link
                type="danger"
                :disabled="clue.converted || isClueConvertLocked(clue)"
                @click="voidVisible = true"
                >作废</ElButton
              >
              <ElButton
                v-if="
                  hasAuth('clue:list:restore') &&
                  !props.workbenchReadonly &&
                  !readOnlyAccess &&
                  !props.hideConvert &&
                  clue.validStatus === 2
                "
                link
                type="success"
                @click="handleRestore"
                >恢复有效</ElButton
              >
              <AuditLogButton
                v-if="hasAuth('clue:list:audit-log')"
                entity-type="clue"
                :entity-id="props.clueId"
              />
            </template>
            <template v-else-if="!props.workbenchReadonly">
              <ElButton link @click="editMode = false">取消</ElButton>
              <ElButton link type="primary" :loading="editRef?.submitting" @click="handleSave"
                >保存</ElButton
              >
            </template>
          </template>
          <!-- 编辑态：复用统一编辑表单 -->
          <ClueInfoEdit v-if="editMode" ref="editRef" :edit-data="clue" @success="handleSaved" />
          <!-- 只读态：配置驱动，字段与顺序由「线索列表/线索详情」编排决定（与录入态 clue_basic 独立） -->
          <DynamicDetail
            presentation="summary"
            v-else
            menu="clue"
            sub-page="clue_list"
            sub-module="clue_detail"
            :entity="clue || {}"
            :column="3"
          >
            <!-- 派生/格式化字段(顺序由编排决定，插槽仅提供渲染) -->
            <template #detail:code="{ entity }">{{ entity.code || '-' }}</template>
            <!-- 客户单位：展示关联客户档案名，未关联显示占位符 -->
            <template #detail:customerId="{ entity }">{{
              entity.customerUnitName || '-'
            }}</template>
            <template #detail:regionPath="{ entity }">{{
              formatClueRegion(entity.regionPath)
            }}</template>
            <template #detail:contactName="{ entity }">{{ entity.contactName || '-' }}</template>
            <template #detail:contactPhone="{ entity }">{{ entity.contactPhone || '-' }}</template>
            <template #detail:contactAddress="{ entity }">{{
              entity.contactAddress || '-'
            }}</template>
            <!-- 线索详情：多行文本段落 -->
            <template #detail:detail="{ entity }">
              <p class="detail-text">{{ entity.detail || '-' }}</p>
            </template>
            <template #detail:attachments="{ entity }">
              <AttachmentListView :model-value="entity.attachments" />
            </template>
            <template #detail:validStatus="{ entity }">
              <ElTag
                size="small"
                disable-transitions
                :type="entity.validStatus === 2 ? 'danger' : 'success'"
                class="business-status-tag"
                :style="
                  getBusinessStatusTagStyle(
                    businessStatusTagColor(entity.validStatus === 2 ? '无效' : '有效')
                  )
                "
                >{{ entity.validStatus === 2 ? '无效' : '有效' }}</ElTag
              >
            </template>
            <template #detail:recentFollowTime="{ entity }">
              {{ entity.recentFollowTime || '-' }}
            </template>
            <!-- 关联商机：已转商机的线索展示「商机名称（编号）」可点击跳转，未转化显 '-' -->
            <template #detail:convertedOpportunity="{ entity }">
              <ElButton
                v-if="entity.convertedOpportunityId"
                link
                type="primary"
                @click="handleViewConvertedOpportunity"
                >{{ formatConvertedOpportunityLabel(entity) }}</ElButton
              >
              <span v-else>-</span>
            </template>
            <!-- 转化状态：与线索列表统一展示转化进度 -->
            <template #detail:convertStatus="{ entity }">
              <ElTag
                v-if="clueConvertStateOf(entity as Clue)"
                size="small"
                disable-transitions
                :type="clueConvertStateOf(entity as Clue)?.tagType"
                class="business-status-tag"
                :style="
                  getBusinessStatusTagStyle(
                    businessStatusTagColor(clueConvertStateOf(entity as Clue)?.label)
                  )
                "
                >{{ clueConvertStateOf(entity as Clue)?.label }}</ElTag
              >
              <span v-else>-</span>
            </template>
            <!-- 线索来源：按 sourceType 枚举展示（爬虫统一显示"爬虫线索"），与列表/导出口径一致 -->
            <template #detail:source="{ entity }">
              <span>{{ sourceTypeMap[entity.sourceType] || '-' }}</span>
            </template>
            <!-- 关联来源：独立字段，与主列表列一致 -->
            <template #detail:sourceRef="{ entity }">
              <template v-if="entity.sourceType === 3">
                <span class="source-ref-label">关联合同：</span>
                <ElButton
                  v-if="entity.sourceRefId && hasAuth('contract:list:detail')"
                  link
                  type="primary"
                  @click="handleViewSourceRef(entity)"
                  >{{ formatSourceRefLabel(entity, '合同') }}</ElButton
                >
                <!-- 无合同详情权限时降级为纯文本 -->
                <span v-else-if="entity.sourceRefId">{{
                  formatSourceRefLabel(entity, '合同')
                }}</span>
                <span v-else>-</span>
              </template>
              <template v-else-if="entity.sourceType === 4">
                <span class="source-ref-label">关联招投标项目：</span>
                <ElButton
                  v-if="entity.sourceRefId && hasAuth('bidding:list:detail')"
                  link
                  type="primary"
                  @click="handleViewSourceRef(entity)"
                  >{{ formatSourceRefLabel(entity, '项目') }}</ElButton
                >
                <!-- 无招投标详情权限时降级为纯文本 -->
                <span v-else-if="entity.sourceRefId">{{
                  formatSourceRefLabel(entity, '项目')
                }}</span>
                <span v-else>-</span>
              </template>
            </template>
          </DynamicDetail>
        </DetailSection>
        <!-- 页签区：跟进记录 / 审批流程（结构同商机详情） -->
        <ElTabs v-if="!basicInfoExpanded" v-model="activeTab" class="detail-split__tabs">
          <ElTabPane :label="`跟进记录 (${followList.length})`" name="follow">
            <div class="tab-header">
              <ElButton
                v-if="
                  hasAuth('clue:list:follow') &&
                  !props.workbenchReadonly &&
                  !ownerlessReadonly &&
                  !readOnlyAccess &&
                  !isClueConvertLocked(clue)
                "
                link
                type="primary"
                :icon="Plus"
                @click="followVisible = true"
                >添加跟进记录</ElButton
              >
              <AuditLogButton
                v-if="hasAuth('clue:list:audit-log')"
                entity-type="clueFollow"
                :entity-id="props.clueId"
              />
            </div>
            <ElTimeline v-if="followList.length">
              <ElTimelineItem
                v-for="(item, index) in followList"
                :key="item.id"
                :timestamp="item.createTime"
                placement="top"
              >
                <div class="follow-item">
                  <!-- 轮次按时间正序编号：列表倒序返回，最早一条为第 1 轮 -->
                  <span class="follow-type">第 {{ followList.length - index }} 轮</span>
                  <span class="follow-type">{{ item.followType }}</span>
                </div>
                <p class="follow-content">{{ item.content }}</p>
                <p v-if="item.nextPlan" class="follow-plan">下次计划：{{ item.nextPlan }}</p>
                <p v-if="item.nextFollowTime" class="follow-plan"
                  >下次跟进：{{ item.nextFollowTime }}</p
                >
                <p class="follow-operator">操作人：{{ item.operator }}</p>
              </ElTimelineItem>
            </ElTimeline>
            <ElEmpty v-else description="暂无跟进记录" :image-size="60" />
          </ElTabPane>
          <!-- 审批流程：转商机审批，审批人后续接入公司 BPM -->
          <ElTabPane :label="`审批流程 (${approvalCount})`" name="approval">
            <!-- 审批只在工作台审批中心处理，详情仅查看审批流程 -->
            <ApprovalFlow
              ref="approvalFlowRef"
              entity-type="clue"
              :entity-id="clue.id ?? null"
              hide-handle
              @count-change="approvalCount = $event"
              @handled="handleApprovalHandled"
            />
          </ElTabPane>
        </ElTabs>
      </template>
    </div>
    <!-- 添加跟进记录弹窗 -->
    <ClueFollowForm v-model:open="followVisible" :clue-id="props.clueId" @success="fetchFollows" />
    <!-- 转商机补选客户单位抽屉（线索未关联客户单位时弹出） -->
    <ConvertToOppDialog
      v-model:open="dialogVisible"
      :clue="targetClue"
      :loading="confirming"
      @confirm="confirmConvert"
    >
      <template #source-detail="{ open, clueId, setOpen }">
        <ClueSourceDetailDrawer :open="open" :clue-id="clueId" @update:open="setOpen" />
      </template>
    </ConvertToOppDialog>
    <!-- 已转商机的关联商机详情：在当前线索详情上叠加打开，关闭后回到线索详情。 -->
    <OpportunityDetail
      v-model:open="convertedOpportunityVisible"
      :opportunity-id="convertedOpportunityId"
    />
    <ClueSourceDetailDrawer v-model:open="sourceClueVisible" :clue-id="sourceClueId" />
    <!-- 关联招投标项目详情：在当前线索详情上叠加打开，关闭后回到线索详情。 -->
    <BiddingDetail v-model:open="biddingDetailVisible" :bidding-id="biddingDetailId" />
    <ContractDetail v-model:open="contractDetailVisible" :contract-id="contractDetailId" />
    <!-- 作废：复用列表的作废抽屉（填作废原因），成功后刷新详情并通知父级列表 -->
    <ClueVoidDrawer v-model="voidVisible" :clue-id="props.clueId" @success="handleStatusChanged" />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { businessStatusTagColor, getBusinessStatusTagStyle } from '@/utils/businessStatusTag'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import {
    getClueDetail,
    getClueFollowList,
    formatClueRegion,
    clueAssignStatusMap,
    clueAuditStatusMap,
    sourceTypeMap,
    clueConvertStateOf,
    isClueInSeaPool,
    restoreClue,
    type Clue,
    type ClueFollowRecord
  } from '@/api/clue'
  import { formatRefLabel } from '@/utils/businessCode'
  import { isClueConvertLocked } from '@/utils/convertApproval'
  import { useUserStore } from '@/store/modules/user'
  import { useAuth } from '@/composables/useAuth'
  import ClueFollowForm from './ClueFollowForm.vue'
  import ClueInfoEdit from './ClueInfoEdit.vue'
  import ConvertToOppDialog from './ConvertToOppDialog.vue'
  import ClueVoidDrawer from './ClueVoidDrawer.vue'
  import OpportunityDetail from '@/views/opportunity/list/components/OpportunityDetail.vue'
  import ClueSourceDetailDrawer from './ClueSourceDetailDrawer.vue'
  import BiddingDetail from '@/views/bidding/list/components/BiddingDetail.vue'
  import ContractDetail from '@/views/contract/list/components/ContractDetail.vue'
  import { clueConvertButtonState, useClueConvert } from './useClueConvert'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ApprovalFlow from '@/components/business/ApprovalFlow/index.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'

  defineOptions({ name: 'ClueDetailDrawer' })

  const visible = defineModel<boolean>('open', { default: false })
  const basicInfoExpanded = ref(false)
  const convertedOpportunityVisible = ref(false)
  const convertedOpportunityId = ref<number | null>(null)
  const sourceClueVisible = ref(false)
  const sourceClueId = ref<number | null>(null)
  const biddingDetailVisible = ref(false)
  const biddingDetailId = ref<number | null>(null)
  const contractDetailVisible = ref(false)
  const contractDetailId = ref<number | null>(null)
  // hideConvert：爬虫线索审核、线索分配页打开详情时不提供转商机（转商机只在线索列表等负责人跟进入口进行）
  const props = withDefaults(
    defineProps<{
      clueId: number | null
      initialTab?: string
      workbenchReadonly?: boolean
      hideConvert?: boolean
    }>(),
    {
      initialTab: 'follow',
      hideConvert: false
    }
  )
  // 线索转化/编辑成功后通知父级刷新列表
  const emit = defineEmits<{ converted: [] }>()

  // 转商机按钮文案与可用性：与列表同一判定（clueConvertButtonState），服务端 assertClueConvertable 兜底
  const convertButton = computed(() =>
    clue.value ? clueConvertButtonState(clue.value) : { text: '转商机', disabled: true }
  )

  // 无负责人线索：非超管不能添加跟进，也不能编辑非公海的无负责人线索（爬虫待审核/审核无效）；公海线索的编辑由 seaEditLocked 拦截
  // 演示环境无角色接口，超级管理员按 id=1 判定（与 ApprovalHandleBar 同口径）
  const SUPER_ADMIN_ID = 1
  const userStore = useUserStore()
  // 按钮权限：各入口打开的详情统一按 clue:list:* 判定，超管恒有全部权限
  const { hasAuth } = useAuth()
  const ownerlessReadonly = computed(
    () => !!clue.value && !clue.value.ownerId && userStore.info.id !== SUPER_ADMIN_ID
  )
  // 公海线索：任何人（含超管）都不可转商机、作废，认领后才能操作；判定与服务端共用 isClueInSeaPool
  const inSeaPool = computed(() => !!clue.value && isClueInSeaPool(clue.value))
  // 公海线索编辑：超管可直接编辑，其他人认领后才能编辑（与服务端 updateClueMock 同口径）
  const seaEditLocked = computed(() => inSeaPool.value && userStore.info.id !== SUPER_ADMIN_ID)
  // 仅凭线索分配查看范围只读查看（D75）：隐藏编辑、添加跟进、转商机、作废；判定由服务端详情接口给出
  const readOnlyAccess = computed(() => !!clue.value?.readOnlyAccess)

  // 基本信息就地编辑态 + 编辑表单引用
  const editMode = ref(false)
  const editRef = ref<InstanceType<typeof ClueInfoEdit>>()

  /** 点击保存：触发子表单提交 */
  async function handleSave() {
    await editRef.value?.submit()
  }

  /** 编辑保存成功：回到只读态、重新加载详情、通知父级刷新列表 */
  function handleSaved() {
    editMode.value = false
    if (props.clueId != null) fetchDetail(props.clueId)
    emit('converted')
  }

  /** 溯源实体展示文本：与列表页「关联来源」列同源，编号快照缺失时回落主键 */
  function formatSourceRefLabel(entity: Record<string, any>, typeLabel: string) {
    return formatRefLabel(
      { id: entity.sourceRefId, code: entity.sourceRefCode, name: entity.sourceRefName },
      typeLabel
    )
  }

  /**
   * 在当前线索详情上叠加打开关联合同或项目详情。
   * 由插槽传入当前渲染的 entity，保证分支判断与按钮显示用同一份数据
   */
  function handleViewSourceRef(entity: Record<string, any>) {
    const refId = entity?.sourceRefId
    if (!refId) return
    if (entity.sourceType === 4) {
      // 无招投标详情权限时兜底不打开
      if (!hasAuth('bidding:list:detail')) return
      biddingDetailId.value = refId
      biddingDetailVisible.value = true
      return
    }
    if (entity.sourceType !== 3) return
    // 无合同详情权限时兜底不打开
    if (!hasAuth('contract:list:detail')) return
    contractDetailId.value = refId
    contractDetailVisible.value = true
  }

  /** 关联商机展示文本：与列表页「关联商机」列同源，编号快照缺失时回落主键 */
  function formatConvertedOpportunityLabel(entity: Record<string, any>) {
    return formatRefLabel(
      {
        id: entity.convertedOpportunityId,
        code: entity.convertedOpportunityCode || '',
        name: entity.convertedOpportunityName || ''
      },
      '商机'
    )
  }

  /** 在当前线索详情上叠加打开转化生成的商机详情。 */
  function handleViewConvertedOpportunity() {
    if (!clue.value?.convertedOpportunityId) return
    convertedOpportunityId.value = clue.value.convertedOpportunityId
    convertedOpportunityVisible.value = true
  }

  const loading = ref(false)
  const clue = ref<Clue | null>(null)
  const followList = ref<ClueFollowRecord[]>([])
  const followVisible = ref(false)
  // 转化状态标签（已转商机 / 转商机审批中 / 转商机已驳回）
  const convertState = computed(() => (clue.value ? clueConvertStateOf(clue.value) : null))
  // 审核状态标签：仅爬虫线索有审核状态（待审核 / 有效 / 无效），手工等来源为空不显示
  const auditLabel = computed(() =>
    clue.value?.auditStatus ? clueAuditStatusMap[clue.value.auditStatus]?.label || '' : ''
  )

  // 页签：跟进记录 / 审批流程；审批流条数由 ApprovalFlow 上报（不 lazy，否则不点开数字出不来）
  const activeTab = ref('follow')
  const approvalCount = ref(0)
  const approvalFlowRef = ref<InstanceType<typeof ApprovalFlow>>()

  // 转商机：提交审批，已关联客户单位直接提交，未关联则弹窗补选（逻辑统一在 composable）
  // 成功后刷新详情与审批流程，并通知父级列表
  const { dialogVisible, targetClue, converting, confirming, handleConvert, confirmConvert } =
    useClueConvert(() => {
      if (props.clueId != null) fetchDetail(props.clueId)
      approvalFlowRef.value?.reload()
      emit('converted')
    })

  /** 审批流程页签内就地审批完成：刷新详情（通过即已转商机）并通知父级列表 */
  function handleApprovalHandled() {
    if (props.clueId != null) fetchDetail(props.clueId)
    emit('converted')
  }

  // 作废抽屉开关
  const voidVisible = ref(false)

  /** 作废 / 恢复有效成功：刷新详情并通知父级列表 */
  function handleStatusChanged() {
    if (props.clueId != null) fetchDetail(props.clueId)
    emit('converted')
  }

  /** 恢复有效：二次确认，与列表行内「恢复有效」同口径 */
  async function handleRestore() {
    if (!clue.value) return
    try {
      await ElMessageBox.confirm(
        `确定将线索「${clue.value.customerUnitName || '-'}」恢复为有效吗？`,
        '提示',
        { type: 'warning' }
      )
      await restoreClue(clue.value.id)
      ElMessage.success('已恢复有效')
      handleStatusChanged()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') {
        ElMessage.error(error.message || '恢复失败')
      }
    }
  }

  /** 拉取线索详情 */
  async function fetchDetail(id: number) {
    loading.value = true
    try {
      const { data } = await getClueDetail(id)
      clue.value = data
    } catch (error: any) {
      ElMessage.error(error.message || '获取线索详情失败')
    } finally {
      loading.value = false
    }
  }

  /** 拉取跟进记录 */
  async function fetchFollows() {
    if (props.clueId == null) return
    try {
      const { data } = await getClueFollowList(props.clueId)
      followList.value = data || []
    } catch {
      followList.value = []
    }
  }

  // 抽屉打开且有 ID 时加载详情与跟进记录
  watch(
    () => [visible.value, props.clueId] as const,
    ([open, id]) => {
      if (open && id != null) {
        editMode.value = false
        basicInfoExpanded.value = false
        activeTab.value = props.initialTab
        fetchDetail(id)
        fetchFollows()
      }
    },
    { immediate: true }
  )

  /** 关闭后清空数据 */
  function handleClosed() {
    clue.value = null
    followList.value = []
    editMode.value = false
    basicInfoExpanded.value = false
  }
</script>

<style lang="scss" scoped>
  // 布局（信息区限高滚动 + 页签区占满）由全局 .detail-split 提供，此处只留业务样式
  .clue-detail {
    // 页签内操作栏：按钮右对齐（形态同商机详情，标题由页签标签承担故不再重复）
    .tab-header {
      display: flex;
      gap: 8px;
      justify-content: flex-end;
      margin-bottom: 12px;
    }

    // 线索详情文本(编排字段 detail 的插槽渲染)：保留换行、长文本折行
    .detail-text {
      margin: 0;
      line-height: 1.7;
      color: var(--el-text-color-regular);
      word-break: break-word;
      white-space: pre-wrap;
    }

    // 溯源关联标签(线索来源插槽内，紧随来源文本后)：与来源留出间距
    .source-ref-label {
      margin-left: 12px;
      color: var(--el-text-color-secondary);
    }

    .follow-item {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-bottom: 4px;

      .follow-type {
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
    }

    .follow-content {
      margin: 0 0 4px;
      line-height: 1.6;
      color: var(--el-text-color-regular);
      word-break: break-word;
      white-space: pre-wrap;
    }

    .follow-plan,
    .follow-operator {
      margin: 0;
      font-size: 13px;
      color: var(--el-text-color-secondary);
    }
  }

  .detail-split--expanded .detail-split__info {
    flex: 1;
    min-height: 0;
    max-height: none;
  }
</style>
