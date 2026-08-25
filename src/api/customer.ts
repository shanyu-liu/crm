import request from '@/utils/http'
import type { VisitTodo } from './visit'
import { getDepartmentTree } from './organization'

/** 客户附件（原型阶段仅记录文件名与大小） */
export interface CustomerAttachment {
  name: string
  size: number
}

/** 客户档案数据结构 */
export interface Customer {
  id: number
  /** 客户业务编号（KH-年月-流水-校验位，系统生成，列表/导出展示用） */
  code: string
  /** 客户状态：1 潜在客户 / 2 合作客户 */
  customerStatus: number
  name: string
  /** 客户简称 */
  shortName: string
  /** 客户编码：由客户简称拼音首字母拼装，唯一 */
  customerCode: string
  /** 客户税号：唯一 */
  taxNumber: string
  /** 所属类别：国企 / 民营 / 非法人 */
  category: string
  /** 客户类型：全国级 / 省级 / 地市级 / 县级 / 乡镇级 */
  customerType: string
  /** 客户所在地-省 */
  province: string
  /** 客户所在地-市 */
  city: string
  /** 客户所在地-详细地址（自填） */
  address: string
  /** 行业线 */
  industryLine: string
  parentId: number | null
  parentName: string
  level: number
  /** 所属部门（关联部门） */
  departmentId: number | null
  departmentName: string
  /** 客户经理（原负责人） */
  ownerId: number
  ownerName: string
  /** 客户等级：A重点客户 / B成长客户 / C普通客户 */
  customerGrade: 'A' | 'B' | 'C'
  /** 客户来源：1-8 见 SOURCE_OPTIONS */
  source: number
  // ==================== 客户需求信息 ====================
  /** 人力资源服务业务需求 */
  hrServiceDemand: string
  /** 资金预算情况 */
  budgetInfo: string
  /** 竞争情况 */
  competitionInfo: string
  /** 合作情况 */
  cooperationInfo: string
  /** 附件（政府工作报告、讲话或新闻动态等） */
  attachments: CustomerAttachment[]
  remark: string
  hasContract: boolean
  createTime: string
  updateTime: string
  children?: Customer[]
}

/** 客户列表查询参数 */
export interface CustomerListParams {
  name?: string
  taxNumber?: string
  industryLine?: string
  category?: string
  customerType?: string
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

/** 客户关联商机精简信息（列展示：编号/名称/地区/来源/创建时间/状态，可跳转商机详情） */
export interface RelatedOpportunity {
  id: number
  /** 商机业务编号（SJ-年月-流水-校验位），列表标识列取此字段，数字 id 仅内部跳转用 */
  code: string
  name: string
  /** 业务地区（商机 businessRegion 单字段带出） */
  region: string
  /** 来源文案（mock 层按 sourceMap 预转，便于表格直接展示） */
  source: string
  /** 阶段即商机状态（1-8），列内经 stageTagMap 渲染带色标签 */
  stage: number
  createTime: string
}

/** 客户关联线索精简信息（列展示：编号/名称/地区/来源/创建时间/状态，可跳转线索详情） */
export interface RelatedClue {
  id: number
  /** 线索业务编号（XS-年月-流水-校验位），列表标识列取此字段，数字 id 仅内部跳转用 */
  code: string
  /** 线索名称：取关联客户名称（线索无独立名称字段） */
  name: string
  /** 地区文案（mock 层按 regionPath 拼接） */
  region: string
  /** 来源文案（mock 层按 sourceTypeMap 预转） */
  source: string
  /** 分配状态（1待分配 2已分配），列内经 clueAssignStatusMap 渲染带色标签 */
  assignStatus: number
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
  /** 拜访业务编号（BF-年月-流水-校验位），列表标识列取此字段，数字 id 仅内部跳转用 */
  code: string
  visitDate: string
  applicant: string
  keyContact: string
  visitMethod: string
  communication: string
  /** 待办清单（含反馈结果），供拜访 Tab 展开展示 */
  todoList: VisitTodo[]
}

/** 客户下级精简信息 */
export interface SubCustomer {
  id: number
  /** 客户业务编号（KH-年月-流水-校验位），列表标识列取此字段，数字 id 仅内部跳转用 */
  code: string
  name: string
  industryLine: string
  customerStatus: number
  ownerName: string
}

/** 客户详情聚合数据（基本信息 + 关联业务） */
export interface CustomerRelations {
  customer: Customer
  opportunities: RelatedOpportunity[]
  clues: RelatedClue[]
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

/**
 * 获取部门树（供「所属部门」级联选择）
 * GET /admin/sys/department/tree
 */
export function getCustomerDeptTree() {
  return getDepartmentTree()
}

/** 客户经理选项 */
export interface ManagerOption {
  id: number
  name: string
  departmentId: number | null
}

/**
 * 获取指定部门下的人员（供「客户经理」按部门筛选）
 * GET /admin/sys/user/list
 * @param departmentId 部门 ID，不传则返回全部人员
 */
export function getManagerOptions(departmentId?: number) {
  return request.get<{
    list: ManagerOption[]
    pagination: { page: number; pageSize: number; total: number }
  }>({
    url: '/admin/sys/user/list',
    params: { departmentId, page: 1, pageSize: 999 }
  })
}
