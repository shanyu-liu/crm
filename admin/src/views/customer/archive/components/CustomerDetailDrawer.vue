<!-- 客户详情抽屉：基本信息 + 关联商机/合同/拜访/下级客户 选项卡聚合展示 -->
<template>
  <ElDrawer
    v-model="visible"
    title="客户详情"
    size="1600px"
    class="customer-detail-drawer crm-detail-drawer"
  >
    <div
      class="detail-body detail-split"
      :class="{ 'detail-split--expanded': basicInfoExpanded }"
      v-loading="loading"
    >
      <!-- 信息区：三个信息块共用一个限高滚动容器，避免把下方 Tab 顶出可视区
           （基线见 app.scss 的 .detail-split） -->
      <div class="detail-split__info">
        <!-- 基本信息 -->
        <DetailSection title="基本信息">
          <!-- 只读态显示编辑/操作日志（日志入口统一排在最后），编辑态显示保存/取消 -->
          <template #actions>
            <ElButton link type="primary" @click="basicInfoExpanded = !basicInfoExpanded">{{
              basicInfoExpanded ? '收起' : '展开'
            }}</ElButton>
            <template v-if="!editMode">
              <!-- 审批中（新增或变更）锁定编辑，避免同一记录叠两张申请 -->
              <ElButton
                v-if="customer && !props.workbenchReadonly && canCustomer('edit')"
                link
                type="primary"
                :disabled="isApprovalLocked(customer)"
                @click="editMode = true"
                >编辑</ElButton
              >
              <AuditLogButton
                v-if="customer && canCustomer('audit-log')"
                entity-type="customer"
                :entity-id="customer?.id ?? null"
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
          <CustomerInfoEdit
            v-if="editMode && customer && !props.workbenchReadonly"
            ref="editRef"
            :edit-data="customer"
            @success="handleSaved"
          />
          <!-- 只读详情：配置驱动，读 basic_info 编排配置，与编辑表单/编排预览同源 -->
          <DynamicDetail
            presentation="summary"
            v-else-if="customer"
            menu="customer"
            sub-page="customer_detail"
            sub-module="basic_info"
            :entity="customer"
            :column="3"
            :label-width="CUSTOMER_LABEL_WIDTH"
            :tag-maps="detailTagMaps"
            :value-maps="detailValueMaps"
          >
            <!-- 地址/关联对象等不规则字段走插槽逃生舱，显示对应名称文案 -->
            <template #detail:approvalStatus><ApprovalStatusTag :record="customer" /></template>
            <template #detail:region="{ entity }">{{ regionOf(entity) || '-' }}</template>
            <template #detail:departmentId="{ entity }">{{
              entity.departmentName || '-'
            }}</template>
            <template #detail:ownerId="{ entity }">{{ entity.ownerName || '-' }}</template>
            <template #detail:assignees="{ entity }">
              <span v-if="!entity.assignees?.length">-</span>
              <span v-else class="assignee-detail-list">
                <span
                  v-for="(assignee, index) in entity.assignees"
                  :key="`${assignee.type}:${assignee.id}`"
                >
                  <span
                    >{{ assignee.name || assignee.id
                    }}{{ assignee.type === 'dept' ? '（部门）' : '' }}</span
                  >
                  <ElTag v-if="assignee.isExpectedOwner" type="warning" size="small"
                    >本应归属人</ElTag
                  >
                  <span v-if="index < entity.assignees.length - 1">、</span>
                </span>
              </span>
            </template>
            <template #detail:deliveryOwnerIds="{ entity }">{{
              entity.deliveryOwnerNames || '-'
            }}</template>
            <template #detail:parentId="{ entity }">{{ entity.parentName || '-' }}</template>
            <!-- 系统字段(不参与编排)固定尾插 -->
            <template #append>
              <ElDescriptionsItem label="客户编号">{{ customer.code }}</ElDescriptionsItem>
              <!-- 上级客户编号：与编排区的上级客户成对，按 parentId 反查客户档案 code 派生。
                 同 code 一样是只读派生值故走 #append——basic_info 位置与编辑表单共用，
                 加进编排会在表单里多出不可编辑却可见的字段 -->
              <ElDescriptionsItem label="上级客户编号">{{
                customer.parentCode || '-'
              }}</ElDescriptionsItem>
              <!-- 部门编码：按所属部门反查档案编码派生 -->
              <ElDescriptionsItem label="部门编码">{{
                customer.departmentCode || '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="创建时间">{{
                customer.createTime || '-'
              }}</ElDescriptionsItem>
              <ElDescriptionsItem label="更新时间">{{
                customer.updateTime || '-'
              }}</ElDescriptionsItem>
            </template>
          </DynamicDetail>
          <ElEmpty v-else description="暂无客户数据" />
        </DetailSection>
        <!-- 非国企补充信息：所属类别≠国企 的客户才有该区块，字段与顺序由 non_soe_info 编排决定。
           区块内子字段（附件/原因/举例）按同位置联动规则显隐，与编辑表单一致；可见未填的显示 '-' -->
        <!-- 展开态只隐藏下方 Tab，信息区三块照常显示（展开是为了看全信息，不是只看基本信息） -->
        <DetailSection v-if="isNonSoe && !editMode" title="非国企补充信息">
          <DynamicDetail
            presentation="summary"
            menu="customer"
            sub-page="customer_detail"
            sub-module="non_soe_info"
            :entity="customer"
            :column="3"
            :label-width="CUSTOMER_LABEL_WIDTH"
            linkage
          >
            <!-- 无欠税证明附件为标签列表，走插槽逃生舱 -->
            <template #detail:taxClearanceFiles="{ entity }">
              <AttachmentListView :model-value="entity.taxClearanceFiles" />
            </template>
          </DynamicDetail>
        </DetailSection>
        <!-- 客户需求信息：配置驱动，字段与顺序由「客户详情/客户需求信息」编排决定；空值显示「-」 -->
        <DetailSection v-if="customer && !editMode" title="客户需求信息">
          <DynamicDetail
            presentation="summary"
            menu="customer"
            sub-page="customer_detail"
            sub-module="demand_info"
            :entity="customer"
            :column="1"
            :label-width="CUSTOMER_LABEL_WIDTH"
          >
            <!-- 附件为标签列表，走插槽逃生舱 -->
            <template #detail:attachments="{ entity }">
              <AttachmentListView :model-value="entity.attachments" />
            </template>
          </DynamicDetail>
        </DetailSection>
      </div>
      <!-- 关联业务选项卡：固定常驻在信息区下方 -->
      <ElTabs v-if="!basicInfoExpanded" v-model="activeTab" class="detail-split__tabs">
        <ElTabPane :label="`关联线索 (${relations.clues.length})`" name="clue">
          <!-- 列配置驱动：列(ID/名称/地区/来源/创建时间/状态)在「页面字段编排 / 关联线索列表」维护，
                 状态列为分配状态，tag 配色经 clueAssignStatusMap 注入；名称列走插槽渲染为可点击链接 -->
          <DynamicTable
            menu="customer"
            sub-page="customer_detail"
            sub-module="rel_clue"
            :data="relations.clues"
            empty-text="暂无关联线索"
            :tag-maps="{ assignStatus: clueAssignStatusMap }"
          >
            <!-- 名称列：点击跳转线索列表并自动打开对应线索详情 -->
            <template #col:name="{ row }">
              <ElButton link type="primary" @click="openNested('clue', row.id)">{{
                row.name
              }}</ElButton>
            </template>
            <!-- 负责人列显示对应客户经理姓名，而不是原始用户 ID -->
            <template #col:ownerId="{ row }">
              {{ row.ownerName || row.managerName || row.owner?.name || '-' }}
            </template>
            <template #col:ownerName="{ row }">
              {{ row.ownerName || row.managerName || row.owner?.name || '-' }}
            </template>
          </DynamicTable>
        </ElTabPane>

        <ElTabPane :label="`关联商机 (${relations.opportunities.length})`" name="opportunity">
          <!-- 列配置驱动：列(ID/名称/地区/来源/创建时间/状态)在「页面字段编排 / 关联商机列表」维护，
                 状态列 tag 配色沿用全站 stageTagMap 经 tag-maps 注入；名称列走插槽渲染为可点击链接 -->
          <DynamicTable
            menu="customer"
            sub-page="customer_detail"
            sub-module="rel_opportunity"
            :data="relations.opportunities"
            empty-text="暂无关联商机"
            :tag-maps="{ stage: stageTagMap }"
          >
            <!-- 名称列：点击跳转商机列表并自动打开对应商机详情 -->
            <template #col:name="{ row }">
              <ElButton link type="primary" @click="openNested('opportunity', row.id)">{{
                row.name
              }}</ElButton>
            </template>
          </DynamicTable>
        </ElTabPane>

        <ElTabPane :label="`拜访记录 (${relations.visits.length})`" name="visit">
          <!-- 拜访列表 + 新增拜访（表单与拜访记录菜单同一组件，客户预置为当前客户） -->
          <CustomerVisitTab
            :customer-id="customer?.id ?? null"
            :visits="relations.visits"
            :readonly="props.workbenchReadonly"
            @refresh="handleVisitChanged"
          />
        </ElTabPane>

        <ElTabPane :label="`合同 (${relations.contracts.length})`" name="contract">
          <!-- 列配置驱动：列在「页面字段编排 / 关联合同列表」维护，合同名称列可点击跳合同详情 -->
          <DynamicTable
            menu="customer"
            sub-page="customer_detail"
            sub-module="rel_contract"
            :data="relations.contracts"
            empty-text="暂无合同"
          >
            <!-- 合同名称列：点击跳转合同列表并自动打开对应合同详情 -->
            <template #col:name="{ row }">
              <ElButton
                v-if="hasAuth('contract:list:detail')"
                link
                type="primary"
                @click="openNested('contract', row.id)"
                >{{ row.name }}</ElButton
              >
              <!-- 无合同详情权限时降级为纯文本 -->
              <span v-else>{{ row.name }}</span>
            </template>
            <!-- 合同状态列：与合同列表同口径（扫描件已归档显示为审批通过，配色一致，后附在审标记） -->
            <template #col:status="{ row }">
              <div class="contract-status-tags">
                <ElTag
                  :type="contractStatusTagMap[getContractStatusDisplay(row.status)]"
                  :style="contractStatusTagStyle(row.status)"
                  size="small"
                  disable-transitions
                  >{{ getContractStatusDisplay(row.status) }}</ElTag
                >
                <ApprovalStatusBadge v-if="row.pendingAction" :status="row.pendingAction" />
              </div>
            </template>
            <!-- 归档状态列：与合同列表同口径，扫描件/原件归档各一个标签，都没有时显示「未归档」 -->
            <template #col:archiveStatus="{ row }">
              <div class="contract-status-tags">
                <ElTag
                  v-for="label in getContractArchiveLabels(row)"
                  :key="label"
                  type="success"
                  size="small"
                  disable-transitions
                >
                  {{ label }}
                </ElTag>
                <ElTag
                  v-if="!getContractArchiveLabels(row).length"
                  type="info"
                  size="small"
                  disable-transitions
                >
                  未归档
                </ElTag>
              </div>
            </template>
          </DynamicTable>
        </ElTabPane>

        <ElTabPane :label="`关联招投标 (${relations.biddings.length})`" name="bidding">
          <!-- 列配置驱动：列在「页面字段编排 / 关联招投标列表」维护，按项目所属客户匹配；
                 投标结果配色沿用招投标列表，项目名称列可点击跳招投标详情 -->
          <DynamicTable
            menu="customer"
            sub-page="customer_detail"
            sub-module="rel_bidding"
            :data="relations.biddings"
            empty-text="暂无关联招投标项目"
            :tag-maps="{ bidResult: biddingStatusTagMap }"
          >
            <!-- 项目状态：立项审批状态，作废显示「项目作废」（与招投标列表同口径） -->
            <template #col:approvalStatus="{ row }">
              <ApprovalStatusBadge
                v-if="row.voided || row.approvalStatus"
                :status="row.voided ? VOIDED_STATUS_LABEL : row.approvalStatus"
              />
              <span v-else>—</span>
            </template>
            <template #col:bidResult="{ row }">
              <ElTag
                v-if="row.bidResult"
                :type="biddingStatusTagMap[row.bidResult]?.tagType"
                size="small"
              >
                {{ row.bidResult }}
              </ElTag>
              <span v-else>—</span>
            </template>
            <!-- 项目名称列：点击跳转招投标列表并自动打开对应项目详情 -->
            <template #col:name="{ row }">
              <ElButton
                v-if="hasAuth('bidding:list:detail')"
                link
                type="primary"
                @click="openNested('bidding', row.id)"
                >{{ row.name }}</ElButton
              >
              <!-- 无招投标详情权限时降级为纯文本 -->
              <span v-else>{{ row.name }}</span>
            </template>
          </DynamicTable>
        </ElTabPane>

        <ElTabPane :label="`关键人信息 (${keyPersonCount})`" name="keyPerson">
          <!-- key 绑 dataVersion：就地审批通过后重挂载以刷新审批状态 -->
          <KeyPersonTab
            :key="`kp-${dataVersion}`"
            :customer-id="customer?.id ?? null"
            :readonly="props.workbenchReadonly"
            @count-change="keyPersonCount = $event"
            @submitted="flowRef?.reload()"
          />
        </ElTabPane>

        <!-- 上下级客户：向上的挂靠链路（由近到远，只含自身链路）+ 直接下级，同表按「关系」列区分 -->
        <ElTabPane :label="`上下级客户 (${hierarchyCustomers.length})`" name="hierarchy">
          <!-- 列配置驱动：列在「页面字段编排 / 上下级客户列表」维护，客户状态标签配色由 tagMaps 注入，
                 客户名称列可点击在本抽屉内切换到该客户的详情（上下级客户即客户档案本身） -->
          <DynamicTable
            menu="customer"
            sub-page="customer_detail"
            sub-module="rel_hierarchy"
            :data="hierarchyCustomers"
            empty-text="暂无上下级客户"
            :tag-maps="{ customerStatus: statusTagMap, customerGrade: gradeTagMap }"
          >
            <!-- 客户名称列：点击在本抽屉内切换到该客户详情；不在本人数据范围内或无 customer:archive:detail 时只显示名称 -->
            <template #col:name="{ row }">
              <ElButton
                v-if="row.accessible !== false && canCustomer('detail')"
                link
                type="primary"
                @click="openNested('customer', row.id)"
                >{{ row.name }}</ElButton
              >
              <span v-else>{{ row.name }}</span>
            </template>
          </DynamicTable>
        </ElTabPane>

        <!-- 甲方经营单元：甲方内部非法人组织（分公司/部门），与上下级客户各管一层。
               紧随法人层级 Tab 之后，不插在它前面 -->
        <ElTabPane name="businessUnit">
          <template #label>
            <BusinessUnitTipLabel :text="`甲方经营单元 (${businessUnitCount})`" />
          </template>
          <BusinessUnitTab
            :key="`bu-${dataVersion}`"
            :customer-id="customer?.id ?? null"
            :readonly="props.workbenchReadonly"
            @count-change="businessUnitCount = $event"
            @submitted="flowRef?.reload()"
          />
        </ElTabPane>

        <!-- 审批流程：本客户及名下关键人/经营单元的新增、变更审批 -->
        <ElTabPane :label="`审批流程 (${approvalCount})`" name="approval">
          <!-- 审批只在工作台审批中心处理，详情仅查看审批流程 -->
          <ApprovalFlow
            ref="flowRef"
            entity-type="customer"
            :entity-id="customer?.id ?? null"
            hide-handle
            @count-change="approvalCount = $event"
            @handled="handleApprovalHandled"
          />
        </ElTabPane>
      </ElTabs>
    </div>
    <!-- 叠开的关联详情：盖在本客户详情之上，关闭后回到本客户详情；只读态随本抽屉透传 -->
    <ClueDetailDrawer
      v-model:open="nested.clue.open"
      :clue-id="nested.clue.id"
      :workbench-readonly="props.workbenchReadonly"
      @converted="handleNestedChanged"
    />
    <OpportunityDetail
      v-model:open="nested.opportunity.open"
      :opportunity-id="nested.opportunity.id"
      :readonly="props.workbenchReadonly"
      @refresh="handleNestedChanged"
    />
    <ContractDetail
      v-model:open="nested.contract.open"
      :contract-id="nested.contract.id"
      :workbench-readonly="props.workbenchReadonly"
      @refresh="handleNestedChanged"
    />
    <BiddingDetail
      v-model:open="nested.bidding.open"
      :bidding-id="nested.bidding.id"
      :workbench-readonly="props.workbenchReadonly"
      @refresh="handleNestedChanged"
    />
    <!-- 上下级客户即客户档案本身：递归嵌套自身，首次点击时才挂载，避免组件无限递归 -->
    <CustomerDetailDrawer
      v-if="nestedCustomerMounted"
      v-model:open="nested.customer.open"
      :customer-id="nested.customer.id"
      :workbench-readonly="props.workbenchReadonly"
      @refresh="handleNestedChanged"
    />
  </ElDrawer>
