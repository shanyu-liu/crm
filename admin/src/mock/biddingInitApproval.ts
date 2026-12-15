// @ts-nocheck
/**
 * 招投标立项审批 Mock（申请单存储 + 两节点串行审批 + 审批流派生）
 *
 * 项目状态 approvalStatus 五值：待提交 / 已提交 / 审批中 / 审批通过 / 已驳回
 * - 待提交：保存草稿，尚未发起审批，可反复编辑
 * - 已提交：已发起，首节点（部门负责人）尚未处理
 * - 审批中：首节点已通过，末节点（分管领导）尚未处理
 * - 审批通过：两节点均通过，可登记投标结果
 * - 已驳回：任一节点驳回，可修改后重新提交（新开一张申请单，旧单留痕）
 * 已提交 / 审批中两态锁定项目基本信息，前端隐藏编辑入口，服务端兜底拦截。
 *
 * 依赖方向：bidding.ts → 本文件（registerInitApprovalTarget 注册适配器），本文件只 import auditLog。
 * 反向 import bidding.ts 会成环并撞 mockBiddings 的 TDZ（见 crm-mock-reverse-import-tdz）。
 */
import { recordAudit } from './auditLog'
import { nowDateTime } from '@/utils/dataprocess/format'
// 审批人取配置、处理人校验走统一底座；两者只在函数体内调用 organization，不在顶层求值
import { getNodeApprover } from './approverConfig'
import { assertApprover, currentUser } from './currentUser'
import {
  currentUserCanAccessData,
  assertCurrentUserCanAccessData,
  currentUserIsApproverOf,
  runAsApproverOf
} from './currentDataScope'
// organization 已经 currentUser 间接引入，只在函数体内调用，不新增求值依赖
import { getUserNameByIdMock } from './organization'
// 按人筛选：人员档案编号参数解析与精确匹配（D83）
import { parsePersonIdParam, samePersonId } from './personFilter'

/** 项目状态枚举（与前端 INIT_APPROVAL_STATUS_OPTIONS 同源口径） */
export const INIT_APPROVAL_STATUSES = ['待提交', '已提交', '审批中', '审批通过', '已驳回']
/** 锁定基本信息的在途态 */
const LOCKED_STATUSES = ['已提交', '审批中']
/** 可发起（或重新发起）审批的状态 */
const SUBMITTABLE_STATUSES = ['待提交', '已驳回']

/**
 * 审批节点定义（串行）：首节点部门负责人、末节点分管领导
 * 节点审批人从审批人配置（approverConfig 的 biddingInit 流程）取，建单时落到节点上；
 * 超级管理员可代任一节点处理，记录写「超级管理员（代 XX）」
 */
const INIT_APPROVAL_FLOW_KEY = 'biddingInit'
const INIT_APPROVAL_NODES = ['部门负责人审批', '分管领导审批']

/** 取节点当前配置的审批人 */
function nodeApproverOf(nodeName) {
  return getNodeApprover(INIT_APPROVAL_FLOW_KEY, nodeName)
}

/** 派生审批流实例 id 号段：客户 800000+ / 标书审核 900000+ / 作废 950000+，本模块取 700000+ */
export const BIDDING_INIT_APPROVAL_ID_BASE = 700000

/** 申请单存储（倒序：新在前） */
const requests = []
let nextRequestId = 1

/**
 * 项目适配器：find(id) 取项目本体引用；onApproved(record) 审批通过后的项目侧回调；
 * customerNameOf(record) 取所属客户现名（名称不落存储，由 bidding.ts 按客户档案反查）
 */
let adapter = null

/** bidding.ts 在种子就绪后注册项目适配器 */
export function registerInitApprovalTarget(a) {
  adapter = a
}

function nowText() {
  return nowDateTime()
}

/** 项目是否已立项审批通过（存量无字段视为已通过） */
export function isInitApproved(record) {
  return !record?.approvalStatus || record.approvalStatus === '审批通过'
}

/** 项目是否处于立项审批在途（锁定基本信息） */
export function isInitLocked(record) {
  return LOCKED_STATUSES.includes(record?.approvalStatus)
}

/** 断言项目基本信息可编辑：在途审批中的项目锁定 */
export function assertInitEditable(record) {
  if (record?.id != null && adapter)
    assertCurrentUserCanAccessData(adapter.find(record.id)?.ownerId, '招投标项目')
  if (isInitLocked(record)) {
    throw new Error(`项目立项审批${record.approvalStatus}，审批完成前不可编辑项目信息`)
  }
}
/**
 * 提交前的必填校验：草稿允许只填名称就保存，故真正的必填口径在提交时兜底
 * 与「招投标详情/基本信息」编排中 required=1 的字段对齐（截止时间改由上传招标文件填写，不在此列）
 */
