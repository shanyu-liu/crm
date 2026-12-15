// @ts-nocheck
/**
 * 客户审批申请 Mock：客户 / 客户关键人 / 甲方经营单元 的「新增 + 编辑」统一走审批
 *
 * 口径（2026-10 用户确认）：
 * - 新增：记录立即入库并标「审批中」，本模块可见、下游下拉不可选；通过后生效，驳回后可修改重新提交
 * - 编辑：改动只存进申请单（待生效变更），原数据照常生效；通过才写入原记录，驳回即丢弃
 * - 单节点审批，审批人取固定默认值（approverConfig，后续接 BPM）；停用/启用单独切换不走审批
 * - 审批记录在客户详情「审批流程」Tab 读取时派生，不另存审批流种子（避免两个真相）
 *
 * 依赖方向：三个实体模块 → 本文件（registerApprovalTarget 注册适配器），本文件不 import 实体模块，
 * 否则 customer.ts 与本文件会成环，顶层注册调用撞 TDZ（见 crm-mock-reverse-import-tdz）。
 */
import { recordAudit, diffFields } from './auditLog'
import { nowDateTime } from '@/utils/dataprocess/format'
// approverConfig 只在函数体内调用，不参与模块顶层求值
import { getNodeApprover } from './approverConfig'
// organization 不 import 任何业务模块，种子函数取提交人姓名用
import { getUserNameByIdMock, isUserSubordinateMock } from './organization'
import { assertApprover, assertCurrentPerson, currentUser, SUPER_ADMIN_ID } from './currentUser'
import {
  currentUserCanAccessData,
  assertCurrentUserCanAccessData,
  assertCurrentUserCanAccessCustomer,
  currentUserIsApproverOf,
  runAsApproverOf
} from './currentDataScope'

/** 对象类型中文名 */
const TARGET_LABELS = {
  customer: '客户',
  customerKeyPerson: '关键人',
  customerBusinessUnit: '经营单元'
}
/** 动作中文名 */
const ACTION_LABELS = { create: '新增', update: '变更' }

/**
 * 实体适配器表：key=对象类型（同审计 entityType）
 * find(id) 取记录；customerIdOf(record) 取所属客户；preview(record, data) 返回「若生效后的记录」供比对；
 * apply(id, data) 调实体原有更新逻辑真正写入
 */
const adapters = {}

/** 申请单存储（倒序：新在前） */
const requests = []
let nextRequestId = 1

/**
 * 实体模块注册审批适配器（在实体模块顶层调用）
 * @param type 对象类型
 * @param adapter { find, customerIdOf, preview, apply }
 */
export function registerApprovalTarget(type, adapter) {
  adapters[type] = adapter
  // 经营单元 / 关键人模块可能先于客户模块求值：它们铺种子时客户适配器还没注册，
  // 在途单的提交人没能按所属客户负责人校正，客户适配器到位后补做一次
  if (type === 'customer') {
    requests.forEach((req) => {
      const record = adapters[req.targetType]?.find(req.targetId)
      if (!record || !req.seeded) return
      const submitterId = seedSubmitterIdOf(req.targetType, record, req.submitterId, req.status)
      if (submitterId === req.submitterId) return
      req.submitterId = submitterId
      req.submitter = getUserNameByIdMock(submitterId)
    })
  }
}

function nowText() {
  return nowDateTime()
}

/** 记录是否已审批通过：存量数据无 approvalStatus 视为已通过 */
export function isApproved(record) {
  return !record?.approvalStatus || record.approvalStatus === '审批通过'
}

/** 取某对象在途（审批中）的申请单 */
function pendingOf(type, targetId) {
  return requests.find(
    (r) => r.targetType === type && r.targetId === Number(targetId) && r.status === '审批中'
  )
}

function ownerIdOfRequest(req) {
  const adapter = adapters[req.targetType]
  const record = adapter?.find(req.targetId)
  if (!record) return null
  if (req.targetType === 'customer') return record.ownerId
  const customerAdapter = adapters.customer
  return customerAdapter?.find(Number(req.customerId))?.ownerId
}

/** 记录是否有在途的变更申请 */
export function hasPendingChange(type, targetId) {
  return pendingOf(type, targetId)?.action === 'update'
}

