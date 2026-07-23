import request from '@/utils/http'

/** 标书审核状态可选值（标书制作的审核状态 + 标书审核记录的审核状态共用） */
export const BID_DOC_REVIEW_STATUS = ['待审核', '审核中', '已通过', '已驳回']

/** 标书附件项（原型阶段仅记录文件名与大小，不存二进制） */
export interface BidDocAttachment {
  /** 文件名（含扩展名） */
  name: string
  /** 文件大小（KB） */
  size: number
}

/** 标书章节结构子项 */
export interface BidDocSection {
  /** 章节名称 */
  name: string
  /** 负责人 */
  owner: string
  /** 章节完成状态：未开始/编写中/已完成 */
  status: string
}

/** 标书制作管理记录 */
export interface BidDocMaking {
  id: number
  biddingId: number
  biddingName: string
  /** 标书名称 */
  docName: string
  /** 版本号 */
  version: number
  /** 章节结构子表 */
  sections: BidDocSection[]
  /** 协同编辑人 */
  collaborators: string[]
  /** 开始时间 */
  startDate: string | null
  /** 计划完成时间 */
  planDate: string | null
  /** 实际完成时间 */
  actualDate: string | null
  /** 文件附件名（旧字段，保留兼容，新数据用 attachments） */
  fileName: string
  /** 标书附件列表（支持多个） */
  attachments: BidDocAttachment[]
  /** 审核状态：待审核/审核中/已通过/已驳回 */
  reviewStatus: string
  /** 格式校验状态：未校验/通过/不通过 */
  formatCheckStatus: string
  /** 格式问题清单 */
  formatIssues: string
  /** 必填项校验状态：未校验/通过/不通过 */
  requiredCheckStatus: string
  /** 缺漏清单 */
  missingList: string
  /** 制作状态：待制作/制作中/待审核/已完成 */
  makingStatus: string
  /** 制作负责人 */
  owner: string
  remark: string
  createTime: string
  updateTime: string
}

/** 标书审核流程节点子项 */
export interface BidDocReviewNode {
  /** 审核节点名称 */
  node: string
  /** 审核人 */
  reviewer: string
  /** 节点状态：待审核/通过/驳回 */
  status: string
}

/** 标书审核问题清单子项 */
export interface BidDocReviewIssue {
  /** 问题描述 */
  content: string
  /** 问题级别：严重/一般/建议 */
  level: string
  /** 整改责任人 */
  owner: string
  /** 整改状态：待整改/整改中/已整改 */
  status: string
}

/** 标书审核管理记录 */
export interface BidDocReview {
  id: number
  biddingId: number
  biddingName: string
  /** 关联标书制作记录 ID */
  makingId: number | null
  /** 审核版本 */
  reviewVersion: number
  /** 审核流程配置子表 */
  reviewFlow: BidDocReviewNode[]
  /** 审核类型：内部审核/专家评审/合规审核 */
  reviewType: string
  /** 提交时间 */
  submitTime: string | null
  /** 计划完成时间 */
  planDate: string | null
  /** 实际完成时间 */
  actualDate: string | null
  /** 审核状态：待审核/审核中/已通过/已驳回 */
  reviewStatus: string
  /** 审核意见总览 */
  reviewSummary: string
  /** 审核附件列表（审核意见书/评审记录等，支持多个） */
  attachments: BidDocAttachment[]
  /** 审核问题清单子表 */
  issues: BidDocReviewIssue[]
  /** 驳回原因 */
  rejectReason: string
  /** 重审次数 */
  reReviewCount: number
  /** 申请人 */
  applicant: string
  /** 最终审核人 */
  finalReviewer: string
  remark: string
  createTime: string
  updateTime: string
}

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/** 标书制作列表 */
export function getMakingList(params?: {
  biddingId?: number
  page?: number
  pageSize?: number
}) {
  return request.get<PageData<BidDocMaking>>({ url: '/admin/crm/bidding/doc/making/list', params })
}

/** 新增标书制作 */
export function addMaking(data: Partial<BidDocMaking>) {
  return request.post({ url: '/admin/crm/bidding/doc/making/add', data })
}

/** 更新标书制作 */
export function updateMaking(data: Partial<BidDocMaking> & { id: number }) {
  return request.put({ url: '/admin/crm/bidding/doc/making/update', data })
}

/** 删除标书制作 */
export function deleteMaking(id: number) {
  return request.del({ url: `/admin/crm/bidding/doc/making/delete/${id}` })
}

/** 标书审核列表 */
export function getDocReviewList(params?: {
  biddingId?: number
  page?: number
  pageSize?: number
}) {
  return request.get<PageData<BidDocReview>>({ url: '/admin/crm/bidding/doc/review/list', params })
}

/** 新增标书审核 */
export function addDocReview(data: Partial<BidDocReview>) {
  return request.post({ url: '/admin/crm/bidding/doc/review/add', data })
}

/** 更新标书审核 */
export function updateDocReview(data: Partial<BidDocReview> & { id: number }) {
  return request.put({ url: '/admin/crm/bidding/doc/review/update', data })
}

/** 删除标书审核 */
export function deleteDocReview(id: number) {
  return request.del({ url: `/admin/crm/bidding/doc/review/delete/${id}` })
}
