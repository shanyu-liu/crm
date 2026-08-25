import request from '@/utils/http'

/**
 * 标书材料库（知识库式）接口层
 * - 材料按分类归档，全员上传后需审核，删除进回收站，借阅走申请审批流程
 */

/** 审核状态 */
export type MaterialAuditStatus = '待审核' | '已通过' | '已驳回'

/** 借阅状态 */
export type BorrowStatus = '待审批' | '已借出' | '已驳回'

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
  code: string
  categoryId: number | null
  /** 所属分类名（列表接口返回时附带） */
  categoryName?: string
  name: string
  /** 附件清单（支持多个文件） */
  attachments: MaterialAttachment[]
  /** 附件格式汇总（去重后由各附件格式拼接，供列表/导出展示） */
  fileFormat: string
  /** 附件总大小（各附件之和，单位 KB，供列表/导出展示） */
  fileSize: number
  description: string
  uploader: string
  uploadTime: string
  auditStatus: MaterialAuditStatus
  auditor: string
  auditTime: string
  auditRemark: string
  deleted: boolean
  deleteTime: string
}

/** 借阅记录 */
export interface MaterialBorrow {
  id: number
  materialId: number
  materialName: string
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
}

/** 当前登录用户（含是否管理员） */
export interface MaterialCurrentUser {
  name: string
  isAdmin: boolean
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
 * 获取正式材料库列表（仅已通过、未删除，分页）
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
  name: string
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
  data: { name: string; categoryId: number | null; description?: string }
) {
  return request.put<BiddingMaterial>({
    url: `/admin/crm/bidding/material/update/${id}`,
    data
  })
}

/**
 * 获取待审核队列（待审核 + 已驳回，分页）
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
 * 删除材料（软删除进回收站）
 * DELETE /admin/crm/bidding/material/delete/:id
 */
export function deleteMaterial(id: number) {
  return request.del({ url: `/admin/crm/bidding/material/delete/${id}` })
}

/**
 * 获取回收站列表（已删除材料，仅管理员，分页）
 * GET /admin/crm/bidding/material/recycle/list
 */
export function getRecycleList(params?: { name?: string; page?: number; pageSize?: number }) {
  return request.get<PageData<BiddingMaterial>>({
    url: '/admin/crm/bidding/material/recycle/list',
    params
  })
}

/**
 * 从回收站恢复材料
 * POST /admin/crm/bidding/material/recycle/restore/:id
 */
export function restoreMaterial(id: number) {
  return request.post<BiddingMaterial>({
    url: `/admin/crm/bidding/material/recycle/restore/${id}`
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
 * 提交借阅申请
 * POST /admin/crm/bidding/material/borrow/apply
 */
export function applyBorrow(data: {
  materialId: number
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
 * 获取借阅审批列表（可按状态筛选，分页）
 * GET /admin/crm/bidding/material/borrow/list
 */
export function getBorrowList(params?: {
  status?: BorrowStatus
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