/**
 * 某类对象在途（审批中）变更申请里某字段的拟改值，用于唯一性校验
 * 变更通过前新值只在申请单里，不查它会让两张改成同一值的申请先后通过
 * @param type 对象类型
 * @param key 字段名
 * @returns { targetId, value }[]
 */
export function pendingUpdateValues(type, key) {
  return requests
    .filter(
      (r) =>
        r.targetType === type &&
        r.status === '审批中' &&
        r.action === 'update' &&
        r.payload &&
        key in r.payload
    )
    .map((r) => ({ targetId: r.targetId, value: r.payload[key] }))
}

/** 给列表/详情记录挂上审批派生字段（返回浅拷贝，不写回种子） */
export function withApprovalMeta(type, record) {
  return {
    ...record,
    approvalStatus: record.approvalStatus || '审批通过',
    pendingChange: hasPendingChange(type, record.id)
  }
}

/**
 * 取审批人并剔除请求体里的审批人字段
 * 审批人取固定默认值（后续接入公司 BPM），请求体里即使带了审批人也不认，防止提交人自选审批人；
 * 仍要剔除：实体更新逻辑是 {...current, ...data} 整体展开，不剔会把审批人写进业务记录
 * @returns [审批人, 去掉审批人键后的业务数据]
 */
export function takeApprover(data) {
  // 新增/变更入口都先走这里再入库：登录人未关联人员档案时在此拦下，
  // 否则生成的申请单提交人编号为空，无人能撤回；放在入库前，避免留下没有审批单的孤儿记录
  assertCurrentPerson('提交客户审批')
  const { approverId, approverName, ...rest } = data || {}
  const node = getNodeApprover('customer', '审批')
  return [{ approverId: node.id, approverName: node.name }, rest]
}

/**
 * 审批状态前后值行（显式给出，不依赖实体登记 approvalStatus 中文名）
 * 新增申请记录本身的审批状态；变更申请原记录不动，记的是这张变更申请的状态
 */
function approvalStatusRow(action, before, after) {
  return {
    field: 'approvalStatus',
    label: action === 'update' ? '变更审批状态' : '审批状态',
    before: before || '空',
    after
  }
}

/**
 * 申请内容快照（提交时定格，审批单详情一律读它，审批期间原记录被别处修改不影响显示）
 * - 变更：原记录 + 申请载荷合成「改后」值（与审批通过时写入同一口径 preview）
 * - 新增：入库记录本身；记录只存关联 id 时由适配器 view 补派生名称
 * 深拷贝：preview 对未改动的嵌套字段（联系人、附件等）是浅展开，直接存引用会跟着原记录变
 */
function contentSnapshotOf(adapter, record, action, payload) {
  const content =
    action === 'update' && payload
      ? adapter.preview(record, payload).after
      : adapter.view
        ? adapter.view(record)
        : record
  return structuredClone(content)
}

/** 生成申请单并写操作日志 */
function createRequest(type, action, record, approver, changes = [], payload = null, prevStatus) {
  const adapter = adapters[type]
  const id = nextRequestId++
  const req = {
    id,
    serialNo: `KHSP-${String(id).padStart(4, '0')}`,
    targetType: type,
    targetId: record.id,
    targetName: record.name,
    customerId: Number(adapter.customerIdOf(record)),
    action,
    payload,
    changes,
    snapshot: contentSnapshotOf(adapter, record, action, payload),
    // 提交人姓名与编号同取 currentUser()，编号为人员档案编号（撤回按它认人），不存登录账号编号
    submitter: currentUser().name,
    submitterId: currentUser().id,
    submitTime: nowText(),
    approverId: approver.approverId,
    approverName: approver.approverName,
    status: '审批中',
    previousApprovalStatus: prevStatus || '',
    comment: '',
    handleTime: null
  }
  requests.unshift(req)
  // 明细首行为审批状态前后值；变更申请随附拟变更字段（审批通过前原记录不动，故标「拟」）
  const pendingRows = changes
    .filter((c) => c.field)
    .map((c) => ({ ...c, label: `拟变更·${c.label}` }))
  recordAudit({
    entityType: type,
    entityId: record.id,
    entityName: record.name,
    action: 'action',
    summary: `提交${TARGET_LABELS[type]}${ACTION_LABELS[action]}审批（审批人：${approver.approverName}）`,
    changes: [
      approvalStatusRow(action, action === 'update' ? '' : prevStatus, '审批中'),
      ...pendingRows
    ]
  })
  return req
}

