// @ts-nocheck
/**
 * 合同全景聚合 Mock
 * 以选中合同所属的关联组（主合同 + 其全部子合同/补充协议/备忘录）为口径，
 * 聚合经营数据统计、交付项目情况、关联合同清单、开票明细。
 */
import { mockContracts, mockPayments, mockInvoices } from './contract'

/** 找到指定合同所属关联组的根合同（无 parentId 的主合同） */
function findRootContract(contract) {
  let current = contract
  const guard = new Set()
  while (current.parentId && !guard.has(current.id)) {
    guard.add(current.id)
    const parent = mockContracts.find((c) => c.id === current.parentId)
    if (!parent) break
    current = parent
  }
  return current
}

/** 收集关联组内全部合同（根合同 + 递归全部下级） */
function collectGroup(rootId) {
  const group = []
  const queue = [rootId]
  while (queue.length) {
    const id = queue.shift()
    const contract = mockContracts.find((c) => c.id === id)
    if (!contract) continue
    group.push(contract)
    mockContracts.filter((c) => c.parentId === id).forEach((child) => queue.push(child.id))
  }
  return group
}

/** 合计关联组下所有合同的收款/开票金额 */
function aggregateAmounts(groupIds) {
  const invoices = mockInvoices.filter((i) => groupIds.includes(i.contractId))
  const payments = mockPayments.filter((p) => groupIds.includes(p.contractId))
  // 已作废发票不计入已开票金额
  const invoicedAmount = invoices
    .filter((i) => i.status === '已开票')
    .reduce((sum, i) => sum + i.amount, 0)
  const pendingInvoiceAmount = invoices
    .filter((i) => i.status === '待开票')
    .reduce((sum, i) => sum + i.amount, 0)
  const receivedAmount = payments
    .filter((p) => p.status === '已收款')
    .reduce((sum, p) => sum + (p.actualAmount ?? p.planAmount), 0)
  const pendingReceiveAmount = payments
    .filter((p) => p.status === '待收款' || p.status === '已逾期')
    .reduce((sum, p) => sum + p.planAmount, 0)
  return { invoices, invoicedAmount, pendingInvoiceAmount, receivedAmount, pendingReceiveAmount }
}

/**
 * 合同全景聚合
 * @param id 任意关联组内合同 id（页面通常传关联组根合同 id）
 */
export function getContractPanoramaMock(id) {
  const target = mockContracts.find((c) => c.id === id)
  if (!target) throw new Error('合同不存在')

  const root = findRootContract(target)
  const group = collectGroup(root.id)
  const groupIds = group.map((c) => c.id)
  const amounts = aggregateAmounts(groupIds)

  const totalAmount = group.reduce((sum, c) => sum + (c.amount || 0), 0)
  const totalGrossProfit = group.reduce((sum, c) => sum + (c.grossProfit || 0), 0)

  // 交付项目情况取当前查看合同自身的信息（随点击节点切换）
  const info = target.deliveryInfo || {}
  return {
    currentContract: target,
    rootContract: root,
    stats: {
      contractCount: group.length,
      totalAmount,
      totalGrossProfit,
      invoicedAmount: amounts.invoicedAmount,
      pendingInvoiceAmount: amounts.pendingInvoiceAmount,
      receivedAmount: amounts.receivedAmount,
      pendingReceiveAmount: amounts.pendingReceiveAmount
    },
    delivery: {
      deliveryCategory: target.deliveryCategory || '',
      businessType: info.businessType || '',
      residentService: info.residentService || '',
      settleCycle: info.settleCycle || '',
      mgmtFeeStandard: info.mgmtFeeStandard || '',
      grossProfit: target.grossProfit || 0
    },
    relatedContracts: group.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      contractRelation: c.contractRelation,
      amount: c.amount,
      status: c.status
    })),
    invoices: amounts.invoices
  }
}