const SUBMIT_REQUIRED = [
  ['name', '项目名称'],
  ['customerId', '所属客户'],
  ['bidderUnit', '投标单位'],
  ['bidType', '标的性质']
]

/** 校验项目可提交立项审批：状态须为待提交/已驳回，且必填项齐全 */
export function validateInitSubmit(record) {
  if (!SUBMITTABLE_STATUSES.includes(record.approvalStatus)) {
    throw new Error(`项目当前为「${record.approvalStatus || '审批通过'}」，不可提交立项审批`)
  }
  const missing = SUBMIT_REQUIRED.filter(([k]) => !String(record[k] ?? '').trim()).map(
    ([, label]) => label
  )
  if (missing.length) throw new Error(`请先补全以下必填项再提交审批：${missing.join('、')}`)
  if (record.bidType === '续标' && record.originalContractId == null) {
    throw new Error('续标必须关联原合同后才能提交审批')
  }
}

/** 生成一张申请单（节点全部待审批，首节点激活），不写日志、不改项目，供提交与种子共用 */
function createRequest(record, submitter, submitTime, submitterId = null) {
  const id = nextRequestId++
  const req = {
    id,
    serialNo: `LXSP-${String(id).padStart(4, '0')}`,
    biddingId: record.id,
    submitter,
    submitterId,
    submitTime,
    status: '已提交',
    currentNodeIndex: 0,
    finishTime: null,
    nodes: INIT_APPROVAL_NODES.map((nodeName, i) => {
      const approver = nodeApproverOf(nodeName)
      return {
        seq: i + 1,
        nodeName,
        approverId: approver.id,
        approverName: approver.name,
        result: i === 0 ? '审批中' : '待审批',
        comment: '',
        handler: '',
        // 处理人人员档案编号：「我已审批」只按它认人（超管代审写超管本人编号）
        handlerId: null,
        time: null
      }
    })
  }
  requests.unshift(req)
  return req
}

/**
 * 提交（或驳回后重新提交）立项审批：新开申请单，项目置「已提交」
 * @param record 项目本体引用（就地写 approvalStatus）
 */
export function submitInitApproval(record) {
  if (record?.id != null && adapter)
    assertCurrentUserCanAccessData(adapter.find(record.id)?.ownerId, '招投标项目')
  validateInitSubmit(record)
  const resubmit = record.approvalStatus === '已驳回'
  // 改写前拷贝：日志出「项目状态：待提交/已驳回 → 已提交」
  const before = { ...record }
  // 提交人姓名与编号同取 currentUser()，编号为人员档案编号（撤回按它认人），不存登录账号编号：两套编号不同源
  const me = currentUser()
  const req = createRequest(record, me.name, nowText(), me.id)
  record.approvalStatus = '已提交'
  const first = req.nodes[0]
  recordAudit({
    entityType: 'bidding',
    entityId: record.id,
    entityName: record.name,
    action: 'action',
    summary: `${resubmit ? '驳回后重新提交' : '提交'}立项审批（申请单 ${req.serialNo}，当前节点「${first.nodeName}」，审批人：${first.approverName}）`,
    before,
    after: record
  })
  return true
}
/**
 * 在申请单当前节点落一次结论并推进状态（处理与种子共用，不做权限校验、不写日志）
 * @param seeding 铺演示种子时为 true：不触发「审批通过」回调——回调会把项目最近更新时间改成当前时间，
 *   种子每次加载都重铺，项目的更新时间会随加载漂移
 * @returns 申请单处理后的状态
 */
function applyResult(req, record, { result, comment, handler, handlerId, time }, seeding = false) {
  const node = req.nodes[req.currentNodeIndex]
  node.result = result === '通过' ? '通过' : '退回'
  node.comment = comment
  node.handler = handler
  node.handlerId = handlerId ?? null
  node.time = time
  if (result === '驳回') {
    req.status = '已驳回'
    req.finishTime = time
  } else if (req.currentNodeIndex < req.nodes.length - 1) {
    req.currentNodeIndex += 1
    req.nodes[req.currentNodeIndex].result = '审批中'
    req.status = '审批中'
  } else {
    req.status = '审批通过'
    req.finishTime = time
  }
  // 项目状态与申请单状态同一词表，申请单是唯一写入方
  record.approvalStatus = req.status
  if (req.status === '审批通过' && !seeding) adapter?.onApproved?.(record)
  return req.status
}

