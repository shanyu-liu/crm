import request from '@/utils/http'

/** 客户档案数据结构 */
export interface Customer {
  id: number
  name: string
  creditCode: string
  industry: string
  scale: string
  customerStatus: number
  /** 客户等级：A重点客户 / B成长客户 / C普通客户 */
  customerGrade: 'A' | 'B' | 'C'
  source: number
  parentId: number | null
  parentName: string
  level: number
  contactPerson: string
  contactPhone: string
  contactEmail: string
  address: string
  ownerId: number
  ownerName: string
  remark: string
  hasContract: boolean
  createTime: string
  updateTime: string
  children?: Customer[]
}

/** 客户列表查询参数 */
export interface CustomerListParams {
  name?: string
  creditCode?: string
  industry?: string
  scale?: string
  customerStatus?: number
  customerGrade?: 'A' | 'B' | 'C'
  source?: number
  ownerId?: number
  parentName?: string
  startTime?: string
  endTime?: string
  page?: number
  pageSize?: number
}

/**
 * 获取客户列表（分页）
 * GET /admin/crm/customer/list
 */
export function getCustomerList(params?: CustomerListParams) {
  return request.get<{
    list: Customer[]
    pagination: { page: number; pageSize: number; total: number }
  }>({
    url: '/admin/crm/customer/list',
    params
  })
}

/**
 * 获取客户详情
 * GET /admin/crm/customer/detail/:id
 */
export function getCustomerDetail(id: number) {
  return request.get<Customer>({
    url: `/admin/crm/customer/detail/${id}`
  })
}

/**
 * 新增客户
 * POST /admin/crm/customer/add
 */
export function addCustomer(data: Partial<Customer>) {
  return request.post({
    url: '/admin/crm/customer/add',
    data
  })
}

/**
 * 更新客户
 * PUT /admin/crm/customer/update
 */
export function updateCustomer(data: Partial<Customer> & { id: number }) {
  return request.put({
    url: '/admin/crm/customer/update',
    data
  })
}

/**
 * 删除客户
 * DELETE /admin/crm/customer/delete/:id
 */
export function deleteCustomer(id: number) {
  return request.del({
    url: `/admin/crm/customer/delete/${id}`
  })
}

/**
 * 配置客户层级关系（设置上级客户）
 * PUT /admin/crm/customer/set-parent
 */
export function setCustomerParent(id: number, parentId: number | null) {
  return request.put({
    url: '/admin/crm/customer/set-parent',
    data: { id, parentId }
  })
}

/**
 * 获取客户组织树
 * GET /admin/crm/customer/tree
 */
export function getCustomerTree() {
  return request.get<Customer[]>({
    url: '/admin/crm/customer/tree'
  })
}

/**
 * 获取客户下拉选项（供商机/合同/招投标引用）
 * GET /admin/crm/customer/options
 */
export function getCustomerOptions() {
  return request.get<{ id: number; name: string; level: number }[]>({
    url: '/admin/crm/customer/options'
  })
}

/** 客户关联商机精简信息 */
export interface RelatedOpportunity {
  id: number
  name: string
  stage: number
  budget: number
  ownerName: string
  expectedCloseDate: string
  createTime: string
}

/** 客户关联合同精简信息 */
export interface RelatedContract {
  id: number
  code: string
  name: string
  amount: number
  signDate: string
  status: string
}

/** 客户关联拜访精简信息 */
export interface RelatedVisit {
  id: number
  visitDate: string
  applicant: string
  keyContact: string
  visitMethod: string
  communication: string
}

/** 客户下级精简信息 */
export interface SubCustomer {
  id: number
  name: string
  industry: string
  customerStatus: number
  ownerName: string
}

/** 客户详情聚合数据（基本信息 + 关联业务） */
export interface CustomerRelations {
  customer: Customer
  opportunities: RelatedOpportunity[]
  contracts: RelatedContract[]
  visits: RelatedVisit[]
  subCustomers: SubCustomer[]
}

/**
 * 获取客户详情聚合数据（基本信息 + 关联商机/合同/拜访/下级客户）
 * GET /admin/crm/customer/relations/:id
 */
export function getCustomerRelations(id: number) {
  return request.get<CustomerRelations>({ url: `/admin/crm/customer/relations/${id}` })
}

/** 客户等级标签映射（A重点/B成长/C普通） */
export const gradeTagMap: Record<
  string,
  { label: string; tagType: 'success' | 'primary' | 'info' }
> = {
  A: { label: 'A', tagType: 'success' },
  B: { label: 'B', tagType: 'primary' },
  C: { label: 'C', tagType: 'info' }
}

/** 客户等级下拉选项（供筛选/表单） */
export const GRADE_OPTIONS = [
  { label: 'A（重点客户）', value: 'A' },
  { label: 'B（成长客户）', value: 'B' },
  { label: 'C（普通客户）', value: 'C' }
]
