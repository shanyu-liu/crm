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
  /** 回复时间（登记回复时写入，未回复为空） */
  replyTime?: string | null
  /** 审核人 */
  reviewer: string
  /** 组织架构人员 ID；旧数据可能为空 */
  reviewerId?: number | null
  /** 审核状态：待审核/已回复/已关闭 */
  status: string
  /** 质疑附件（非必填，原型阶段仅记录文件名与大小） */
  attachments?: BidDocAttachment[]
  createTime: string
  /** 创建人 */
  creatorName: string
  /** 作废状态（读取时按作废申请派生；质疑不提供删除，统一作废审批） */
  voidStatus?: '正常' | '作废审批中' | '已作废'
  /** 作废原因（审批中/已作废时有值） */
  voidReason?: string
}

/** 改进措施子项 */
export interface ImprovementItem {
  /** 改进措施 ID，用于关联工作台待办 */
  id?: number
  /** 作废状态（读取时按作废申请派生） */
  voidStatus?: '正常' | '作废审批中' | '已作废'
  /** 作废原因（审批中/已作废时有值） */
  voidReason?: string
  action: string
  owner: string
  /** 组织架构人员 ID */
  ownerId?: number | null
  deadline: string
  /** 是否已登记完成 */
  completed?: boolean
  /** 完成情况说明 */
  completionNote?: string
  /** 实际完成时间 */
  completedTime?: string
  /** 完成附件（非必填，原型阶段仅记录文件名与大小） */
  completionAttachments?: BidDocAttachment[]
}

/** 投标复盘记录 */
export interface BiddingReview {
  id: number
  /** 作废状态（读取时按作废申请派生；复盘不提供删除，统一作废审批） */
  voidStatus?: '正常' | '作废审批中' | '已作废'
  /** 作废原因（审批中/已作废时有值） */
  voidReason?: string
  biddingId: number
  biddingName: string
  /** 复盘项目名称 */
  name: string
  /** 复盘类型：中标复盘/未中标复盘 */
  reviewType: string
  /** 复盘负责人：创建时自动取登录人，后续不可修改 */
  owner: string
  /** 复盘参与人 */
  participants: string[]
  startDate: string | null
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
  /** 复盘附件（非必填，原型阶段仅记录文件名与大小） */
  attachments?: BidDocAttachment[]
  /** 关联开标结果 ID */
  resultId: number | null
  /** 评审人 */
  reviewer: string
  /** 创建人 */
  creatorName: string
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
export function replyChallenge(data: { id: number; replyContent: string; status: string }) {
  return request.put({ url: '/admin/crm/bidding/challenge/reply', data })
}

/**
 * 登记改进措施完成情况（写入完成说明，并联动关闭对应工作台待办）
 * PUT /admin/crm/bidding/improvement/complete
 */
export function completeImprovement(data: {
  id: number
  completionNote: string
  completedTime: string
  completionAttachments?: BidDocAttachment[]
}) {
  return request.put({ url: '/admin/crm/bidding/improvement/complete', data })
}

/**
 * 获取投标复盘列表（分页）
 * GET /admin/crm/bidding/review/list
 */
export function getReviewList(params?: {
  biddingId?: number
  biddingName?: string
  reviewType?: string
  page?: number
  pageSize?: number
}) {
  return request.get<PageData<BiddingReview>>({ url: '/admin/crm/bidding/review/list', params })
}

/**
 * 新增投标复盘
 * POST /admin/crm/bidding/review/add
 */
type ReviewWriteData = Partial<
  Omit<
    BiddingReview,
    'owner' | 'id' | 'createTime' | 'creatorName' | 'updateTime' | 'voidStatus' | 'voidReason'
  >
>

export function addReview(data: ReviewWriteData) {
  return request.post({ url: '/admin/crm/bidding/review/add', data })
}

/**
 * 更新投标复盘
 * PUT /admin/crm/bidding/review/update
 */
export function updateReview(data: ReviewWriteData & { id: number }) {
  return request.put({ url: '/admin/crm/bidding/review/update', data })
}

// 投标复盘不提供删除：统一走 @/api/bidding 的 applyVoid 发起作废申请（targetType='review'），审批在工作台审批中心处理
