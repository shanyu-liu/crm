// @ts-nocheck
/**
 * 批量导入通用关联反查（模拟后端）
 * POST /admin/sys/import/resolve-refs
 * 前端只提交文件里出现过的名称，后端按与单条录入下拉相同的口径返回命中的候选
 */
import { getCustomerTreeMock, isCustomerNameTaken } from './customer'
import { getDepartmentTreeMock, getUserListMock } from './organization'

// 后端内部全量查询（不经前后端分页接口，故不受单页上限约束）
const ALL = { page: 1, pageSize: 100000 }

/** 入参归一：去空白、去空串、去重，非数组按空处理 */
function toSet(list) {
  if (!Array.isArray(list)) return new Set()
  return new Set(list.map((s) => String(s ?? '').trim()).filter(Boolean))
}

/** 工号入参归一：在 toSet 基础上统一大写（工号前缀大写，手填小写也能命中） */
function toCodeSet(list) {
  return new Set([...toSet(list)].map((s) => s.toUpperCase()))
}

/** 递归遍历树，对名称命中的节点调用 pick 收集结果 */
function walk(tree, names, pick, out) {
  for (const node of tree || []) {
    if (names.has(node.name)) out.push(pick(node))
    if (node.children?.length) walk(node.children, names, pick, out)
  }
  return out
}

/** 用户按姓名或工号过滤，回传 id、姓名、工号与所在部门（同名人员各占一条，由导入页判定歧义） */
function pickUsers(names, codes, params) {
  if (!names.size && !codes.size) return []
  return getUserListMock({ ...params, ...ALL })
    .list.filter((u) => names.has(u.name) || codes.has(String(u.code || '').toUpperCase()))
    .map((u) => ({
      id: u.id,
      name: u.name,
      code: u.code || '',
      departmentId: u.department?.id ?? u.departmentId ?? null,
      departmentName: u.department?.name || ''
    }))
}

/**
 * 批量反查导入关联对象
 * @param data { customerUnitNames, customerNames, deptNames, userNames, activeUserNames, userCodes, activeUserCodes, takenCustomerNames }
 * @returns 各类命中的候选；客户附带等级/上级/下级名称（拜访导入带出用）
 */
export function resolveImportRefsMock(data = {}) {
  // 线索导入使用客户单位名称；其它历史导入仍可传 customerNames。
  const customerNames = toSet(data.customerUnitNames || data.customerNames)
  const deptNames = toSet(data.deptNames)

  // 客户：只认审批通过的客户（客户树默认口径），下级同样只含审批通过的
  const customers = customerNames.size
    ? walk(
        getCustomerTreeMock(),
        customerNames,
        (n) => ({
          id: n.id,
          name: n.name,
          customerGrade: n.customerGrade || '',
          parentName: n.parentName || '',
          childNames: (n.children || []).map((c) => c.name)
        }),
        []
      )
    : []
  const depts = deptNames.size
    ? walk(getDepartmentTreeMock(), deptNames, (n) => ({ id: n.id, name: n.name }), [])
    : []

  return {
    customers,
    depts,
    users: pickUsers(toSet(data.userNames), toCodeSet(data.userCodes), {}),
    activeUsers: pickUsers(toSet(data.activeUserNames), toCodeSet(data.activeUserCodes), {
      status: 1
    }),
    // 客户名称全系统唯一：返回已被占用的名称（含审批中/已驳回及在途改名），供客户导入预检
    takenCustomerNames: [...toSet(data.takenCustomerNames)].filter((n) => isCustomerNameTaken(n))
  }
}