/**
 * 处理立项审批当前节点（通过 / 驳回）
 * 权限：处理人取当前登录人（不信任请求参数里的操作人），须为当前节点审批人，超级管理员可代审；
 * 驳回必须填写意见
 * @param data { id: 申请单 id, result: '通过'|'驳回', comment }
 */
export function handleInitApprovalMock(data) {
  // 当前节点审批人（或超管）处理时不受项目负责人数据范围限制，其余人仍走数据范围校验
  const req = requests.find((r) => r.id === Number(data?.id))
  const node = req && LOCKED_STATUSES.includes(req.status) ? req.nodes[req.currentNodeIndex] : null
  return runAsApproverOf([node?.approverId], () => handleInitApproval(data))
}

/** 申请单全部节点的审批人编号（审批人查看不受项目负责人数据范围限制） */
function approverIdsOf(req) {
  return req.nodes.map((n) => n.approverId)
}

/** 立项审批处理本体：审批人校验、结论落库与日志 */
function handleInitApproval(data) {
  const { id, result, comment } = data || {}
  const req = requests.find((r) => r.id === Number(id))
  if (!req) throw new Error('立项审批单不存在')
  if (!LOCKED_STATUSES.includes(req.status)) throw new Error('该审批单已处理完毕')
  const node = req.nodes[req.currentNodeIndex]
  let handler
  try {
    handler = assertApprover({ id: node.approverId, name: node.approverName })
  } catch {
    throw new Error(`当前节点「${node.nodeName}」仅指定审批人可处理`)
  }
  if (result !== '通过' && result !== '驳回') throw new Error('审批结果无效')
  const opinion = String(comment ?? '').trim()
  if (result === '驳回' && !opinion) throw new Error('驳回时请填写审批意见')
  const record = adapter?.find(req.biddingId)
  if (!record) throw new Error('招投标项目已不存在，无法审批')
  assertCurrentUserCanAccessData(record.ownerId, '招投标项目')
  const nodeName = node.nodeName
  // 改写前拷贝：applyResult 就地改项目状态，通过时 onApproved 还会刷新更新时间
  const before = { ...record }
  const status = applyResult(req, record, {
    result,
    comment: opinion,
    handler,
    // assertApprover 已确认登录人可处理，编号取登录人档案编号（代审即超管本人）
    handlerId: currentUser().id,
    time: nowText()
  })
  const next = status === '审批中' ? req.nodes[req.currentNodeIndex] : null
  const tail =
    status === '审批通过'
      ? '，项目立项审批通过'
      : status === '已驳回'
        ? '，退回申请人修改'
        : next
          ? `，流转至「${next.nodeName}」（审批人：${next.approverName}）`
          : ''
  recordAudit({
    entityType: 'bidding',
    entityId: record.id,
    entityName: record.name,
    action: 'action',
    // 代审时 handler 为「超级管理员（代 XX）」，日志操作人与审批流处理人一致
    operator: handler,
    summary: `立项审批「${nodeName}」${result}${opinion ? `，审批意见：${opinion}` : ''}${tail}`,
    before,
    after: record
  })
  return true
}

/** 申请人撤回立项审批并解除项目基本信息锁。 */
export function withdrawInitApprovalMock(requestId, _operatorId) {
  const req = requests.find((r) => r.id === Number(requestId))
  if (!req) throw new Error('立项审批单不存在')
  if (!LOCKED_STATUSES.includes(req.status)) throw new Error('仅审批中的申请可撤回')
  // 本人按 mock 侧登录人认定，不采信 operatorId 形参：调用方若透传请求体编号，任何人都能冒充申请人撤回
  const me = currentUser()
  if (req.submitterId == null || me.id == null || Number(req.submitterId) !== Number(me.id)) {
    throw new Error('仅申请人本人可撤回')
  }
  const record = adapter?.find(req.biddingId)
  if (!record) throw new Error('招投标项目不存在，无法撤回')
  assertCurrentUserCanAccessData(record.ownerId, '招投标项目')
  const before = { ...record }
  const time = nowText()
  for (const node of req.nodes) {
    if (node.result === '审批中' || node.result === '待审批') node.result = '未开始'
  }
  req.status = '已撤回'
  req.finishTime = time
  record.approvalStatus = '待提交'
  record.updateTime = time
  recordAudit({
    entityType: 'bidding',
    entityId: record.id,
    entityName: record.name,
    action: 'action',
    operator: req.submitter,
    summary: `申请人撤回立项审批（申请单 ${req.serialNo}）`,
    before,
    after: record
  })
  return true
}
/**
 * 给申请单挂上项目实时字段（读取时派生：项目在驳回后可改名，落快照会过期）
 * 返回浅拷贝，节点数组也拷贝一份，防止调用方改写回存储
 */