/**
 * 新增后挂审批：实体 add 逻辑落库后调用，记录状态置「审批中」
 * @param type 对象类型
 * @param record 已入库的记录（本体引用，会就地写 approvalStatus）
 * @param approver takeApprover 拆出的审批人
 */
export function submitCreateApproval(type, record, approver) {
  // 改写前取旧状态：驳回后重提为「已驳回 → 审批中」，首次提交为「空 → 审批中」
  const prevStatus = record.approvalStatus
  record.approvalStatus = '审批中'
  createRequest(type, 'create', record, approver, [], null, prevStatus)
  return record
}
/** 剔除读取时派生的审批字段：编辑表单可能把整行回传，不剔会把派生值写进记录或比出伪变更 */
function stripMeta(data) {
  const { approvalStatus, pendingChange, id, ...rest } = data || {}
  return rest
}

/**
 * 不参与改动判定的系统字段：回传的整行带着打开表单时的旧时间戳，
 * 记录在此期间被别处更新过就会比出「改了更新时间」，把仅切换状态误判为需审批
 */
const SYSTEM_KEYS = new Set([
  'code',
  'createTime',
  'updateTime',
  'customerId',
  'creatorName',
  'creatorDept'
])

/** 比较用归一化：null/undefined → ''，对象/数组 JSON 化 */
function norm(v) {
  if (v === null || v === undefined) return ''
  return typeof v === 'object' ? JSON.stringify(v) : String(v)
}

/**
 * 编辑提交：按规则决定直接生效还是转待生效变更
 * - 无实际改动 → 不生成申请
 * - 关键人/经营单元仅切换状态 → 直接生效（停用启用不走审批）
 * - 新增被驳回的记录 → 写入修改并重新发起新增审批
 * - 其余 → 生成变更申请，原记录不动
 * @returns { pending } pending=true 表示已转审批、尚未生效
 */
export function requestUpdateApproval(type, id, data) {
  const adapter = adapters[type]
  const label = TARGET_LABELS[type]
  const record = adapter.find(Number(id))
  if (!record) throw new Error(`${label}不存在`)
  const pending = pendingOf(type, record.id)
  if (pending) {
    throw new Error(
      pending.action === 'create'
        ? `该${label}新增审批中，审批完成前不能修改`
        : `该${label}有变更审批中，审批完成前不能再次修改`
    )
  }
  const { approverId, approverName, ...body } = data || {}
  const rest = stripMeta(body)
  const { before, after } = adapter.preview(record, rest)
  // 判改动用全量键比对而非 diffFields：diffFields 只认登记过中文名的字段，
  // 附件等未登记字段改了会被当成「无改动」从而绕过审批。
  // 只比记录上本就有的键（列表行回传的合同数等派生列不算改动），且比 preview 归一后的值
  const changedKeys = Object.keys(rest).filter(
    (k) => k in before && !SYSTEM_KEYS.has(k) && norm(before[k]) !== norm(after[k])
  )
  // 新增被驳回的记录即使不改字段也允许重提（如驳回原因是审批人选错）
  if (!changedKeys.length && record.approvalStatus !== '已驳回') {
    // 用户点了保存就留痕：无改动不生成审批单，但仍记一条「保存（内容无变化）」
    recordAudit({
      entityType: type,
      entityId: record.id,
      entityName: record.name,
      action: 'update',
      changes: [],
      summary: '保存（内容无变化）'
    })
    return { pending: false }
  }
  // 提交时就跑实体校验（唯一性/防环/层级等）：只在审批通过时才校验，非法改动会先进审批、
  // 审批人点通过才报错，申请卡在审批中
  adapter.validate?.(record, rest)
  if (type !== 'customer' && changedKeys.length && changedKeys.every((k) => k === 'status')) {
    adapter.apply(record.id, rest)
    // applied 区分「仅切换状态已直接生效」与「无改动」，前端据此选提示语
    return { pending: false, applied: true }
  }
  const [approver] = takeApprover({ approverId, approverName })
  if (record.approvalStatus === '已驳回') {
    adapter.apply(record.id, rest)
    // apply 可能整体替换记录对象（客户是 mockCustomers[i] = {...}），必须重新取
    submitCreateApproval(type, adapter.find(record.id), approver)
    return { pending: true }
  }
  const changes = diffFields(type, before, after)
  // 只改了未登记中文名的字段时补一行占位，避免审批人看到空白变更明细
  if (!changes.length) changes.push({ field: '', label: '其他信息', before: '—', after: '已修改' })
  // 只存实际改动的键：整行回传时存全量会在通过时把 hasContract/customerStatus 等
  // 审批期间被别的流程改过的字段整批回滚。parentId 固定带上——经营单元的更新把缺省 parentId 当 null
  const payload = Object.fromEntries(changedKeys.map((k) => [k, rest[k]]))
  if ('parentId' in record && !('parentId' in payload)) payload.parentId = record.parentId
  createRequest(type, 'update', record, approver, changes, payload)
  return { pending: true }
}