</template>
<script setup lang="ts">
  import { ref, reactive, computed, watch, nextTick } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getCustomerRelations,
    gradeTagMap,
    type Customer,
    type RelatedOpportunity,
    type RelatedClue,
    type RelatedContract,
    type RelatedBidding,
    type RelatedVisit,
    type SubCustomer,
    type ParentCustomer
  } from '@/api/customer'
  import { stageTagMap } from '@/api/opportunity'
  import { clueAssignStatusMap } from '@/api/clue'
  import {
    statusTagMap as biddingStatusTagMap,
    VOIDED_STATUS_LABEL
  } from '@/views/bidding/list/constants'
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'
  // 合同状态配色另起别名：本组件的 statusTagMap 是客户状态映射
  import {
    CONTRACT_STATUS_TAG as contractStatusTagMap,
    contractStatusTagStyle,
    getContractStatusDisplay,
    getContractArchiveLabels
  } from '@/config/contractRules'
  import {
    CUSTOMER_ENUM,
    CUSTOMER_LABEL_WIDTH,
    isNonSoeCategory,
    mergeHierarchyCustomers,
    toStatusTagMap
  } from '../constants'
  import { useDictOptions } from '@/composables/useDictOptions'
  import { useAuth } from '@/composables/useAuth'
  import CustomerInfoEdit from './CustomerInfoEdit.vue'
  import { formatCustomerRegion } from './customerRegion'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import KeyPersonTab from './KeyPersonTab.vue'
  import BusinessUnitTab from './BusinessUnitTab.vue'
  import BusinessUnitTipLabel from '@/components/business/BusinessUnitTipLabel/index.vue'
  import CustomerVisitTab from './CustomerVisitTab.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import ApprovalFlow from '@/components/business/ApprovalFlow/index.vue'
  import ApprovalStatusTag from './ApprovalStatusTag.vue'
  import { isApprovalLocked } from '@/api/customerApproval'
  import ClueDetailDrawer from '@/views/clue/list/components/ClueDetailDrawer.vue'
  import OpportunityDetail from '@/views/opportunity/list/components/OpportunityDetail.vue'
  import ContractDetail from '@/views/contract/list/components/ContractDetail.vue'
  import BiddingDetail from '@/views/bidding/list/components/BiddingDetail.vue'

  defineOptions({ name: 'CustomerDetailDrawer' })

  const props = withDefaults(
    defineProps<{
      open: boolean
      customerId: number | null
      initialTab?: string
      workbenchReadonly?: boolean
    }>(),
    { initialTab: 'opportunity' }
  )
  const emit = defineEmits<{
    'update:open': [value: boolean]
    refresh: []
  }>()

  // 跨模块打开合同/招投标详情按合同列表的 detail 权限判定
  const { hasAuth } = useAuth()
  // 客户详情内按钮（编辑 / 操作日志 / 上下级客户详情）按客户档案 customer:archive:* 判定
  const canCustomer = (action: string) => hasAuth(`customer:archive:${action}`)

  const editMode = ref(false)
  const editRef = ref<InstanceType<typeof CustomerInfoEdit>>()
  const flowRef = ref<InstanceType<typeof ApprovalFlow>>()
  // 关键人/经营单元 Tab 的重挂载版本号：就地审批后自增以刷新其审批状态
  const dataVersion = ref(0)
  // 审批流条数（ApprovalFlow 上报），用于「审批流程」Tab 标题括号数字
  const approvalCount = ref(0)

  // 客户状态 / 来源文案取枚举字典（含停用项，历史记录照常回显）；状态配色属展示规则，见 toStatusTagMap
  const { labelMap: statusLabels } = useDictOptions(CUSTOMER_ENUM.status)
  const { labelMap: sourceLabels } = useDictOptions(CUSTOMER_ENUM.source)
  const statusTagMap = computed(() => toStatusTagMap(statusLabels.value))

  const visible = ref(false)
  const basicInfoExpanded = ref(false)
  const loading = ref(false)
  const activeTab = ref('opportunity')
  // 关键人条数（由 KeyPersonTab 子组件上报，用于 Tab 标题括号数字）
  const keyPersonCount = ref(0)
  // 经营单元总数（含各层级，由 BusinessUnitTab 上报）
  const businessUnitCount = ref(0)
  const customer = ref<Customer | null>(null)
  // 客户所在地只显示省市，详细地址由独立字段展示
  function regionOf(entity: Record<string, any>) {
    return formatCustomerRegion(entity)
  }

  // 只读详情标签配色：customerStatus/customerGrade 注入 DynamicDetail（键用字符串，兼容数值索引）
  const detailTagMaps = computed<
    Record<string, Record<string, { label?: string; type?: string; tagType?: string }>>
  >(() => ({
    customerStatus: statusTagMap.value,
    customerGrade: gradeTagMap
  }))

  // 只读详情编码→文案映射：客户来源
  const detailValueMaps = computed<Record<string, Record<string, string>>>(() => ({
    source: sourceLabels.value
  }))
  // 是否展示非国企补充信息区块：与编辑表单同一判据（已选类别且不是国企）
  const isNonSoe = computed(() => isNonSoeCategory(customer.value?.category))
  const relations = reactive({
    opportunities: [] as RelatedOpportunity[],
    clues: [] as RelatedClue[],
    contracts: [] as RelatedContract[],
    biddings: [] as RelatedBidding[],
    visits: [] as RelatedVisit[],
    subCustomers: [] as SubCustomer[],
    // 上级客户链路：由近到远，第一条为直接上级
    parentCustomers: [] as ParentCustomer[]
  })

  // 上下级客户合并列表：上级挂靠链（由近到远）在前、直接下级在后，relation 列区分方向
  const hierarchyCustomers = computed(() =>
    mergeHierarchyCustomers(relations.parentCustomers, relations.subCustomers)
  )

  // 叠开的关联详情：在本抽屉之上打开，关闭后回到本客户详情（不跳菜单）
  type NestedType = 'clue' | 'opportunity' | 'contract' | 'bidding' | 'customer'
  const nested = reactive<Record<NestedType, { open: boolean; id: number | null }>>({
    clue: { open: false, id: null },
    opportunity: { open: false, id: null },
    contract: { open: false, id: null },
    bidding: { open: false, id: null },
    customer: { open: false, id: null }
  })

  // 嵌套客户详情是否已挂载：首次点击上下级客户才挂载，之后常驻以复用
  const nestedCustomerMounted = ref(false)

  /** 叠开指定类型的关联详情 */
  async function openNested(type: NestedType, id: number) {
    // 无合同详情权限时兜底不打开
    if (type === 'contract' && !hasAuth('contract:list:detail')) return
    // 无招投标详情权限时兜底不打开
    if (type === 'bidding' && !hasAuth('bidding:list:detail')) return
    // 无客户详情权限时兜底不叠开上下级客户详情
    if (type === 'customer' && !canCustomer('detail')) return
    nested[type].id = id
    if (type === 'customer' && !nestedCustomerMounted.value) {
      // 先挂载再置可见：抽屉的加载 watch 不带 immediate，挂载时已为 open 不会触发加载
      nestedCustomerMounted.value = true
      await nextTick()
    }
    nested[type].open = true
  }

  /** 叠开详情内有业务变更：重载本客户关联数据与页签计数，并通知父级刷新 */
  function handleNestedChanged() {
    if (props.customerId) fetchDetail(props.customerId)
    emit('refresh')
  }

  /** 拜访新增/删除成功：重载详情刷新拜访 Tab 数据与页签计数 */
  function handleVisitChanged() {
    if (props.customerId) fetchDetail(props.customerId)
  }

  /** 加载客户详情聚合数据（带乱序保护：仅接受最新一次请求的结果） */
  async function fetchDetail(id: number) {
    loading.value = true
    try {
      const { data } = await getCustomerRelations(id)
      // 响应到达时客户已切换则丢弃过期数据，避免覆盖当前展示
      if (id !== props.customerId) return
      customer.value = data?.customer || null
      relations.opportunities = data?.opportunities || []
      relations.clues = data?.clues || []
      relations.contracts = data?.contracts || []
      relations.biddings = data?.biddings || []
      relations.visits = data?.visits || []
      relations.subCustomers = data?.subCustomers || []
      relations.parentCustomers = data?.parentCustomers || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取客户详情失败')
    } finally {
      loading.value = false
    }
  }

  // 打开状态或目标客户变化时加载数据；未打开时不空跑请求，打开中切换客户可重新加载
  watch(
    () => [props.open, props.customerId] as const,
    ([openVal, id]) => {
      visible.value = openVal
      if (openVal && id) {
        activeTab.value = props.initialTab
        editMode.value = false
        basicInfoExpanded.value = false
        fetchDetail(id)
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  /** 点击保存：触发子表单提交（编辑须审批，审批人由服务端取默认值，通过后才写入） */
  async function handleSave() {
    await editRef.value?.submit()
  }

  /** 基本信息编辑提交成功：回到只读态、重新加载详情与审批流、通知父级刷新列表 */
  function handleSaved() {
    editMode.value = false
    if (props.customerId) fetchDetail(props.customerId)
    flowRef.value?.reload()
    emit('refresh')
  }

  /** 就地审批完成：通过会写入变更或使新增生效，客户信息与关键人/经营单元两个 Tab 都要刷新 */
  function handleApprovalHandled() {
    if (props.customerId) fetchDetail(props.customerId)
    dataVersion.value++
    emit('refresh')
  }
</script>

<style lang="scss" scoped>
  // 布局（信息区限高滚动 + Tab 区占满）由全局 .detail-split 提供，此处只留业务样式

  // 信息区内基本信息/非国企补充信息/客户需求信息多块堆叠，块间留距（与线索详情 20px 同基线），
  // 否则下一块标题紧贴上一块表格底边
  .detail-split__info > * + * {
    margin-top: 20px;
  }

  .detail-split--expanded .detail-split__info {
    flex: 1;
    min-height: 0;
    max-height: none;
  }

  // 合同状态标签与在审标记上下排列，与合同列表同样式
  .contract-status-tags {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
  }
</style>
