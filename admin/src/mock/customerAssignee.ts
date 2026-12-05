// @ts-nocheck
/**
 * 客户「协同归属」：主客户经理之外，客户还可归属多个人员或部门
 *
 * - 存储只落 { type, id }，名称读取时按组织档案实时反查（人员/部门可改名，落快照会静默过期）
 * - 选部门 = 该部门及下级部门的在职人员都算该客户的客户经理
 * - 商机归属通过创建人、线索负责人继承或负责人手动调整确定
 *
 * 只依赖 organization（不 import 任何业务模块），customer.ts 顶层调用不会撞 TDZ
 */
import {
  getUserNameByIdMock,
  isUserActiveMock,
  getDepartmentNameByIdMock,
  isUserInDepartmentTreeMock
} from './organization'

const TYPES = ['user', 'dept']

/**
 * 规范化协同归属：只留 { type, id }、去重、剔除与主客户经理相同的人员
 * @param list 提交的协同归属（可带 name，一律丢弃）
 * @param ownerId 生效后的主客户经理
 */
export function normalizeAssignees(list, ownerId) {
  if (!Array.isArray(list)) return []
  const seen = new Set()
  const out = []
  for (const item of list) {
    const type = item?.type
    const id = Number(item?.id)
    // 未选对象的空行（id 缺省/0）直接丢弃
    if (!TYPES.includes(type) || !Number.isFinite(id) || id <= 0) continue
    if (type === 'user' && ownerId != null && id === Number(ownerId)) continue
    const key = `${type}:${id}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ type, id, ...(item?.isExpectedOwner === true ? { isExpectedOwner: true } : {}) })
  }
  return out
}

/** 单项是否已失效（人员档案或部门被删除） */
function isMissing(a) {
  return a.type === 'user' ? !getUserNameByIdMock(a.id) : !getDepartmentNameByIdMock(a.id)
}

/**
 * 保存前校验：引用的人员/部门必须存在；本次新加的人员必须在职
 * 只校验本次提交了协同归属的情况，不让与之无关的字段修改被历史失效项卡住。
 * 已在名单里、之后才停用的人员放行：否则改任何字段都得先把他删掉
 * @param list 规范化后的协同归属
 * @param prev 当前已生效的协同归属（新增传空）
 */
export function assertAssigneesExist(list, prev = []) {
  const missing = (list || []).filter(isMissing)
  if (missing.length) {
    const kinds = [...new Set(missing.map((a) => (a.type === 'user' ? '人员' : '部门')))]
    throw new Error(`协同归属中有已删除的${kinds.join('/')}，请移除后再保存`)
  }
  const existing = new Set((prev || []).filter((a) => a.type === 'user').map((a) => a.id))
  const inactive = (list || []).filter(
    (a) => a.type === 'user' && !existing.has(a.id) && !isUserActiveMock(a.id)
  )
  if (inactive.length) {
    const names = inactive.map((a) => getUserNameByIdMock(a.id)).join('、')
    throw new Error(`协同归属不能添加已停用人员：${names}`)
  }
}

/** 单项展示名：部门加「（部门）」后缀，停用人员加「（已停用）」，已删除显「（已删除）」 */
function labelOf(a) {
  if (a.type === 'dept') {
    const name = getDepartmentNameByIdMock(a.id)
    return name ? `${name}（部门）` : '（已删除部门）'
  }
  const name = getUserNameByIdMock(a.id)
  if (!name) return '（已删除人员）'
  return isUserActiveMock(a.id) ? name : `${name}（已停用）`
}

/** 协同归属展示文本（列表列/详情/导出/操作日志共用），无协同归属返回空串 */
export function assigneesTextOf(list) {
  return (list || []).map(labelOf).join('、')
}

/** 补名称供编辑表单回显：{ type, id, name }，name 为档案原名（不带后缀） */
export function withAssigneeNames(list) {
  return (list || []).map((a) => ({
    ...a,
    name: a.type === 'dept' ? getDepartmentNameByIdMock(a.id) : getUserNameByIdMock(a.id)
  }))
}

/**
 * 某人员是否为该客户的客户经理：主客户经理，或协同归属命中（本人 / 所在部门在协同部门树内）
 * 协同归属只认在职人员：停用后仍显示在名单里，但不再命中筛选
 */
export function isCustomerManagedBy(customer, userId) {
  const uid = Number(userId)
  if (Number(customer.ownerId) === uid) return true
  if (!isUserActiveMock(uid)) return false
  return (customer.assignees || []).some((a) =>
    a.type === 'user' ? a.id === uid : isUserInDepartmentTreeMock(uid, a.id)
  )
}
