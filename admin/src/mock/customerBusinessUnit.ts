// @ts-nocheck
/**
 * 甲方经营单元 Mock — 端点实现与业务量聚合
 *
 * 种子数据在 customerBusinessUnit.seed.ts，本文件只放逻辑，单向依赖 seed 不反向引用。
 * 两条链路彼此独立、不互相推导：
 *   款项/开票：单元 → 合同(businessUnitId) → 收款计划/发票记录(contractId)
 *   交付项目：单元 → 交付项目(businessUnitId)
 * 签约单元与交付单元允许不同（合同由分公司统签、交付落到下属科室），故不能由合同推导交付归属。
 */
import { mockContracts, mockPayments, mockInvoices } from './contract'
import { getCustomerDetailMock } from './customer'
import { nextBizCode } from './bizCode'
import { nowDateTime } from '@/utils/dataprocess/format'
import { recordAudit, recordUpdate } from './auditLog'
import { registerAuditReadGuard, getDeletedAuditRecord, canReadAuditRecord } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
import { mockBusinessUnits, mockUnitDeliveryProjects } from './customerBusinessUnit.seed'
import { assertUniqueFields } from './dict/uniqueCheck'
import { EFFECTIVE_STATUSES } from '@/config/contractRules'
import {
  CUSTOMER_CONTACT_PHONE_PATTERN,
  CUSTOMER_CONTACT_PHONE_MESSAGE
} from '@/config/customerRules'
import {
  registerApprovalTarget,
  takeApprover,
  submitCreateApproval,
  withApprovalMeta,
  isApproved,
  assertNoPendingApproval,
  seedCustomerApprovals
} from './customerApproval'

// 注册经营单元审计字段中文名。
// 上级单元登记的是名称侧 parentName：记录上只存 parentId，裸数字在日志里读不出是哪个单元，
// 故写端点在调用 recordUpdate 前现场派生一份带 parentName 的对象传进去（不落到记录上）。
registerEntityFields(
  'customerBusinessUnit',
  {
    name: '单元名称',
    unitType: '单元类型',
    parentName: '上级单元',
    managerName: '甲方负责人',
    managerTitle: '负责人职务',
    managerPhone: '联系电话',
    province: '所在省份',
    city: '所在城市',
    status: '状态',
    remark: '备注'
  },
  { enumMaps: { status: { 0: '停用', 1: '启用' } } }
)

/**
 * 不计入业务量统计的合同状态：未提交/已驳回尚未成立，流程作废/合同作废视同不存在。
 * 合同终止仍计入：终止前已真实签约履约过
 */
/** 经营单元表单位置（唯一性查重按该位置的字段配置） */
const UNIT_FORM_LOC = {
  menu: 'customer',
  subPage: 'customer_detail',
  subModule: 'business_unit_form'
}

/** 签约额只统计已生效合同（审批通过、扫描件已归档），与合同全景、客户全景同口径；合同数仍排除草稿/作废 */
export function isCountedContract(c) {
  return EFFECTIVE_STATUSES.includes(c.status)
}

/** 联系电话格式：与字段定义 validation.regexCustom、关键人联系电话同一条正则 */
const CONTACT_PHONE_RE = new RegExp(CUSTOMER_CONTACT_PHONE_PATTERN)

/** 单元名称反查，用于派生 parentName —— 单元可改名故不存快照 */
function unitNameOf(id) {
  if (!id) return ''
  return mockBusinessUnits.find((u) => u.id === id)?.name ?? ''
}

/** 收集单元自身 + 全部下级的 id（广度优先，自带环路守卫） */
function collectUnitIds(rootId, includeChildren) {
  if (!includeChildren) return [rootId]
  const ids = []
  const queue = [rootId]
  const guard = new Set()
  while (queue.length) {
    const id = queue.shift()
    if (guard.has(id)) continue
    guard.add(id)
    ids.push(id)
    mockBusinessUnits.filter((u) => u.parentId === id).forEach((child) => queue.push(child.id))
  }
  return ids
}

