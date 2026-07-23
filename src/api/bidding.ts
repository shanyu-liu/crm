import request from '@/utils/http'

/** 招投标项目数据结构 */
export interface Bidding {
  id: number
  opportunityId: number | null
  customerId: number | null
  customerName: string
  name: string
  bidUnit: string
  createType: string
  budget: number | null
  bidDeadline: string
  openTime: string | null
  /** 投标状态（单字段七值）：待立项/编标中/审核中/已投标/已中标/已废标/已流标 */
  status: string
  /** 是否已被合并（合并态从状态维度剥离，不占用 status 值） */
  merged: boolean
  winAmount: number | null
  winRank: number | null
  score: number | null
  /** 投标结果说明 */
  resultRemark: string
  /** 未中标/废标归因（未登记时为 null） */
  attribution?: {
    types: string[]
    reason: string
    suggestion: string
  } | null
  /** 开标结果模块明细（未登记时为 null） */
  openResult?: OpenResult | null
  /** 关联招标公告 ID */
  announcementId: number | null
  /** 客户大类 */
  customerCategory: string
  /** 项目类型：人力资源服务/工程劳务分包/其他 */
  projectType: string
  /** 项目所在区域 */
  region: string
  /** 招标公告发布时间 */
  announceTime: string | null
  /** 市场负责人 */
  marketOwner: string
  /** 废标/流标原因 */
  failReason: string
  /** 关联合同 ID（中标后打通业绩归档） */
  contractId: number | null
  description: string
  ownerId: number
  ownerName: string
  createTime: string
  updateTime: string
}

/** 招标文件 */
export interface BiddingDocument {
  id: number
  biddingId: number
  docType: string
  fileName: string
  fileSize: number
  description: string
  ocrConfidence: number
  uploadTime: string
}

/** 标书材料 */
export interface BiddingMaterial {
  id: number
  biddingId: number | null
  name: string
  materialType: string
  fileFormat: string
  fileSize: number
  description: string
  uploader: string
  uploadTime: string
}

/** 投标文件版本（人工上传，历史版本永久留存） */
export interface BidFile {
  id: number
  biddingId: number
  /** 文件类型：技术标/商务标/资格标/完整投标文件 */
  fileType: string
  fileName: string
  fileSize: number
  /** 版本号，同一项目内递增 */
  version: number
  /** 版本说明 */
  remark: string
  /** 审核状态：草稿/待审核/已通过/已驳回 */
  reviewStatus: string
  /** 审核意见（驳回时必填） */
  reviewComment: string
  /** 审核人 */
  reviewer: string
  /** 审核时间 */
  reviewTime: string
  uploader: string
  uploadTime: string
}

/** 投标文件操作日志（上传/送审/审核等操作全留存） */
export interface BidFileLog {
  id: number
  biddingId: number
  /** 操作类型：上传/送审/审核通过/审核驳回 */
  action: string
  /** 关联文件名 */
  fileName: string
  /** 版本号 */
  version: number
  /** 操作详情 */
  detail: string
  operator: string
  createTime: string
}

/** 竞对信息 */
export interface Competitor {
  id: number
  biddingId: number
  company: string
  quote: number | null
  score: number | null
  rank: number | null
  isWin: boolean
  remark: string
}

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/** 招投标列表查询参数 */
export interface BiddingListParams {
  name?: string
  customerName?: string
  /** 招标单位 */
  bidUnit?: string
  /** 负责人姓名 */
  ownerName?: string
  /** 投标状态（七值之一） */
  status?: string
  createType?: string
  /** 投标截止时间起（YYYY-MM-DD） */
  bidDeadlineStart?: string
  /** 投标截止时间止（YYYY-MM-DD） */
  bidDeadlineEnd?: string
  page?: number
  pageSize?: number
}

/**
 * 获取招投标项目列表（分页）
 * GET /admin/crm/bidding/list
 */
export function getBiddingList(params?: BiddingListParams) {
  return request.get<PageData<Bidding>>({ url: '/admin/crm/bidding/list', params })
}