/** 删除前守卫：审批中（新增或变更）的记录不可删 */
export function assertNoPendingApproval(type, id) {
  if (pendingOf(type, id)) {
    throw new Error(`该${TARGET_LABELS[type]}有审批中的申请，审批完成前不能删除`)
  }
}

/** 删客户前守卫：名下（客户本身/关键人/经营单元）有审批中的申请就拦截，审批完成前不能删除 */
export function assertNoPendingApprovalByCustomer(customerId) {
  const pending = requests.filter(
    (r) => r.customerId === Number(customerId) && r.status === '审批中'
  )
  // 按 客户→关键人→经营单元 固定顺序列出，不随申请先后变化
  const pendingTypes = Object.keys(TARGET_LABELS)
    .filter((t) => pending.some((r) => r.targetType === t))
    .map((t) => TARGET_LABELS[t])
  if (pendingTypes.length) {
    throw new Error(`该客户名下有审批中的${pendingTypes.join('/')}申请，审批完成前不能删除`)
  }
}

/**
 * 处理审批单（单节点：通过 / 驳回）
 * 权限：指定审批人本人或超级管理员（id=1，演示环境无角色接口，与前端判定同一口径）
 */
function handleRequest(req, body) {
  // 指定审批人（或超管）处理时不受客户负责人数据范围限制（含通过时回放变更），其余人仍走数据范围校验
  const approverIds = req.status === '审批中' ? [req.approverId] : []
  return runAsApproverOf(approverIds, () => handlePendingRequest(req, body))
}

/** 客户类审批处理本体：审批人校验、写入与日志 */
function handlePendingRequest(req, { result, comment }) {
  if (req.status !== '审批中') throw new Error('该审批单已处理')
  assertCurrentUserCanAccessData(ownerIdOfRequest(req), '客户审批单')
  // 审批人按当前登录人判定（与其它审批模块同口径），不信任请求体里的 operatorId：
  // 否则客户数据范围内的任何人填 operatorId=审批人编号 即可替审批人处理（越权）
  try {
    assertApprover({ id: req.approverId, name: req.approverName })
  } catch {
    throw new Error('仅指定审批人可处理该审批')
  }
  if (result !== '通过' && result !== '驳回') throw new Error('审批结果无效')
  const opinion = String(comment ?? '').trim()
  if (result === '驳回' && !opinion) throw new Error('驳回时请填写审批意见')
  const adapter = adapters[req.targetType]
  const record = adapter.find(req.targetId)
  if (!record) throw new Error(`${TARGET_LABELS[req.targetType]}已不存在，无法审批`)
  if (result === '通过') {
    // 变更申请在此真正写入；实体校验（税号/编码唯一等）报错时申请保持审批中，审批人可改为驳回
    if (req.action === 'update') adapter.apply(req.targetId, req.payload)
    else {
      adapter.validateCreateApproval?.(record)
      record.approvalStatus = '审批通过'
    }
  } else if (req.action === 'create') {
    record.approvalStatus = '已驳回'
  }
  req.status = result === '通过' ? '审批通过' : '已驳回'
  req.comment = opinion
  req.handleTime = nowText()
  // 处理人姓名与编号同取 currentUser()；编号为人员档案编号，「我已审批」只按它认人（超管代审即超管本人编号）
  req.handler = currentUser().name
  req.handlerId = currentUser().id
  // 变更申请通过时字段差异已由 apply 内的 recordUpdate 记一条，此处只记审批状态前后值
  const what = `${TARGET_LABELS[req.targetType]}${ACTION_LABELS[req.action]}`
  const discarded = result === '驳回' && req.action === 'update' ? '，拟变更内容已丢弃' : ''
  recordAudit({
    entityType: req.targetType,
    entityId: req.targetId,
    // apply 可能整体替换记录对象（客户），变更含改名时须重新取，否则与同次的编辑日志名称不一致
    entityName: adapter.find(req.targetId)?.name ?? record.name,
    action: 'action',
    summary: `${what}审批「审批」节点${result}，审批意见：${opinion || '无'}${discarded}`,
    changes: [approvalStatusRow(req.action, '审批中', req.status)]
  })
  return true
}
/**
 * 种子在途单的提交人：申请人须对所属客户有数据范围才能撤回自己的单。
 * 种子指定的提交人能访问所属客户（本人 / 上级 / 超管）就沿用；访问不到时改为所属客户的负责人。
 * 已结束的单不撤回，保留种子提交人
 * @param type 对象类型
 * @param record 申请对象记录
 * @param specSubmitterId 种子指定的提交人编号
 * @param status 申请单状态
 */
