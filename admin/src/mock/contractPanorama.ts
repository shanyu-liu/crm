// @ts-nocheck
/**
 * 合同全景聚合 Mock
 * 以选中合同所属的关联组（最上层合同 + 其全部下级：子合同/订单/备忘录/附件/增补）为口径，
 * 聚合经营数据统计、交付项目（取甲方经营单元交付项目按 contractId 汇总）、关联合同清单。
 */
import { mockContracts } from './contract'
import { mockBusinessUnits, mockUnitDeliveryProjects } from './customerBusinessUnit.seed'
import { isVoidedStatus, EFFECTIVE_STATUSES } from '@/config/contractRules'
// 只在函数体内调用（customer.ts 不 import 本模块），不受 ESM 求值顺序影响
import { getCustomerNameByIdMock } from './customer'

/** 找到指定合同所属关联组的根合同（无 parentId 的最上层合同） */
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

/**
 * 收集关联组内全部合同的交付项目
 * 合同编号/名称、经营单元名称读取时反查（源字段可编辑，落快照会在改名后静默过期）；返回浅拷贝防写回种子
 */
function collectDeliveryProjects(group) {
  const contractMap = new Map(group.map((c) => [c.id, c]))
  return mockUnitDeliveryProjects
    .filter((p) => contractMap.has(p.contractId))
    .map((p) => {
      const contract = contractMap.get(p.contractId)
      const unit = mockBusinessUnits.find((u) => u.id === p.businessUnitId)
      return {
        ...p,
        contractCode: contract.code ?? '',
        contractName: contract.name ?? '',
        businessUnitName: unit?.name ?? '',
        contractVoided: isVoidedStatus(contract.status)
      }
    })
}

/** 交付项目统计：作废合同下的项目不计入；在岗人数只算进行中（已完成/已暂停的人员已撤场） */
function summarizeDelivery(projects) {
  const counted = projects.filter((p) => !p.contractVoided)
  const deliveryStatusCount = { 进行中: 0, 已完成: 0, 已暂停: 0 }
  counted.forEach((p) => {
    deliveryStatusCount[p.status] = (deliveryStatusCount[p.status] || 0) + 1
  })
  return {
    deliveryProjectCount: counted.length,
    deliveryStatusCount,
    serviceHeadcount: counted
      .filter((p) => p.status === '进行中')
      .reduce((sum, p) => sum + (p.serviceHeadcount || 0), 0),
    deliveryAmount: counted.reduce((sum, p) => sum + (p.amount || 0), 0)
  }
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

  // 签约总额只统计已生效合同（审批通过、扫描件已归档）；其余合同在清单里仍展示便于追溯
  const counted = group.filter((c) => EFFECTIVE_STATUSES.includes(c.status))
  const totalAmount = counted.reduce((sum, c) => sum + (c.amount || 0), 0)
  const countedIds = new Set(counted.map((c) => c.id))

  const deliveryProjects = collectDeliveryProjects(group)
  return {
    // 客户名称按 customerId 实时反查档案（与合同列表/详情同口径），查不到回落快照
    currentContract: {
      ...target,
      customerName: getCustomerNameByIdMock(target.customerId) || target.customerName || ''
    },
    stats: {
      contractCount: group.length,
      totalAmount,
      // 「占签约总额」比例的分子：只取已生效合同下的交付项目金额，与签约总额同口径
      effectiveDeliveryAmount: deliveryProjects
        .filter((p) => countedIds.has(p.contractId))
        .reduce((sum, p) => sum + (p.amount || 0), 0),
      ...summarizeDelivery(deliveryProjects)
    },
    deliveryProjects,
    relatedContracts: group.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      contractType: c.contractType,
      amount: c.amount,
      status: c.status
    }))
  }
}
