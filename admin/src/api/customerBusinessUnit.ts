import request from '@/utils/http'
import type { ApprovalMeta, ApprovalSubmitResult } from './customerApproval'

/**
 * 甲方经营单元（客户下级分公司/部门，树形）
 *
 * 与客户档案的「下级客户」（Customer.parentId）并存、各管一层：
 * 下级客户表达独立法人的集团子公司，经营单元表达甲方内部的非法人组织（事业部/部门/科室）。
 * 后者没有独立税号与客户经理，建成客户档案会污染客户主表。
 */
export interface CustomerBusinessUnit {
  id: number
  /** 单元业务编号（JY-年月-流水-校验位，系统生成） */
  code: string
  /** 归属客户 ID */
  customerId: number
  /** 上级单元 ID，顶层为 null */
  parentId: number | null
  /**
   * 上级单元名称，读取时按 parentId 实时反查
   *
   * 非快照是有意为之：单元名称可编辑，落快照会在改名后静默过期，
   * 且四种静态检查都查不出（判据同客户档案的 parentName）
   */
  parentName: string
  name: string
  /** 单元类型：分公司 / 事业部 / 部门 / 科室 */
  unitType: string
  /** 甲方负责人姓名（对方公司人员，自由填写，不关联我方用户档案） */
  managerName: string
  /** 负责人职务 */
  managerTitle: string
  /** 负责人联系电话 */
  managerPhone: string
  province: string
  city: string
  /** 状态：1 启用 / 0 停用 */
  status: number
  remark: string
  createTime: string
  updateTime: string
  children?: CustomerBusinessUnit[]
}

/** 单元树节点（含读取时派生的业务量摘要列） */
export interface BusinessUnitTreeNode extends CustomerBusinessUnit, ApprovalMeta {
  /** 归属本单元及其下级的合同数（读取时派生，不落种子） */
  contractCount: number
  /** 归属本单元及其下级的签约总额（元，读取时派生） */
  totalAmount: number
  /** 归属本单元及其下级的交付项目数（读取时派生） */
  deliveryProjectCount: number
  children?: BusinessUnitTreeNode[]
}

/**
 * 单元交付项目
 *
 * 本期为演示数据，交付项目模块由其他同事独立开发，落地后改为读取其数据源。
 * businessUnitId 自带而非从合同推导：签约单元与交付单元允许不同
 * （合同由分公司统一签订、实际交付落到下属科室），两条链路必须各自独立取数。
 */
export interface UnitDeliveryProject {
  id: number
  /** 归属经营单元 ID —— 与 contractId 独立，不可互相推导 */
  businessUnitId: number
  /** 关联合同 ID */
  contractId: number
  /** 合同业务编号，读取时按 contractId 实时反查 */
  contractCode: string
  /** 合同名称，读取时按 contractId 实时反查（合同名可编辑故不落快照） */
  contractName: string
  name: string
  /** 交付类别：支撑型/自营型 | 紧密型 */
  deliveryCategory: string
  /**
   * 项目金额（元）
   *
   * 是所属合同金额中分摊给本项目的部分，不等于合同总额：
   * 一份合同可拆多个交付项目，取合同金额会在汇总时重复计数
   */
  amount: number
  /** 我方交付负责人 */
  managerName: string
  /** 在岗服务人数 */
  serviceHeadcount: number
  /** 项目状态：进行中 / 已完成 / 已暂停 */
  status: string
  startDate: string
  endDate: string
  /** 项目进度百分比 0-100 */
  progress: number
}

/** 单元关联合同精简信息 */
export interface UnitContract {
  id: number
  code: string
  name: string
  /** 签约金额（元） */
  amount: number
  status: string
  /** 在审流程：作废审批中 | 终止审批中 | 变更审批中 | 顺延审批中；null 表示无在审流程 */
  pendingAction?: string | null
  /** 扫描件是否已归档：是 | 否 */
  archiveScan?: string | null
  /** 原件是否已归档：是 | 否 */
  archiveOriginal?: string | null
}