function toListItem(req) {
  const b = adapter?.find(req.biddingId) || {}
  const active = LOCKED_STATUSES.includes(req.status) ? req.nodes[req.currentNodeIndex] : null
  return {
    id: req.id,
    serialNo: req.serialNo,
    biddingId: req.biddingId,
    biddingCode: b.code || '',
    biddingName: b.name || '',
    customerName: adapter?.customerNameOf?.(b) || '',
    customerId: b.customerId ?? null,
    customerGrade: adapter?.customerGradeOf?.(b) || '',
    createType: b.createType || '',
    bidType: b.bidType || '',
    budget: b.budget ?? null,
    ownerName: b.ownerName || '',
    status: req.status,
    currentNode: active?.nodeName || '',
    currentApproverId: active?.approverId ?? null,
    currentApprover: active?.approverName || '',
    submitter: req.submitter,
    submitterId: req.submitterId ?? null,
    submitTime: req.submitTime,
    finishTime: req.finishTime,
    nodes: req.nodes.map((n) => ({ ...n }))
  }
}

/**
 * 立项审批列表
 * @param params biddingName/biddingCode/status/submitterId/startTime/endTime/pendingMine/operatorId/page/pageSize
 */
export function getInitApprovalListMock(params = {}) {
  const { biddingName, biddingCode, status, submitterId, startTime, endTime, pendingMine } =
    params || {}
  const page = Number(params?.page) || 1
  const pageSize = Number(params?.pageSize) || 20
  // 过滤放在派生之后：名称/编号取项目现值
  // 可见范围：能访问所属项目，或当前用户是该单任一节点审批人
  let list = requests
    .filter((req) => {
      const record = adapter?.find(req.biddingId)
      return (
        !!record &&
        (currentUserCanAccessData(record.ownerId) || currentUserIsApproverOf(approverIdsOf(req)))
      )
    })
    .map(toListItem)
  if (Number(pendingMine) === 1) {
    // 「待我审批」按登录人认人，不采信查询参数 operatorId：传别人的编号就能窥见他人待办
    const myId = currentUser().id
    list = list.filter(
      (r) => r.currentApproverId != null && myId != null && r.currentApproverId === Number(myId)
    )
  }
  if (biddingName) list = list.filter((r) => r.biddingName.includes(biddingName))
  if (biddingCode)
    list = list.filter((r) =>
      r.biddingCode.toLowerCase().includes(String(biddingCode).toLowerCase())
    )
  if (status) list = list.filter((r) => r.status === status)
  // 提交人按人员档案编号精确匹配（D83），缺编号的单据不命中，非法编号按未选处理
  const wantedSubmitter = parsePersonIdParam(submitterId)
  if (wantedSubmitter != null) {
    list = list.filter((r) => samePersonId(r.submitterId, wantedSubmitter))
  }
  if (startTime) list = list.filter((r) => toDateKey(r.submitTime) >= startTime)
  if (endTime) list = list.filter((r) => toDateKey(r.submitTime) <= endTime)
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + pageSize),
    pagination: { page, pageSize, total: list.length }
  }
}

/** 时间文本归一为 YYYY-MM-DD 供区间比较（兼容 toLocaleString 的 2026/9/1 形态） */
function toDateKey(text) {
  const m = String(text || '').match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (!m) return ''
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
}
// ==================== 审批流派生（项目详情「审批流程」Tab） ====================

/** 申请单状态 → 审批流状态（审批流侧词表：已提交/审批中都算在途，驳回为「已退回」） */
const STATUS_TO_FLOW = {
  已提交: '审批中',
  审批中: '审批中',
  审批通过: '审批通过',
  已驳回: '已退回',
  已撤回: '已撤回'
}

/**
 * 取某项目全部立项审批申请对应的审批流实例（申请单是唯一真相，不另存审批流种子）
 * @param biddingId 招投标项目 id
 */
