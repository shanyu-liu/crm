<!-- 招投标基本信息编辑表单：配置驱动（页面字段编排生效），常规字段走引擎渲染，
     项目负责人、所属客户（带出只读行业线）、关联合同走字段插槽；投标截止/公告发布时间改在「上传招标文件」时填写，此处不录入；开标时间只在此处录入（任何状态可改）；
     快捷创建时投标结果固定为已中标，编辑态仅只读回显。通过 ref 暴露 submit()。 -->
<template>
  <div class="bidding-info-edit">
    <!-- 固定分区：来源商机。仅商机转化立项时展示，来源已锁定不可修改，点击可查看来源商机详情 -->
    <ElForm v-if="props.prefill" label-width="120px">
      <ElFormItem label="来源商机">
        <div class="source-opp">
          <ElButton link type="primary" @click="openSourceOpportunity">
            {{ sourceOppLabel }}
          </ElButton>
          <span class="source-opp__hint">立项来源已锁定，不可修改</span>
        </div>
      </ElFormItem>
    </ElForm>

    <DynamicFormRuntime
      ref="runtimeRef"
      menu="bidding"
      sub-page="bidding_detail"
      sub-module="basic_info"
      label-width="120px"
      :extra-options="extraOptions"
      :hidden-codes="EDIT_HIDDEN_CODES"
      @loaded="onLoaded"
    >
      <!-- 市场负责人从组织架构选择，按人员编号保存；同名人员附工号，历史原文照原样回显 -->
      <template #field:marketOwner="{ value, set }">
        <ElSelect
          :model-value="(value as MarketOwnerValue[]) || []"
          multiple
          filterable
          fit-input-width
          clearable
          placeholder="请选择市场负责人"
          style="width: 100%"
          @update:model-value="set"
        >
          <ElOption
            v-for="user in buildMarketOwnerOptions(
              userOptions,
              personLookup,
              savedMarketOwnerRefs,
              (value as MarketOwnerValue[]) || []
            )"
            :key="user.value"
            :label="user.label"
            :value="user.value"
          />
        </ElSelect>
      </template>
      <!-- 投标负责人：从系统用户选择，选中时同步回填负责人姓名 -->
      <template #field:ownerId="{ value, set }">
        <ElSelect
          :model-value="value == null ? undefined : Number(value)"
          filterable
          fit-input-width
          clearable
          :disabled="ownerLocked"
          placeholder="请选择投标负责人"
          style="width: 100%"
          @update:model-value="(v: any) => onOwnerChange(v, set)"
        >
          <ElOption
            v-for="u in withCurrent(value, fixedModel.ownerName)"
            :key="u.id"
            :label="personOptionLabel(u)"
            :value="u.id"
            :disabled="u.disabled"
          />
        </ElSelect>
        <div v-if="ownerLocked" class="owner-hint">
          商机转化立项的投标负责人为立项分配指定的人，需更换请在立项分配中改派
        </div>
      </template>
      <!-- 交付负责人：从组织架构多选，保存人员 ID。 -->
      <template #field:deliveryOwnerId="{ value, set }">
        <ElSelect
          :model-value="(value as number[]) || []"
          multiple
          filterable
          fit-input-width
          clearable
          placeholder="请选择交付负责人"
          style="width: 100%"
          @update:model-value="set"
        >
          <ElOption
            v-for="u in withCurrentDeliveryOwners((value as number[]) || [])"
            :key="u.id"
            :label="personOptionLabel(u)"
            :value="u.id"
          />
        </ElSelect>
      </template>
      <!-- 所属客户：从客户档案（仅已审批）搜索选择，选中后行业线随之带出 -->
      <template #field:customerId="{ value, set }">
        <ElSelect
          :model-value="(value ?? undefined) as number"
          filterable
          fit-input-width
          clearable
          placeholder="请搜索选择所属客户"
          style="width: 100%"
          @update:model-value="(v: any) => onCustomerChange(v, set)"
        >
          <ElOption v-for="c in customerOptions" :key="c.id" :label="c.name" :value="c.id" />
        </ElSelect>
      </template>
      <!-- 投标单位：仅展示系统配置中已启用的投标单位主体，选中后保存主体名称 -->
      <template #field:bidderUnit="{ value, set }">
        <ElSelect
          :model-value="(value as string) || undefined"
          filterable
          fit-input-width
          clearable
          placeholder="请选择投标单位主体"
          style="width: 100%"
          @update:model-value="set"
        >
          <ElOption v-for="unit in bidderUnitOptions" :key="unit" :label="unit" :value="unit" />
        </ElSelect>
      </template>
      <template #field:customerGrade="{ model }">
        <CustomerGradeTag :customer-id="model.customerId" />
      </template>
      <!-- 行业线：随所属客户自动带出的只读值，不允许手改 -->
      <template #field:industryLine="{ value }">
        <ElInput
          :model-value="(value as string) || ''"
          disabled
          placeholder="选择所属客户后自动带出"
        />
      </template>
      <!-- 原合同：续标凭据，选中时同步带出合同到期日快照。
           显隐/必填由字段联动规则驱动（非续标整项隐藏），此处只管数据源与联动带出 -->
      <template #field:originalContractId="{ value, set }">
        <ElSelect
          :model-value="value == null ? undefined : Number(value)"
          filterable
          fit-input-width
          clearable
          placeholder="请选择到期后重新招标的原合同"
          style="width: 100%"
          @update:model-value="(v: any) => onOriginalContractChange(v, set)"
        >
          <ElOption
            v-for="c in originalContractOptions"
            :key="c.id"
            :label="`${c.name}（${c.code}）`"
            :value="c.id"
          />
        </ElSelect>
        <div v-if="gapHint" class="gap-hint">{{ gapHint }}</div>
      </template>
      <!-- 原合同到期日：随原合同自动带出的只读快照，不允许手改 -->
      <template #field:originalContractExpiryDate="{ value }">
        <ElInput
          :model-value="(value as string) || ''"
          disabled
          placeholder="选定原合同后自动带出"
        />
      </template>
      <!-- 关联合同：从合同列表选择，中标后打通业绩归档 -->
      <template #field:contractId="{ value, set }">
        <ElSelect
          :model-value="value == null ? undefined : Number(value)"
          filterable
          fit-input-width
          clearable
          placeholder="请选择关联合同"
          style="width: 100%"
          @update:model-value="set"
        >
          <ElOption
            v-for="c in contractOptions"
            :key="c.id"
            :label="`${c.name}（${c.code}）`"
            :value="c.id"
          />
        </ElSelect>
      </template>
      <!-- 附件：支持多文件上传 -->
      <template #field:attachments="{ value, set }">
        <BidDocAttachmentField
          :model-value="(value as BidDocAttachment[]) || []"
          @update:model-value="set"
        />
      </template>
    </DynamicFormRuntime>

    <!-- 快捷创建的投标结果固定为已中标；编辑态仅回显，通过结果登记维护。 -->
    <ElForm v-if="props.quick || isEditing" :model="fixedModel" label-width="120px">
      <ElFormItem label="投标结果">
        <ElTag v-if="displayResult" :type="displayResultTagType" size="small">
          {{ displayResult }}
        </ElTag>
        <span v-else class="result-empty">—</span>
      </ElFormItem>
    </ElForm>

    <!-- 来源商机详情抽屉：查看锁定的来源商机完整信息 -->
    <OpportunityDetail v-model:open="sourceOppVisible" :opportunity-id="sourceOppId" />
  </div>