/** 不计入合同数与合同清单的状态：草稿与作废 */
const UNCOUNTED_CONTRACT_STATUS = ['未提交', '已驳回', '流程作废', '合同作废']

/** 取归属指定单元集合的有效合同（排除作废/草稿） */
function contractsOfUnits(unitIds) {
  return mockContracts.filter(
    (c) =>
      c.businessUnitId != null &&
      unitIds.includes(c.businessUnitId) &&
      !UNCOUNTED_CONTRACT_STATUS.includes(c.status)
  )
}

/**
 * 合计一组合同的收款与开票金额
 * 口径：已开票只算「已开票」状态（作废发票不计），
 * 待收款含「待收款」与「已逾期」，已收款优先取实收金额、缺失时回落计划金额。
 */
export function aggregateAmounts(contractIds) {
  const invoices = mockInvoices.filter((i) => contractIds.includes(i.contractId))
  const payments = mockPayments.filter((p) => contractIds.includes(p.contractId))
  return {
    invoicedAmount: invoices
      .filter((i) => i.status === '已开票')
      .reduce((sum, i) => sum + i.amount, 0),
    pendingInvoiceAmount: invoices
      .filter((i) => i.status === '待开票')
      .reduce((sum, i) => sum + i.amount, 0),
    receivedAmount: payments
      .filter((p) => p.status === '已收款')
      .reduce((sum, p) => sum + (p.actualAmount ?? p.planAmount), 0),
    pendingReceiveAmount: payments
      .filter((p) => p.status === '待收款' || p.status === '已逾期')
      .reduce((sum, p) => sum + p.planAmount, 0)
  }
}

/**
 * 计算单元业务量统计
 * @param unitId 单元 ID
 * @param includeChildren 是否含下级单元
 */
function calcStats(unitId, includeChildren) {
  const unitIds = collectUnitIds(unitId, includeChildren)
  const contracts = contractsOfUnits(unitIds)
  const amounts = aggregateAmounts(contracts.map((c) => c.id))
  // 交付项目按自身 businessUnitId 过滤，不从合同推导——签约单元与交付单元允许不同
  const projects = mockUnitDeliveryProjects.filter((p) => unitIds.includes(p.businessUnitId))
  return {
    contractCount: contracts.length,
    // 签约额只算已生效合同（与合同全景、客户全景同口径）
    totalAmount: contracts.filter(isCountedContract).reduce((sum, c) => sum + (c.amount ?? 0), 0),
    ...amounts,
    deliveryProjectCount: projects.length,
    inProgressCount: projects.filter((p) => p.status === '进行中').length,
    completedCount: projects.filter((p) => p.status === '已完成').length,
    // 只算在建项目：已完成/已暂停的人早已撤场，全量求和会把"在岗"说成历史累计
    serviceHeadcount: projects
      .filter((p) => p.status === '进行中')
      .reduce((sum, p) => sum + (p.serviceHeadcount ?? 0), 0)
  }
}

/** 把扁平单元数组按 parentId 组装成树（返回浅拷贝，防写回种子） */
function buildTree(flat) {
  const nodes = flat.map((u) => ({ ...u, parentName: unitNameOf(u.parentId), children: [] }))
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const roots = []
  nodes.forEach((node) => {
    const parent = node.parentId ? byId.get(node.parentId) : null
    if (parent) parent.children.push(node)
    else roots.push(node)
  })
  // 无子级时去掉空 children，避免表格渲染出可展开箭头
  nodes.forEach((n) => {
    if (!n.children.length) delete n.children
  })
  return roots
}

/**
 * 获取指定客户的经营单元树（节点含业务量派生列）
 * 筛选命中子节点时保留其祖先链，否则树断开后命中项无法展示
 */