/**
 * 获取招投标项目详情
 * GET /admin/crm/bidding/detail/:id
 */
export function getBiddingDetail(id: number) {
  return request.get<Bidding>({ url: `/admin/crm/bidding/detail/${id}` })
}

/**
 * 新增招投标项目
 * POST /admin/crm/bidding/add
 */
export function addBidding(data: Partial<Bidding>) {
  return request.post({ url: '/admin/crm/bidding/add', data })
}

/**
 * 更新招投标项目
 * PUT /admin/crm/bidding/update
 */
export function updateBidding(data: Partial<Bidding> & { id: number }) {
  return request.put({ url: '/admin/crm/bidding/update', data })
}

/**
 * 删除招投标项目
 * DELETE /admin/crm/bidding/delete/:id
 */
export function deleteBidding(id: number) {
  return request.del({ url: `/admin/crm/bidding/delete/${id}` })
}

/**
 * 项目合并
 * POST /admin/crm/bidding/merge
 */
export function mergeBiddings(mainId: number, mergeIds: number[]) {
  return request.post<{ count: number }>({
    url: '/admin/crm/bidding/merge',
    data: { mainId, mergeIds }
  })
}

/**
 * 获取招标文件列表
 * GET /admin/crm/bidding/document/list/:id
 */
export function getDocumentList(biddingId: number) {
  return request.get<BiddingDocument[]>({ url: `/admin/crm/bidding/document/list/${biddingId}` })
}

/**
 * 上传招标文件（触发OCR识别）
 * POST /admin/crm/bidding/document/upload
 */
export function uploadDocument(data: {
  biddingId: number
  docType: string
  fileName: string
  fileSize: number
  description?: string
}) {
  return request.post<{ document: BiddingDocument; ocrResult: Record<string, any> }>({
    url: '/admin/crm/bidding/document/upload',
    data
  })
}

/**
 * 获取标书材料列表（分页）
 * GET /admin/crm/bidding/material/list
 */
export function getMaterialList(params?: {
  materialType?: string
  name?: string
  biddingId?: number
  page?: number
  pageSize?: number
}) {
  return request.get<PageData<BiddingMaterial>>({ url: '/admin/crm/bidding/material/list', params })
}

/**
 * 上传标书材料
 * POST /admin/crm/bidding/material/upload
 */
export function uploadMaterial(data: Partial<BiddingMaterial>) {
  return request.post({ url: '/admin/crm/bidding/material/upload', data })
}

/**
 * 删除标书材料
 * DELETE /admin/crm/bidding/material/delete/:id
 */
export function deleteMaterial(id: number) {
  return request.del({ url: `/admin/crm/bidding/material/delete/${id}` })
}

/**
 * 复用历史材料到目标项目
 * POST /admin/crm/bidding/material/reuse
 */
export function reuseMaterials(biddingId: number | null, ids: number[]) {
  return request.post<{ count: number }>({
    url: '/admin/crm/bidding/material/reuse',
    data: { biddingId, ids }
  })
}

/** 开标结果模块完整信息（独立于项目基础信息的开标登记明细） */
export interface OpenResult {
  /** 开标时间 */
  openTime: string | null
  /** 开标地点 */
  openPlace: string
  /** 参与单位（多家，换行或顿号分隔） */
  participants: string
  /** 我司投标报价(万元) */
  ourQuote: number | null
  /** 我司最终得分 */
  score: number | null
  /** 我司排名 */
  ourRank: number | null
  /** 中标候选人名单 */
  candidateList: string
  /** 中标单位 */
  winnerUnit: string
  /** 中标金额(万元) */
  winAmount: number | null
  /** 开标结果状态（与项目 status 对齐：已中标/已废标/已流标） */
  resultStatus: string
  /** 废标/未中标原因 */
  failReason: string
  /** 结果公示时间 */
  publishTime: string | null
  /** 公示链接/附件 */
  publishLink: string
  /** 结果录入人 */
  recorder: string
  /** 录入时间 */
  recordTime: string | null
  /** 最后更新时间 */
  updateTime: string | null
  /** 备注 */
  remark: string
}