/** 单元业务量统计（元/份/人，口径随 includeChildren 变化） */
export interface BusinessUnitStats {
  // ==================== 来自合同链路（真实汇总） ====================
  contractCount: number
  /** 签约总额 */
  totalAmount: number
  receivedAmount: number
  /** 待收款（含待收款与已逾期） */
  pendingReceiveAmount: number
  invoicedAmount: number
  pendingInvoiceAmount: number
  // ==================== 来自交付数据（本期种子） ====================
  deliveryProjectCount: number
  inProgressCount: number
  completedCount: number
  /** 在岗服务人数合计 */
  serviceHeadcount: number
}

/** 单元详情聚合数据（单元信息 + 业务量 + 明细） */
export interface BusinessUnitDetail {
  /** 单元档案，附读取时派生的审批字段（审批状态 / 是否有在途变更） */
  unit: CustomerBusinessUnit & ApprovalMeta
  stats: BusinessUnitStats
  contracts: UnitContract[]
  deliveryProjects: UnitDeliveryProject[]
  /** 是否有下级单元，决定详情页是否展示「仅本级/含下级」切换 */
  hasChildren: boolean
}

/** 单元树查询参数 */
export interface BusinessUnitTreeParams {
  customerId: number
  /** 单元名称（模糊匹配） */
  name?: string
  unitType?: string
  status?: number
  /** 只取审批通过的单元（供合同表单、上级单元等下游选择）；单元 Tab 自身不传 */
  approvedOnly?: boolean
}

/**
 * 获取指定客户的经营单元树（节点含合同数/签约额/交付项目数派生列）
 * GET /admin/crm/customer/business-unit/tree
 */
export function getBusinessUnitTree(params: BusinessUnitTreeParams) {
  return request.get<BusinessUnitTreeNode[]>({
    url: '/admin/crm/customer/business-unit/tree',
    params
  })
}

/**
 * 获取经营单元详情聚合数据（单元信息 + 业务量统计 + 合同/交付明细）
 * GET /admin/crm/customer/business-unit/detail/:id
 * @param id 单元 ID
 * @param includeChildren 是否含下级单元口径，默认 true
 */
export function getBusinessUnitDetail(id: number, includeChildren = true) {
  return request.get<BusinessUnitDetail>({
    url: `/admin/crm/customer/business-unit/detail/${id}`,
    params: { includeChildren }
  })
}

/**
 * 新增经营单元
 * POST /admin/crm/customer/business-unit/add
 */
export function addBusinessUnit(data: Partial<CustomerBusinessUnit>) {
  return request.post<CustomerBusinessUnit>({
    url: '/admin/crm/customer/business-unit/add',
    data
  })
}

/**
 * 更新经营单元（有改动时转待生效变更，审批通过才写入）
 * PUT /admin/crm/customer/business-unit/update
 */
export function updateBusinessUnit(data: Partial<CustomerBusinessUnit> & { id: number }) {
  return request.put<ApprovalSubmitResult>({
    url: '/admin/crm/customer/business-unit/update',
    data
  })
}

/**
 * 删除经营单元（挂有合同/交付项目/下级单元时服务端拦截）
 * DELETE /admin/crm/customer/business-unit/delete/:id
 */
export function deleteBusinessUnit(id: number) {
  return request.del({
    url: `/admin/crm/customer/business-unit/delete/${id}`
  })
}

/** 单元状态选项 */
export const UNIT_STATUS_OPTIONS = [
  { label: '启用', value: 1 },
  { label: '停用', value: 0 }
]

/** 交付项目状态标签色 */
export const deliveryStatusTagMap: Record<string, 'primary' | 'success' | 'warning'> = {
  进行中: 'primary',
  已完成: 'success',
  已暂停: 'warning'
}