export function getBusinessUnitTreeMock(params = {}) {
  const customerId = Number(params.customerId) || 0
  if (!customerId) return []
  getCustomerDetailMock(customerId)
  // approvedOnly：供下游选择（合同表单、上级单元）时只给审批通过的单元；单元 Tab 自身不传，审批中的也要看到
  const approvedOnly = String(params.approvedOnly) === 'true'
  let flat = mockBusinessUnits
    .filter((u) => u.customerId === customerId && (!approvedOnly || isApproved(u)))
    .map((u) => withApprovalMeta('customerBusinessUnit', u))

  const name = String(params.name ?? '').trim()
  const unitType = String(params.unitType ?? '').trim()
  const hasStatus = params.status !== undefined && params.status !== null && params.status !== ''
  if (name || unitType || hasStatus) {
    const hit = flat.filter(
      (u) =>
        (!name || u.name.includes(name)) &&
        (!unitType || u.unitType === unitType) &&
        (!hasStatus || u.status === Number(params.status))
    )
    // 补齐命中节点的祖先，保证树结构完整
    const keep = new Set(hit.map((u) => u.id))
    const hitIds = new Set(hit.map((u) => u.id))
    hit.forEach((u) => {
      let cursor = u.parentId
      const guard = new Set()
      while (cursor && !guard.has(cursor)) {
        guard.add(cursor)
        keep.add(cursor)
        cursor = flat.find((x) => x.id === cursor)?.parentId ?? null
      }
    })
    // 补位祖先自身不匹配筛选，标记 disabled 交给消费方：合同表单的 ElTreeSelect 按此置灰，
    // 否则按 status=1 取候选时，停用的父单元会跟着子单元一起冒出来且可选中。
    // 单元列表走 DynamicTable，它不读这个键，加了无副作用
    flat = flat
      .filter((u) => keep.has(u.id))
      .map((u) => (hitIds.has(u.id) ? u : { ...u, disabled: true }))
  }

  const tree = buildTree(flat)
  // 派生列按「含下级」口径计算，与详情页默认口径一致
  const decorate = (node) => {
    const stats = calcStats(node.id, true)
    node.contractCount = stats.contractCount
    node.totalAmount = stats.totalAmount
    node.deliveryProjectCount = stats.deliveryProjectCount
    node.children?.forEach(decorate)
  }
  tree.forEach(decorate)
  return tree
}

/**
 * 获取单元详情聚合数据
 * @param id 单元 ID
 * @param includeChildren 是否含下级口径
 */
export function getBusinessUnitDetailMock(id, includeChildren = true) {
  const unitId = Number(id)
  const found = mockBusinessUnits.find((u) => u.id === unitId)
  if (!found) throw new Error('经营单元不存在')
  getCustomerDetailMock(found.customerId)

  const unitIds = collectUnitIds(unitId, includeChildren)
  const contracts = contractsOfUnits(unitIds).map((c) => {
    return {
      id: c.id,
      code: c.code,
      name: c.name,
      amount: c.amount,
      status: c.status,
      // 合同状态、归档状态列与合同列表同口径，需带出在审流程与扫描件/原件归档标记
      pendingAction: c.pendingAction ?? null,
      archiveScan: c.archiveScan ?? null,
      archiveOriginal: c.archiveOriginal ?? null
    }
  })
  // 合同编号/名称读取时反查，合同改名后单元侧不会显示过期名称
  const deliveryProjects = mockUnitDeliveryProjects
    .filter((p) => unitIds.includes(p.businessUnitId))
    .map((p) => {
      const contract = mockContracts.find((c) => c.id === p.contractId)
      return { ...p, contractCode: contract?.code ?? '', contractName: contract?.name ?? '' }
    })

  return {
    // 附审批派生字段：详情显示审批状态（在途变更为「变更审批中」），与列表同口径
    unit: {
      ...withApprovalMeta('customerBusinessUnit', found),
      parentName: unitNameOf(found.parentId)
    },
    stats: calcStats(unitId, includeChildren),
    contracts,
    deliveryProjects,
    hasChildren: mockBusinessUnits.some((u) => u.parentId === unitId)
  }
}

/** 判断 targetId 是否落在 unitId 的子树内（含自身），用于拦截循环引用 */
function isDescendant(unitId, targetId) {
  return collectUnitIds(unitId, true).includes(Number(targetId))
}

