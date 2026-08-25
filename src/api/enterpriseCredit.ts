import request from '@/utils/http'

/** 分页响应结构 */
interface PageResult<T> {
  list: T[]
  pagination: { page: number; pageSize: number; total: number }
}

/** 分支机构明细（企业基础信息子表，可导出） */
export interface CompanyBranch {
  /** 公司名称 */
  companyName: string
  /** 注册地址 */
  registerAddress: string
  /** 负责人 */
  leader: string
  /** 成立时间 */
  establishDate: string
  /** 所属省份 */
  province: string
}

/** 企业基础信息 */
export interface CreditBasic {
  id: number
  /** 信用档案业务编号（XY-年月-流水-校验位，系统生成，列表/导出展示用） */
  code: string
  companyName: string
  creditCode: string
  legalPerson: string
  registerAddress: string
  officeAddress?: string
  businessScope: string
  registerCapital?: string
  paidCapital?: string
  director?: string
  supervisor?: string
  financeLeader?: string
  licenseFile?: string
  leaseFile?: string
  introFile?: string
  /** 分支机构明细清单 */
  branches?: CompanyBranch[]
  /** 财务信息明细清单（按年度，随基础信息一起维护） */
  finances?: CreditFinance[]
  createTime?: string
  updateTime?: string
}

/** 企业财务信息（作为企业基础信息子表，按年度维护；资产负债率/流动比率前端计算展示） */
export interface CreditFinance {
  /** 子表行内唯一标识（前端本地生成，用于列表 key 与编辑定位） */
  id?: number
  year: string
  totalAssets?: number
  currentAssets?: number
  nonCurrentAssets?: number
  totalLiabilities?: number
  currentLiabilities?: number
  nonCurrentLiabilities?: number
  revenue?: number
  totalProfit?: number
  netProfit?: number
  operatingCashFlow?: number
  auditReportFile?: string
  taxCertFile?: string
  createTime?: string
  updateTime?: string
}

/** 资质证照 */
export interface CreditLicense {
  id: number
  licenseType: string
  licenseName: string
  licenseNo: string
  issuer: string
  issueDate: string
  validStart: string
  validEnd: string
  subjectId: number
  subjectName?: string
  /** 证照状态：人工标注（如已注销）优先，否则按有效期自动判定 */
  licenseStatus?: string
  licenseFile?: string
  /** 上传人 */
  uploader?: string
  /** 最后更新人 */
  updater?: string
  createTime?: string
  updateTime?: string
}

/**
 * 获取投标主体下拉选项
 * GET /admin/crm/credit/subject/options
 */
export function getSubjectOptions() {
  return request.get<{ id: number; name: string }[]>({ url: '/admin/crm/credit/subject/options' })
}

/**
 * 获取企业基础信息列表（分页）
 * GET /admin/crm/credit/basic/list
 */
export function getBasicList(params?: { companyName?: string; page?: number; pageSize?: number }) {
  return request.get<PageResult<CreditBasic>>({ url: '/admin/crm/credit/basic/list', params })
}
/**
 * 新增企业基础信息
 * POST /admin/crm/credit/basic/add
 */
export function addBasic(data: Partial<CreditBasic>) {
  return request.post({ url: '/admin/crm/credit/basic/add', data })
}
/**
 * 更新企业基础信息
 * PUT /admin/crm/credit/basic/update
 */
export function updateBasic(data: Partial<CreditBasic> & { id: number }) {
  return request.put({ url: '/admin/crm/credit/basic/update', data })
}
/**
 * 删除企业基础信息
 * DELETE /admin/crm/credit/basic/delete/:id
 */
export function deleteBasic(id: number) {
  return request.del({ url: `/admin/crm/credit/basic/delete/${id}` })
}

/**
 * 获取资质证照列表（分页，含自动判定的证照状态）
 * GET /admin/crm/credit/license/list
 */
export function getLicenseList(params?: {
  subjectId?: number
  licenseType?: string
  page?: number
  pageSize?: number
}) {
  return request.get<PageResult<CreditLicense>>({ url: '/admin/crm/credit/license/list', params })
}
/**
 * 新增资质证照
 * POST /admin/crm/credit/license/add
 */
export function addLicense(data: Partial<CreditLicense>) {
  return request.post({ url: '/admin/crm/credit/license/add', data })
}
/**
 * 更新资质证照
 * PUT /admin/crm/credit/license/update
 */
export function updateLicense(data: Partial<CreditLicense> & { id: number }) {
  return request.put({ url: '/admin/crm/credit/license/update', data })
}
/**
 * 删除资质证照
 * DELETE /admin/crm/credit/license/delete/:id
 */
export function deleteLicense(id: number) {
  return request.del({ url: `/admin/crm/credit/license/delete/${id}` })
}
