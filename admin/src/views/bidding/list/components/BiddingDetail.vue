<!-- 招投标项目详情抽屉：顶部项目信息块 + 按模块分标签展示（招标文件/标书管理/开标结果/开标复盘/投标费用） -->
<template>
  <ElDrawer class="crm-detail-drawer" v-model="visible" title="招投标项目详情" size="1600px">
    <div
      v-loading="loading"
      class="detail-wrap detail-split"
      :class="{ 'detail-split--expanded': basicInfoExpanded }"
    >
      <template v-if="detail">
        <!-- 信息区：限高内部滚动，避免字段多时把下方 Tab 顶出可视区（基线见 app.scss 的 .detail-split） -->
        <div class="detail-split__info">
          <!-- 项目信息：顶部独立信息块 -->
          <DetailSection title="项目信息">
            <template #tag>
              <ElTag
                v-if="!editMode && detail.bidResult"
                :type="statusTagMap[detail.bidResult]?.tagType"
                size="small"
                disable-transitions
              >
                {{ detail.bidResult }}
              </ElTag>
              <!-- 项目状态（立项审批） -->
              <ApprovalStatusBadge
                v-if="!editMode && detail.approvalStatus"
                :status="isVoided ? '项目作废' : detail.approvalStatus"
              />
            </template>
            <!-- 只读态显示编辑/操作日志（日志入口统一排在最后），编辑态显示保存/取消 -->
            <template #actions>
              <ElButton link type="primary" @click="basicInfoExpanded = !basicInfoExpanded">{{
                basicInfoExpanded ? '收起' : '展开'
              }}</ElButton>
              <!-- D81：凭质疑审核人 / 措施负责人身份查看时只读，收掉编辑、提交审批、作废、操作日志 -->
              <template v-if="!editMode && !handlerOnly">
                <!-- 作废项目为归档只读视图：收掉编辑入口，恢复后才能继续维护 -->
                <!-- 立项审批在途（已提交/审批中）锁定项目信息，审批完成前收掉编辑入口 -->
                <span v-if="!isVoided && initLocked" class="init-lock-hint"
                  >立项审批中，项目信息不可编辑</span
                >
                <ElButton
                  v-if="!props.workbenchReadonly && !isVoided && !initLocked && canEdit"
                  link
                  type="primary"
                  @click="editMode = true"
                  >编辑</ElButton
                >
                <!-- 提交审批：草稿或已驳回可（重新）发起立项审批 -->
                <ElButton
                  v-if="!props.workbenchReadonly && canSubmitInit && canSubmit"
                  link
                  type="primary"
                  :loading="submittingInit"
                  @click="handleSubmitInit"
                  >提交审批</ElButton
                >
                <ElButton
                  v-if="
                    !props.workbenchReadonly &&
                    !isVoided &&
                    !initLocked &&
                    detail?.approvalStatus !== '已驳回' &&
                    canVoidProject
                  "
                  link
                  type="danger"
                  :loading="voidingProject"
                  @click="handleVoidProject"
                  >项目作废</ElButton
                >
                <AuditLogButton v-if="canLog" entity-type="bidding" :entity-id="biddingId" />
              </template>
              <template v-else-if="editMode && !props.workbenchReadonly">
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
              presentation="summary"
              v-else
              menu="bidding"
              sub-page="bidding_detail"
              sub-module="basic_info"
              :entity="detail || {}"
              :column="3"
              :tail-codes="DETAIL_TAIL_CODES"
              linkage
            >
              <!-- 派生/关联字段(顺序由编排决定，插槽仅提供渲染) -->
              <template #detail:ownerId="{ entity }">{{ entity.ownerName || '-' }}</template>
              <template #detail:deliveryOwnerId="{ entity }">
                {{ entity.deliveryOwnerName || '-' }}
              </template>
              <template #detail:customerId="{ entity }">{{ entity.customerName || '-' }}</template>
              <!-- 所属地区：省市数组显示为「省/市」 -->
              <template #detail:region="{ entity }">{{ formatRegionText(entity.region) }}</template>
              <template #detail:contractId="{ entity }">{{
                entity.contractId ? contractName || `合同#${entity.contractId}` : '-'
              }}</template>
              <!-- 原合同：续标凭据。名称取立项时快照、编号按 id 反查派生，可点击跳合同列表 -->
              <!-- 原合同名称：可点击打开该合同的详情（编号单独一项，见下） -->
              <template #detail:originalContractId="{ entity }">
                <ElButton
                  v-if="entity.originalContractId && canViewContract"
                  link
                  type="primary"
                  @click="handleViewOriginalContract"
                >
                  {{ entity.originalContractName || `合同#${entity.originalContractId}` }}
                </ElButton>
                <!-- 无合同详情权限时降级为纯文本 -->
                <span v-else-if="entity.originalContractId">{{
                  entity.originalContractName || `合同#${entity.originalContractId}`
                }}</span>
                <span v-else>-</span>
              </template>
              <!-- 中标合同：签订收入合同时关联本项目后反写回来的名称/编号（仅已中标项目有值）。
                 名称可点击打开该合同（编号由引擎按编排渲染，无需插槽） -->
              <template #detail:winContractId="{ entity }">
                <!-- 一个项目可关联多份收入合同：逐份列出，点击打开对应合同 -->
                <div v-if="entity.winContracts?.length" class="win-contracts">
                  <template v-for="c in entity.winContracts as WinContract[]" :key="c.id">
                    <ElButton
                      v-if="canViewContract"
                      link
                      type="primary"
                      @click="handleViewWinContract(c.id)"
                    >
                      {{ c.name || `合同#${c.id}` }}
                    </ElButton>
                    <!-- 无合同详情权限时降级为纯文本 -->
                    <span v-else>{{ c.name || `合同#${c.id}` }}</span>
                  </template>
                </div>
                <span v-else>-</span>
              </template>
              <!-- 附件：多文件列表，可预览/下载 -->
              <template #detail:attachments="{ entity }">
                <AttachmentListView :model-value="entity.attachments" />
              </template>
              <!-- 系统/流程字段(立项方式/时间/废标原因)，不参与编排；排在公告信息/附件之前。
                 项目编号、负责人工号/部门已进编排（编辑表单 hiddenCodes 屏掉），与名称/负责人成对展示 -->
              <template #append>
                <ElDescriptionsItem label="投标结果">{{
                  detail.bidResult || '—'
                }}</ElDescriptionsItem>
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
                <ElDescriptionsItem label="创建方式">{{
                  detail?.createMode || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="创建时间">{{
                  detail?.createTime || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="更新时间">{{
                  detail?.updateTime || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem v-if="isVoidBidStatus" label="流标/废标原因" :span="2">{{
                  detail?.failReason || '-'
                }}</ElDescriptionsItem>
              </template>
            </DynamicDetail>
          </DetailSection>
        </div>

        <!-- 关联模块选项卡：固定常驻在信息区下方 -->
        <ElTabs v-if="!basicInfoExpanded" v-model="activeTab" class="detail-split__tabs">
          <!-- D81：凭质疑审核人 / 措施负责人身份查看时只渲染开标复盘页签，其余页签不渲染、不请求 -->
          <ElTabPane v-if="!handlerOnly" :label="`成本测算 (${costCount})`" name="cost">
            <CostEstimationTab
              ref="costTabRef"
              :key="biddingId ?? 'empty'"
              :bidding-id="biddingId"
              :readonly="costReadonly"
              :hide-log="!canLog"
              @count-change="costCount = $event"
              @updated="handleUpdated"
              @view-approval="viewCostApproval"
            />
          </ElTabPane>
          <!-- 招标文件 -->
          <ElTabPane v-if="!handlerOnly" :label="`招标文件 (${documentCount})`" name="document">
            <DocumentTab
              ref="documentTabRef"
              :bidding-id="biddingId"
              :readonly="documentReadonly"
              @count-change="documentCount = $event"
              @bidding-updated="handleUpdated"
            >
              <!-- 操作日志按钮注入子组件区块头右侧，与上传按钮同行 -->
              <template #header-extra>
                <AuditLogButton
                  v-if="canLog"
                  entity-type="biddingDocument"
                  :entity-id="biddingId"
                />
              </template>
            </DocumentTab>
          </ElTabPane>

          <!-- 标书管理：标书上传与制作信息（原「投标文件」已合并至此） -->
          <ElTabPane
            v-if="!handlerOnly"
            :label="`标书管理 (${bidDocumentCount})`"
            name="bidDocument"
          >
            <BidDocumentTab
              ref="bidDocumentTabRef"
              :bidding-id="biddingId"
              :preset-bidding="presetBidding"
              :readonly="bidDocReadonly"
              :hide-log="!canLog"
              @count-change="bidDocumentCount = $event"
              @void-changed="handleUpdated"
            />
          </ElTabPane>

          <!-- 开标结果 -->
          <ElTabPane v-if="!handlerOnly" :label="`开标结果 (${resultDisplayCount})`" name="result">
            <!-- 结果录入区：一项目可登记多条结果（按中标标段区分），已有结果后仍可继续登记 -->
            <div class="block-header">
              <span class="block-title">结果登记</span>
              <div class="block-ops">
                <ElButton
                  v-if="canRegister && !isVoided && canResult"
                  link
                  type="primary"
                  @click="openResultForm(null)"
                >
                  登记结果
                </ElButton>
                <AuditLogButton v-if="canLog" entity-type="biddingResult" :entity-id="biddingId" />
              </div>
            </div>
            <template v-if="openResults.length && detail">
              <ResultItemDetail
                v-for="(item, index) in openResults"
                :key="item.id"
                :bidding="detail"
                :item="item"
                :index="index + 1"
              >
                <template #ops>
                  <!-- 本条作废审批中或已作废：收起编辑与作废，审批在工作台审批中心处理（服务端同样拦截改该条） -->
                  <template
                    v-if="
                      canResult &&
                      !isVoided &&
                      (item.voidStatus || '正常') === '正常' &&
                      item.resultSubmitStatus !== '审批中'
                    "
                  >
                    <ElButton link type="primary" @click="openResultForm(item)">编辑结果</ElButton>
                    <!-- 项目唯一的中标结果且已签有效收入合同时禁止作废（合同以本项目为中标凭据），服务端同样拦截 -->
                    <ElButton
                      link
                      type="danger"
                      :disabled="isVoidLocked(item)"
                      :title="isVoidLocked(item) ? '已签订收入合同，不可作废' : ''"
                      @click="openResultVoid(item)"
                      >作废结果</ElButton
                    >
                  </template>
                </template>
              </ResultItemDetail>
            </template>
            <template v-if="detail">
              <ResultItemDetail
                v-for="(item, index) in pendingNewResultItems"
                :key="`pending-${item.id}`"
                :bidding="detail"
                :item="item"
                :index="openResults.length + index + 1"
              >
                <template #ops>
                  <ElButton
                    v-if="
                      canResult &&
                      !isVoided &&
                      ['已驳回', '已撤回'].includes(item.resultSubmitStatus || '')
                    "
                    link
                    type="primary"
                    @click="openResultForm(item)"
                  >
                    修改并重新提交
                  </ElButton>
                </template>
              </ResultItemDetail>
            </template>
            <ElEmpty
              v-if="!openResults.length && !pendingNewResultItems.length"
              description="暂未登记开标结果"
              :image-size="60"
            />
          </ElTabPane>
          <!-- 竞对信息：独立一级标签，全程可收集，通过"竞对管理"弹窗增删 -->
          <ElTabPane
            v-if="!handlerOnly"
            :label="`竞对信息 (${competitors.length})`"
            name="competitor"
          >
            <div class="block-header">
              <span class="block-title">竞对信息</span>
              <div>
                <ElButton
                  v-if="!competitorReadonly"
                  link
                  type="primary"
                  @click="competitorVisible = true"
                  >竞对管理</ElButton
                >
                <AuditLogButton
                  v-if="canLog"
                  entity-type="biddingCompetitor"
                  :entity-id="biddingId"
                />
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
              :action-width="80"
              empty-text="暂无竞对信息"
            >
              <template #col:voidStatus="{ row }">
                <VoidStatusTag :status="row.voidStatus as string" />
              </template>
              <!-- 行内作废（需审批，在工作台审批中心处理，不提供删除）；作废项目只读不出操作列 -->
              <template v-if="!competitorReadonly" #actions="{ row }">
                <ElButton
                  v-if="row.voidStatus !== '作废审批中' && row.voidStatus !== '已作废'"
                  link
                  type="danger"
                  @click="openVoid('competitor', row)"
                  >作废</ElButton
                >
              </template>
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
              :readonly="reviewReadonly || handlerOnly"
              :allow-handle="(!!props.workbenchReadonly || handlerOnly) && !isVoided"
              @count-change="reviewCount = $event"
              @void-changed="handleUpdated"
              @handled="handleUpdated"
            >
              <!-- 操作日志按钮注入子组件区块头右侧，与登记质疑按钮同行 -->
              <template #header-extra>
                <AuditLogButton
                  v-if="canLog && !handlerOnly"
                  entity-type="biddingReview"
                  :entity-id="biddingId"
                />
              </template>
            </ReviewTab>
          </ElTabPane>

          <!-- 投标费用 -->
          <ElTabPane v-if="!handlerOnly" :label="`投标费用 (${fees.length})`" name="fee">
            <div class="block-header">
              <span class="block-title">费用记录</span>
              <ElButton v-if="!feeReadonly" link type="primary" @click="openFeeApply"
                >申请费用</ElButton
              >
            </div>
            <!-- 列与「投标费用管理」列表同源（投标费用/费用列表列），标签色共用 feeColumnTags；
                 候选列（同实体其它位置补来的字段）与列表默认口径一致，不显示 -->
            <DynamicTable
              menu="bidding"
              sub-page="bidding_fee"
              sub-module="fee_list_column"
              :data="fees as unknown as Record<string, unknown>[]"
              :hidden-codes="feeCandidateCodes"
              :header-tips="FEE_HEADER_TIPS"
              size="small"
              :stripe="false"
              empty-text="暂无费用记录"
              :action-width="260"
              @columns-loaded="onFeeColumnsLoaded"
            >
              <template #col:applyStatus="{ row }">
                <ElTag
                  v-if="row.applyStatus"
                  :type="APPLY_STATUS_TAG[row.applyStatus as string] || 'info'"
                  size="small"
                  disable-transitions
                  >{{ row.applyStatus }}</ElTag
                >
                <span v-else>-</span>
              </template>
              <template #col:payoutStatus="{ row }">
                <ElTag
                  v-if="row.payoutStatus"
                  :type="PAYOUT_STATUS_TAG[row.payoutStatus as string] || 'info'"
                  size="small"
                  disable-transitions
                  >{{ row.payoutStatus }}</ElTag
                >
                <span v-else>-</span>
              </template>
              <template #col:splitType="{ row }">
                <ElTag
                  :type="SPLIT_TYPE_TAG[row.splitType as string] || 'info'"
                  size="small"
                  disable-transitions
                  >{{ row.splitType || '未拆分' }}</ElTag
                >
              </template>
              <!-- 关联费用ID / 费用申请ID：点击打开对应费用详情 -->
              <template #col:relatedFeeCodes="{ row }">
                <template v-if="(row as BiddingFee).relatedFees?.length">
                  <ElButton
                    v-for="r in (row as BiddingFee).relatedFees"
                    :key="r.id"
                    link
                    type="primary"
                    @click="openFeeDetail(r.id)"
                    >{{ r.code }}</ElButton
                  >
                </template>
                <span v-else>-</span>
              </template>
              <template #col:code="{ row }">
                <ElButton link type="primary" @click="openFeeDetail((row as BiddingFee).id)">{{
                  row.code
                }}</ElButton>
              </template>
              <template #col:voidStatus="{ row }">
                <VoidStatusTag :status="row.voidStatus as string" />
              </template>
              <!-- 操作列：费用不提供删除，作废只发起申请（审批在工作台审批中心处理）；作废审批中 / 已作废时写入类操作置灰 -->
              <template #actions="{ row }">
                <!-- 详情恒可看（作废项目/已作废费用也能查审批记录） -->
                <ElButton link type="primary" @click="openFeeDetail((row as BiddingFee).id)"
                  >详情</ElButton
                >
                <!-- 操作项与费用列表共用（提交后表单锁定，作废审批中 / 已作废写入类操作置灰）；作废项目下整列收掉——
                     服务端 assertBiddingEditable 只在提交时拦，留着入口等于让用户白填一遍表单 -->
                <FeeRowActions
                  v-if="!feeReadonly"
                  :row="row as BiddingFee"
                  @edit="editFee"
                  @void-apply="(r: BiddingFee) => openVoid('fee', { ...r })"
                  @extend="openFeeExtension"
                  @overdue="openOverdue"
                  @repay="openRepay"
                  @transfer-cost="openTransfer"
                  @changed="loadFees"
                />
                <AuditLogButton
                  v-if="canLog"
                  entity-type="biddingFee"
                  :entity-id="(row as BiddingFee).id"
                />
              </template>
            </DynamicTable>
          </ElTabPane>

          <!-- 审批流程：独立展示本项目的审批流，为后续接入审批流系统预留 -->
          <ElTabPane v-if="!handlerOnly" :label="`审批流程 (${approvalCount})`" name="approval">
            <!-- 审批只在工作台审批中心处理，详情仅查看审批流程 -->
            <ApprovalFlow
              ref="approvalFlowRef"
              entity-type="bidding"
              :entity-id="detail?.id ?? null"
              hide-handle
              @count-change="approvalCount = $event"
            />
          </ElTabPane>
        </ElTabs>
      </template>
    </div>

    <!-- 投标结果登记/编辑弹窗 -->
    <ResultForm
      v-model:open="resultVisible"
      :bidding-id="biddingId"
      :edit-result="editingResult"
      :quick-created="detail?.createMode === CREATE_MODE_QUICK"
      @success="handleUpdated"
    />
    <!-- 竞对信息管理弹窗：增删多条竞对 -->
    <CompetitorManageDialog
      v-model:open="competitorVisible"
      :bidding-id="biddingId"
      @success="handleUpdated"
    />
    <!-- 作废申请弹窗（开标结果、竞对、费用；审批在工作台审批中心处理） -->
    <VoidApprovalDialog
      v-model="voidDialog.visible"
      :target-type="voidDialog.targetType"
      :target-id="voidDialog.targetId"
      :target-label="voidDialog.targetLabel"
      :hint="voidDialog.hint"
      @success="onVoidSuccess"
    />
    <!-- 费用申请弹窗：锁定当前项目 -->
    <FeeForm
      v-model:open="feeFormVisible"
      :edit-data="currentFee"
      :preset-bidding="presetBidding"
      @success="onFeeSuccess"
    />
    <RepayDialog v-model:open="repayVisible" :fee="repayFee" @success="loadFees" />
    <OverdueFeedbackDrawer v-model:open="overdueVisible" :fee="overdueFee" @success="loadFees" />
    <TransferCostDialog v-model:open="transferVisible" :fee="transferFee" @success="loadFees" />
    <FeeDetailDrawer
      v-model:open="feeDetailVisible"
      :fee-id="feeDetailId"
      :hide-log="!canLog"
      @changed="loadFees"
    />
    <!-- 延期申请对话框 -->
    <ExtensionDialog v-model:open="feeExtensionVisible" :fee="currentFee" @success="onFeeSuccess" />
    <!-- 来源商机详情抽屉：复用商机列表详情组件，展示转化来源商机完整信息 -->
    <OpportunityDetail v-model:open="sourceOppVisible" :opportunity-id="sourceOppId" />
    <!-- 关联收入合同详情抽屉：叠加在招投标项目详情上，关闭后回到当前项目 -->
    <ContractDetail
      v-model:open="winContractVisible"
      :contract-id="winContractId"
      :workbench-readonly="props.workbenchReadonly"
      @refresh="handleUpdated"
    />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch, nextTick } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import {
    getBiddingDetail,
    voidBidding,
    getCompetitorList,
    type Bidding,
    type Competitor,
    type OpenResult
  } from '@/api/bidding'
  import { submitBiddingInitApproval } from '@/api/biddingInitApproval'
  import { getFeeList, type BiddingFee } from '@/api/biddingFee'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { getContractDetail } from '@/api/contract'
  import { DEAD_STATUSES } from '@/config/contractRules'
  import { formatRegionText } from '@/utils/constants/chinaRegion'
  import {
    statusTagMap,
    INIT_LOCKED_STATUSES,
    INIT_SUBMITTABLE_STATUSES,
    isInitApproved,
    CREATE_MODE_QUICK
  } from '../constants'
  import ResultForm from './ResultForm.vue'
  import ResultItemDetail from './ResultItemDetail.vue'
  import CompetitorManageDialog from './CompetitorManageDialog.vue'
  import ReviewTab from './ReviewTab.vue'
  import DocumentTab from './DocumentTab.vue'
  import CostEstimationTab from './CostEstimationTab.vue'
  import VoidApprovalDialog from './VoidApprovalDialog.vue'
  import VoidStatusTag from './VoidStatusTag.vue'
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'
  import BiddingInfoEdit from './BiddingInfoEdit.vue'
  import BidDocumentTab from './BidDocumentTab.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import FeeForm from '@/views/bidding/fee/components/FeeForm.vue'
  import FeeRowActions from '@/views/bidding/fee/components/FeeRowActions.vue'
  import {
    APPLY_STATUS_TAG,
    PAYOUT_STATUS_TAG,
    SPLIT_TYPE_TAG,
    FEE_HEADER_TIPS
  } from '@/views/bidding/fee/feeColumnTags'
  import ExtensionDialog from '@/views/bidding/fee/components/ExtensionDialog.vue'
  import FeeDetailDrawer from '@/views/bidding/fee/components/FeeDetailDrawer.vue'
  import RepayDialog from '@/views/bidding/fee/components/RepayDialog.vue'
  import OverdueFeedbackDrawer from '@/views/bidding/fee/components/OverdueFeedbackDrawer.vue'
  import TransferCostDialog from '@/views/bidding/fee/components/TransferCostDialog.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import ApprovalFlow from '@/components/business/ApprovalFlow/index.vue'
  import OpportunityDetail from '@/views/opportunity/list/components/OpportunityDetail.vue'
  import ContractDetail from '@/views/contract/list/components/ContractDetail.vue'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import { useBiddingDetailPermission } from '../useBiddingDetailPermission'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'BiddingDetail' })

  const props = withDefaults(
    defineProps<{
      open: boolean
      biddingId: number | null
      initialTab?: string
      workbenchReadonly?: boolean
    }>(),
    { initialTab: 'document' }
  )
  const emit = defineEmits<{ 'update:open': [value: boolean]; refresh: [] }>()

  // 跨模块打开合同详情（原合同/中标合同）按合同列表的 detail 权限判定
  const { hasAuth } = useAuth()
  const canViewContract = computed(() => hasAuth('contract:list:detail'))

  /** 详情信息区置尾字段：公告信息/附件整行排在立项方式、时间等系统字段之后，附件恒在最后 */
  const DETAIL_TAIL_CODES = ['announcementInfo', 'attachments']

  const visible = ref(false)
  const basicInfoExpanded = ref(false)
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
  const competitorVisible = ref(false)
  const reviewTabRef = ref<InstanceType<typeof ReviewTab> | null>(null)
  const bidDocumentTabRef = ref<InstanceType<typeof BidDocumentTab> | null>(null)
  const fees = ref<BiddingFee[]>([])
  const feeFormVisible = ref(false)
  const feeExtensionVisible = ref(false)
  const currentFee = ref<BiddingFee | null>(null)
  // 各 Tab 条数（子组件上报），用于 Tab 标题括号数字
  const documentCount = ref(0)
  const bidDocumentCount = ref(0)
  const reviewCount = ref(0)
  // 审批流条数（ApprovalFlow 上报），用于「审批流程」Tab 标题括号数字
  const approvalCount = ref(0)
  const approvalFlowRef = ref<InstanceType<typeof ApprovalFlow> | null>(null)
  // 来源商机详情抽屉可见性 + 当前查看的商机 ID
  const sourceOppVisible = ref(false)
  const sourceOppId = ref<number | null>(null)
  // 关联收入合同详情抽屉：在当前招投标详情上叠加打开
  const winContractVisible = ref(false)
  const winContractId = ref<number | null>(null)

  /** 打开来源商机详情抽屉，展示转化来源商机信息 */
  function openSourceOpportunity() {
    sourceOppId.value = detail.value?.opportunityId ?? null
    sourceOppVisible.value = true
  }

  /** 查看原合同（续标凭据）：复用关联合同的叠开抽屉，关闭后回到当前项目 */
  function handleViewOriginalContract() {
    const id = detail.value?.originalContractId
    // 无合同详情权限时兜底不打开
    if (!id || !canViewContract.value) return
    winContractId.value = id
    winContractVisible.value = true
  }

  /** 关联本项目的一份收入合同（详情「关联收入合同」逐份列出） */
  type WinContract = NonNullable<Bidding['winContracts']>[number]

  function handleViewWinContract(id: number) {
    // 无合同详情权限时兜底不打开
    if (!id || !canViewContract.value) return
    winContractId.value = id
    winContractVisible.value = true
  }

  // 传给费用/复盘弹窗的预设项目，锁定关联项目不可更改
  const presetBidding = computed(() =>
    detail.value ? { id: detail.value.id, name: detail.value.name } : null
  )
  // 立项审批通过后直接登记结果，不再依赖手工切换流程状态。
  const canRegister = computed(
    () => !!detail.value && isInitApproved(detail.value.approvalStatus) && !subReadonly.value
  )
  // 全部开标结果条目（一项目可多条，按中标标段区分）
  const openResults = computed<OpenResult[]>(() => detail.value?.openResults || [])
  // 新增结果尚未通过审批时无正式条目，详情里以快照卡片展示在途状态。
  const pendingNewResultItems = computed<OpenResult[]>(() =>
    (detail.value?.resultSubmitApplications || []).map(
      (application: any) =>
        ({
          id: -Number(application.id),
          biddingId: application.biddingId,
          ...application.snapshot,
          resultStatus: application.snapshot.resultStatus,
          creatorName: application.snapshot.creatorName || application.applicant || '',
          recordTime: application.snapshot.recordTime || application.applyTime || null,
          voidStatus: '正常',
          resultSubmitStatus: application.status,
          resultSubmitReason: application.comment || ''
        }) as OpenResult
    )
  )
  const resultDisplayCount = computed(
    () => openResults.value.length + pendingNewResultItems.value.length
  )
  // 项目作废：归档只读，抽屉内所有写入入口（编辑/登记/上传/新建/申请）一律收掉，
  // 唯一出路是回列表「已作废」Tab 走恢复。服务端 assertBiddingEditable 兜底旁路请求
  const isVoided = computed(() => detail.value?.voided === true)
  // D81：不在数据范围内、凭质疑审核人 / 措施负责人身份查看，只读最小可见
  const handlerOnly = computed(() => detail.value?.handlerOnlyAccess === true)
  const isVoidBidStatus = computed(() =>
    ['已流标', '已废标'].includes(detail.value?.bidResult ?? '')
  )
  // 已签有效收入合同（作废/终止的合同不算）：与服务端结果作废、改判拦截同口径
  const hasLiveWinContract = computed(() =>
    (detail.value?.winContracts || []).some((c) => !DEAD_STATUSES.includes(c.status || ''))
  )
  // 不可作废：项目唯一的中标结果且已签有效收入合同（与服务端 isLastWinItem + hasLiveWinContract 同口径）
  function isVoidLocked(item: OpenResult) {
    if (item.resultStatus !== '已中标' || !hasLiveWinContract.value) return false
    // 已作废条目不再计入中标凭据
    return (
      openResults.value.filter((r) => r.resultStatus === '已中标' && r.voidStatus !== '已作废')
        .length === 1
    )
  }

  // 结果登记/编辑抽屉：传条目为编辑该条，传 null 为新增一条
  const editingResult = ref<OpenResult | null>(null)
  function openResultForm(item: OpenResult | null) {
    if (item?.id != null && item.id < 0) {
      editingResult.value = { ...item, id: undefined } as unknown as OpenResult
    } else if (item?.resultSubmitSnapshot) {
      const snapshot = item.resultSubmitSnapshot
      editingResult.value = {
        ...item,
        ...snapshot,
        id: item.id,
        resultStatus: snapshot.resultStatus,
        remark: snapshot.remark ?? snapshot.resultRemark ?? item.remark,
        failReason: snapshot.resultRemark ?? item.failReason
      } as OpenResult
    } else {
      editingResult.value = item
    }
    resultVisible.value = true
  }

  // 立项审批在途：锁定项目信息（服务端 assertInitEditable 兜底旁路请求）
  const initLocked = computed(() =>
    INIT_LOCKED_STATUSES.includes(detail.value?.approvalStatus || '')
  )
  // 子区块只读：与基本信息编辑同口径，作废或立项审批在途时收掉各子区块写入入口
  const subReadonly = computed(() => props.workbenchReadonly || isVoided.value || initLocked.value)
  // 按钮权限：各入口打开的详情统一按 bidding:list:* 判定，子页签在 subReadonly 上叠加页签授权
  const {
    canEdit,
    canSubmit,
    canVoidProject,
    canLog,
    canResult,
    costReadonly,
    documentReadonly,
    bidDocReadonly,
    competitorReadonly,
    reviewReadonly,
    feeReadonly
  } = useBiddingDetailPermission(subReadonly)
  const costCount = ref(0)
  const costTabRef = ref<InstanceType<typeof CostEstimationTab>>()
  // 草稿/已驳回可（重新）提交立项审批
  const canSubmitInit = computed(
    () => !isVoided.value && INIT_SUBMITTABLE_STATUSES.includes(detail.value?.approvalStatus || '')
  )
  const submittingInit = ref(false)
  const voidingProject = ref(false)

  /** 作废项目并刷新详情与列表，原投标结果由服务端保留。 */
  async function handleVoidProject() {
    if (!detail.value || subReadonly.value || !canVoidProject.value || voidingProject.value) return
    const project = detail.value
    try {
      await ElMessageBox.confirm(
        `确认作废项目「${project.name}」？作废后项目将归档只读。`,
        '项目作废',
        {
          type: 'warning',
          confirmButtonText: '确认作废',
          cancelButtonText: '取消'
        }
      )
    } catch {
      return
    }
    try {
      voidingProject.value = true
      await voidBidding(project.id)
      ElMessage.success('项目已作废')
      await loadDetail()
      emit('refresh')
    } catch (error: any) {
      ElMessage.error(error.message || '项目作废失败')
    } finally {
      voidingProject.value = false
    }
  }

  /** 提交立项审批：服务端按提交口径校验必填，缺项时报错提示补全 */
  async function handleSubmitInit() {
    if (!detail.value || !canSubmit.value) return
    try {
      await ElMessageBox.confirm(
        `确认提交项目「${detail.value.name}」的立项审批？审批完成前项目信息不可编辑。`,
        '提交立项审批',
        { type: 'warning', confirmButtonText: '确认提交', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    submittingInit.value = true
    try {
      await submitBiddingInitApproval(detail.value.id)
      ElMessage.success('已提交立项审批')
      handleUpdated()
      approvalFlowRef.value?.reload()
    } catch (error: any) {
      ElMessage.error(error.message || '提交立项审批失败')
    } finally {
      submittingInit.value = false
    }
  }

  // 费用页签候选列：与费用列表默认口径一致，不显示
  const feeCandidateCodes = ref<string[]>([])
  function onFeeColumnsLoaded(_columns: unknown, candidateCodes: string[]) {
    feeCandidateCodes.value = candidateCodes
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val && props.biddingId) {
        activeTab.value = props.initialTab || 'document'
        editMode.value = false
        basicInfoExpanded.value = false
        // 抽屉复用时先清空旧详情：ElTabs 在 v-if="detail" 内，子页签等新详情（含 handlerOnly）回来再挂载，
        // 避免范围外项目的子页签按旧标记先发请求
        detail.value = null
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
      // 旧请求晚返回时丢弃，避免覆盖已切换项目的新详情（两侧统一转 number 比对）
      if (Number(detailRes.data?.id) !== Number(props.biddingId)) return
      detail.value = detailRes.data
      // D81：只读最小可见时只留开标复盘页签，其余关联数据不请求
      if (handlerOnly.value) {
        activeTab.value = 'review'
        contractName.value = ''
        competitors.value = []
        fees.value = []
        if (props.biddingId === lastLoadedId) reviewTabRef.value?.reload()
        lastLoadedId = props.biddingId
        return
      }
      loadContractName()
      loadCompetitors()
      // DocumentTab/ReviewTab/BidDocumentTab 内部已监听 biddingId 自动加载，仅重开同一项目时主动刷新
      if (props.biddingId === lastLoadedId) {
        costTabRef.value?.reload()
        reviewTabRef.value?.reload()
        documentTabRef.value?.reload()
        bidDocumentTabRef.value?.reload()
        // 招标文件作废等会新增审批流，同一项目重载时一并刷新
        approvalFlowRef.value?.reload()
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

  // 加载本项目关联的投标费用记录。
  // 按 biddingId 精确取，不用项目名称——名称是模糊匹配，会把「XX项目二期」的费用
  // 也列进「XX项目」，行上的编辑/删除就打到别的项目记录上了
  async function loadFees() {
    if (!detail.value) return
    try {
      const biddingId = detail.value.id
      fees.value = await fetchAllPages((p) => getFeeList({ biddingId, ...p }))
    } catch {
      fees.value = []
    }
  }

  function handleUpdated() {
    loadDetail()
    emit('refresh')
  }

  /** 从测算版本直接定位对应审批单，保留该版本的流程与意见。 */
  async function viewCostApproval(requestId: number) {
    activeTab.value = 'approval'
    await nextTick()
    await approvalFlowRef.value?.selectSource('成本测算审批', requestId)
  }

  /** 点击保存：触发基本信息子表单提交 */
  async function handleSave() {
    if (!canEdit.value) return
    await editRef.value?.submit()
  }

  /** 基本信息编辑保存成功：回到只读态、重新加载详情、通知父级刷新 */
  function handleBasicSaved() {
    editMode.value = false
    loadDetail()
    emit('refresh')
  }

  /**
   * 申请费用：先清掉上一次选中的记录再打开表单
   *
   * 必须显式清空——编辑后点取消不会走 onFeeSuccess，currentFee 会一直留着上一条，
   * 此时点「申请费用」会被 FeeForm 当成编辑态（它按 editData 是否为空判断）
   */
  function openFeeApply() {
    currentFee.value = null
    feeFormVisible.value = true
  }

  /** 编辑费用：打开费用表单，传入当前选中记录 */
  function editFee(row: BiddingFee) {
    currentFee.value = row
    feeFormVisible.value = true
  }

  // 作废弹窗（开标结果 / 竞对 / 费用共用；招标文件、标书、复盘在各自子组件内自管）
  type DetailVoidType = 'result' | 'competitor' | 'fee'
  const voidDialog = reactive({
    visible: false,
    targetType: 'result' as DetailVoidType,
    targetId: null as number | null,
    targetLabel: '',
    hint: ''
  })

  /** 竞对/费用作废对象的描述文案（取行数据） */
  function voidLabelOf(type: DetailVoidType, row?: Record<string, unknown>) {
    if (type === 'fee') return `${row?.feeType}费用「${row?.code || row?.id}」`
    return `竞对「${row?.company}」`
  }

  /** 打开竞对/费用作废申请弹窗 */
  function openVoid(type: Exclude<DetailVoidType, 'result'>, row?: Record<string, unknown>) {
    if (!detail.value) return
    Object.assign(voidDialog, {
      visible: true,
      targetType: type,
      targetId: row?.id as number,
      targetLabel: voidLabelOf(type, row),
      hint: ''
    })
  }

  /** 打开单条开标结果的作废申请弹窗（按结果条目 id 定位，与服务端 openResultLabel 同文案） */
  function openResultVoid(item: OpenResult) {
    Object.assign(voidDialog, {
      visible: true,
      targetType: 'result',
      targetId: item.id,
      targetLabel: item.winSection
        ? `开标结果「${item.winSection}·${item.resultStatus}」`
        : `开标结果「${item.resultStatus}」`,
      hint: '作废通过后该条结果保留并显示已作废，不再计入投标结果，投标结果按其余结果重新计算；全部作废后投标结果为空，可重新登记'
    })
  }

  /** 作废申请提交后：条目转为作废审批中并新增审批流程，故整体重拉详情（含竞对、费用与审批流程） */
  function onVoidSuccess() {
    handleUpdated()
  }

  /** 延期申请（操作菜单末项，保证金类）：打开延期抽屉，传入当前选中费用 */
  function openFeeExtension(row: BiddingFee) {
    currentFee.value = row
    feeExtensionVisible.value = true
  }

  // 费用转项目成本（招标文件费 / 履约保证金 / 招标代理费）
  const transferVisible = ref(false)
  const transferFee = ref<BiddingFee | null>(null)
  function openTransfer(row: BiddingFee) {
    transferFee.value = row
    transferVisible.value = true
  }

  // 投标还款申请（四种费用都可申请）
  const repayVisible = ref(false)
  const repayFee = ref<BiddingFee | null>(null)
  function openRepay(row: BiddingFee) {
    repayFee.value = row
    repayVisible.value = true
  }

  // 超期反馈（保证金类超期未还）
  const overdueVisible = ref(false)
  const overdueFee = ref<BiddingFee | null>(null)
  function openOverdue(row: BiddingFee) {
    overdueFee.value = row
    overdueVisible.value = true
  }

  // 费用详情（只读 + 审批流程）
  const feeDetailVisible = ref(false)
  const feeDetailId = ref<number | null>(null)
  function openFeeDetail(id: number) {
    feeDetailId.value = id
    feeDetailVisible.value = true
  }

  /** 费用表单操作完成：刷新费用列表 */
  function onFeeSuccess() {
    currentFee.value = null
    loadFees()
  }
</script>

<style lang="scss" scoped>
  // 布局（信息区限高滚动 + Tab 区占满）由全局 .detail-split 提供，此处只留业务样式
  .detail-split--expanded .detail-split__info {
    flex: 1;
    min-height: 0;
    max-height: none;
  }

  // 关联收入合同（可多份）：逐份链接换行排列，链接按钮自带的左外边距会让第二份起错位，去掉
  .win-contracts {
    display: flex;
    flex-direction: column;
    align-items: flex-start;

    :deep(.el-button + .el-button) {
      margin-left: 0;
    }
  }

  .detail-wrap {
    // 立项审批在途时替代编辑按钮的提示文字
    .init-lock-hint {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }

    // 结果登记/复盘/费用等区块头部：标题 + 右侧操作按钮
    .block-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;

      .block-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }

      // 区块头右侧：是否作废标签与按钮同行留间距
      .block-ops {
        display: inline-flex;
        gap: 8px;
        align-items: center;
      }
    }

    // 投标结果标签内的子区块（归因、竞对）之间留间距
    .sub-block {
      margin-top: 20px;

      .sub-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 8px;

        .sub-title {
          font-weight: 600;
          color: var(--el-text-color-regular);
        }

        // 竞对信息区块头右侧的操作日志/竞对管理按钮组
        .sub-header-actions {
          display: flex;
          gap: 12px;
          align-items: center;
        }
      }
    }
  }
</style>