export function getBiddingInitApprovalFlows(biddingId) {
  const record = adapter?.find(Number(biddingId))
  const own = requests.filter((r) => String(r.biddingId) === String(biddingId))
  // 审批人查看自己名下的单不受项目负责人数据范围限制
  if (!currentUserIsApproverOf(own.flatMap(approverIdsOf))) {
    assertCurrentUserCanAccessData(record?.ownerId, '招投标项目')
  }
  return own.map((r) => {
    const flowId = BIDDING_INIT_APPROVAL_ID_BASE + r.id
    const b = adapter?.find(r.biddingId)
    const nodes = r.nodes.map((n) => ({
      id: flowId * 100 + n.seq,
      seq: n.seq,
      nodeName: n.nodeName,
      // 已处理节点显示实际处理人：代审时 handler 已是「超级管理员（代 XX）」，
      // 避免时间轴把代审误读为本人审批；未处理节点显示指定审批人
      approver: n.handler || n.approverName,
      result: n.result,
      comment: n.comment,
      time: n.time
    }))
    nodes.unshift({
      id: flowId * 100,
      seq: 0,
      nodeName: '提交申请',
      approver: r.submitter,
      result: '通过',
      comment: `提交立项审批：${b?.name || ''}`,
      time: r.submitTime
    })
    return {
      id: flowId,
      entityType: 'bidding',
      entityId: r.biddingId,
      category: '投标立项',
      serialNo: r.serialNo,
      flowName: '投标立项审批',
      status: STATUS_TO_FLOW[r.status],
      initiator: r.submitter,
      initiateTime: r.submitTime,
      nodes,
      sourceModule: '招投标立项审批',
      sourceId: r.id
    }
  })
}

/**
 * 种子：按给定处理步骤铺出演示申请单（只在 bidding.ts 种子就绪后调用一次）
 * 不写操作日志——历史动作由 bidding 审计基线的 derive 按 approvalStatus 补齐
 * @param specs [{ biddingId, submitter, submitTime, steps: [{ result, comment, time }] }]
 */
export function seedInitApprovals(specs) {
  specs.forEach((s) => {
    const record = adapter?.find(s.biddingId)
    if (!record) return
    // 提交人取项目投标负责人，编号与姓名成对：撤回只按编号认人且要过项目数据范围，
    // 种子写死的姓名可能不在档案里或不负责该项目；负责人不在档案里时回落超级管理员
    const ownerName = record.ownerId != null ? getUserNameByIdMock(record.ownerId) : ''
    const submitter = ownerName || '超级管理员'
    const submitterId = ownerName ? Number(record.ownerId) : 1
    const req = createRequest(record, submitter, s.submitTime, submitterId)
    record.approvalStatus = '已提交'
    const acts = [{ operator: submitter, summary: '提交立项审批' }]
    ;(s.steps || []).forEach((step) => {
      const node = req.nodes[req.currentNodeIndex]
      // 种子按节点审批人本人处理，编号与姓名成对取自审批人配置
      applyResult(
        req,
        record,
        { ...step, handler: node.approverName, handlerId: node.approverId ?? null },
        true
      )
      acts.push({
        operator: node.approverName,
        summary: `立项审批「${node.nodeName}」${step.result}${step.comment ? `：${step.comment}` : ''}`
      })
    })
    seedHistory.set(record.id, acts)
  })
}

/**
 * 种子申请单的历史动作快照（铺种子时冻结，供审计基线 derive 读取）
 *
 * 必须冻结而不能读实时申请单：基线对无 create 日志的种子项目每次读日志都重跑 derive，
 * 读实时数据会让运行时处理过的节点与 recordAudit 运行时日志各记一条，
 * 驳回后重新提交时 derive 还会改读新单、把种子里那次驳回从历史里抹掉
 */
const seedHistory = new Map()

/** 取种子项目的立项审批历史动作快照（非种子项目返回空数组） */
export function seedInitHistoryOf(biddingId) {
  return seedHistory.get(Number(biddingId)) || []
}

/**
 * 某项目最近一次立项审批通过的时间，即「立项日」（3.5.8.7-6）；没有通过的申请单返回空串
 * 只按本项目自己的申请单取，复制出的新项目不会沿用源项目的立项日。
 * 只读申请单、不做数据范围过滤：调用方是项目详情派生，项目本身已过数据范围校验
 * @param biddingId 招投标项目 id
 */
export function getInitApprovedTimeMock(biddingId) {
  return requests
    .filter(
      (r) => String(r.biddingId) === String(biddingId) && r.status === '审批通过' && r.finishTime
    )
    .reduce((latest, r) => (r.finishTime > latest ? r.finishTime : latest), '')
}
