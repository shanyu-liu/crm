import { getCustomerRowsForMockAudit } from './customer'
import { getOpportunityRowsForMockAudit } from './opportunity'
import { getBiddingRowsForMockAudit } from './bidding'
import { getContractRowsForMockAudit } from './contract'
import { getDepartmentListMock, getUserRowsForMockAudit } from './organization'
import { getRoleListMock } from './permission'

type Row = Record<string, any>

const listOf = (result: any): Row[] => result?.list || result?.data?.list || result || []
const flatten = (list: Row[]): Row[] =>
  list.flatMap((item) => [item, ...flatten(item.children || [])])

/** 供覆盖脚本和回归测试复用的跨模块 Mock 关系审计。 */
export function auditMockRelations() {
  const customers = getCustomerRowsForMockAudit()
  const opportunities = getOpportunityRowsForMockAudit()
  const biddings = getBiddingRowsForMockAudit()
  const contracts = getContractRowsForMockAudit()
  const departments = flatten(listOf(getDepartmentListMock({ page: 1, pageSize: 9999 })))
  const users = getUserRowsForMockAudit()
  const roles = listOf(getRoleListMock({ page: 1, pageSize: 9999 }))
  const customerById = new Map(customers.map((row) => [Number(row.id), row]))
  const opportunityById = new Map(opportunities.map((row) => [Number(row.id), row]))
  const departmentById = new Map(departments.map((row) => [Number(row.id), row]))
  const roleById = new Map(roles.map((row) => [Number(row.id), row]))
  const errors: string[] = []

  for (const row of opportunities) {
    if (row.customerId == null) continue
    const customer = customerById.get(Number(row.customerId))
    if (!customer) errors.push(`商机#${row.id} 客户不存在：${row.customerId}`)
    else if (row.customerName !== customer.name) errors.push(`商机#${row.id} 客户名称不匹配`)
  }
  for (const row of biddings) {
    if (row.customerId != null && !customerById.has(Number(row.customerId))) {
      errors.push(`招投标#${row.id} 客户不存在：${row.customerId}`)
    }
    if (row.createType === '商机转化' && row.opportunityId != null) {
      const source = opportunityById.get(Number(row.opportunityId))
      if (!source) errors.push(`招投标#${row.id} 来源商机不存在：${row.opportunityId}`)
      else if (Number(row.customerId) !== Number(source.customerId))
        errors.push(`招投标#${row.id} 与商机客户不一致`)
    }
  }
  for (const row of contracts) {
    if (row.customerId != null) {
      const customer = customerById.get(Number(row.customerId))
      if (!customer) errors.push(`合同#${row.id} 客户不存在：${row.customerId}`)
      else if (row.customerName !== customer.name) errors.push(`合同#${row.id} 客户名称不匹配`)
    }
    if (row.opportunityId != null) {
      const source = opportunityById.get(Number(row.opportunityId))
      if (!source) errors.push(`合同#${row.id} 来源商机不存在：${row.opportunityId}`)
      else if (Number(row.customerId) !== Number(source.customerId))
        errors.push(`合同#${row.id} 与商机客户不一致`)
    }
  }
  for (const row of users) {
    const department = departmentById.get(Number(row.departmentId))
    if (!department) errors.push(`用户#${row.id} 部门不存在：${row.departmentId}`)
    else if (row.department?.name !== department.name) errors.push(`用户#${row.id} 部门名称不匹配`)
    for (const entry of row.userRoles || []) {
      const role = roleById.get(Number(entry.role?.id))
      if (!role) errors.push(`用户#${row.id} 角色不存在：${entry.role?.id}`)
      else if (entry.role?.name !== role.roleName) errors.push(`用户#${row.id} 角色名称不匹配`)
    }
  }
  return {
    counts: { customers, opportunities, biddings, contracts, users, departments, roles },
    errors
  }
}
