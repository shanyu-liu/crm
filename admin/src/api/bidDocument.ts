import request from '@/utils/http'

/**
 * 标书审核状态可选值（标书制作的审核状态 + 标书审核记录的审核状态共用）
 * 「已撤回」为申请人主动撤回整轮后的状态：与「已驳回」同属可重新发起的终态，
 * 但区别在于没有任何节点作出过结论，故不计入重审次数的驳回口径
 */
export const BID_DOC_REVIEW_STATUS = ['待审核', '审核中', '已通过', '已驳回', '已撤回']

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
  /** 审核结论意见（取最新一轮审核记录，只读） */
  reviewSummary: string
  /** 驳回原因（取最新一轮审核记录，只读；未驳回时为空串） */
  rejectReason: string
  /** 最终审核人（取最新一轮审核记录，只读） */
  finalReviewer: string
  /** 审核完成时间（取最新一轮审核记录的实际完成时间，只读） */
  reviewActualDate: string | null
  /**
   * 不可作废的原因（服务端派生，非存储字段）；空串表示可申请作废
   * 只在有在途审核轮次（待审核/审核中）时禁止作废（D44），已通过的轮次不再拦截
   */
  voidBlockReason: string
  /** 不可编辑的原因（服务端派生）：审核在途（待审核/审核中）时不允许编辑；空串表示可编辑 */
  reviewLockReason?: string
  /** 作废状态（服务端按作废申请派生；标书管理不提供删除，统一作废审批） */
  voidStatus?: '正常' | '作废审批中' | '已作废'
  /** 作废原因（审批中/已作废时有值） */
  voidReason?: string
  /** 制作负责人 */
  owner: string
  /** 创建人 */
  creatorName: string
  remark: string
  createTime: string
  updateTime: string
}

/** 审核节点状态可选值（含「未开始」——使激活节点在数据上唯一，不靠「最小序号」派生） */
export const BID_REVIEW_NODE_STATUS = ['未开始', '待审核', '通过', '驳回']

/** 校验状态可选值（格式校验 / 必填项校验共用，由审核人在审核时填写） */
export const BID_CHECK_STATUS = ['未校验', '通过', '不通过']

/** 标书审核流程节点子项 */
export interface BidDocReviewNode {
  /** 节点序号（从 1 递增，决定串行推进顺序） */
  nodeOrder: number
  /** 审核节点名称 */
  node: string
  /** 审核角色（由审核类型模板带出，不可改） */
  role: string
  /** 审核人姓名 */
  reviewer: string
  /** 审核人ID（与 reviewer 指向同一主体，用于「待我审核」精确匹配） */
  reviewerId: number | null
  /** 节点状态：未开始/待审核/通过/驳回 */
  status: string
  /** 节点审批意见 */
  comment: string
  /** 节点审批时间 */
  handledAt: string | null
}

