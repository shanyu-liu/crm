// @ts-nocheck
/**
 * 合同批量导入：关联名称批量反查（模拟后端）
 * POST /admin/crm/contract/import/resolve-refs
 * 前端只提交文件里出现过的名称/编号，后端按与单条录入相同的口径返回匹配到的候选；
 * 是否唯一、是否已中标、挂靠类型是否合法等逐行校验仍由前端按候选判断，以便给出逐行错误
 */
import { getCustomerTreeMock } from './customer'
import { getContractSubjectListMock } from './contractSubject'
import { getDepartmentTreeMock, getUserListMock } from './organization'
import { getContractListMock } from './contract'
import { getBiddingListMock } from './bidding'
import { CONTRACT_PARENT_TYPES, DEAD_STATUSES } from '@/config/contractRules'

// 后端内部全量查询（不经前后端分页接口，故不受单页上限约束）
const ALL = { page: 1, pageSize: 100000 }

// 可作上级合同的类型并集（框架合同/单项合同/子合同）
const PARENT_TYPES = Array.from(new Set(Object.values(CONTRACT_PARENT_TYPES).flat()))

/** 入参归一：去空白、去空串、去重，非数组按空处理 */
function uniq(list) {
  if (!Array.isArray(list)) return []
  return Array.from(new Set(list.map((s) => String(s ?? '').trim()).filter(Boolean)))
}

/** 递归展平树，收集名称命中的节点 */
function collectTree(tree, names, out) {
  for (const node of tree || []) {
    if (names.has(node.name)) out.push({ id: node.id, name: node.name })
    if (node.children?.length) collectTree(node.children, names, out)
  }
  return out
}

/** 递归展平客户树，收集编号（不区分大小写）或名称命中的客户，回传编号供同名客户区分 */
function collectCustomers(tree, refs, codes, out) {
  for (const node of tree || []) {
    const code = String(node.code || '')
    if (refs.has(node.name) || (code && codes.has(code.toUpperCase()))) {
      out.push({ id: node.id, name: node.name, code })
    }
    if (node.children?.length) collectCustomers(node.children, refs, codes, out)
  }
  return out
}

/**
 * 批量反查合同导入的关联对象
 * @param data { customerNames, subjectNames, deptNames, userNames, userCodes, parentCodes, biddingRefs }
 * @returns 各类匹配到的候选（同名客户/部门/用户会返回多条，由前端判定歧义）
 */
export function resolveContractImportRefsMock(data = {}) {
  // 客户列可填客户编号或名称：同一批值既按名称、也按编号（统一大写）命中
  const customerNames = new Set(uniq(data.customerNames))
  const customerCodes = new Set([...customerNames].map((s) => s.toUpperCase()))
  const subjectNames = new Set(uniq(data.subjectNames))
  const deptNames = new Set(uniq(data.deptNames))
  const userNames = new Set(uniq(data.userNames))
  // 人员工号（市场人员/归档人共用）：统一大写，手填小写也能命中
  const userCodes = new Set(uniq(data.userCodes).map((s) => s.toUpperCase()))
  const parentCodes = new Set(uniq(data.parentCodes))
  const biddingRefs = new Set(uniq(data.biddingRefs))

  // 客户：只认审批通过的客户（与合同表单客户树同口径）
  const customers = customerNames.size
    ? collectCustomers(getCustomerTreeMock(), customerNames, customerCodes, [])
    : []
  // 我方合同主体：只认启用状态
  const subjects = subjectNames.size
    ? getContractSubjectListMock({ status: 1, ...ALL })
        .list.filter((s) => subjectNames.has(s.subjectName))
        .map((s) => ({ id: s.id, name: s.subjectName }))
    : []
  const depts = deptNames.size ? collectTree(getDepartmentTreeMock(), deptNames, []) : []
  // 人员（市场人员/归档人）：只认启用用户；按姓名或工号命中，回传工号供同名人员区分
  const users =
    userNames.size || userCodes.size
      ? getUserListMock({ status: 1, ...ALL })
          .list.filter(
            (u) => userNames.has(u.name) || userCodes.has(String(u.code || '').toUpperCase())
          )
          .map((u) => ({ id: u.id, name: u.name, code: u.code || '' }))
      : []
  // 上级合同：只认可作上级的类型且未失效
  const parents = parentCodes.size
    ? getContractListMock({ contractTypes: PARENT_TYPES.join(','), ...ALL })
        .list.filter((c) => parentCodes.has(c.code) && !DEAD_STATUSES.includes(c.status))
        .map((c) => ({ id: c.id, code: c.code, contractType: c.contractType }))
    : []
  // 招投标项目：编号或名称命中均返回，作废标记与投标结果原样带回，由前端给出「已作废」「非已中标」的明确错误
  // 列表缺省只查未作废分区，须并上已作废分区，否则已作废项目只会被报成「不存在」（SRS 3.5.6.1 项目已作废提示）
  const biddings = biddingRefs.size
    ? [...getBiddingListMock(ALL).list, ...getBiddingListMock({ ...ALL, voided: true }).list]
        .filter((b) => biddingRefs.has(b.code) || biddingRefs.has(b.name))
        .map((b) => ({
          id: b.id,
          code: b.code,
          name: b.name,
          voided: Boolean(b.voided),
          bidResult: b.bidResult || ''
        }))
    : []

  return { customers, subjects, depts, users, parents, biddings }
}
