<!-- 合同详情抽屉：基本信息 + 续签顺延 + 档案归档 + 审批流程（分标签页展示） -->
<template>
  <ElDrawer class="crm-detail-drawer" v-model="visible" title="合同详情" size="1600px">
    <div
      v-loading="loading"
      class="detail-wrap detail-split"
      :class="{ 'detail-split--expanded': basicInfoExpanded || editMode }"
    >
      <!-- 信息区：限高内部滚动，避免把底部 Tab 顶下去导致难以操作（基线见 app.scss 的 .detail-split） -->
      <div class="detail-split__info">
        <!-- 基本信息：顶部独立信息块 -->
        <DetailSection title="基本信息">
          <template #tag>
            <!-- 状态标签与列表同口径：扫描件已归档显示为「审批通过」，归档情况看是否扫描件归档 -->
            <ElTag
              v-if="detail && !editMode"
              :type="statusTagMap[displayStatus]"
              :style="{
                color: statusColorMap[displayStatus],
                borderColor: `color-mix(in srgb, ${statusColorMap[displayStatus]} 28%, white)`,
                backgroundColor: `color-mix(in srgb, ${statusColorMap[displayStatus]} 10%, white)`
              }"
              size="small"
              disable-transitions
              >{{ displayStatus }}</ElTag
            >
            <ElTag
              v-if="detail?.pendingAction && !editMode"
              type="warning"
              size="small"
              effect="plain"
              disable-transitions
              >{{ detail.pendingAction }}</ElTag
            >
          </template>
          <!-- 只读态显示编辑/操作日志（日志入口统一排在最后），编辑态显示保存/取消 -->
          <template #actions>
            <ElButton
              v-if="!editMode"
              link
              type="primary"
              @click="basicInfoExpanded = !basicInfoExpanded"
            >
              {{ basicInfoExpanded ? '收起' : '展开' }}
            </ElButton>
            <template v-if="!editMode">
              <!-- 未提交/已驳回直接改；已生效改走变更审批；审批在途与失效终态不可改 -->
              <ElButton v-if="editKind && canEdit" link type="primary" @click="editMode = true"
                >编辑</ElButton
              >
              <!-- 审批在途锁定：编辑入口置灰并提示，审批完成后恢复 -->
              <ElTooltip
                v-else-if="editBlockedByPending && canEdit"
                :content="pendingHint"
                placement="top"
              >
                <span><ElButton link type="primary" disabled>编辑</ElButton></span>
              </ElTooltip>
              <AuditLogButton
                v-if="hasAuth('contract:list:audit-log')"
                entity-type="contract"
                :entity-id="props.contractId"
              />
            </template>
            <template v-else>
              <ElButton link @click="editMode = false">取消</ElButton>
              <ElButton link type="primary" :loading="editRef?.submitting" @click="handleSave">{{
                editKind === 'change' ? '提交变更审批' : '保存'
              }}</ElButton>
            </template>
          </template>
          <!-- 提交审批入口：未提交、已驳回合同（只读态显示） -->
          <ContractApprovalPanel
            v-if="detail && !editMode && !readonly"
            :contract-id="detail.id"
            :status="detail.status"
            @changed="onApprovalChanged"
          />
          <!-- 编辑态：复用统一编辑表单 -->
          <ContractInfoEdit
            v-if="editMode"
            ref="editRef"
            :edit-data="detail"
            :mode="editKind || 'direct'"
            @success="handleBasicSaved"
          />
          <!-- 只读态：基本信息视图（配置驱动详情 + 系统字段 + 交付信息） -->
          <ContractBasicView
            v-else-if="detail"
            :detail="detail"
            :bidding-clickable="hasAuth('bidding:list:detail')"
            @view-bidding="openBiddingDetail"
          />
        </DetailSection>
      </div>

      <!-- 关联业务选项卡：续签顺延 / 审批流程，固定常驻在信息区下方 -->
      <!-- 编辑态表单很长，信息区需占满抽屉高度，故与「展开」一样隐藏 Tab 区 -->
      <ElTabs v-if="!basicInfoExpanded && !editMode" v-model="activeTab" class="detail-split__tabs">
        <!-- 续签/顺延：本合同的延期记录与发起入口 -->
        <ElTabPane :label="`续签/顺延 (${renewals.length})`" name="renewal">
          <div class="tab-header">
            <!-- 审批在途时置灰并提示，与「发起顺延」同口径 -->
            <ElTooltip
              v-if="isEffective && !readonly && hasAuth('contract:list:renew')"
              :disabled="canRenew"
              :content="pendingHint"
              placement="top"
            >
              <span>
                <ElButton link type="primary" :disabled="!canRenew" @click="renewVisible = true"
                  >发起续签</ElButton
                >
              </span>
            </ElTooltip>
            <!-- 审批在途时置灰并提示；包一层 span 让禁用态按钮的提示仍能触发 -->
            <ElTooltip
              v-if="isEffective && !readonly && hasAuth('contract:list:extend')"
              :disabled="canExtend"
              :content="pendingHint"
              placement="top"
            >
              <span>
                <ElButton link type="primary" :disabled="!canExtend" @click="extendVisible = true"
                  >发起顺延</ElButton
                >
              </span>
            </ElTooltip>
          </div>
          <!-- 配置驱动：列由「合同详情/续签顺延列」编排；延期方式/状态条件色标签走插槽，续签名空值引擎'-' -->
          <DynamicTable
            menu="contract"
            sub-page="contract_detail"
            sub-module="renewal_column"
            :data="renewals as unknown as Record<string, unknown>[]"
            size="small"
            :stripe="false"
            empty-text="暂无续签/顺延记录"
          >
            <!-- 延期方式：续签 primary / 顺延 warning -->
            <template #col:renewType="{ row }">
              <ElTag
                :type="row.renewType === '续签' ? 'primary' : 'warning'"
                size="small"
                disable-transitions
              >
                {{ row.renewType }}
              </ElTag>
            </template>
            <!-- 状态：按 renewalStatusTag 映射色 -->
            <template #col:status="{ row }">
              <ElTag
                :type="renewalStatusTag(row as unknown as RenewalRecord)"
                size="small"
                disable-transitions
              >
                {{ getContractStatusDisplay(row.status as string) }}
              </ElTag>
            </template>
          </DynamicTable>
        </ElTabPane>

        <!-- 档案归档：本合同的归档记录（提交即归档）；归档人对名下合同可发起归档，写操作只在工作台只读入口屏蔽 -->
        <ElTabPane :label="`档案归档 (${archives.length})`" name="archive">
          <ContractArchiveTab
            :records="archives"
            :contract="detail"
            :writable="!props.workbenchReadonly"
            @changed="onArchiveChanged"
          />
        </ElTabPane>

        <!-- 审批流程：独立展示本合同的审批流，为后续接入审批流系统预留 -->
        <ElTabPane :label="`审批流程 (${approvalCount})`" name="approval">
          <!-- 审批只在工作台审批中心处理，详情仅查看审批流程 -->
          <ApprovalFlow
            ref="approvalFlowRef"
            entity-type="contract"
            :entity-id="detail?.id ?? null"
            hide-handle
            @count-change="approvalCount = $event"
            @handled="onApprovalChanged"
          />
        </ElTabPane>
      </ElTabs>
    </div>

    <!-- 续签/顺延弹窗（预置当前合同信息） -->
    <RenewDialog
      v-if="detail && !readonly"
      v-model:open="renewVisible"
      :source="detail"
      @success="onRenewalSuccess"
    />
    <ExtendDialog
      v-if="detail && !readonly"
      v-model:open="extendVisible"
      :contract-id="detail.id"
      :contract-code="detail.code"
      :contract-name="detail.name"
      @success="onRenewalSuccess"
    />
    <!-- 关联招投标项目详情：在当前合同详情上叠加打开，关闭后回到合同详情 -->
    <BiddingDetail
      v-model:open="biddingDetailVisible"
      :bidding-id="biddingDetailId"
      :workbench-readonly="props.workbenchReadonly"
      @refresh="loadDetail"
    />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { computed, defineAsyncComponent, ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { getContractDetail, type Contract } from '@/api/contract'
  import {
    getRenewalList,
    getArchiveList,
    type ArchiveRecord,
    type RenewalRecord
  } from '@/api/contractFlow'
  import { fetchAllPages } from '@/utils/http/pagination'
  import RenewDialog from './RenewDialog.vue'
  import ExtendDialog from './ExtendDialog.vue'
  import ContractInfoEdit from './ContractInfoEdit.vue'
  import { statusTagMap, statusColorMap } from '../constants'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import ApprovalFlow from '@/components/business/ApprovalFlow/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import { useAuth } from '@/composables/useAuth'

  import ContractApprovalPanel from './ContractApprovalPanel.vue'
  import ContractBasicView from './ContractBasicView.vue'
  import ContractArchiveTab from './ContractArchiveTab.vue'
  import {
    contractEditMode,
    getContractStatusDisplay,
    pendingActionHint,
    EFFECTIVE_STATUSES
  } from '@/config/contractRules'

  // 招投标详情内部又引用了合同详情（中标合同），异步加载以断开循环导入
  const BiddingDetail = defineAsyncComponent(
    () => import('@/views/bidding/list/components/BiddingDetail.vue')
  )

  defineOptions({ name: 'ContractDetail' })

  const props = withDefaults(
    defineProps<{
      open: boolean
      contractId: number | null
      initialTab?: string
      workbenchReadonly?: boolean
    }>(),
    { initialTab: 'renewal' }
  )
  const emit = defineEmits<{ 'update:open': [value: boolean]; refresh: [] }>()

  // 按钮权限：各入口打开的合同详情统一按 contract:list:* 判定；工作台只读打开时不给编辑
  const { hasAuth } = useAuth()
  // 只读打开：工作台只读入口，或当前用户仅凭归档人身份可见（viewOnly），均不给任何写操作入口
  const readonly = computed(() => props.workbenchReadonly || !!detail.value?.viewOnly)
  const canEdit = computed(() => hasAuth('contract:list:edit') && !readonly.value)

  const visible = ref(false)
  const loading = ref(false)
  const basicInfoExpanded = ref(false)
  // 基本信息已抽为顶部独立块，Tab 池为续签/归档/审批，默认选中第一项
  const activeTab = ref('renewal')
  const detail = ref<Contract | null>(null)
  const editMode = ref(false)
  const editRef = ref<InstanceType<typeof ContractInfoEdit>>()
  // 编辑方式：direct 直接保存 / change 提交变更审批 / null 不可编辑（与 mock 服务端同一口径）
  const editKind = computed(() => (detail.value ? contractEditMode(detail.value) : null))
  // 基本信息状态标签的显示名：与列表同口径（扫描件已归档显示为「审批通过」）
  const displayStatus = computed(() => getContractStatusDisplay(detail.value?.status))
  // 在审标记（作废/终止/变更/顺延审批在途）的不可操作提示，空串表示未锁定
  const pendingHint = computed(() => pendingActionHint(detail.value?.pendingAction))
  // 仅因审批在途不可编辑：已生效合同去掉在审标记即可走变更，此时编辑按钮置灰并提示
  const editBlockedByPending = computed(
    () =>
      !!detail.value?.pendingAction &&
      contractEditMode({ ...detail.value, pendingAction: null }) !== null
  )
  const renewals = ref<RenewalRecord[]>([])
  // 本合同的归档记录（「档案归档」Tab）
  const archives = ref<ArchiveRecord[]>([])
  // 审批流条数（ApprovalFlow 上报），用于「审批流程」Tab 标题括号数字
  const approvalCount = ref(0)
  const approvalFlowRef = ref<InstanceType<typeof ApprovalFlow>>()

  // 关联招投标项目详情（叠加抽屉）
  const biddingDetailVisible = ref(false)
  const biddingDetailId = ref<number | null>(null)
  function openBiddingDetail(biddingId: number) {
    // 无招投标详情权限时兜底不打开
    if (!hasAuth('bidding:list:detail')) return
    biddingDetailId.value = biddingId
    biddingDetailVisible.value = true
  }

  // 续签/顺延弹窗
  const renewVisible = ref(false)
  const extendVisible = ref(false)
  // 发起入口与 mock 服务端同口径（assertCanRenewFromMock / assertCanExtendMock）
  const isEffective = computed(
    () => !!detail.value && EFFECTIVE_STATUSES.includes(detail.value.status || '')
  )
  // 续签：原合同生效且无在途审批即可发起，同一原合同可多次续签，不限未失效续签合同份数
  const canRenew = computed(() => isEffective.value && !detail.value?.pendingAction)
  // 顺延：生效合同的在途审批（作废/终止/变更/顺延）都挂 pendingAction，无标记即可发起，
  // 审批结束后可再次顺延；在审期间入口置灰并提示
  const canExtend = computed(() => isEffective.value && !detail.value?.pendingAction)
  /** 续签行状态取续签合同的合同状态（9 值），顺延行取审批结果（3 值） */
  function renewalStatusTag(row: RenewalRecord) {
    // 续签行显示名与列表同口径（扫描件已归档显示为「审批通过」），配色随显示名
    if (row.renewType === '续签')
      return statusTagMap[getContractStatusDisplay(row.status)] || 'info'
    if (row.status === '审批通过') return 'success'
    if (row.status === '已驳回') return 'danger'
    return 'warning'
  }
  // 续签建档/顺延发起都会改合同（在审标记、审批单），连同详情、审批流一起重取
  function onRenewalSuccess() {
    loadDetail()
    approvalFlowRef.value?.reload()
    emit('refresh')
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val && props.contractId) {
        activeTab.value = props.initialTab
        editMode.value = false
        basicInfoExpanded.value = false
        // 换合同打开时先清空归档记录，避免新数据回来前闪现上一份合同的记录
        archives.value = []
        loadDetail()
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  /** 点击保存：触发基本信息子表单提交 */
  async function handleSave() {
    await editRef.value?.submit()
  }

  /** 基本信息编辑保存成功：回到只读态、重新加载详情、通知父级刷新 */
  function handleBasicSaved() {
    editMode.value = false
    loadDetail()
    // 变更审批会新增一张审批单：审批流按 entityId 监听，id 不变不会自动重取
    approvalFlowRef.value?.reload()
    emit('refresh')
  }

  /** 提交审批后：状态已变，重载详情并通知列表 */
  function onApprovalChanged() {
    loadDetail()
    emit('refresh')
  }

  /** 归档记录增删改后：合同归档标记随之回写，重载详情（含归档记录）并通知列表 */
  function onArchiveChanged() {
    loadDetail()
    emit('refresh')
  }

  async function loadDetail() {
    if (!props.contractId) return
    loading.value = true
    try {
      // 闭包内 TS 收窄不住 props，先取出已判空的 id
      const contractId = props.contractId
      const [detailRes, renewalList] = await Promise.all([
        getContractDetail(contractId),
        fetchAllPages((p) => getRenewalList({ contractId, ...p }))
      ])
      detail.value = detailRes.data
      renewals.value = renewalList
      loadArchives(contractId)
    } catch (error: any) {
      ElMessage.error(error.message || '获取合同详情失败')
    } finally {
      loading.value = false
    }
  }

  /** 归档记录单独取：无档案归档权限或取数失败时 Tab 显示为空，不影响合同详情本身 */
  async function loadArchives(contractId: number) {
    try {
      const list = await fetchAllPages((p) => getArchiveList({ contractId, ...p }))
      // 取数期间已切到其他合同时丢弃旧响应，避免 Tab 串显上一份合同的归档记录
      if (props.contractId === contractId) archives.value = list
    } catch {
      if (props.contractId === contractId) archives.value = []
    }
  }
</script>

<style lang="scss" scoped>
  // 布局（信息区限高滚动 + Tab 区占满）由全局 .detail-split 提供，此处只留业务样式
  .detail-wrap {
    .tab-header {
      display: flex;
      gap: 8px;
      justify-content: flex-end;
      margin-bottom: 12px;
    }
  }

  .detail-split--expanded {
    .detail-split__info {
      flex: 1;
      min-height: 0;
      max-height: none;
    }
  }
</style>
