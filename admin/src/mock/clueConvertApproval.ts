// @ts-nocheck
/**
 * 线索转商机审批 Mock（申请单存储 + 单节点审批 + 审批流派生）
 *
 * 线索转化审批状态 convertApprovalStatus：空（未发起）/ 审批中 / 已驳回；审批通过即生成商机，以 converted=true 表示
 * - 提交：新开申请单，完整商机字段和客户单位存入申请单（通过时才回写线索，驳回不留半途关联）
 * - 通过：调线索适配器 convert 执行原转化逻辑（负责人沿用线索负责人）
 * - 驳回：须填意见；线索可再次提交，新开申请单，旧单留痕
 * 审批人取 approverConfig 的 clueConvert 流程（固定默认值，后续接入公司 BPM），超级管理员可代审。
 *
 * 依赖方向：clue.ts → 本文件（registerClueConvertTarget 注册适配器），本文件不 import clue.ts，
 * 反向 import 会成环并撞 mockClues 的 TDZ（见 crm-mock-reverse-import-tdz）。
 */
import { recordAudit } from './auditLog'
import { nowDateTime } from '@/utils/dataprocess/format'
import { isClueConvertLocked } from '@/utils/convertApproval'
// 审批人取配置、处理人校验走统一底座；两者只在函数体内调用 organization，不在顶层求值
import { getNodeApprover } from './approverConfig'
import { assertApprover, currentUser, isSuperAdmin } from './currentUser'
import {
  currentUserCanAccessData,
  assertCurrentUserCanAccessData,
  currentUserIsApproverOf,
  runAsApproverOf
} from './currentDataScope'
// organization 已经 currentUser 间接引入，只在函数体内调用，不新增求值依赖
import { getUserNameByIdMock, uniqueUserIdByName } from './organization'

/** 审批流程标识与唯一节点 */
const FLOW_KEY = 'clueConvert'
const NODE_NAME = '线索转化审批'

/** 派生审批流实例 id 号段：690000+（其余号段见 approvalFlow / 各审批模块常量） */
export const CLUE_CONVERT_APPROVAL_ID_BASE = 690000

/** 申请单存储（倒序：新在前） */
const requests = []
let nextRequestId = 1

/**
 * 线索适配器：find(id) 取线索本体引用；convert(clue, payload) 审批通过后按完整商机字段执行转化并返回 { opportunityId }；
 * customerUnitOf(customerId) 按档案校验客户单位（仅审批通过的客户），查不到返回 null
 */
let adapter = null

/** clue.ts 在种子就绪后注册线索适配器 */
export function registerClueConvertTarget(a) {
  adapter = a
}

/** 线索转商机审批在途判定：定义在 utils/convertApproval（前端与 mock 共用），此处转出供 mock 各模块沿用 */
export { isClueConvertLocked }

/**
 * 线索可提交转商机的前置校验（与原直接转化同口径）：未转化、未作废、爬虫线索已审核有效、有负责人、无在途审批
 */
export function assertClueConvertable(clue) {
  if (clue.converted) throw new Error('该线索已转化为商机，不可重复转化')
  if (isClueConvertLocked(clue)) throw new Error('该线索转商机审批中，不可重复提交')
  if (clue.validStatus === 2) throw new Error('该线索已作废，不可转商机')
  // 爬虫线索须审核有效：待审核/审核无效的不可绕过审核直接转（手工等无审核态线索 auditStatus 为 null）
  if (clue.auditStatus === 1) throw new Error('该爬虫线索尚未审核，不可转商机')
  if (clue.auditStatus === 3) throw new Error('该爬虫线索审核无效，不可转商机')
  // 无负责人（公海/待分配）不可转，避免生成无归属商机
  if (!clue.ownerId) throw new Error('该线索尚未分配负责人，不可转商机')
}

/**
 * 当前登录人能否提交该线索的转商机审批：线索负责人本人或超级管理员
 * 只按人员档案编号匹配（登录账号编号与档案编号不同源，me.id 已是档案编号）；
 * 线索只记了负责人姓名时，仅当该姓名在档案中唯一才换成编号比对，重名、查无此人或 me.id 为空一律不认定
 */