/**
 * 校验上级单元合法：必须存在且与本单元同属一个客户。
 * 不拦跨客户的话，collectUnitIds 只按 parentId 递归、完全不看 customerId，
 * 含下级统计会把另一个客户的整棵子树累加进来（跨客户串账）；
 * 同时该节点在自己客户的树里找不到父，会静默升为根节点却显示着别家的上级名。
 */
function assertParentValid(customerId, parentId) {
  if (!parentId) return
  const parent = mockBusinessUnits.find((u) => u.id === Number(parentId))
  if (!parent) throw new Error('上级单元不存在')
  if (parent.customerId !== Number(customerId)) {
    throw new Error('上级单元必须是同一客户下的经营单元')
  }
}

/** 联系电话选填；填了须为手机号或座机（与关键人联系电话同一规则、同一提示） */
function assertManagerPhoneValid(phone) {
  const value = String(phone ?? '').trim()
  if (value && !CONTACT_PHONE_RE.test(value)) throw new Error(CUSTOMER_CONTACT_PHONE_MESSAGE)
}

/** 同一客户同层级不允许同名 */
function assertNameUnique(customerId, parentId, name, excludeId) {
  const duplicated = mockBusinessUnits.some(
    (u) =>
      u.customerId === Number(customerId) &&
      (u.parentId ?? null) === (parentId ?? null) &&
      u.name === name &&
      u.id !== excludeId
  )
  if (duplicated) throw new Error('同一上级下已存在同名经营单元')
}

/** 新增经营单元 */
export function addBusinessUnitMock(input) {
  // 新增须审批：先拆出审批人（必选）
  const [approver, data] = takeApprover(input)
  const parentId = data.parentId ?? null
  const name = String(data.name ?? '').trim()
  // 必填项服务端兜底：name 为空时 assertNameUnique 的等值比较查不出重复，
  // 会写进一条无名记录并产出「新增甲方经营单元「undefined」」的日志摘要
  if (!name) throw new Error('单元名称不能为空')
  if (!data.customerId) throw new Error('所属客户不能为空')
  getCustomerDetailMock(data.customerId)
  if (!data.unitType) throw new Error('单元类型不能为空')
  assertManagerPhoneValid(data.managerPhone)
  assertParentValid(data.customerId, parentId)
  assertNameUnique(data.customerId, parentId, name)
  // 字典页开启唯一性的字段：提交时对已有单元查重
  assertUniqueFields(UNIT_FORM_LOC, data, mockBusinessUnits)
  const nextId = Math.max(0, ...mockBusinessUnits.map((u) => u.id)) + 1
  const now = nowDateTime()
  const record = {
    id: nextId,
    code: nextBizCode('businessUnit', nextId, now),
    customerId: Number(data.customerId),
    parentId,
    name,
    unitType: data.unitType,
    managerName: data.managerName ?? '',
    managerTitle: data.managerTitle ?? '',
    managerPhone: data.managerPhone ?? '',
    province: data.province ?? '',
    city: data.city ?? '',
    status: data.status ?? 1,
    remark: data.remark ?? '',
    createTime: now,
    updateTime: now
  }
  mockBusinessUnits.push(record)
  recordAudit({
    entityType: 'customerBusinessUnit',
    entityId: record.id,
    entityName: record.name,
    action: 'create',
    summary: `新增甲方经营单元「${record.name}」`,
    // 快照现场补 parentName：snapshotFields 按登记的标签键取值，记录上没这个键会漏掉上级单元一行
    data: { ...record, parentName: unitNameOf(record.parentId) }
  })
  submitCreateApproval('customerBusinessUnit', record, approver)
  return { ...record }
}

