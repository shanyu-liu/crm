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
  /** 证照类型：存证照类型字典项编码（如 lic_safety_construction） */
  licenseType: string
  /** 证照类型显示名称「一级/二级」，读取时按字典派生（字典改名后自动跟随），只读 */
  licenseTypeName?: string
  licenseName: string
  licenseNo: string
  issuer: string
  issueDate: string
  validStart: string
  validEnd: string
  subjectId: number
  subjectName?: string
  /**
   * 归属投标主体的信用档案编号，读取时按 subjectId 从企业基础信息实时反查
   * 非快照：编号由纯函数派生且生成后不可改，反查恒等于现值。主体已删时为空串
   */
  subjectCode?: string
  /** 证照状态：按有效期截止自动判定（有效/已过期），只读 */
  licenseStatus?: string
  licenseFile?: string
  /**
   * 当前用户能否预览/下载证照扫描件：管理员豁免，其余须本人借阅审批通过且在借阅期内
   * 列表接口读取时派生，不落库
   */
  canDownload?: boolean
  /** 创建人 ID：到期提醒待办派给创建人（负责人另派，同一人只派一条） */
  creatorId?: number | null
  /** 新增时提交的创建人姓名（存为上传人），仅入参 */
  creatorName?: string
  /** 上传人 */
  uploader?: string
  /** 负责人 ID：可为空；非空时到期提醒待办同时派给负责人（与创建人同一人只派一条） */
  ownerId?: number | null
  /** 负责人姓名：服务端按 ownerId 从人员档案取，前端回传不采信，只读 */
  ownerName?: string
  /** 最后更新人 */
  updater?: string
  createTime?: string
  updateTime?: string
}

/**
 * 获取资质证照详情（工作台到期待办查看详情用）
 * GET /admin/crm/credit/license/detail/:id
 */
export function getLicenseDetail(id: number) {
  return request.get<CreditLicense>({ url: `/admin/crm/credit/license/detail/${id}` })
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
/** 投标主体证照统计（全局口径，不受证照类型筛选影响） */
export interface LicenseSubjectStat {
  subjectId: number
  subjectName: string
  /** 证照总数 */
  total: number
  /** 已过期证照数 */
  expired: number
}
/**
 * 获取各投标主体的证照统计（含无证照的主体，计数为 0）
 * GET /admin/crm/credit/license/subject-stats
 */
export function getLicenseSubjectStats() {
  return request.get<LicenseSubjectStat[]>({ url: '/admin/crm/credit/license/subject-stats' })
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