export function canSubmitClueConvert(clue) {
  if (!clue) return false
  if (isSuperAdmin()) return true
  const me = currentUser()
  const ownerId = clue.ownerId != null ? Number(clue.ownerId) : uniqueUserIdByName(clue.ownerName)
  return ownerId != null && me.id != null && ownerId === Number(me.id)
}

/**
 * 解析本次转化的客户单位和完整商机字段：客户单位按档案校验，字段快照随申请单冻结。
 * @returns {{customerId:number, customerUnitName:string, opportunityFields:Record<string, any>}}
 */
function resolveUnit(clue, data) {
  let unit = null
  if (data?.customerId != null && data.customerId !== '') {
    unit = adapter?.customerUnitOf?.(Number(data.customerId))
    if (!unit) throw new Error('所属客户不存在或未审批通过')
  }
  const customerId = unit ? unit.id : clue.customerId
  const customerUnitName = unit ? unit.name : clue.customerUnitName
  if (customerId == null) throw new Error('转商机前须先关联客户单位')
  return {
    customerId,
    customerUnitName: customerUnitName || '',
    opportunityFields: data?.opportunityFields || data || {}
  }
}
/** 生成一张申请单（节点待审批），不写日志、不改线索，供提交与种子共用 */
function createRequest(
  clue,
  unit,
  submitter,
  submitTime,
  submitterId = null,
  duplicateMatches = []
) {
  const id = nextRequestId++
  const approver = getNodeApprover(FLOW_KEY, NODE_NAME)
  const req = {
    id,
    serialNo: `XSZH-${String(id).padStart(4, '0')}`,
    clueId: clue.id,
    // 客户单位与完整商机字段定格在申请单：审批人看到的即申请人提交的，通过时才回写线索
    customerId: unit.customerId,
    customerUnitName: unit.customerUnitName,
    duplicateMatches,
    // 冻结转化时的完整商机字段，审批人可同时核对线索原值与商机拟生成值
    // 先提供线索可带出的默认值，再合并申请人填写的商机表单，最后锁定客户单位。
    opportunityFields: Object.assign(
      {
        name: `${unit.customerUnitName}（线索转化）`,
        contactName: clue.contactName || '',
        contactPhone: clue.contactPhone || '',
        contactAddress: clue.contactAddress || '',
        businessRegion: (clue.regionPath || []).join('/'),
        // 商机详情由转化表单单独填写，不复用线索详情
        detail: '',
        attachments: Array.isArray(clue.attachments)
          ? clue.attachments.map((file) => ({ ...file }))
          : [],
        source: 5,
        leadLevel: clue.leadLevel || '',
        leadObtainDate: clue.createTime || '',
        budget: 0,
        businessTypes: [],
        industryLine: '',
        relatedTenderUrl: ''
      },
      unit.opportunityFields || {},
      {
        customerId: unit.customerId,
        customerUnitName: unit.customerUnitName,
        customerName: unit.customerUnitName
      }
    ),
    submitter,
    submitterId,
    submitTime,
    status: '审批中',
    approverId: approver.id,
    approverName: approver.name,
    handler: '',
    // 处理人人员档案编号：「我已审批」只按它认人（超管代审写超管本人编号）
    handlerId: null,
    comment: '',
    handleTime: null,
    opportunityId: null
  }
  requests.unshift(req)
  return req
}

/**
 * POST /admin/crm/clue/convert/:id：提交（或驳回后重新提交）线索转商机审批
 * @param id 线索 ID
 * @param data 完整商机表单字段（含 customerId；线索未关联客户单位时必填）
 * @returns {{requestId:number}} 新申请单 ID
 */