/** 更新经营单元 */
export function updateBusinessUnitMock(id, data) {
  const unitId = Number(id)
  const index = mockBusinessUnits.findIndex((u) => u.id === unitId)
  if (index === -1) throw new Error('经营单元不存在')
  const current = mockBusinessUnits[index]
  getCustomerDetailMock(current.customerId)
  const parentId = data.parentId ?? null
  if (parentId && isDescendant(unitId, parentId)) {
    throw new Error('上级单元不能是自身或自身的下级')
  }
  assertParentValid(current.customerId, parentId)
  // 传了名称但为空时拒绝保存（与新增同一提示）；未传名称沿用原名
  if ('name' in data && !String(data.name ?? '').trim()) throw new Error('单元名称不能为空')
  const nextName = String(data.name ?? '').trim() || current.name
  assertNameUnique(current.customerId, parentId, nextName, unitId)
  // 变更前快照：parentName 现场按当前单元档案派生，与 after 侧同源，不会比出伪变更
  const before = { ...current, parentName: unitNameOf(current.parentId) }
  mockBusinessUnits[index] = {
    ...current,
    ...data,
    id: unitId,
    customerId: current.customerId,
    parentId,
    name: nextName,
    code: current.code,
    createTime: current.createTime,
    updateTime: nowDateTime()
  }
  const updated = mockBusinessUnits[index]
  // 单元改名后，合同记录上那份 businessUnitName（审计 diff 的载体）必须跟着刷新，
  // 否则下次编辑该合同时会凭旧名比出一行「单元名 A → 单元名 B」的伪变更，把改名记到合同头上
  if (nextName !== current.name) {
    mockContracts.forEach((c) => {
      if (c.businessUnitId === unitId) c.businessUnitName = updated.name
    })
  }
  recordUpdate('customerBusinessUnit', unitId, updated.name, before, {
    ...updated,
    parentName: unitNameOf(updated.parentId)
  })
  return { ...updated }
}

/** 删除经营单元：有下级/挂合同/挂交付项目时拦截 */
export function deleteBusinessUnitMock(id) {
  const unitId = Number(id)
  const index = mockBusinessUnits.findIndex((u) => u.id === unitId)
  if (index === -1) throw new Error('经营单元不存在')
  getCustomerDetailMock(mockBusinessUnits[index].customerId)
  assertNoPendingApproval('customerBusinessUnit', unitId)
  if (mockBusinessUnits.some((u) => u.parentId === unitId)) {
    throw new Error('该单元存在下级单元，请先删除下级')
  }
  // 占用判定含作废/草稿合同：它们同样持有 businessUnitId 引用，删了单元就成悬空引用。
  // 这与统计口径（排除作废/草稿）有意不同——能不能删看引用，算多少钱看有效性
  const contractCount = mockContracts.filter((c) => c.businessUnitId === unitId).length
  if (contractCount) throw new Error(`该单元下有 ${contractCount} 份合同，请先解除关联`)
  const projectCount = mockUnitDeliveryProjects.filter((p) => p.businessUnitId === unitId).length
  if (projectCount) throw new Error(`该单元下有 ${projectCount} 个交付项目，请先解除关联`)
  const removed = mockBusinessUnits[index]
  // 留档要在 splice 之前派生 parentName：删完再查上级会正常，但取不到自身已被移除的引用更稳妥
  const snapshot = { ...removed, parentName: unitNameOf(removed.parentId) }
  mockBusinessUnits.splice(index, 1)
  recordAudit({
    entityType: 'customerBusinessUnit',
    entityId: snapshot.id,
    entityName: snapshot.name,
    action: 'delete',
    summary: `删除甲方经营单元「${snapshot.name}」`,
    data: snapshot
  })
}