/** 投标结果登记/编辑入参 */
export interface ResultPayload {
  result: number
  winAmount?: number
  winRank?: number
  score?: number
  /** 结果说明 */
  resultRemark?: string
  /** 开标结果模块明细字段 */
  openTime?: string
  openPlace?: string
  participants?: string
  ourQuote?: number
  candidateList?: string
  winnerUnit?: string
  publishTime?: string
  publishLink?: string
  recorder?: string
  remark?: string
}

/**
 * 登记/编辑投标结果（同一接口，已登记时视为编辑）
 * POST /admin/crm/bidding/result/register/:id
 */
export function registerResult(id: number, data: ResultPayload) {
  return request.post({ url: `/admin/crm/bidding/result/register/${id}`, data })
}

/**
 * 提交未中标归因
 * POST /admin/crm/bidding/result/attribution/:id
 */
export function submitAttribution(
  id: number,
  data: { types: string[]; reason: string; suggestion?: string }
) {
  return request.post({ url: `/admin/crm/bidding/result/attribution/${id}`, data })
}

/**
 * 获取竞对列表
 * GET /admin/crm/bidding/competitor/list/:id
 */
export function getCompetitorList(biddingId: number) {
  return request.get<Competitor[]>({ url: `/admin/crm/bidding/competitor/list/${biddingId}` })
}

/**
 * 添加竞对信息
 * POST /admin/crm/bidding/competitor/add
 */
export function addCompetitor(data: Partial<Competitor> & { biddingId: number }) {
  return request.post({ url: '/admin/crm/bidding/competitor/add', data })
}

/**
 * 删除竞对信息
 * DELETE /admin/crm/bidding/competitor/delete/:id
 */
export function deleteCompetitor(id: number) {
  return request.del({ url: `/admin/crm/bidding/competitor/delete/${id}` })
}

/**
 * 记录复盘会议
 * POST /admin/crm/bidding/review/:id
 */
export function saveReview(id: number, data: Record<string, unknown>) {
  return request.post({ url: `/admin/crm/bidding/review/${id}`, data })
}

// ==================== 投标文件（人工上传 + 审核 + 历史留存） ====================

/**
 * 获取投标文件版本列表（含全部历史版本）
 * GET /admin/crm/bidding/bid-file/list/:id
 */
export function getBidFileList(biddingId: number) {
  return request.get<BidFile[]>({ url: `/admin/crm/bidding/bid-file/list/${biddingId}` })
}

/**
 * 上传投标文件（生成递增版本，初始状态为草稿）
 * POST /admin/crm/bidding/bid-file/upload
 */
export function uploadBidFile(data: {
  biddingId: number
  fileType: string
  fileName: string
  fileSize: number
  remark?: string
}) {
  return request.post<BidFile>({ url: '/admin/crm/bidding/bid-file/upload', data })
}

/**
 * 提交投标文件送审（草稿 → 待审核，生成审核待办）
 * POST /admin/crm/bidding/bid-file/submit/:id
 */
export function submitBidFile(id: number) {
  return request.post({ url: `/admin/crm/bidding/bid-file/submit/${id}` })
}

/**
 * 审核投标文件（通过/驳回，驳回需填写意见）
 * POST /admin/crm/bidding/bid-file/review/:id
 */
export function reviewBidFile(id: number, data: { pass: boolean; comment?: string }) {
  return request.post({ url: `/admin/crm/bidding/bid-file/review/${id}`, data })
}

/**
 * 获取投标文件操作日志（上传/送审/审核全留存）
 * GET /admin/crm/bidding/bid-file/log/:id
 */
export function getBidFileLogs(biddingId: number) {
  return request.get<BidFileLog[]>({ url: `/admin/crm/bidding/bid-file/log/${biddingId}` })
}
