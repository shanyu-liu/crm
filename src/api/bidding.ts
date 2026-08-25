import request from '@/utils/http'

/** 招投标项目数据结构 */
export interface Bidding {
  id: number
  /** 招投标项目业务编号（ZB-年月-流水-校验位，系统生成，列表/导出展示用） */
  code: string
  opportunityId: number | null
  name: string
  bidUnit: string
  createType: string
  budget: number | null
  bidDeadline: string
  openTime: string | null
  /** 投标状态（单字段十一值）：待审核/已立项/编标中/标书审核中/标书定稿/已投标/已中标/未中标/已流标/已废标/项目作废 */
  status: string
  /** 是否已被合并（合并态从状态维度剥离，不占用 status 值） */
  merged: boolean
  winAmount: number | null
  /** 我司排名（文本录入，支持「并列第2」等非纯数字表述） */
  winRank: string | null
  /** 我司得分（文本录入，支持「85.5分」等带单位表述） */
  score: string | null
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
  /** 所属行业线（枚举与客户/商机一致，商机转化立项时自动带出源商机行业线） */
  industryLine: string
  /** 关联招标信息（手填招标公告标题/链接等文本，系统暂无独立招标公告库） */
  announcementInfo: string
  ownerId: number
  ownerName: string
  createTime: string
  updateTime: string
  /** 作废前状态（作废时留存，恢复时还原；未作废为 null） */
  preVoidStatus?: string | null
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
 * 恢复作废项目：还原至作废前状态（无留存则回「待审核」）
 * POST /admin/crm/bidding/restore/:id
 */
export function restoreBidding(id: number) {
  return request.post({ url: `/admin/crm/bidding/restore/${id}` })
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

/** 开标结果模块完整信息（独立于项目基础信息的开标登记明细） */
export interface OpenResult {
  /** 开标时间 */
  openTime: string | null
  /** 项目开始时间（中标方将执行的项目周期起点） */
  projectStartTime: string | null
  /** 项目结束时间（中标方将执行的项目周期终点，未中标线索按此判定生成窗口） */
  projectEndTime: string | null
  /** 开标地点 */
  openPlace: string
  /** 参与单位（多家，换行或顿号分隔） */
  participants: string
  /** 我司投标报价(万元) */
  ourQuote: number | null
  /** 我司最终得分（文本录入，支持「85.5分」等带单位表述） */
  score: string | null
  /** 我司排名（文本录入，支持「并列第2」等非纯数字表述） */
  ourRank: string | null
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
  winRank?: string
  score?: string
  /** 结果说明 */
  resultRemark?: string
  /** 开标结果模块明细字段 */
  openTime?: string
  projectStartTime?: string
  projectEndTime?: string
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