// 经营单元审批适配器：变更通过后写入复用 updateBusinessUnitMock（防环/同层重名/合同名同步）
registerApprovalTarget('customerBusinessUnit', {
  all: () => mockBusinessUnits,
  find: (id) => mockBusinessUnits.find((u) => u.id === id),
  customerIdOf: (u) => u.customerId,
  // 新增单回显：记录只存 parentId，补上级单元名称
  view: (u) => ({ ...u, parentName: unitNameOf(u.parentId) }),
  // parentName 由 parentId 派生，两侧都现场补齐，diff 才能比出「上级单元」变化
  // 口径与 updateBusinessUnitMock 一致：parentId 缺省即 null、未传名称沿用原名（空名已在 validate 拒绝）
  preview: (u, data) => {
    const parentId = data.parentId ?? null
    const name = String(data.name ?? '').trim() || u.name
    return {
      before: { ...u, parentName: unitNameOf(u.parentId) },
      after: { ...u, ...data, parentId, name, parentName: unitNameOf(parentId) }
    }
  },
  // 提交即校验，与写入端同一组守卫
  validate: (u, data) => {
    if ('name' in data && !String(data.name ?? '').trim()) throw new Error('单元名称不能为空')
    const parentId = data.parentId ?? null
    if (parentId && isDescendant(u.id, parentId)) throw new Error('上级单元不能是自身或自身的下级')
    // 只校验本次提交了的电话：未改电话时沿用原值，不因存量数据挡住其它字段的变更
    if ('managerPhone' in data) assertManagerPhoneValid(data.managerPhone)
    assertParentValid(u.customerId, parentId)
    assertNameUnique(u.customerId, parentId, String(data.name ?? '').trim() || u.name, u.id)
    assertUniqueFields(UNIT_FORM_LOC, { ...u, ...data }, mockBusinessUnits, u.id)
  },
  apply: (id, data) => updateBusinessUnitMock(id, data)
})

// 审批演示种子：新增审批（65-68）+ 变更审批（存量单元）
seedCustomerApprovals('customerBusinessUnit', [
  { targetId: 65, action: 'create', submitterId: 6, submitTime: '2026-11-05 11:00:00' },
  { targetId: 66, action: 'create', submitterId: 3, submitTime: '2026-11-04 10:30:00' },
  {
    targetId: 67,
    action: 'create',
    submitterId: 4,
    submitTime: '2026-11-01 09:45:00',
    status: '已驳回',
    comment: '苏州分行归江苏省分行直管，请挂到对应上级单元下',
    handleTime: '2026-11-01 14:10:00'
  },
  {
    targetId: 68,
    action: 'create',
    submitterId: 5,
    submitTime: '2026-10-29 15:00:00',
    status: '审批通过',
    comment: '同意',
    handleTime: '2026-10-30 09:20:00'
  },
  {
    targetId: 2,
    action: 'update',
    submitterId: 4,
    submitTime: '2026-11-05 16:20:00',
    payload: { managerName: '刘振宇', managerPhone: '025-88123405' }
  },
  {
    targetId: 62,
    action: 'update',
    submitterId: 8,
    submitTime: '2026-11-03 09:30:00',
    payload: { remark: '负责南京地区对公业务及人力外包采购' }
  },
  {
    targetId: 5,
    action: 'update',
    submitterId: 3,
    submitTime: '2026-10-24 10:15:00',
    status: '审批通过',
    payload: { managerName: '吴国平' },
    comment: '同意',
    handleTime: '2026-10-24 16:00:00'
  },
  {
    targetId: 63,
    action: 'update',
    submitterId: 6,
    submitTime: '2026-10-30 10:50:00',
    status: '已驳回',
    payload: { name: '金融科技创新部' },
    comment: '机构更名文件尚未下发，暂不变更',
    handleTime: '2026-10-30 15:30:00'
  },
  {
    targetId: 6,
    action: 'update',
    submitterId: 4,
    submitTime: '2026-11-06 10:05:00',
    payload: { managerName: '赵立新', managerPhone: '0551-65432110' }
  },
  {
    targetId: 7,
    action: 'update',
    submitterId: 5,
    submitTime: '2026-11-04 14:35:00',
    status: '审批通过',
    payload: { remark: '营销服务中心，负责省内电力营销服务统筹' },
    comment: '组织职责清晰，同意变更',
    handleTime: '2026-11-05 09:10:00'
  }
])