/** 标书审核管理记录 */
export interface BidDocReview {
  id: number
  biddingId: number
  biddingName: string
  /** 关联招投标项目业务编号（按 biddingId 反查派生，只读；列表列与跳转锚点用） */
  biddingCode: string
  /** 关联标书制作记录 ID */
  makingId: number | null
  /** 关联标书名称（从制作记录带出，便于列表直接展示） */
  docName: string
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
  /** 驳回原因 */
  rejectReason: string
  /** 重审次数 */
  reReviewCount: number
  /** 申请人 */
  applicant: string
  /** 申请人的人员档案编号（历史记录可能缺失为 null） */
  applicantId: number | null
  /** 创建人 */
  creatorName: string
  /** 最终审核人 */
  finalReviewer: string
  /** 格式校验状态：未校验/通过/不通过（审核人在审核时填写） */
  formatCheckStatus: string
  /** 格式校验问题清单（审核人填写） */
  formatIssues: string
  /** 必填项校验状态：未校验/通过/不通过（审核人在审核时填写） */
  requiredCheckStatus: string
  /** 缺漏必填项清单（审核人填写） */
  missingList: string
  /**
   * 当前节点名（服务端按 reviewFlow 中状态为「待审核」的节点派生，非存储字段）
   * 已结束的审核轮次无激活节点，取空串
   */
  currentNode: string
  /** 当前节点审核人姓名（同上，派生自激活节点） */
  currentReviewer: string
  /** 当前节点审核人 ID（供「待本人审核」按登录人精确匹配，避免按姓名匹配在改名后失效） */
  currentReviewerId: number | null
  /**
   * 本行是否为所属标书的最新一轮审核（服务端派生，非存储字段）
   * 只有最新一轮可「重新发起」，旧轮次重新发起会与新轮次并存造成重复在途
   */
  isLatestRound: boolean
  /** 当前登录人是否可撤回本轮（申请人本人或管理员，服务端按登录会话派生） */
  withdrawAllowed: boolean
  remark: string
  createTime: string
  updateTime: string
}

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/** 标书制作列表 */
export function getMakingList(params?: { biddingId?: number; page?: number; pageSize?: number }) {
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

/** 提交审核入参 */
export interface SubmitMakingReviewPayload {
  /** 制作记录 ID */
  id: number
  /** 审核类型：内部审核/专家评审/合规审核 */
  reviewType: string
  /** 审核流程节点（至少一个节点） */
  reviewFlow: Pick<BidDocReviewNode, 'node' | 'role' | 'reviewer' | 'reviewerId'>[]
  /** 计划完成时间 */
  planDate?: string | null
  /** 提交说明 */
  remark?: string
}

/**
 * 提交标书审核
 * 提交后生成一轮审核记录
 */
export function submitMakingReview(data: SubmitMakingReviewPayload) {
  return request.post({ url: '/admin/crm/bidding/doc/making/submit-review', data })
}

/** 标书审核列表 */
export function getDocReviewList(params?: {
  biddingId?: number
  /** 项目名称模糊筛选 */
  biddingName?: string
  /** 标书名称模糊筛选 */
  docName?: string
  /** 审核类型精确筛选 */
  reviewType?: string
  /** 审核状态精确筛选 */
  reviewStatus?: string
  /** 申请人：所选人员的人员档案编号（精确匹配，缺编号的记录不命中；D83） */
  applicantId?: number
  /** 提交时间区间起 */
  startTime?: string
  /** 提交时间区间止 */
  endTime?: string
  /** 传当前登录人ID时只返回激活节点审核人为该人的记录（「待我审核」视图） */
  pendingMine?: number
  page?: number
  pageSize?: number
}) {
  return request.get<PageData<BidDocReview>>({ url: '/admin/crm/bidding/doc/review/list', params })
}

/** 节点审批入参：审核状态由本动作驱动，不接受直接传 reviewStatus */
export interface HandleReviewPayload {
  /** 审核记录ID */
  id: number
  /** 节点序号（须为当前激活节点） */
  nodeOrder: number
  /** 审批结论：通过 / 驳回 */
  result: '通过' | '驳回'
  /** 操作人ID（服务端从登录会话取操作人，不以此参数判定身份） */
  operatorId?: number
  /** 节点审批意见 */
  comment?: string
  /** 驳回原因（result=驳回 时必填） */
  rejectReason?: string
  /** 审核意见总览 */
  reviewSummary?: string
  /** 格式校验状态 */
  formatCheckStatus?: string
  /** 格式校验问题清单 */
  formatIssues?: string
  /** 必填项校验状态 */
  requiredCheckStatus?: string
  /** 缺漏必填项清单 */
  missingList?: string
}

/**
 * 节点审批（通过 / 驳回）
 * 服务端按「本节点是否末节点」推导整单审核状态，前端不传状态值
 */
export function handleReviewNode(data: HandleReviewPayload) {
  return request.post({ url: '/admin/crm/bidding/doc/review/handle', data })
}

/**
 * 撤回审核
 * 仅申请人本人或管理员可撤回（服务端按登录会话判定），且须无任何节点已完成审批；
 * 撤回后全部节点重置为「未开始」
 */
export function withdrawReview(data: { id: number; operatorId: number }) {
  return request.post({ url: '/admin/crm/bidding/doc/review/withdraw', data })
}

/**
 * 重新发起审核
 * 仅已驳回 / 已撤回的最新一轮可重新发起；
 * 新增一轮审核记录并从首节点重新审起
 */
export function resubmitReview(data: { id: number; operatorId: number }) {
  return request.post({ url: '/admin/crm/bidding/doc/review/resubmit', data })
}