function seedSubmitterIdOf(type, record, specSubmitterId, status) {
  if (status !== '审批中') return specSubmitterId
  const customer =
    type === 'customer'
      ? record
      : adapters.customer?.find(Number(adapters[type].customerIdOf(record)))
  const ownerId = customer?.ownerId
  if (ownerId == null || !getUserNameByIdMock(ownerId)) return specSubmitterId
  const reach =
    Number(specSubmitterId) === Number(ownerId) ||
    Number(specSubmitterId) === SUPER_ADMIN_ID ||
    isUserSubordinateMock(specSubmitterId, ownerId)
  return reach ? specSubmitterId : Number(ownerId)
}

/**
 * 种子：铺演示申请单（各实体模块注册适配器后各调一次），不写操作日志
 * - 新增单：就地给记录写 approvalStatus（审批中/审批通过/已驳回）
 * - 变更单：审批中/已驳回的 payload 是拟改值，原记录不动；
 *   审批通过的 payload 是「改前旧值」，记录本身已是改后值，明细按 旧值 → 现值 出
 * @param type 对象类型
 * @param specs [{ targetId, action, submitterId, submitTime, status?, payload?, comment?, handleTime? }]
 */
export function seedCustomerApprovals(type, specs) {
  const adapter = adapters[type]
  if (!adapter) return
  // 历史存量记录没有落审批字段，统一补齐为已通过；演示种子随后会覆盖指定记录状态。
  adapter.all?.().forEach((record) => {
    if (!record.approvalStatus) record.approvalStatus = '审批通过'
  })
  const approver = getNodeApprover('customer', '审批')
  specs.forEach((s) => {
    const record = adapter.find(s.targetId)
    if (!record) return
    const status = s.status || '审批中'
    const submitterId = seedSubmitterIdOf(type, record, s.submitterId, status)
    let changes = []
    let payload = null
    if (s.action === 'update') {
      const { before, after } =
        status === '审批通过'
          ? {
              before: adapter.preview(record, s.payload).after,
              after: adapter.preview(record, {}).before
            }
          : adapter.preview(record, s.payload)
      changes = diffFields(type, before, after)
      if (status !== '审批通过') {
        payload = { ...s.payload }
        if ('parentId' in record && !('parentId' in payload)) payload.parentId = record.parentId
      }
    } else {
      record.approvalStatus = status
    }
    const id = nextRequestId++
    requests.push({
      id,
      serialNo: `KHSP-${String(id).padStart(4, '0')}`,
      targetType: type,
      targetId: record.id,
      targetName: record.name,
      customerId: Number(adapter.customerIdOf(record)),
      action: s.action,
      payload,
      changes,
      // 种子单同样定格申请内容；已通过的变更单记录本身即改后值（payload 为空，取记录本身）
      snapshot: contentSnapshotOf(adapter, record, s.action, payload),
      submitter: getUserNameByIdMock(submitterId),
      submitterId,
      // 种子单标记：客户适配器晚注册时只回头校正种子单的提交人，不动运行时提交的单
      seeded: true,
      submitTime: s.submitTime,
      approverId: approver.id,
      approverName: approver.name,
      status,
      comment: s.comment || '',
      handleTime: status === '审批中' ? null : s.handleTime,
      // 种子按节点审批人本人处理，处理人编号与姓名成对取自审批人配置
      ...(status === '审批中' ? {} : { handler: approver.name, handlerId: approver.id ?? null })
    })
  })
  // 三个模块分批铺种子，统一按提交时间倒序，与运行时「新在前」一致
  requests.sort((a, b) => String(b.submitTime).localeCompare(String(a.submitTime)))
}