export function submitClueConvertMock(id, data = {}) {
  const clue = adapter?.find(Number(id))
  if (!clue) throw new Error('线索不存在')
  assertCurrentUserCanAccessData(clue.ownerId, '线索')
  assertClueConvertable(clue)
  if (!canSubmitClueConvert(clue)) {
    throw new Error(`仅线索负责人「${clue.ownerName || '-'}」或超级管理员可提交转商机审批`)
  }
  const unit = resolveUnit(clue, data)
  const opportunityFields = data?.opportunityFields || data || {}
  const duplicateMatches =
    adapter?.findDuplicates?.(unit.customerId, opportunityFields.contactName) || []
  const resubmit = clue.convertApprovalStatus === '已驳回'
  const before = { ...clue }
  // 提交人姓名与编号同取 currentUser()，编号为人员档案编号（撤回按它认人），不存登录账号编号
  const me = currentUser()
  const req = createRequest(
    clue,
    { ...unit, opportunityFields },
    me.name,
    nowDateTime(),
    me.id,
    duplicateMatches
  )
  clue.convertApprovalStatus = '审批中'
  clue.updateTime = nowDateTime()
  recordAudit({
    entityType: 'clue',
    entityId: clue.id,
    entityName: clue.customerUnitName || clue.customerName || '',
    action: 'action',
    summary: `${resubmit ? '驳回后重新提交' : '提交'}转商机审批（申请单 ${req.serialNo}，客户单位：${unit.customerUnitName}，${duplicateMatches.length ? `命中 ${duplicateMatches.length} 条重复商机，` : ''}审批人：${req.approverName}）`,
    before,
    after: clue
  })
  return { requestId: req.id }
}

/**
 * 处理转商机审批（通过 / 驳回）
 * 权限：处理人取当前登录人（不信任请求参数），须为节点审批人，超级管理员可代审；驳回必须填意见。
 * 通过时转化失败（客户单位失效、负责人停用等）抛错，申请单保持审批中，审批人可改为驳回
 * @param requestId 申请单 id
 * @param body { result: '通过'|'驳回', comment }
 */
export function handleClueConvertRequestMock(requestId, body = {}) {
  // 指定审批人（或超管）处理时不受线索负责人数据范围限制（含通过时生成商机），其余人仍走数据范围校验
  const pending = requests.find((r) => r.id === Number(requestId) && r.status === '审批中')
  return runAsApproverOf([pending?.approverId], () => handleClueConvertRequest(requestId, body))
}

/** 转商机审批处理本体：审批人校验、转化与日志 */
function handleClueConvertRequest(requestId, body = {}) {
  const req = requests.find((r) => r.id === Number(requestId))
  if (!req) throw new Error('转商机审批单不存在')
  if (req.status !== '审批中') throw new Error('该审批单已处理')
  let handler
  try {
    handler = assertApprover({ id: req.approverId, name: req.approverName })
  } catch {
    throw new Error(`当前节点「${NODE_NAME}」仅指定审批人可处理`)
  }
  const { result } = body
  if (result !== '通过' && result !== '驳回') throw new Error('审批结果无效')
  const opinion = String(body.comment ?? '').trim()
  if (result === '驳回' && !opinion) throw new Error('驳回时请填写审批意见')
  const clue = adapter?.find(req.clueId)
  if (!clue) throw new Error('线索已不存在，无法审批')
  assertCurrentUserCanAccessData(clue.ownerId, '线索')
  const before = { ...clue }
  let tail = '，退回申请人'
  if (result === '通过') {
    // 客户单位在途期间可能失效：按档案重新校验，失效则报错不落结论
    const unit = adapter.customerUnitOf?.(req.customerId)
    if (!unit) throw new Error('申请单所选客户单位已不存在或未审批通过，请驳回后重新补选')
    const { opportunityId, opportunityName } = adapter.convert(clue, {
      customerId: unit.id,
      customerUnitName: unit.name,
      opportunityFields: req.opportunityFields
    })
    req.opportunityId = opportunityId
    clue.convertApprovalStatus = null
    tail = `，生成商机「${opportunityName}」`
  } else {
    clue.convertApprovalStatus = '已驳回'
  }
  req.status = result === '通过' ? '审批通过' : '已驳回'
  req.comment = opinion
  req.handler = handler
  req.handlerId = currentUser().id
  req.handleTime = nowDateTime()
  clue.updateTime = req.handleTime
  recordAudit({
    entityType: 'clue',
    entityId: clue.id,
    entityName: clue.customerUnitName || clue.customerName || '',
    action: 'action',
    // 代审时 handler 为「超级管理员（代 XX）」，日志操作人与审批流处理人一致
    operator: handler,
    summary: `转商机审批「${NODE_NAME}」${result}${opinion ? `，审批意见：${opinion}` : ''}${tail}`,
    before,
    after: clue
  })
  return true
}

