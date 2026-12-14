import request from '@/utils/http'

/**
 * 标书材料库（知识库式）接口层
 * - 材料按分类归档，全员上传后需审核，删除进回收站；材料不设借阅，全员直接预览/下载
 * - 借阅接口仅服务资质证照（借阅限制下载，预览不受限）
 */

/** 审核状态（已撤回：上传人在工作台撤回审核） */
export type MaterialAuditStatus = '待审核' | '已通过' | '已驳回' | '已撤回'

/** 借阅状态（已撤回：申请人在工作台撤回申请） */
export type BorrowStatus = '待审批' | '已借出' | '已驳回' | '已撤回'

/** 分类节点 */
export interface MaterialCategory {
  id: number
  name: string
  parentId: number | null
}

/** 材料附件（单个上传文件） */
export interface MaterialAttachment {
  /** 文件名（含扩展名） */
  fileName: string
  /** 文件格式（大写扩展名，如 PDF / DOCX） */
  fileFormat: string
  /** 文件大小（KB） */
  fileSize: number
}

/** 标书材料 */
export interface BiddingMaterial {
  id: number
  /** 材料业务编号（CL-年月-流水-校验位，系统生成，列表/导出展示用） */
  materialCode: string
  categoryId: number | null
  /** 所属分类名（列表接口返回时附带） */
  categoryName?: string
  materialName: string
  /** 附件清单（支持多个文件） */
  attachments: MaterialAttachment[]
  /** 附件格式汇总（去重后由各附件格式拼接，供列表/导出展示） */
  fileFormat: string
  /** 附件总大小（各附件之和，单位 KB，供列表/导出展示） */
  fileSize: number
  description: string
  uploader: string
  /** 上传人人员档案编号（撤回、重新提交只认此编号） */
  uploaderId?: number | null
  uploadTime: string
  auditStatus: MaterialAuditStatus
  auditor: string
  auditTime: string
  auditRemark: string
  /** 审核人人员档案编号（「我已审批」按此认人；重新提交后清空） */
  auditorId?: number | null
  /** 最近一次提交审核的时间（重新提交时更新；首次提交为空，取上传时间） */
  submitTime?: string
  deleted: boolean
  /** 删除人（移入回收站的实际操作人） */
  deleter?: string
  deleteTime: string
}

/** 借阅对象类型：仅资质证照（标书材料不设借阅，全员直接预览/下载） */
export type BorrowTargetType = 'license'

/** 证照借阅记录（沿用 material* 字段名承载证照 id/名称/编号） */
export interface MaterialBorrow {
  id: number
  /** 借阅对象类型，读取时补齐 */
  targetType?: BorrowTargetType
  /** 借阅类型名称（资质证照），读取时派生 */
  targetTypeName?: string
  /** 借阅证照 id */
  materialId: number
  /** 借阅证照名称，申请时快照 */
  licenseName: string
  /**
   * 证照编号，读取时按 materialId 实时反查；证照删除时为空串，与 licenseName 空值口径一致
   */
  licenseNo?: string
  applicant: string
  /** 借阅用途 */
  purpose: string
  /** 使用起始日期 */
  startDate: string
  /** 使用截止日期 */
  endDate: string
  applyTime: string
  status: BorrowStatus
  approver: string
  approveTime: string
  approveRemark: string
  /** 证照扫描件文件名，读取时派生；证照已删时为空 */
  files?: string[]
  /** 当前用户能否下载本条借阅的文件：管理员豁免，其余须本人申请、已借出且在借阅期内（读取时派生） */
  canDownload?: boolean
}

/** 当前登录用户（含是否管理员） */
export interface MaterialCurrentUser {
  /** 人员档案编号（档案中无此人时为 null） */
  id: number | null
  name: string
  isAdmin: boolean
  canAudit: boolean
  canRecycle: boolean
  canBorrowApprove: boolean
}

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/**
 * 获取当前登录用户（用于判断是否管理员，控制回收站等能力）
 * GET /admin/crm/bidding/material/current-user
 */
export function getMaterialCurrentUser() {
  return request.get<MaterialCurrentUser>({
    url: '/admin/crm/bidding/material/current-user'
  })
}

/**
 * 获取分类列表（平铺，前端自行组树）
 * GET /admin/crm/bidding/material/category/list
 */
export function getCategoryList() {
  return request.get<MaterialCategory[]>({
    url: '/admin/crm/bidding/material/category/list'
  })
}

/**
 * 新增分类
 * POST /admin/crm/bidding/material/category/add
 */
export function addCategory(data: { name: string; parentId: number | null }) {
  return request.post<MaterialCategory>({
    url: '/admin/crm/bidding/material/category/add',
    data
  })
}

/**
 * 重命名分类
 * PUT /admin/crm/bidding/material/category/update
 */
export function updateCategory(data: { id: number; name: string }) {
  return request.put<MaterialCategory>({
    url: '/admin/crm/bidding/material/category/update',
    data
  })
}

/**
 * 删除分类（存在子分类或材料时不可删）
 * DELETE /admin/crm/bidding/material/category/delete/:id
 */
export function deleteCategory(id: number) {
  return request.del({ url: `/admin/crm/bidding/material/category/delete/${id}` })
}

