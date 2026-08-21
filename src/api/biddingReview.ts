import request from '@/utils/http'
import type { BidDocAttachment } from '@/api/bidDocument'

/** 开标质疑记录 */
export interface OpenChallenge {
  id: number
  biddingId: number
  biddingName: string
  /** 质疑内容 */
  content: string
  /** 质疑提交时间 */
  submitTime: string
  /** 要求回复截止时间 */
  replyDeadline: string | null
  /** 质疑回复内容 */
  replyContent: string
  /** 审核人 */
  reviewer: string
  /** 审核状态：待审核/已回复/已关闭 */
  status: string
  /** 质疑附件（非必填，原型阶段仅记录文件名与大小） */
  attachments?: BidDocAttachment[]
  createTime: string
}

/** 改进措施子项 */
export interface ImprovementItem {
  action: string
  owner: string
  deadline: string
  /** 完成状态：未开始/进行中/已完成 */
  status: string
}

/** 投标复盘记录 */
export interface BiddingReview {
  id: number
  biddingId: number
  biddingName: string
  /** 复盘项目名称 */
  name: string
  /** 复盘类型：中标复盘/未中标复盘 */
  reviewType: string
  /** 复盘负责人 */
  owner: string
  /** 复盘参与人 */
  participants: string[]
  startDate: string | null
  planEndDate: string | null
  actualEndDate: string | null
  /** 项目基本情况 */
  projectSummary: string
  /** 中标/未中标核心原因 */
  coreReason: string
  /** 本次投标优势分析 */
  advantage: string
  /** 本次投标问题与不足 */
  weakness: string
  /** 改进措施与行动计划子表 */
  improvements: ImprovementItem[]
  /** 经验沉淀与知识库录入 */
  experience: string
  /** 复盘报告文件名 */
  reportFile: string
  /** 复盘附件（非必填，原型阶段仅记录文件名与大小） */
  attachments?: BidDocAttachment[]
  /** 复盘状态：待复盘/复盘中/已完成 */
  status: string
  /** 关联开标结果 ID */
  resultId: number | null
  /** 评审人 */
  reviewer: string
  /** 评审意见 */
  reviewComment: string
  remark: string
  createTime: string
  /** 最后更新时间 */
  updateTime: string
}

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/**
 * 获取开标质疑列表（分页）
 * GET /admin/crm/bidding/challenge/list
 */
export function getChallengeList(params?: {
  biddingId?: number
  biddingName?: string
  status?: string
  page?: number
  pageSize?: number
}) {
  return request.get<PageData<OpenChallenge>>({ url: '/admin/crm/bidding/challenge/list', params })
}

/**
 * 登记开标质疑
 * POST /admin/crm/bidding/challenge/add
 */
export function addChallenge(data: Partial<OpenChallenge>) {
  return request.post({ url: '/admin/crm/bidding/challenge/add', data })
}

/**
 * 登记质疑回复（更新回复内容与状态）
 * PUT /admin/crm/bidding/challenge/reply
 */
export function replyChallenge(data: {
  id: number
  replyContent: string
  reviewer: string
  status: string
}) {
  return request.put({ url: '/admin/crm/bidding/challenge/reply', data })
}

/**
 * 获取投标复盘列表（分页）
 * GET /admin/crm/bidding/review/list
 */
export function getReviewList(params?: {
  biddingId?: number
  biddingName?: string
  reviewType?: string
  status?: string
  page?: number
  pageSize?: number
}) {
  return request.get<PageData<BiddingReview>>({ url: '/admin/crm/bidding/review/list', params })
}

/**
 * 新增投标复盘
 * POST /admin/crm/bidding/review/add
 */
export function addReview(data: Partial<BiddingReview>) {
  return request.post({ url: '/admin/crm/bidding/review/add', data })
}

/**
 * 更新投标复盘
 * PUT /admin/crm/bidding/review/update
 */
export function updateReview(data: Partial<BiddingReview> & { id: number }) {
  return request.put({ url: '/admin/crm/bidding/review/update', data })
}

/**
 * 删除投标复盘
 * DELETE /admin/crm/bidding/review/delete/:id
 */
export function deleteReview(id: number) {
  return request.del({ url: `/admin/crm/bidding/review/delete/${id}` })
}