/** 申请人撤回仍在途的转化申请，解除线索锁定并保留已完成历史。 */
export function withdrawClueConvertRequestMock(requestId, _operatorId) {
  const req = requests.find((r) => r.id === Number(requestId))
  if (!req) throw new Error('转商机审批单不存在')
  if (req.status !== '审批中') throw new Error('仅审批中的申请可撤回')
  // 本人按 mock 侧登录人认定，不采信 operatorId 形参：调用方若透传请求体编号，任何人都能冒充申请人撤回
  const me = currentUser()
  if (req.submitterId == null || me.id == null || Number(req.submitterId) !== Number(me.id)) {
    throw new Error('仅申请人本人可撤回')
  }
  const clue = adapter?.find(req.clueId)
  if (!clue) throw new Error('线索已不存在，无法撤回')
  assertCurrentUserCanAccessData(clue.ownerId, '线索')
  const before = { ...clue }
  const time = nowDateTime()
  req.status = '已撤回'
  req.comment = '申请人主动撤回审批申请'
  req.handler = req.submitter
  req.handlerId = req.submitterId ?? null
  req.handleTime = time
  clue.convertApprovalStatus = '已撤回'
  clue.updateTime = time
  recordAudit({
    entityType: 'clue',
    entityId: clue.id,
    entityName: clue.customerUnitName || clue.customerName || '',
    action: 'action',
    operator: req.submitter,
    summary: `申请人撤回转商机审批（申请单 ${req.serialNo}）`,
    before,
    after: clue
  })
  return true
}
/** 申请单可见：能访问所属线索，或当前用户是该单审批人（审批人不受线索负责人数据范围限制） */
function canViewRequest(r) {
  return (
    currentUserCanAccessData(adapter?.find(r.clueId)?.ownerId) ||
    currentUserIsApproverOf([r.approverId])
  )
}

/** 某线索全部申请单的审批人编号 */
function approverIdsOfClue(clueId) {
  return requests.filter((r) => String(r.clueId) === String(clueId)).map((r) => r.approverId)
}

/** 全部申请单浅拷贝（工作台审批中心只读汇总用，不暴露存储本体） */
export function listClueConvertRequests() {
  return requests.filter(canViewRequest).map((r) => ({ ...r }))
}

/**
 * 按线索 id 取线索本体浅拷贝（审批中心详情回显用），查不到返回 null
 * 该线索任一转商机申请单的审批人可查看
 */
export function getClueConvertTargetMock(clueId) {
  const clue = adapter?.find(Number(clueId))
  if (clue && !currentUserIsApproverOf(approverIdsOfClue(clueId))) {
    assertCurrentUserCanAccessData(clue.ownerId, '线索')
  }
  return clue ? { ...clue } : null
}

// ==================== 审批流派生（线索详情「审批流程」页签） ====================

/** 申请单状态 → 审批流状态 / 节点结论（审批流侧词表驳回为「已退回」「退回」） */
const STATUS_TO_FLOW = {
  审批中: '审批中',
  审批通过: '审批通过',
  已驳回: '已退回',
  已撤回: '已撤回'
}
const STATUS_TO_RESULT = { 审批中: '审批中', 审批通过: '通过', 已驳回: '退回', 已撤回: '撤回' }