/**
 * 获取知识库列表（仅已通过、未删除，分页）
 * GET /admin/crm/bidding/material/list
 */
export function getMaterialList(params?: {
  categoryId?: number
  name?: string
  page?: number
  pageSize?: number
}) {
  return request.get<PageData<BiddingMaterial>>({
    url: '/admin/crm/bidding/material/list',
    params
  })
}

/**
 * 上传材料（落库即待审核，支持一次上传多个附件）
 * POST /admin/crm/bidding/material/upload
 */
export function uploadMaterial(data: {
  categoryId: number | null
  materialName: string
  /** 附件清单（至少一个文件） */
  attachments: MaterialAttachment[]
  description?: string
}) {
  return request.post<BiddingMaterial>({
    url: '/admin/crm/bidding/material/upload',
    data
  })
}

/**
 * 编辑材料元信息（仅材料名称、所属分类、材料说明可改，文件相关字段不可改）
 * PUT /admin/crm/bidding/material/update/:id
 */
export function updateMaterial(
  id: number,
  data: { materialName: string; categoryId: number | null; description?: string }
) {
  return request.put<BiddingMaterial>({
    url: `/admin/crm/bidding/material/update/${id}`,
    data
  })
}

/**
 * 获取上传审核记录（待审核、已通过、已驳回、已撤回，未删除，分页）
 * GET /admin/crm/bidding/material/audit/list
 */
export function getAuditList(params?: {
  auditStatus?: MaterialAuditStatus
  name?: string
  page?: number
  pageSize?: number
}) {
  return request.get<PageData<BiddingMaterial>>({
    url: '/admin/crm/bidding/material/audit/list',
    params
  })
}

/**
 * 审核材料（pass=true 通过 / false 驳回，驳回须附理由）
 * POST /admin/crm/bidding/material/audit/:id
 */
export function auditMaterial(id: number, data: { pass: boolean; auditRemark?: string }) {
  return request.post<BiddingMaterial>({
    url: `/admin/crm/bidding/material/audit/${id}`,
    data
  })
}

/**
 * 上传人撤回待审核的材料
 * POST /admin/crm/bidding/material/withdraw/:id
 */
export function withdrawMaterialAudit(id: number) {
  return request.post({ url: `/admin/crm/bidding/material/withdraw/${id}` })
}

/**
 * 上传人重新提交已驳回、已撤回的材料审核（材料编号不变）
 * POST /admin/crm/bidding/material/resubmit/:id
 */
export function resubmitMaterialAudit(id: number) {
  return request.post<BiddingMaterial>({ url: `/admin/crm/bidding/material/resubmit/${id}` })
}

/**
 * 删除材料（软删除进回收站）
 * DELETE /admin/crm/bidding/material/delete/:id
 */
export function deleteMaterial(id: number) {
  return request.del({ url: `/admin/crm/bidding/material/delete/${id}` })
}

/**
 * 获取回收站列表（已删除材料，需具备回收站按钮权限，分页）
 * GET /admin/crm/bidding/material/recycle/list
 */
export function getRecycleList(params?: { name?: string; page?: number; pageSize?: number }) {
  return request.get<PageData<BiddingMaterial>>({
    url: '/admin/crm/bidding/material/recycle/list',
    params
  })
}

/**
 * 从回收站恢复材料，恢复时须指定所属分类
 * POST /admin/crm/bidding/material/recycle/restore/:id
 */
export function restoreMaterial(id: number, data: { categoryId: number }) {
  return request.post<BiddingMaterial>({
    url: `/admin/crm/bidding/material/recycle/restore/${id}`,
    data
  })
}

/**
 * 彻底删除材料（不可恢复）
 * DELETE /admin/crm/bidding/material/recycle/purge/:id
 */
export function purgeMaterial(id: number) {
  return request.del({ url: `/admin/crm/bidding/material/recycle/purge/${id}` })
}

/**
 * 提交证照借阅申请
 * POST /admin/crm/bidding/material/borrow/apply
 */
export function applyBorrow(data: {
  /** 借阅对象类型：仅资质证照 */
  targetType: BorrowTargetType
  /** 借阅证照 id */
  targetId: number
  purpose: string
  startDate: string
  endDate: string
}) {
  return request.post<MaterialBorrow>({
    url: '/admin/crm/bidding/material/borrow/apply',
    data
  })
}

/**
 * 获取借阅记录列表（可按状态、借阅类型筛选，分页）
 * GET /admin/crm/bidding/material/borrow/list
 */
export function getBorrowList(params?: {
  status?: BorrowStatus
  targetType?: BorrowTargetType
  page?: number
  pageSize?: number
}) {
  return request.get<PageData<MaterialBorrow>>({
    url: '/admin/crm/bidding/material/borrow/list',
    params
  })
}

/**
 * 审批借阅申请（pass=true 借出 / false 驳回，驳回须附理由）
 * POST /admin/crm/bidding/material/borrow/approve/:id
 */
export function approveBorrow(id: number, data: { pass: boolean; approveRemark?: string }) {
  return request.post<MaterialBorrow>({
    url: `/admin/crm/bidding/material/borrow/approve/${id}`,
    data
  })
}