// ==================== 审批流派生（客户详情「审批流程」Tab） ====================

/**
 * 派生实例 id 号段：与静态种子（<100）、标书审核派生（900000+）错开
 * 节点 id 由实例 id ×100 派生，号段不重叠才能保证节点 id 也不撞
 */
export const CUSTOMER_APPROVAL_ID_BASE = 800000

/**
 * 申请单状态 → 审批流状态（审批流侧词表为「已退回」）
 * 「已作废」当前无写入路径（删客户改为在途即拦截），映射仅兼容历史数据
 */
const STATUS_TO_FLOW = {
  审批中: '审批中',
  审批通过: '审批通过',
  已驳回: '已退回',
  已作废: '已撤回',
  已撤回: '已撤回'
}
const STATUS_TO_RESULT = {
  审批中: '审批中',
  审批通过: '通过',
  已驳回: '退回',
  已作废: '待审批',
  已撤回: '撤回'
}

/** 审批类别展示顺序：客户 → 关键人 → 经营单元，各自先新增后变更 */
export const CUSTOMER_APPROVAL_CATEGORIES = [
  '客户新增',
  '客户变更',
  '关键人新增',
  '关键人变更',
  '经营单元新增',
  '经营单元变更'
]

/**
 * 存量审批单缺标的编号时的回填：申请单上的对象名称与同一客户下该类对象的**当前名称**比对，
 * 只命中一条才回填其编号；重名或查不到返回 null（不回填，宁可不归属也不串到别人名下）。
 * 已知局限：对象改名后，另一对象改成了旧名，旧单会错配到后者（只影响缺编号的存量单，不越过数据范围）
 * @param type 对象类型
 * @param customerId 所属客户 ID
 * @param targetName 申请单上的对象名称
 */
export function resolveLegacyTargetId(type, customerId, targetName) {
  const adapter = adapters[type]
  if (!adapter?.all || !targetName) return null
  const hits = adapter
    .all()
    .filter((r) => Number(adapter.customerIdOf(r)) === Number(customerId) && r.name === targetName)
  return hits.length === 1 ? hits[0].id : null
}

/** 把一张申请单映射成审批流实例 */
function toFlow(req) {
  const flowId = CUSTOMER_APPROVAL_ID_BASE + req.id
  const what = `${TARGET_LABELS[req.targetType]}${ACTION_LABELS[req.action]}`
  return {
    id: flowId,
    entityType: 'customer',
    entityId: req.customerId,
    category: what,
    serialNo: req.serialNo,
    flowName: `${what}审批`,
    status: STATUS_TO_FLOW[req.status],
    initiator: req.submitter,
    initiateTime: req.submitTime,
    subject: req.targetName,
    // 标的编号：关键人/经营单元详情按它筛出本条记录的审批单（不按名称，重名不串、改名不丢）
    targetId: req.targetId ?? resolveLegacyTargetId(req.targetType, req.customerId, req.targetName),
    changes: req.changes,
    approverId: req.approverId,
    handleable: req.status === '审批中',
    nodes: [
      {
        id: flowId * 100,
        seq: 0,
        nodeName: '提交申请',
        approver: req.submitter,
        result: '通过',
        comment: `提交${what}：${req.targetName}`,
        time: req.submitTime
      },
      {
        id: flowId * 100 + 1,
        seq: 1,
        nodeName: '审批',
        approver: req.approverName,
        result: STATUS_TO_RESULT[req.status],
        comment: req.comment,
        time: req.handleTime
      }
    ]
  }
}

/** 取某客户名下全部申请单对应的审批流实例 */
export function getCustomerApprovalFlows(customerId) {
  const customer = adapters.customer?.find(Number(customerId))
  const own = requests.filter((r) => r.customerId === Number(customerId))
  // 该客户名下任一申请单的审批人可查看审批流程，不受客户负责人数据范围限制
  // 客户详情「审批流程」分区：与详情同一数据范围（含协同人员/协同部门）
  if (customer && !currentUserIsApproverOf(own.map((r) => r.approverId))) {
    assertCurrentUserCanAccessCustomer(customer, '客户审批流程')
  }
  return own.map(toFlow)
}