</template>

<script setup lang="ts">
  import CustomerGradeTag from '@/components/business/CustomerGradeTag/index.vue'
  import { ref, reactive, computed, watch, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { FieldOption } from '@/components/DynamicForm/DynamicFieldControl.vue'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { fieldKey } from '@/components/DynamicForm/fieldKey'
  import { addBidding, updateBidding, type Bidding } from '@/api/bidding'
  import { parseRegionPath } from '@/utils/constants/chinaRegion'
  import { getUserList } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'
  import {
    buildMarketOwnerOptions,
    createPersonLookup,
    fromMarketOwnerValues,
    getDeliveryOwnerIds,
    getMarketOwnerRefs,
    splitBiddingOwnerNames,
    toMarketOwnerValues,
    type MarketOwnerValue,
    type PersonArchiveItem
  } from '@/utils/biddingOwners'
  import { personOptionLabel } from '@/utils/importPerson'
  import { getContractList, getContractDetail } from '@/api/contract'
  import { isVoidedStatus } from '@/config/contractRules'
  import { getBiddingUnitSubjectList } from '@/api/biddingUnitSubject'
  import { getCustomerOptions } from '@/api/customer'
  import OpportunityDetail from '@/views/opportunity/list/components/OpportunityDetail.vue'
  import BidDocAttachmentField from './BidDocAttachmentField.vue'
  import type { BidDocAttachment } from '@/api/bidDocument'
  import {
    PROJECT_TYPE_OPTIONS,
    BID_TYPE_OPTIONS,
    BID_TYPE_NEW,
    BID_TYPE_RENEWAL,
    UPLOAD_OWNED_CODES,
    BASIC_DERIVED_CODES,
    BASIC_FORM_HIDDEN_CODES,
    INIT_SUBMITTABLE_STATUSES,
    QUICK_BID_RESULT,
    statusTagMap
  } from '../constants'

  /** 提交模式：draft=新建保存草稿；submit=新建并提交立项审批；quick=快捷创建（直接已中标）；save=编辑保存 */
  type SubmitMode = 'draft' | 'submit' | 'quick' | 'save'
  /** 新建成功提示：按提交模式区分 */
  const ADD_SUCCESS_TEXT: Record<'draft' | 'submit' | 'quick', string> = {
    draft: '草稿已保存',
    submit: '已新增并提交立项审批',
    quick: '已快捷创建，项目状态为已中标'
  }
  import { getRenewalWindowRule } from '@/api/biddingRenewalRule'

  defineOptions({ name: 'BiddingInfoEdit' })

  // prefill：由商机转化立项时携带的预填信息（含来源商机 ID 及可编辑字段初值）
  interface BiddingPrefill {
    opportunityId: number
    name?: string
    budget?: number | null
    /** 从来源商机带出的所属客户（行业线随客户派生） */
    customerId?: number | null
    /** 来源商机的客户名称：预填客户不可选时用于提示 */
    customerName?: string
    /** 来源商机名称：用于「来源商机」只读区块展示，缺省时退化为显示商机 ID */
    opportunityName?: string
    /** 预填标的性质：来源商机由合同到期线索转来时预填「续标」 */
    bidType?: string
    /** 预填原合同 ID：沿来源商机 → 线索 → 到期合同的溯源链带出 */
    originalContractId?: number | null
    /** 投标负责人：立项分配指定的人，表单内锁定不可改 */
    ownerId?: number | null
    ownerName?: string
  }

  const props = defineProps<{
    editData?: Bidding | null
    prefill?: BiddingPrefill | null
    quick?: boolean
  }>()
  const emit = defineEmits<{ (e: 'success', saved: Bidding): void }>()

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const submitting = ref(false)

  // 来源商机 ID：新建且来自商机转化时携带，提交时透传给后端标记立项来源
  const opportunityId = ref<number | null>(null)

  // 来源商机只读区块：展示文案 + 详情抽屉可见性
  const sourceOppLabel = computed(() => {
    const p = props.prefill
    if (!p) return '-'
    // 商机名称缺省时退化为 ID，保证入口始终可点
    return p.opportunityName
      ? `${p.opportunityName}（ID：${p.opportunityId}）`
      : `商机#${p.opportunityId}`
  })
  const sourceOppVisible = ref(false)
  const sourceOppId = computed(() => props.prefill?.opportunityId ?? null)

  /** 打开来源商机详情抽屉 */
  function openSourceOpportunity() {
    if (sourceOppId.value == null) return
    sourceOppVisible.value = true
  }

  const isEditing = computed(() => !!props.editData)
  // 商机转化的项目投标负责人随立项分配走，表单内锁定；要换人只能到立项分配改派
  const ownerLocked = computed(
    () => (!isEditing.value && !!props.prefill) || props.editData?.createType === '商机转化'
  )
  const displayResult = computed(() =>
    props.quick ? QUICK_BID_RESULT : props.editData?.bidResult || ''
  )
  const displayResultTagType = computed(() => statusTagMap[displayResult.value]?.tagType || 'info')

  // 编码枚举选项注入引擎：项目类型为「值=标签」的字符串枚举（行业线随客户带出走只读插槽，不需候选）；
  // 投标单位候选来自投标单位主体配置，异步拉取后经此 computed 注入
  const extraOptions = computed<Record<string, FieldOption[]>>(() => ({
    projectType: PROJECT_TYPE_OPTIONS,
    bidType: BID_TYPE_OPTIONS,
    bidderUnit: bidderUnitOptions.value
  }))

  // 投标负责人姓名随负责人选择同步。
  const fixedModel = reactive({
    ownerName: ''
  })

  // 项目负责人候选（系统用户，仅启用人员）
  const userOptions = ref<Array<{ id: number; name: string; code?: string }>>([])
  // 全部人员档案（含停用人员）：市场负责人同名判定范围，与服务端展示口径一致
  const allUsers = ref<PersonArchiveItem[]>([])
  const personLookup = computed(() => createPersonLookup(allUsers.value))
  // 项目已保存的市场负责人条目：供下拉补回当前仍选中的停用人员与历史原文
  const savedMarketOwnerRefs = computed(() =>
    props.editData ? getMarketOwnerRefs(props.editData, personLookup.value) : []
  )

  /** 下拉选项：启用人员；当前值是已停用人员时补一项禁用选项，避免回显成裸编号 */
  function withCurrent(id: unknown, name: string) {
    const list: Array<{ id: number; name: string; code?: string; disabled?: boolean }> =
      userOptions.value
    if (id == null || id === '' || list.some((u) => u.id === Number(id))) return list
    return [{ id: Number(id), name: `${name || id}（已停用）`, disabled: true }, ...list]
  }

  /** 补充当前仍选中的历史人员，移除后即从候选项消失。 */
  function withCurrentDeliveryOwners(selectedIds: number[]) {
    const project = props.editData
    if (!project) return userOptions.value
    const names = splitBiddingOwnerNames(project.deliveryOwnerName)
    const archived = getDeliveryOwnerIds(project)
      .map((id, index) => ({ id, name: names[index] || String(id) }))
      .filter(({ id }) => selectedIds.includes(id) && !userOptions.value.some((u) => u.id === id))
    return [...userOptions.value, ...archived]
  }
  // 所属客户候选（客户档案，仅已审批），带行业线供选中后即时带出
  const customerOptions = ref<Array<{ id: number; name: string; industryLine: string }>>([])
  // 候选是否已成功拉取：用于区分「候选未到」与「客户确实不可选」
  const customersLoaded = ref(false)
  // 关联合同候选
  const contractOptions = ref<Array<{ id: number; name: string; code: string }>>([])
  // 投标单位候选（取自投标单位主体配置）。存的是主体名称本身，
  // 故选项值即标签，不存 id——投标主体是投标当时的既成事实，无需跟随档案改名
  const bidderUnitOptions = ref<string[]>([])
  // 原合同候选（续标凭据）：与「关联合同」是两个方向的字段，故各拉一份候选，
  // 本字段只收在手可续的合同（已排除作废态），关联合同收全量
  //
  // stale=true 表示这条不是从候选接口来的，而是为编辑态回显补的占位（合同已作废或超出分页）。
  // 必须有这个标记：占位一旦混进候选，提交校验里「找不到即不可用」就永远命中不到
  const originalContractOptions = ref<
    Array<{ id: number; name: string; code: string; expiryDate: string; stale?: boolean }>
  >([])
  // 续标认定窗口（月），来自续标认定规则单例；未配置时沿用 12 个月缺省（与服务端一致），
  // 读取失败时置 null：不按任何窗口判断，改为提示读取失败原因
  const renewalWindowMonths = ref<number | null>(12)
  /** 续标认定规则读取失败时的提示文案（断档提示位展示） */
  const RENEWAL_RULE_LOAD_FAILED = '续标认定规则读取失败，未判断原合同是否超出续标认定窗口'
  // 原合同编号在编排里是为详情态准备的（详情按名称/编号两行展示），它是读取时反查派生的
  // 只读值、不落存储，编辑表单里出现只会让人以为能填，故在此屏掉。
  // 中标合同名称/编号同理：权威在合同侧（签收入合同时选定本项目），招投标侧只读反查
  // 投标截止/开标/公告发布时间：信息来源是招标文件，改在「上传招标文件」时随文件一并填写，
  // 编辑表单不再录入，避免两个入口各写一份
  /** 只读系统/派生值：仅详情态展示，编辑表单屏掉且提交前剔除（防空值覆盖存储） */
  const DERIVED_CODES = BASIC_DERIVED_CODES
  /**
   * 提交前剔除：派生值 + 行业线。行业线随所属客户带出、表单里只读展示，
   * 故不能进 EDIT_HIDDEN_CODES（引擎会把屏蔽字段整项剔除、只读插槽不渲染），只在提交时剔除
   */
  const SUBMIT_STRIP_CODES = [
    ...DERIVED_CODES,
    'industryLine',
    'customerGrade',
    // 原合同编号由反查派生、中标合同由合同侧反写：表单不录入，防止编排默认值带入后落库
    'originalContractCode',
    'winContractId',
    'winContractCode'
  ]
  // 与立项审批回显共用（见 constants BASIC_FORM_HIDDEN_CODES）
  const EDIT_HIDDEN_CODES = BASIC_FORM_HIDDEN_CODES

  /** 拉取组织架构中已启用的人员供负责人选择，另拉全部人员档案供市场负责人同名判定。 */
  async function loadUsers() {
    const toItem = (u: any) => ({ id: u.id, name: u.name, code: u.code || '' })
    const [active, all] = await Promise.allSettled([
      fetchAllPages((p) => getUserList({ status: 1, ...p })),
      fetchAllPages((p) => getUserList({ ...p }))
    ])
    userOptions.value = active.status === 'fulfilled' ? active.value.map(toItem) : []
    allUsers.value = all.status === 'fulfilled' ? all.value.map(toItem) : []
  }

  /** 拉取客户档案供所属客户选择，就绪后补齐当前客户的回显与行业线 */
  async function loadCustomers() {
    try {
      const { data } = await getCustomerOptions()
      customerOptions.value = (data || []).map((c) => ({
        id: c.id,
        name: c.name,
        industryLine: c.industryLine || ''
      }))
      customersLoaded.value = true
    } catch {
      // 拉取失败不置 loaded：候选为空不代表客户不可选，不能据此清掉预填
      customerOptions.value = []
    }
    syncCustomerDerived()
  }

  /**
   * 按当前所属客户补齐回显占位并刷新行业线
   *
   * 编辑态客户若不在候选（如审批中/已删），补一条占位保证下拉回显；
   * 占位的行业线取详情接口已派生的现值，客户被删时为空。
   * 新建态预填（来源商机的客户）不在候选时不补占位而是清空：未审批/已删的客户本就不能被引用，
   * 补占位会显示裸 id 且提交被服务端拦下
   */
  function syncCustomerDerived() {
    const rt = runtimeRef.value
    if (!rt) return
    const id = rt.getValue('customerId') as number | undefined
    if (id == null) return
    let picked = customerOptions.value.find((c) => c.id === id)
    if (!picked && props.editData?.customerId === id) {
      picked = {
        id,
        name: props.editData.customerName || `客户#${id}`,
        industryLine: props.editData.industryLine || ''
      }
      customerOptions.value = [picked, ...customerOptions.value]
    }
    if (!picked && !props.editData && customersLoaded.value) {
      const name = props.prefill?.customerName
      rt.setModel({ customerId: undefined, industryLine: '' })
      ElMessage.warning(
        `来源商机的客户${name ? `「${name}」` : ''}尚未审批通过或已删除，请重新选择所属客户`
      )
      return
    }
    // 候选未就绪（picked 为空）时保留模型现值，等 loadCustomers 完成后再刷
    if (picked) rt.setModel({ industryLine: picked.industryLine })
  }

  /** 选择所属客户：写回引擎模型并带出该客户的行业线 */
  function onCustomerChange(id: number | undefined, set: (v: unknown) => void) {
    set(id ?? null)
    const picked = customerOptions.value.find((c) => c.id === id)
    runtimeRef.value?.setModel({ industryLine: picked?.industryLine || '' })
  }

  /**
   * 拉取投标单位主体供投标单位选择（仅启用项）
   * 翻页拉取全量档案，避免分页把候选截断导致编辑态回显不到已选主体
   */
  async function loadBidderUnits() {
    try {
      const list = await fetchAllPages((p) => getBiddingUnitSubjectList({ status: 1, ...p }))
      bidderUnitOptions.value = list.map((s) => s.subjectName).filter((n): n is string => !!n)
    } catch {
      bidderUnitOptions.value = []
    }
    // 编辑态若已选主体已被停用/改名而不在候选内，补一条占位保证下拉正确回显
    ensureBidderUnitOption(runtimeRef.value?.getValue('bidderUnit') as string | undefined)
  }

  /** 已选投标单位不在候选列表内时补一条，避免下拉回显为空 */
  function ensureBidderUnitOption(unit: string | undefined) {
    if (!unit) return
    if (bidderUnitOptions.value.includes(unit)) return
    bidderUnitOptions.value = [unit, ...bidderUnitOptions.value]
  }

  /**
   * 拉取原合同候选（续标凭据）
   *
   * 只排作废态：到期/在履行的都可能重新招标（提前一年招标是常态，不能只收已到期的），
   * 排序按到期日倒序，让最近到期的排在最前——续标场景绝大多数关联的是刚到期或即将到期那份
   */
  async function loadOriginalContracts() {
    try {
      const list = await fetchAllPages((p) => getContractList(p))
      originalContractOptions.value = list
        .filter((c: any) => !isVoidedStatus(c.status))
        .map((c: any) => ({
          id: c.id,
          name: c.name,
          code: c.code,
          expiryDate: c.expiryDate || ''
        }))
        .sort((a, b) => (b.expiryDate || '').localeCompare(a.expiryDate || ''))
    } catch {
      originalContractOptions.value = []
    }
    await ensureOriginalContractOption(
      runtimeRef.value?.getValue('originalContractId') as number | undefined
    )
    // 候选就绪后补齐预填原合同的名称/到期日（新建态预填先于候选到达时的兜底）
    syncOriginalContractSnapshot()
  }

  /**
   * 编辑态若已关联的原合同不在候选内，补一条占位保证下拉正确回显
   *
   * 不在候选里有两种成因，后果相反，所以必须回查详情区分：
   * - 合同已作废 → 确实不能再当续标凭据，标 stale 让提交拦下
   * - 只是超出候选分页 → 合同本身有效，不能标 stale，否则改别的字段都提交不了
   * 回查失败（合同已被物理删除）按不可用处理。
   */
  async function ensureOriginalContractOption(contractId: number | null | undefined) {
    if (contractId == null) return
    if (originalContractOptions.value.some((c) => c.id === contractId)) return
    // 名称优先取实体上的快照，取不到才退化成占位文案
    const snapName = (props.editData?.originalContractName || '').trim()
    let live: any = null
    try {
      const { data } = await getContractDetail(contractId)
      live = data || null
    } catch {
      live = null
    }
    // 去重必须在 await 之后再判一次：挂载拉候选与编辑态回显是两条并发路径，
    // 都在 await 前判过 some() 就会把同一条合同 unshift 两次，而 find() 只取首个——
    // 占位在最前，一份有效合同会被 submit() 当作 stale 误拦
    if (originalContractOptions.value.some((c) => c.id === contractId)) return
    originalContractOptions.value.unshift({
      id: contractId,
      name: live?.name || snapName || `合同#${contractId}`,
      code: live?.code || props.editData?.originalContractCode || '-',
      expiryDate: live?.expiryDate || props.editData?.originalContractExpiryDate || '',
      stale: !live || isVoidedStatus(live.status)
    })
  }

  /** 拉取续标认定窗口配置，供断档软提示使用 */
  async function loadRenewalWindow() {
    try {
      const { data } = await getRenewalWindowRule()
      if (data?.windowMonths) renewalWindowMonths.value = data.windowMonths
    } catch {
      // 读取失败不设缺省窗口：断档提示位改为提示读取失败原因
      renewalWindowMonths.value = null
    }
  }

  /**
   * 选择原合同：写回引擎模型并带出到期日快照
   *
   * 到期日落快照而非展示时反查——合同侧的续签/顺延会改 expiryDate，
   * 反查会让「当时凭据是哪个到期日」在事后被改写
   */
  function onOriginalContractChange(id: number | undefined, set: (v: unknown) => void) {
    set(id ?? null)
    const rt = runtimeRef.value
    if (!rt) return
    const picked = originalContractOptions.value.find((c) => c.id === id)
    rt.setModel({
      originalContractName: picked?.name || '',
      originalContractExpiryDate: picked?.expiryDate || ''
    })
  }

  /**
   * 断档软提示：原合同到期日距立项日超过认定窗口时给出文案，不阻断提交（3.5.8.7-6）
   *
   * 立项日取立项审批通过时间（initApprovedTime）；新建态与审批通过前没有立项日，不提示。
   * 复制出的项目按自己的申请单取，不沿用源项目
   */
  const gapHint = computed(() => {
    const approved = props.editData?.initApprovedTime
    if (!approved) return ''
    const expiry = runtimeRef.value?.getValue('originalContractExpiryDate') as string | undefined
    if (!expiry) return ''
    const expiryTime = new Date(expiry.replace(/-/g, '/')).getTime()
    if (Number.isNaN(expiryTime)) return ''
    // 立项日解析失败（如后端改回 ISO 格式）时不提示，不能悄悄改用今天，否则基准错了也看不出
    const baseTime = new Date(approved.replace(/-/g, '/')).getTime()
    if (Number.isNaN(baseTime)) return ''
    const windowMonths = renewalWindowMonths.value
    if (windowMonths === null) return RENEWAL_RULE_LOAD_FAILED
    const months = (baseTime - expiryTime) / (1000 * 60 * 60 * 24 * 30.44)
    if (months <= windowMonths) return ''
    // 向上取整而非向下：窗口是整数且已判定 months > 窗口，ceil 恒 ≥ 窗口+1，
    // 保证文案里的月数严格大于窗口值。用 floor 会让 12.9 个月配 12 个月窗口
    // 显示成「已到期约 12 个月，超出窗口（12 个月）」——两个 12 自相矛盾，
    // 而 (窗口, 窗口+1) 这个区间正是刚超窗、最需要提示的那批
    return `原合同已到期约 ${Math.ceil(months)} 个月，超出续标认定窗口（${windowMonths} 个月），请确认是否确为同一标的的延续`
  })

  /** 拉取合同列表供关联合同选择 */
  async function loadContracts() {
    try {
      const list = await fetchAllPages((p) => getContractList(p))
      contractOptions.value = list.map((c: any) => ({
        id: c.id,
        name: c.name,
        code: c.code
      }))
    } catch {
      contractOptions.value = []
    }
    // 拉取完成后，确保编辑态已选合同能正确回显
    ensureContractOption(runtimeRef.value?.getValue('contractId') as number | undefined)
  }

  /** 选择投标负责人时：写回引擎模型并同步负责人姓名 */
  function onOwnerChange(id: number | undefined, set: (v: unknown) => void) {
    set(id)
    const user = userOptions.value.find((u) => u.id === id)
    fixedModel.ownerName = user?.name || ''
  }

  /** 编辑态若已关联合同不在候选列表内，补一条占位选项确保下拉正确回显 */
  function ensureContractOption(contractId: number | null | undefined) {
    if (contractId == null) return
    if (contractOptions.value.some((c) => c.id === contractId)) return
    contractOptions.value.unshift({ id: contractId, name: `合同#${contractId}`, code: '-' })
  }
  /** 引擎配置加载完成：回填 entity → model（编辑）或应用预填/默认（新建） */
  function onLoaded(fields: PlacementFieldItem[]) {
    const rt = runtimeRef.value
    if (!rt) return
    // 行业线只读不可手填：即便字段编排被设为必填也不参与校验，否则客户档案无行业线时提交卡死。
    // fields 与引擎内部 fields 是同一数组引用，改 required 即对校验生效
    // 按数据键找字段（industryLine 是投标记录的属性名，字典编码可能带实体前缀）
    const lineField = fields.find((f) => fieldKey(f) === 'industryLine')
    if (lineField) lineField.required = 0
    if (props.editData) {
      // 编辑态：回填全部配置字段
      opportunityId.value = null
      const d = props.editData
      rt.setModel({
        name: d.name,
        customerId: d.customerId ?? undefined,
        bidderUnit: d.bidderUnit || '',
        budget: d.budget ?? undefined,
        targetAmount: d.targetAmount ?? undefined,
        projectType: d.projectType ?? '',
        // 所属地区为省市数组；审批快照等旧数据可能仍是文本，按省市数据解析，对不上的清空
        region: parseRegionPath(d.region),
        marketOwner: toMarketOwnerValues(getMarketOwnerRefs(d, personLookup.value)),
        ownerId: d.ownerId ?? undefined,
        deliveryOwnerId: getDeliveryOwnerIds(d),
        industryLine: d.industryLine || '',
        bidType: d.bidType || BID_TYPE_NEW,
        originalContractId: d.originalContractId ?? undefined,
        originalContractName: d.originalContractName || '',
        originalContractExpiryDate: d.originalContractExpiryDate || '',
        contractId: d.contractId ?? undefined,
        announcementInfo: d.announcementInfo || '',
        // 浅拷贝，避免编辑未保存就改动到详情实体
        attachments: [...(d.attachments || [])]
      })
      // 固定分区回填
      fixedModel.ownerName = d.ownerName || ''
      // 已选负责人/合同回显兜底
      ensureContractOption(d.contractId ?? undefined)
      // 原合同回显要回查合同详情定 stale，故是异步的；不阻塞其余回填
      void ensureOriginalContractOption(d.originalContractId ?? undefined)
      ensureBidderUnitOption(d.bidderUnit || undefined)
      syncCustomerDerived()
    } else {
      // 新建态：清空全部配置字段，避免同实例复用残留脏值
      opportunityId.value = props.prefill?.opportunityId ?? null
      rt.setModel({
        name: props.prefill?.name || '',
        // 所属客户从来源商机带出，允许提交前改选；行业线随客户由 syncCustomerDerived 带出
        customerId: props.prefill?.customerId ?? undefined,
        bidderUnit: '',
        budget: props.prefill?.budget ?? undefined,
        targetAmount: undefined,
        projectType: '',
        region: [],
        marketOwner: [],
        // 商机转化：投标负责人取立项分配指定的人（锁定）；独立新建留空，提交时服务端取当前登录人
        ownerId: props.prefill?.ownerId ?? undefined,
        deliveryOwnerId: [],
        industryLine: '',
        // 标的性质与原合同：来源商机由「合同到期」线索转来时自动预填为续标，
        // 缺省一律新标——续标是需要凭据的判定，不能靠默认值猜
        bidType: props.prefill?.bidType || BID_TYPE_NEW,
        originalContractId: props.prefill?.originalContractId ?? undefined,
        originalContractName: '',
        originalContractExpiryDate: '',
        contractId: undefined,
        announcementInfo: '',
        attachments: []
      })
      // 被分配人已停用时下拉靠此姓名回显
      fixedModel.ownerName = props.prefill?.ownerName || ''
      // 预填的原合同需补齐名称与到期日快照：候选可能还没拉回来，
      // 故这里只在候选已就绪时同步，未就绪的由 loadOriginalContracts 完成后补
      syncOriginalContractSnapshot()
      // 预填客户的行业线同理：候选未就绪时由 loadCustomers 完成后补
      syncCustomerDerived()
    }
  }

  /** 按当前已选原合同 id 从候选中补齐名称与到期日快照 */
  function syncOriginalContractSnapshot() {
    const rt = runtimeRef.value
    if (!rt) return
    const id = rt.getValue('originalContractId') as number | undefined
    if (id == null) return
    const picked = originalContractOptions.value.find((c) => c.id === id)
    if (!picked) return
    rt.setModel({
      originalContractName: picked.name,
      originalContractExpiryDate: picked.expiryDate || ''
    })
  }
  /**
   * 是否按草稿口径宽松校验：新建「保存草稿」，或编辑仍处草稿/已驳回的项目。
   * 草稿只要求项目名称，完整必填由「提交审批」时服务端兜底
   */
  function isLooseMode(mode: SubmitMode) {
    if (mode === 'draft') return true
    if (mode === 'submit' || mode === 'quick') return false
    return INIT_SUBMITTABLE_STATUSES.includes(props.editData?.approvalStatus || '')
  }

  /**
   * 提交表单：由父级通过 ref 调用，成功返回 true
   * @param mode draft=新建保存草稿；submit=新建并提交立项审批；save=编辑保存（缺省）
   */
  async function submit(mode: SubmitMode = 'save'): Promise<boolean> {
    const rt = runtimeRef.value
    if (!rt) return false
    const loose = isLooseMode(mode)
    // 前置校验是「读值」：用 getValue 取，避免字段权限只读键被 getModel 剔除后误判为空
    const preModel = {
      name: rt.getValue('name'),
      bidType: rt.getValue('bidType'),
      originalContractId: rt.getValue('originalContractId')
    } as Partial<Bidding>
    if (loose) {
      if (!String(preModel.name ?? '').trim()) {
        ElMessage.warning('保存草稿至少需填写项目名称')
        return false
      }
    } else if (!(await rt.validate())) {
      // 引擎校验（必填/长度/正则由字段配置驱动）
      return false
    }
    // 续标业务校验：引擎联动只负责把原合同标成必填，「凭据必须是有效合同」这条得显式写
    if (preModel.bidType === BID_TYPE_RENEWAL) {
      if (preModel.originalContractId == null) {
        ElMessage.warning('续标必须关联到期后重新招标的原合同；无可关联的原合同时请按新标立项')
        return false
      }
      const picked = originalContractOptions.value.find((c) => c.id === preModel.originalContractId)
      // 候选已排除作废态，找不到（或只找到编辑态补的占位）即意味着这份合同不再可用。
      // 占位必须一并拦下：它是为了回显补进候选的，不代表合同真的还在有效候选里
      if (!picked || picked.stale) {
        ElMessage.warning('所选原合同已不可用，请重新选择')
        return false
      }
    }
    try {
      submitting.value = true
      const model = rt.getModel()
      const deliveryOwnerIds = (model.deliveryOwnerId as number[]) || []
      const payload: Record<string, unknown> = {
        ...model,
        // 市场负责人按人员编号提交，姓名由服务端按编号取档案；展示串是派生值，不提交
        marketOwners: fromMarketOwnerValues((model.marketOwner as MarketOwnerValue[]) || []),
        deliveryOwnerIds,
        deliveryOwnerId: deliveryOwnerIds[0] ?? null,
        ownerName: fixedModel.ownerName
      }
      // 表单里的市场负责人是下拉值数组，已换成 marketOwners 提交
      delete payload.marketOwner
      if (mode === 'quick') payload.bidResult = QUICK_BID_RESULT
      // 上传招标文件维护的字段：引擎会按编排给隐藏字段初始化空值，必须剔除，
      // 否则编辑保存会把上传时填好的时间覆盖成空
      UPLOAD_OWNED_CODES.forEach((code) => delete payload[code])
      SUBMIT_STRIP_CODES.forEach((code) => delete payload[code])
      let saved: Bidding
      if (props.editData && props.editData.id) {
        const editPayload: Record<string, unknown> = { ...payload, id: props.editData.id }
        // 基本信息编辑不写入投标结果，避免覆盖结果登记。
        delete editPayload.bidResult
        const { data } = await updateBidding(editPayload as any)
        saved =
          data && typeof data === 'object' ? (data as Bidding) : (editPayload as unknown as Bidding)
        ElMessage.success('更新成功')
      } else {
        // 来自商机转化立项时带上 opportunityId；投标状态由服务端按 submitMode 决定：
        // 草稿=待提交，提交=已提交（发起立项审批），快捷创建=跳过审批直接已中标
        const submitMode = mode === 'submit' || mode === 'quick' ? mode : 'draft'
        const addPayload: Record<string, unknown> = { ...payload, submitMode }
        if (opportunityId.value) addPayload.opportunityId = opportunityId.value
        const { data } = await addBidding(addPayload as any)
        saved =
          data && typeof data === 'object' ? (data as Bidding) : (addPayload as unknown as Bidding)
        ElMessage.success(ADD_SUCCESS_TEXT[submitMode])
      }
      emit('success', saved)
      return true
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
      return false
    } finally {
      submitting.value = false
    }
  }

  /** 重置表单：重新加载配置并清空固定分区 */
  function resetForm() {
    fixedModel.ownerName = ''
    runtimeRef.value?.reload()
  }

  // 挂载时并行拉取负责人、合同、投标单位候选与续标认定窗口
  onMounted(() => {
    loadUsers()
    loadCustomers()
    loadContracts()
    loadOriginalContracts()
    loadBidderUnits()
    loadRenewalWindow()
  })

  // editData/prefill 变化时重新加载配置并回填（reload 完成后触发 onLoaded）
  watch([() => props.editData, () => props.prefill], () => {
    runtimeRef.value?.reload()
  })

  defineExpose({ submit, submitting, resetForm })
</script>

<style lang="scss" scoped>
  .bidding-info-edit {
    .source-opp {
      display: flex;
      align-items: center;
      gap: 8px;

      &__hint {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }

    // 断档软提示：警示色但不占据校验位（校验错误由引擎在同位置渲染，故留出行距）
    .gap-hint {
      margin-top: 4px;
      font-size: 12px;
      line-height: 1.5;
      color: var(--el-color-warning);
    }

    // 负责人锁定说明：与来源商机锁定提示同为次要说明文字
    .owner-hint {
      margin-top: 4px;
      font-size: 12px;
      line-height: 1.5;
      color: var(--el-text-color-secondary);
    }
  }
</style>