// ==================== 操作日志基线登记 ====================
// 单元记录不存录入人（甲方组织结构由我方维护人员录入，种子里无该字段），故走 fallbackOperator。
// 不实现 derive：单元是静态档案类数据，记录字段只支撑「新增」这一件事，
// 停用/启用没有独立时间字段可反推，硬造历史等于伪造数据。
registerAuditBaseline('customerBusinessUnit', {
  // 返回派生副本而非种子本体：基线的新增快照按登记标签键取值，记录上没有 parentName
  // 就会整行漏掉上级单元；副本也避免快照逻辑把派生值写回种子
  records: () => mockBusinessUnits.map((u) => ({ ...u, parentName: unitNameOf(u.parentId) })),
  id: (u) => u.id,
  name: (u) => u.name,
  time: (u) => u.createTime,
  fallbackOperator: '系统',
  summary: (u, name) => `新增甲方经营单元「${name}」`
})

// 操作日志读取守卫（3.5.1 通用规则）：经营单元按所属客户判定，看得到客户才看得到其单元日志
registerAuditReadGuard('customerBusinessUnit', (id) => {
  const u =
    mockBusinessUnits.find((x) => x.id === Number(id)) ||
    getDeletedAuditRecord('customerBusinessUnit', id)
  return !!u && canReadAuditRecord('customer', u.customerId)
})

/**
 * 统计客户名下全部经营单元挂的交付项目数（删除客户守卫用：有交付项目时阻止删除客户）
 * @param customerId 客户 id
 * @returns 交付项目数
 */
export function countDeliveryProjectsByCustomerMock(customerId) {
  const cid = Number(customerId)
  const unitIds = new Set(mockBusinessUnits.filter((u) => u.customerId === cid).map((u) => u.id))
  return mockUnitDeliveryProjects.filter((p) => unitIds.has(p.businessUnitId)).length
}

/**
 * 删除客户级联的撤销快照：记下经营单元表与合同单元引用的现状，
 * 客户删除任一步失败时由 deleteCustomerMock 调返回的函数整体恢复
 * @returns 恢复函数
 */
export function snapshotUnitsForCustomerDelete() {
  const units = [...mockBusinessUnits]
  const contractRefs = mockContracts.map((c) => [c, c.businessUnitId, c.businessUnitName])
  return () => {
    mockBusinessUnits.splice(0, mockBusinessUnits.length, ...units)
    contractRefs.forEach(([c, unitId, unitName]) => {
      c.businessUnitId = unitId
      c.businessUnitName = unitName
    })
  }
}

/**
 * 客户被删时级联清理其下全部单元与合同归属标记；
 * 交付项目不级联删除：有交付项目的客户已被 deleteCustomerMock 的守卫拦下
 */
export function removeUnitsByCustomerMock(customerId) {
  const cid = Number(customerId)
  const removedIds = mockBusinessUnits.filter((u) => u.customerId === cid).map((u) => u.id)
  // 级联删除也要逐条留档：删除前快照须在任何 splice 之前统一派生 parentName，
  // 上级单元同批被删，逐条边删边取会让后删的下级查不到上级名称
  const snapshots = new Map(
    mockBusinessUnits
      .filter((u) => u.customerId === cid)
      .map((u) => [u.id, { ...u, parentName: unitNameOf(u.parentId) }])
  )
  removedIds.forEach((unitId) => {
    const index = mockBusinessUnits.findIndex((u) => u.id === unitId)
    if (index !== -1) {
      const snapshot = snapshots.get(unitId)
      mockBusinessUnits.splice(index, 1)
      recordAudit({
        entityType: 'customerBusinessUnit',
        entityId: snapshot.id,
        entityName: snapshot.name,
        action: 'delete',
        summary: `删除客户时级联删除甲方经营单元「${snapshot.name}」`,
        data: snapshot
      })
    }
    // 合同侧置空而非删记录：合同本身不随客户删除消失（客户有关联业务时也删不掉），
    // 但单元没了，引用必须断开，否则合同详情会显示指向不存在单元的 id
    // id 与名称载体必须成对断开：只清 id 会在记录上留下 (null, '南京经营部') 这种自相矛盾的组合，
    // 展示层读取时按 id 重算看不出来，但审计快照按标签键取值会把残留旧名带进去
    mockContracts.forEach((c) => {
      if (c.businessUnitId === unitId) {
        c.businessUnitId = null
        c.businessUnitName = ''
      }
    })
  })
  return removedIds.length
}