/**
 * 全部申请单浅拷贝（工作台审批中心只读汇总用，不暴露存储本体）
 * 可见范围：能访问所属客户，或当前用户是该单审批人
 */
export function listCustomerApprovalRequests() {
  return requests
    .filter(
      (r) =>
        currentUserCanAccessData(ownerIdOfRequest(r)) || currentUserIsApproverOf([r.approverId])
    )
    .map((r) => ({ ...r }))
}

/**
 * 申请单提交的表单内容（工作台审批单按发起表单回显用），查不到返回 null
 * 一律读提交时快照（见 contentSnapshotOf），与费用、开标结果审批同口径；
 * 无快照的历史单兜底按旧口径现算：新增=入库记录，变更=原记录 + 申请载荷 preview
 */
export function getCustomerApprovalTargetMock(requestId) {
  const req = requests.find((r) => r.id === Number(requestId))
  const adapter = req && adapters[req.targetType]
  // 该单审批人可查看申请内容，不受客户负责人数据范围限制
  if (req && !currentUserIsApproverOf([req.approverId])) {
    assertCurrentUserCanAccessData(ownerIdOfRequest(req), '客户审批单')
  }
  const record = adapter?.find(req.targetId)
  if (!record) return null
  // 返回拷贝，调用方挂派生字段不会改到快照本体；审批状态是记录的流程元数据而非申请内容，取实时值
  if (req.snapshot) {
    return { ...structuredClone(req.snapshot), approvalStatus: record.approvalStatus }
  }
  return runAsApproverOf([req.approverId], () => {
    if (req.action === 'update' && req.payload)
      return { ...adapter.preview(record, req.payload).after }
    // 新增：记录上只存关联 id 时由适配器 view 补派生名称（与 preview 同口径），无 view 原样返回
    return adapter.view ? adapter.view(record) : { ...record }
  })
}

/** 按申请单 id 处理审批（工作台审批中心分支，校验与通用端点同一套 handleRequest） */
export function handleCustomerApprovalRequestMock(requestId, body) {
  const req = requests.find((r) => r.id === Number(requestId))
  if (!req) throw new Error('审批单不存在')
  return handleRequest(req, body || {})
}

/** 申请人主动撤回客户类审批；撤回新增申请时恢复实体此前的审批状态。 */
export function withdrawCustomerApprovalRequestMock(requestId, _operatorId) {
  const req = requests.find((r) => r.id === Number(requestId))
  if (!req) throw new Error('审批单不存在')
  if (req.status !== '审批中') throw new Error('该审批单已处理')
  // 本人按 mock 侧登录人认定，不采信 operatorId 形参：调用方若透传请求体编号，任何人都能冒充申请人撤回
  const me = currentUser()
  if (req.submitterId == null || me.id == null || Number(req.submitterId) !== Number(me.id)) {
    throw new Error('仅申请人本人可撤回')
  }
  const adapter = adapters[req.targetType]
  const record = adapter?.find(req.targetId)
  if (!record) throw new Error('申请对象不存在')
  const before = { ...record }
  req.status = '已撤回'
  req.comment = '申请人主动撤回审批申请'
  req.handleTime = nowText()
  req.handler = me.name
  req.handlerId = me.id
  if (req.action === 'create') {
    record.approvalStatus = req.previousApprovalStatus || '已驳回'
  }
  recordAudit({
    entityType: req.targetType,
    entityId: req.targetId,
    entityName: record.name,
    action: 'action',
    summary: `申请人撤回${TARGET_LABELS[req.targetType]}${ACTION_LABELS[req.action]}审批`,
    before,
    after: record
  })
  return true
}

/**
 * 按审批流实例 id 处理审批（通用审批流端点的客户分支）
 * @param flowId 审批流实例 id（800000 + 申请单 id）
 */
export function handleCustomerApprovalFlowMock(flowId, body) {
  const req = requests.find((r) => r.id === Number(flowId) - CUSTOMER_APPROVAL_ID_BASE)
  if (!req) throw new Error('审批单不存在')
  return handleRequest(req, body || {})
}