/** 把一张申请单映射成审批流实例 */
function toFlow(req) {
  const flowId = CLUE_CONVERT_APPROVAL_ID_BASE + req.id
  const handled = req.status !== '审批中'
  return {
    id: flowId,
    entityType: 'clue',
    entityId: req.clueId,
    category: '线索转商机',
    serialNo: req.serialNo,
    flowName: '线索转商机审批',
    status: STATUS_TO_FLOW[req.status],
    initiator: req.submitter,
    initiateTime: req.submitTime,
    subject: req.customerUnitName,
    approverId: req.approverId,
    handleable: req.status === '审批中',
    nodes: [
      {
        id: flowId * 100,
        seq: 0,
        nodeName: '提交申请',
        approver: req.submitter,
        result: '通过',
        comment: `提交转商机审批，客户单位：${req.customerUnitName}`,
        time: req.submitTime
      },
      {
        id: flowId * 100 + 1,
        seq: 1,
        nodeName: NODE_NAME,
        // 已处理显示实际处理人（代审为「超级管理员（代 XX）」），未处理显示指定审批人
        approver: (handled && req.handler) || req.approverName,
        result: STATUS_TO_RESULT[req.status],
        comment: req.comment,
        time: req.handleTime
      }
    ]
  }
}

/** 取某线索全部转商机申请单对应的审批流实例 */
export function getClueConvertApprovalFlows(clueId) {
  const clue = adapter?.find(Number(clueId))
  if (clue && !currentUserIsApproverOf(approverIdsOfClue(clueId))) {
    assertCurrentUserCanAccessData(clue.ownerId, '线索')
  }
  return requests.filter((r) => String(r.clueId) === String(clueId)).map(toFlow)
}

/**
 * 取由转商机审批生成某商机的那张申请单对应的审批流（商机详情「审批流程」页签用）
 * 只读展示：生成商机时申请单必已通过，实体改挂商机，处理入口仍在线索侧
 * @param opportunityId 商机 ID
 */
export function getClueConvertFlowsByOpportunity(opportunityId) {
  return requests
    .filter((r) => r.opportunityId != null && String(r.opportunityId) === String(opportunityId))
    .filter(canViewRequest)
    .map((r) => ({ ...toFlow(r), entityType: 'opportunity', entityId: r.opportunityId }))
}

/**
 * 按审批流实例 id 处理审批（通用审批流端点的线索分支）
 * @param flowId 审批流实例 id（690000 + 申请单 id）
 */
export function handleClueConvertFlowMock(flowId, body) {
  return handleClueConvertRequestMock(Number(flowId) - CLUE_CONVERT_APPROVAL_ID_BASE, body)
}

/**
 * 种子：铺演示申请单（只在 clue.ts 种子就绪、注册适配器后调用一次），不写操作日志
 * 已转化线索的种子须配 approve（审批通过并关联已生成的商机），否则「已转商机」却查不到审批流
 * @param specs [{ clueId, submitter, submitTime, customerId, customerUnitName,
 *   reject?: { comment, time }, approve?: { comment, time, opportunityId } }]
 */
export function seedClueConvertApprovals(specs) {
  specs.forEach((s) => {
    const clue = adapter?.find(s.clueId)
    if (!clue) return
    // 提交人取线索负责人，编号与姓名成对：撤回只按编号认人且要过线索数据范围；
    // 负责人不在档案里时回落超级管理员
    const ownerName = clue.ownerId != null ? getUserNameByIdMock(clue.ownerId) : ''
    const req = createRequest(
      clue,
      { customerId: s.customerId, customerUnitName: s.customerUnitName },
      ownerName || '超级管理员',
      s.submitTime,
      ownerName ? Number(clue.ownerId) : 1
    )
    clue.convertApprovalStatus = '审批中'
    if (s.reject) {
      req.status = '已驳回'
      req.comment = s.reject.comment
      req.handler = req.approverName
      req.handlerId = req.approverId ?? null
      req.handleTime = s.reject.time
      clue.convertApprovalStatus = '已驳回'
    } else if (s.approve) {
      // 通过即已转化：线索 converted 由 clue.ts 种子置位，这里只补申请单结论与商机关联
      req.status = '审批通过'
      req.comment = s.approve.comment || ''
      req.handler = req.approverName
      req.handlerId = req.approverId ?? null
      req.handleTime = s.approve.time
      req.opportunityId = s.approve.opportunityId
      clue.convertApprovalStatus = null
    }
  })
}
